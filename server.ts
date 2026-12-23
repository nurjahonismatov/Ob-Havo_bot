import 'dotenv/config';
import { ZipArchive } from 'archiver';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  addFavoriteLocation,
  claimAdminPassword,
  findUserByIdOrTelegram,
  getErrorLogs,
  getNotificationLogs,
  getStoreUsers,
  hasClaimedAdminPassword,
  recordErrorLog,
  recordNotificationLog,
  removeFavoriteLocation,
  updateUserNotifications,
  upsertUser,
  verifyAdminPassword,
} from './server/store.ts';
import {
  broadcastTelegramMessage,
  getTelegramBotStatus,
  pingTelegramBot,
  startTelegramBotIfConfigured,
} from './server/telegramBot.ts';
import {
  findNearestLocation,
  findRegionAndDistrict,
  getClimateBaselineForCoords,
  getLocations,
  getWeatherForCoords,
  pingApiHealth,
} from './server/weatherService.ts';
import type { AdminUserRow, Language } from './src/shared/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const PYTHON_PROJECT_DIR = path.resolve(__dirname, 'MeteoUZ');

// In-memory admin session tokens (12h expiry)
const adminSessions = new Map<string, number>();
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function createAdminToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function isValidAdminToken(authHeader?: string): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const exp = adminSessions.get(token);
  if (!exp) return false;
  if (Date.now() > exp) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!isValidAdminToken(req.headers.authorization)) {
    res.status(401).json({ error: 'Admin authentication required' });
    return;
  }
  next();
}

function listPythonFiles(dir: string, baseDir: string): Array<{ path: string; size: number }> {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: Array<{ path: string; size: number }> = [];
  for (const entry of entries) {
    if (entry.name === '__pycache__' || entry.name === '.env' || entry.name === '.pytest_cache') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listPythonFiles(full, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      const st = fs.statSync(full);
      results.push({ path: rel, size: st.size });
    }
  }
  return results.sort((a, b) => a.path.localeCompare(b.path));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers for API responses
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Locations ---
  app.get('/api/locations', (_req, res) => {
    try {
      res.json(getLocations());
    } catch (err) {
      res.status(500).json({ error: 'Failed to load Uzbekistan locations dataset' });
    }
  });

  app.get('/api/locations/nearest', (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Valid lat and lon coordinates are required' });
      return;
    }
    const nearest = findNearestLocation(lat, lon);
    res.json(nearest);
  });

  // --- Real Open-Meteo Weather & Air Quality ---
  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Valid lat and lon coordinates are required' });
      return;
    }
    try {
      const payload = await getWeatherForCoords(lat, lon);
      res.json(payload);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach weather provider',
      });
    }
  });

  app.get('/api/climate', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Valid lat and lon coordinates are required' });
      return;
    }
    try {
      const payload = await getClimateBaselineForCoords(lat, lon);
      res.json(payload);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach historical climate provider',
      });
    }
  });

  // --- Persistent User Profile, Favorites & Smart Notifications ---
  const userSyncSchema = z.object({
    clientId: z.string().min(4).max(80),
    fullName: z.string().min(1).max(80).optional(),
    username: z.string().max(64).nullable().optional(),
    language: z.enum(['uz', 'ru', 'en']).optional(),
    regionId: z.number().int().positive().optional(),
    districtId: z.number().int().positive().optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  });

  app.post('/api/users/sync', (req, res) => {
    const parsed = userSyncSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid user payload' });
      return;
    }
    const { clientId, fullName, username, language, regionId, districtId, latitude, longitude } = parsed.data;
    const user = upsertUser({
      id: clientId,
      source: 'web',
      fullName: fullName || 'MeteoUZ Web User',
      username: username ?? null,
      language,
      regionId,
      districtId,
      latitude,
      longitude,
    });
    res.json(user);
  });

  app.get('/api/users/:clientId', (req, res) => {
    const user = findUserByIdOrTelegram(String(req.params.clientId));
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json(user);
  });

  const notifPatchSchema = z.object({
    clientId: z.string().min(4).max(80),
    morningEnabled: z.boolean().optional(),
    eveningEnabled: z.boolean().optional(),
    rainAlert: z.boolean().optional(),
    snowAlert: z.boolean().optional(),
    windAlert: z.boolean().optional(),
    temperatureAlert: z.boolean().optional(),
    morningTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    eveningTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    mode: z.enum(['all', 'morning_only', 'evening_only', 'critical_only', 'paused']).optional(),
  });

  app.put('/api/users/notifications', (req, res) => {
    const parsed = notifPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid notification settings' });
      return;
    }
    const { clientId, ...patch } = parsed.data;
    const updated = updateUserNotifications(clientId, patch);
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json(updated);
  });

  const favSchema = z.object({
    clientId: z.string().min(4).max(80),
    name: z.string().min(1).max(100),
    regionId: z.number().int().positive().nullable().optional(),
    districtId: z.number().int().positive().nullable().optional(),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  });

  app.post('/api/users/favorites', (req, res) => {
    const parsed = favSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid favorite location' });
      return;
    }
    const { clientId, name, regionId, districtId, latitude, longitude } = parsed.data;
    const updated = addFavoriteLocation(clientId, {
      name,
      regionId: regionId ?? null,
      districtId: districtId ?? null,
      latitude,
      longitude,
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/users/:clientId/favorites/:favoriteId', (req, res) => {
    const updated = removeFavoriteLocation(String(req.params.clientId), String(req.params.favoriteId));
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json(updated);
  });

  // --- Admin Auth & Protected Endpoints ---
  app.get('/api/admin/status', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const bot = getTelegramBotStatus();
    res.json({
      envConfigured,
      hasClaimedPassword: hasClaimedAdminPassword(),
      isAuthenticated: isValidAdminToken(req.headers.authorization),
      bot,
    });
  });

  const passwordSchema = z.object({
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  });

  app.post('/api/admin/claim', (req, res) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(409).json({ error: 'Admin passcode is already managed by server environment.' });
      return;
    }
    if (hasClaimedAdminPassword()) {
      res.status(409).json({ error: 'Admin password has already been claimed. Please sign in.' });
      return;
    }
    const parsed = passwordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    const claimed = claimAdminPassword(parsed.data.password);
    if (!claimed) {
      res.status(409).json({ error: 'Admin password already claimed.' });
      return;
    }
    const token = createAdminToken();
    res.json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = String(req.body?.password ?? '');
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }
    if (!verifyAdminPassword(password)) {
      res.status(401).json({ error: 'Invalid admin password.' });
      return;
    }
    const token = createAdminToken();
    res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      adminSessions.delete(header.slice(7).trim());
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const users = getStoreUsers();
    const now = Date.now();
    const todayIso = new Date().toISOString().slice(0, 10);

    const newToday = users.filter((u) => u.createdAt.slice(0, 10) === todayIso).length;
    const active24h = users.filter((u) => now - new Date(u.lastActiveAt).getTime() <= 86400000).length;
    const telegramUsers = users.filter((u) => u.source === 'telegram').length;
    const blockedUsers = users.filter((u) => u.isBlocked).length;
    const notifEnabled = users.filter(
      (u) => u.notifications.mode !== 'paused' && (u.notifications.morningEnabled || u.notifications.eveningEnabled),
    ).length;

    const regionCounts = new Map<string, number>();
    const langCounts: Record<Language, number> = { uz: 0, ru: 0, en: 0 };
    const { regions } = getLocations();

    for (const u of users) {
      langCounts[u.language] = (langCounts[u.language] || 0) + 1;
      const r = regions.find((reg) => reg.id === u.regionId);
      const rName = r ? r.name_uz : 'Unknown';
      regionCounts.set(rName, (regionCounts.get(rName) || 0) + 1);
    }

    const regionStats = Array.from(regionCounts.entries())
      .map(([region, count]) => ({ region, count }))
      .sort((a, b) => b.count - a.count);

    res.json({
      stats: {
        totalUsers: users.length,
        telegramUsers,
        webUsers: users.length - telegramUsers,
        newToday,
        active24h,
        notifEnabled,
        blockedUsers,
      },
      regionStats,
      langStats: langCounts,
      bot: getTelegramBotStatus(),
      recentLogs: getNotificationLogs().slice(0, 30),
      errorLogs: getErrorLogs().slice(0, 30),
    });
  });

  app.get('/api/admin/users', requireAdmin, (req, res) => {
    const query = String(req.query.q ?? '').trim().toLowerCase();
    const sourceFilter = String(req.query.source ?? 'all');
    const users = getStoreUsers();

    const rows: AdminUserRow[] = users
      .map((u) => {
        const { region, district } = findRegionAndDistrict(u.regionId, u.districtId);
        return {
          id: u.id,
          source: u.source,
          telegramId: u.telegramId,
          username: u.username,
          fullName: u.fullName,
          language: u.language,
          regionName: region?.name_uz ?? '—',
          districtName: district?.name_uz ?? '—',
          notificationsActive:
            u.notifications.mode !== 'paused' &&
            (u.notifications.morningEnabled || u.notifications.eveningEnabled),
          notificationMode: u.notifications.mode,
          favoritesCount: u.favorites.length,
          createdAt: u.createdAt,
          lastActiveAt: u.lastActiveAt,
          isBlocked: u.isBlocked,
        };
      })
      .filter((row) => {
        if (sourceFilter === 'telegram' && row.source !== 'telegram') return false;
        if (sourceFilter === 'web' && row.source !== 'web') return false;
        if (!query) return true;
        return (
          row.fullName.toLowerCase().includes(query) ||
          (row.username?.toLowerCase().includes(query) ?? false) ||
          (row.telegramId?.toString().includes(query) ?? false) ||
          row.regionName.toLowerCase().includes(query) ||
          row.districtName.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());

    res.json({ users: rows });
  });

  app.get('/api/admin/health', requireAdmin, async (_req, res) => {
    const [apiHealth, tgHealth] = await Promise.all([pingApiHealth(), pingTelegramBot()]);
    res.json({ apiHealth, telegram: tgHealth, checkedAt: new Date().toISOString() });
  });

  const broadcastSchema = z.object({
    message: z.string().trim().min(2).max(3500),
  });

  app.post('/api/admin/broadcast', requireAdmin, async (req, res) => {
    const parsed = broadcastSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Broadcast message must be between 2 and 3500 characters.' });
      return;
    }
    try {
      const result = await broadcastTelegramMessage(parsed.data.message);
      if (!result.telegramReady) {
        recordNotificationLog('admin', 'Admin Console', 'broadcast_draft', parsed.data.message, 'failed');
      }
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      recordErrorLog('admin-broadcast', msg);
      res.status(500).json({ error: msg });
    }
  });

  // --- Python MeteoUZ Source Browser & ZIP Download ---
  app.get('/api/python-files', (_req, res) => {
    try {
      const files = listPythonFiles(PYTHON_PROJECT_DIR, PYTHON_PROJECT_DIR);
      res.json({ files });
    } catch {
      res.status(500).json({ error: 'Could not list Python project files' });
    }
  });

  app.get('/api/python-files/content', (req, res) => {
    const relPath = String(req.query.path ?? '');
    if (!relPath || relPath.includes('\0')) {
      res.status(400).json({ error: 'File path is required' });
      return;
    }
    const resolved = path.resolve(PYTHON_PROJECT_DIR, relPath);
    if (!resolved.startsWith(PYTHON_PROJECT_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden path' });
      return;
    }
    if (path.basename(resolved) === '.env' || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    const content = fs.readFileSync(resolved, 'utf-8');
    res.json({ path: relPath, content });
  });

  app.get('/api/download/meteouz-python', (_req, res) => {
    if (!fs.existsSync(PYTHON_PROJECT_DIR)) {
      res.status(404).json({ error: 'MeteoUZ Python package not found' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="MeteoUZ-telegram-bot.zip"');

    const archive = new ZipArchive({ zlib: { level: 9 } });
    archive.on('error', (err: Error) => {
      recordErrorLog('zip-download', err.message);
      if (!res.headersSent) res.status(500).end();
    });
    archive.pipe(res);
    archive.glob('**/*', {
      cwd: PYTHON_PROJECT_DIR,
      dot: true,
      ignore: ['**/__pycache__/**', '**/.env', '**/*.pyc', '**/.pytest_cache/**'],
    }, { prefix: 'MeteoUZ' });
    void archive.finalize();
  });

  // Start optional Telegram polling if BOT_TOKEN is set in Secrets/.env
  void startTelegramBotIfConfigured();

  // --- Vite / Static Assets ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MeteoUZ server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MeteoUZ server:', err);
  process.exit(1);
});
