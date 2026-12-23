import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, Lock, LogOut, RefreshCw, Search, Send, ShieldCheck, Users } from 'lucide-react';
import type { AdminUserRow, ErrorLogEntry, Language, NotificationLogEntry } from '../shared/types.ts';

interface AdminStatus {
  envConfigured: boolean;
  hasClaimedPassword: boolean;
  isAuthenticated: boolean;
  bot: { configured: boolean; running: boolean; username: string | null; adminIdsCount: number };
}

interface AdminOverview {
  stats: {
    totalUsers: number;
    telegramUsers: number;
    webUsers: number;
    newToday: number;
    active24h: number;
    notifEnabled: number;
    blockedUsers: number;
  };
  regionStats: Array<{ region: string; count: number }>;
  langStats: Record<Language, number>;
  bot: { configured: boolean; running: boolean; username: string | null; adminIdsCount: number };
  recentLogs: NotificationLogEntry[];
  errorLogs: ErrorLogEntry[];
}

interface HealthResponse {
  apiHealth: {
    forecast: { ok: boolean; latencyMs: number; error: string | null };
    airQuality: { ok: boolean; latencyMs: number; error: string | null };
    cacheEntries: number;
    climateCacheEntries: number;
  };
  telegram: { configured: boolean; ok: boolean; username: string | null; error: string | null };
  checkedAt: string;
}

export function AdminPanelView({ lang }: { lang: Language }) {
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'telegram' | 'web'>('all');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastResult, setBroadcastResult] = useState<string | null>(null);
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'broadcast' | 'logs'>('overview');

  const fetchStatus = useCallback(async () => {
    const res = await fetch('/api/admin/status', {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (res.ok) {
      setStatus(await res.json());
    }
  }, [token]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const loadData = useCallback(async () => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    const [ovRes, uRes] = await Promise.all([
      fetch('/api/admin/overview', { headers }),
      fetch(`/api/admin/users?q=${encodeURIComponent(search)}&source=${sourceFilter}`, { headers }),
    ]);
    if (ovRes.status === 401 || uRes.status === 401) {
      setToken(null);
      return;
    }
    if (ovRes.ok) setOverview(await ovRes.json());
    if (uRes.ok) {
      const data = await uRes.json();
      setUsers(Array.isArray(data.users) ? data.users : []);
    }
  }, [token, search, sourceFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const needsClaim = status && !status.envConfigured && !status.hasClaimedPassword;
    if (needsClaim && password !== confirmPassword) {
      setAuthError('Parollar bir xil emas.');
      return;
    }
    setAuthBusy(true);
    try {
      const endpoint = needsClaim ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Kirish rad etildi.');
        return;
      }
      setToken(data.token);
      setPassword('');
      setConfirmPassword('');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/admin/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    }
    setToken(null);
    setOverview(null);
    setUsers([]);
  };

  const handleHealthCheck = async () => {
    if (!token) return;
    const res = await fetch('/api/admin/health', { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setHealth(await res.json());
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !broadcastText.trim()) return;
    setBroadcastBusy(true);
    setBroadcastResult(null);
    try {
      const res = await fetch('/api/admin/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: broadcastText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBroadcastResult(data.error || 'Xatolik yuz berdi.');
      } else if (!data.telegramReady) {
        setBroadcastResult('BOT_TOKEN kiritilmagan — xabar logga yozildi. Haqiqiy yuborish uchun BOT_TOKEN ni Secrets bo‘limiga qo‘shing.');
      } else {
        setBroadcastResult(`Yuborildi: ${data.sent} · Bloklangan: ${data.blocked} · Xato: ${data.failed}`);
        setBroadcastText('');
      }
      void loadData();
    } finally {
      setBroadcastBusy(false);
    }
  };

  if (!token) {
    const needsClaim = status && !status.envConfigured && !status.hasClaimedPassword;
    return (
      <div className="mx-auto max-w-md py-10">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {needsClaim ? 'Admin parolini o‘rnatish' : 'MeteoUZ Admin Panel'}
              </h2>
              <p className="text-xs text-slate-500">
                {needsClaim
                  ? 'Birinchi marta sozlash: faqat siz uchun shaxsiy parol yarating.'
                  : 'Faqat administrator uchun himoyalangan bo‘lim.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3.5">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                {needsClaim ? 'Yangi admin parol (kamida 6 ta belgi)' : 'Admin parol'}
              </span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </label>

            {needsClaim && (
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">Parolni tasdiqlang</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </label>
            )}

            {authError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
            >
              {authBusy ? '...' : needsClaim ? 'Saqlash va kirish' : 'Kirish'}
            </button>
          </form>

          {!status?.envConfigured && (
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Tavsiya: Loyihani ulashishdan oldin AI Studio <strong>Settings → Secrets</strong> bo‘limida{' '}
              <code className="font-mono">ADMIN_PASSCODE</code>, <code className="font-mono">BOT_TOKEN</code> va{' '}
              <code className="font-mono">ADMIN_IDS</code> ni sozlang.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-sky-600" />
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Admin Panel</h2>
            <p className="text-xs text-slate-500">
              {lang === 'ru' ? 'Только для владельца MeteoUZ' : lang === 'en' ? 'Owner-only MeteoUZ control console' : 'Faqat MeteoUZ egasi uchun boshqaruv paneli'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Yangilash
          </button>
          <button
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Chiqish
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit overflow-x-auto">
        {[
          { key: 'overview', label: 'Statistika' },
          { key: 'users', label: `Foydalanuvchilar (${overview?.stats.totalUsers ?? 0})` },
          { key: 'broadcast', label: 'Ommaviy xabar' },
          { key: 'logs', label: 'Loglar & API' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Jami foydalanuvchilar', val: overview.stats.totalUsers },
              { label: 'Telegram bot', val: overview.stats.telegramUsers },
              { label: 'Web foydalanuvchilar', val: overview.stats.webUsers },
              { label: 'Bugun qo‘shilgan', val: overview.stats.newToday },
              { label: 'Faol (24s)', val: overview.stats.active24h },
              { label: 'Bildirishnoma yoqilgan', val: overview.stats.notifEnabled },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white px-4 py-4">
                <div className="text-xs text-slate-500">{kpi.label}</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{kpi.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-4 text-base font-semibold text-slate-900">Hududlar bo‘yicha taqsimot</h3>
              {overview.regionStats.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">Hozircha ma’lumot yo‘q</div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.regionStats} margin={{ top: 8, right: 12, left: -20, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="region" tick={{ fontSize: 10, fill: '#64748b' }} angle={-18} textAnchor="end" interval={0} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                      <Bar dataKey="count" fill="#0284c7" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-base font-semibold text-slate-900">Tillar kesimida</h3>
                <div className="mt-3 space-y-2.5 text-sm">
                  {[
                    { code: 'uz', label: 'O‘zbekcha', val: overview.langStats.uz },
                    { code: 'ru', label: 'Русский', val: overview.langStats.ru },
                    { code: 'en', label: 'English', val: overview.langStats.en },
                  ].map((item) => (
                    <div key={item.code} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                      <span className="text-slate-700">{item.label}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">{item.val}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-slate-900">Bot holati</h3>
                  <span className="text-xs font-medium text-slate-600">
                    {overview.bot.running ? 'Faol' : 'Kutilmoqda'}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {overview.bot.running
                    ? `@${overview.bot.username} jonli Telegram bot ishlamoqda.`
                    : 'BOT_TOKEN kiritilmagan. Token qo‘shilgach real Telegram foydalanuvchilar avtomatik ro‘yxatga olinadi.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ism, @username, Telegram ID, hudud..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['all', 'telegram', 'web'] as const).map((src) => (
                <button
                  key={src}
                  onClick={() => setSourceFilter(src)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    sourceFilter === src ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Foydalanuvchi</th>
                    <th className="px-4 py-2.5 font-medium">Manba / ID</th>
                    <th className="px-4 py-2.5 font-medium">Hudud</th>
                    <th className="px-4 py-2.5 font-medium">Til</th>
                    <th className="px-4 py-2.5 font-medium">Bildirishnoma</th>
                    <th className="px-4 py-2.5 font-medium">So‘nggi faollik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                        <Users className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                        Foydalanuvchilar topilmadi
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{u.fullName}</div>
                          <div className="text-xs text-slate-500">{u.username ? `@${u.username}` : '—'}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                          {u.source === 'telegram' ? `TG ${u.telegramId}` : `Web`}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {u.districtName}
                          <div className="text-slate-400">{u.regionName}</div>
                        </td>
                        <td className="px-4 py-3 text-xs uppercase text-slate-600">{u.language}</td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {u.isBlocked ? 'Bloklagan' : u.notificationsActive ? 'Yoqilgan' : 'O‘chiq'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                          {new Date(u.lastActiveAt).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'broadcast' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Ommaviy xabar yuborish</h3>
          <p className="mt-1 text-xs text-slate-500">
            Xabar faol Telegram bot foydalanuvchilariga rate-limit bilan xavfsiz yuboriladi va logga saqlanadi.
          </p>
          <form onSubmit={handleBroadcast} className="mt-4 space-y-3">
            <textarea
              rows={5}
              required
              value={broadcastText}
              onChange={(e) => setBroadcastText(e.target.value)}
              placeholder="Masalan: Bugun kechqurun Toshkentda yomg‘ir kutilmoqda..."
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            <button
              type="submit"
              disabled={broadcastBusy}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {broadcastBusy ? 'Yuborilmoqda...' : 'Yuborish'}
            </button>
          </form>
          {broadcastResult && (
            <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">
              {broadcastResult}
            </div>
          )}
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-sky-600" />
                <h3 className="text-base font-semibold text-slate-900">API va Bot holatini tekshirish</h3>
              </div>
              <button
                onClick={() => void handleHealthCheck()}
                className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
              >
                Tekshirish
              </button>
            </div>
            {health && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-slate-500">Open-Meteo Forecast</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                    {health.apiHealth.forecast.ok ? `OK · ${health.apiHealth.forecast.latencyMs} ms` : 'ERROR'}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-slate-500">Air Quality API</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                    {health.apiHealth.airQuality.ok ? `OK · ${health.apiHealth.airQuality.latencyMs} ms` : 'ERROR'}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-slate-500">Telegram Bot API</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900">
                    {health.telegram.ok ? `OK · @${health.telegram.username}` : health.telegram.error || 'Sozlanmagan'}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-base font-semibold text-slate-900">Bildirishnoma loglari</h3>
              <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                {overview?.recentLogs.length ? (
                  overview.recentLogs.map((l) => (
                    <div key={l.id} className="border-b border-slate-100 pb-2">
                      <div className="flex justify-between text-slate-500">
                        <span className="font-medium text-slate-800">{l.userLabel} · {l.notificationType}</span>
                        <span className="font-mono">{l.status}</span>
                      </div>
                      <div className="mt-0.5 truncate text-slate-600">{l.messagePreview}</div>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">Loglar bo‘sh.</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-base font-semibold text-slate-900">Xatoliklar logi</h3>
              <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                {overview?.errorLogs.length ? (
                  overview.errorLogs.map((e) => (
                    <div key={e.id} className="border-b border-slate-100 pb-2">
                      <div className="flex justify-between text-slate-500">
                        <span className="font-mono font-medium text-rose-700">{e.scope}</span>
                        <span className="font-mono tabular-nums">{new Date(e.occurredAt).toLocaleTimeString()}</span>
                      </div>
                      <div className="mt-0.5 text-slate-700">{e.message}</div>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">Xatoliklar qayd etilmagan.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
