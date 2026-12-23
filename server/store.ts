import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ErrorLogEntry,
  FavoriteLocation,
  Language,
  NotificationLogEntry,
  NotificationSettings,
  UserProfile,
} from '../src/shared/types.ts';

interface AdminAuthState {
  passwordHash: string;
  salt: string;
  claimedAt: string;
}

interface StoreData {
  users: UserProfile[];
  notificationLogs: NotificationLogEntry[];
  errorLogs: ErrorLogEntry[];
  adminAuth: AdminAuthState | null;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'meteouz_store.json');

const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  morningEnabled: true,
  eveningEnabled: true,
  rainAlert: true,
  snowAlert: true,
  windAlert: true,
  temperatureAlert: true,
  morningTime: '07:00',
  eveningTime: '20:00',
  mode: 'all',
  timezone: 'Asia/Tashkent',
};

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadStore(): StoreData {
  ensureDir();
  if (!fs.existsSync(STORE_FILE)) {
    return {
      users: [],
      notificationLogs: [],
      errorLogs: [],
      adminAuth: null,
    };
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      notificationLogs: Array.isArray(parsed.notificationLogs) ? parsed.notificationLogs : [],
      errorLogs: Array.isArray(parsed.errorLogs) ? parsed.errorLogs : [],
      adminAuth: parsed.adminAuth ?? null,
    };
  } catch {
    return {
      users: [],
      notificationLogs: [],
      errorLogs: [],
      adminAuth: null,
    };
  }
}

function saveStore(data: StoreData) {
  ensureDir();
  const tmpFile = `${STORE_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

let state: StoreData = loadStore();

export function getStoreUsers(): UserProfile[] {
  return state.users;
}

export function getNotificationLogs(): NotificationLogEntry[] {
  return state.notificationLogs.slice(-200).reverse();
}

export function getErrorLogs(): ErrorLogEntry[] {
  return state.errorLogs.slice(-200).reverse();
}

export function recordErrorLog(scope: string, message: string) {
  state.errorLogs.push({
    id: crypto.randomUUID(),
    scope,
    message: message.slice(0, 500),
    occurredAt: new Date().toISOString(),
  });
  if (state.errorLogs.length > 500) {
    state.errorLogs = state.errorLogs.slice(-500);
  }
  saveStore(state);
}

export function recordNotificationLog(
  userId: string,
  userLabel: string,
  notificationType: string,
  messagePreview: string,
  status: 'sent' | 'failed' | 'blocked',
) {
  state.notificationLogs.push({
    id: crypto.randomUUID(),
    userId,
    userLabel,
    notificationType,
    messagePreview: messagePreview.slice(0, 200),
    sentAt: new Date().toISOString(),
    status,
  });
  if (state.notificationLogs.length > 1000) {
    state.notificationLogs = state.notificationLogs.slice(-1000);
  }
  saveStore(state);
}

export function upsertUser(params: {
  id: string;
  source: 'telegram' | 'web';
  telegramId?: number | null;
  username?: string | null;
  fullName?: string;
  language?: Language;
  regionId?: number;
  districtId?: number;
  latitude?: number;
  longitude?: number;
  isBlocked?: boolean;
}): UserProfile {
  const now = new Date().toISOString();
  const existing = state.users.find((u) =>
    params.telegramId != null ? u.telegramId === params.telegramId : u.id === params.id,
  );

  if (existing) {
    if (params.username !== undefined) existing.username = params.username;
    if (params.fullName) existing.fullName = params.fullName;
    if (params.language) existing.language = params.language;
    if (params.regionId !== undefined) existing.regionId = params.regionId;
    if (params.districtId !== undefined) existing.districtId = params.districtId;
    if (params.latitude !== undefined) existing.latitude = params.latitude;
    if (params.longitude !== undefined) existing.longitude = params.longitude;
    if (params.isBlocked !== undefined) existing.isBlocked = params.isBlocked;
    existing.lastActiveAt = now;
    saveStore(state);
    return existing;
  }

  const created: UserProfile = {
    id: params.id,
    source: params.source,
    telegramId: params.telegramId ?? null,
    username: params.username ?? null,
    fullName: params.fullName || (params.source === 'telegram' ? 'Telegram User' : 'Web Visitor'),
    language: params.language ?? 'uz',
    regionId: params.regionId ?? 1,
    districtId: params.districtId ?? 101,
    latitude: params.latitude ?? 41.3111,
    longitude: params.longitude ?? 69.2797,
    timezone: 'Asia/Tashkent',
    createdAt: now,
    lastActiveAt: now,
    isBlocked: params.isBlocked ?? false,
    notifications: { ...DEFAULT_NOTIFICATIONS },
    favorites: [],
  };
  state.users.push(created);
  saveStore(state);
  return created;
}

export function findUserByIdOrTelegram(identifier: string, telegramId?: number | null): UserProfile | undefined {
  return state.users.find((u) =>
    telegramId != null ? u.telegramId === telegramId : u.id === identifier,
  );
}

export function updateUserNotifications(userId: string, patch: Partial<NotificationSettings>): UserProfile | null {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return null;
  user.notifications = {
    ...user.notifications,
    ...patch,
    timezone: 'Asia/Tashkent',
  };
  user.lastActiveAt = new Date().toISOString();
  saveStore(state);
  return user;
}

export function addFavoriteLocation(userId: string, fav: Omit<FavoriteLocation, 'id'>): UserProfile | null {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return null;
  const duplicate = user.favorites.find(
    (f) => Math.abs(f.latitude - fav.latitude) < 0.005 && Math.abs(f.longitude - fav.longitude) < 0.005,
  );
  if (!duplicate) {
    user.favorites.push({
      id: crypto.randomUUID(),
      ...fav,
    });
    if (user.favorites.length > 20) {
      user.favorites = user.favorites.slice(-20);
    }
  }
  user.lastActiveAt = new Date().toISOString();
  saveStore(state);
  return user;
}

export function removeFavoriteLocation(userId: string, favoriteId: string): UserProfile | null {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return null;
  user.favorites = user.favorites.filter((f) => f.id !== favoriteId);
  user.lastActiveAt = new Date().toISOString();
  saveStore(state);
  return user;
}

export function markTelegramUserBlocked(telegramId: number, blocked: boolean) {
  const user = state.users.find((u) => u.telegramId === telegramId);
  if (user) {
    user.isBlocked = blocked;
    saveStore(state);
  }
}

// --- Admin Authentication (scrypt hashing, constant-time compare) ---

export function hasClaimedAdminPassword(): boolean {
  return state.adminAuth !== null;
}

export function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function claimAdminPassword(password: string): boolean {
  if (state.adminAuth !== null) return false;
  const { hash, salt } = hashPassword(password);
  state.adminAuth = {
    passwordHash: hash,
    salt,
    claimedAt: new Date().toISOString(),
  };
  saveStore(state);
  return true;
}

export function verifyAdminPassword(password: string): boolean {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    const a = Buffer.from(password, 'utf-8');
    const b = Buffer.from(envPasscode, 'utf-8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  if (!state.adminAuth) return false;
  const { hash } = hashPassword(password, state.adminAuth.salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(state.adminAuth.passwordHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
