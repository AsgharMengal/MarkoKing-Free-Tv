import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Copy,
  Globe,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Tv,
  Upload,
  Users,
} from 'lucide-react';
import type { LiveChannel, RemoteSettings } from './WebPcPlayer';

interface AdminPopup {
  id: string;
  target: string;
  msg: string;
  link?: string;
  media_url?: string;
  created_at: string;
}

interface AdminChat {
  id: string;
  userid: string;
  username: string;
  wa?: string;
  msg: string;
  from_admin: boolean;
  created_at: string;
}

interface AdminUser {
  userid: string;
  username: string;
  wa?: string;
  platform: string;
  device_type?: 'Mobile' | 'PC';
  ip_address?: string;
  watch_seconds?: number;
  last_channel?: string;
  created_at?: string;
  last_seen?: string;
}

interface AdminPanelProps {
  onDataUpdated: () => void;
  onThemeApplied: (theme: 'midnight' | 'emerald' | 'crimson' | 'light') => void;
}

type AdminTab = 'users' | 'channels' | 'remote' | 'popups' | 'hosting';

function formatWatchDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

export default function AdminPanel({ onDataUpdated, onThemeApplied }: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('users');
  const [channels, setChannels] = useState<LiveChannel[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [deviceFilter, setDeviceFilter] = useState<'all' | 'Mobile' | 'PC'>('all');
  const [settings, setSettings] = useState<RemoteSettings | null>(null);
  const [popups, setPopups] = useState<AdminPopup[]>([]);
  const [chats, setChats] = useState<AdminChat[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [usingOverride, setUsingOverride] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [netFilter, setNetFilter] = useState<'all' | 'jazz_tv' | 'zong_tv'>('all');
  const [notice, setNotice] = useState<string | null>(null);

  // Channel Editor & Bulk Import State
  const [editing, setEditing] = useState<LiveChannel | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkMode, setBulkMode] = useState<'merge' | 'replace'>('merge');
  const [bulkNetwork, setBulkNetwork] = useState<'jazz_tv' | 'zong_tv'>('jazz_tv');

  // Popup State
  const [popTarget, setPopTarget] = useState('all');
  const [popMsg, setPopMsg] = useState('');
  const [popLink, setPopLink] = useState('');
  const [popMedia, setPopMedia] = useState('');

  // Chat Reply State
  const [replyTargetUid, setReplyTargetUid] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  // Live markoking.free.nf push key
  const [remoteAdminKey, setRemoteAdminKey] = useState('markoking-admin-2026');
  const [probeMap, setProbeMap] = useState<Record<string, string>>({});

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((c) => (c === msg ? null : c)), 3000);
  };

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/marko-tv/admin/overview', { cache: 'no-store' });
      const data = await res.json();
      setChannels(data.channels || []);
      setUsers(Array.isArray(data.users) ? data.users : []);
      setSettings(data.settings || null);
      setPopups(data.popups || []);
      setChats(data.chats || []);
      setTotalUsers(data.totalUsers || 0);
      setUsingOverride(Boolean(data.usingOverride));
    } catch {
      flash('Could not load admin overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const sortedFilteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return [...users]
      .sort((a, b) => {
        const wa = a.watch_seconds || 0;
        const wb = b.watch_seconds || 0;
        if (wb !== wa) return wb - wa;
        return String(b.last_seen || '').localeCompare(String(a.last_seen || ''));
      })
      .filter((u) => {
        const dev = u.device_type || (String(u.platform || '').includes('mobile') ? 'Mobile' : 'PC');
        if (deviceFilter !== 'all' && dev !== deviceFilter) return false;
        if (!q) return true;
        return (
          String(u.username || '').toLowerCase().includes(q) ||
          String(u.userid || '').toLowerCase().includes(q) ||
          String(u.ip_address || '').toLowerCase().includes(q)
        );
      });
  }, [users, userSearch, deviceFilter]);

  const filteredChannels = useMemo(() => {
    return channels.filter(
      (c) =>
        (netFilter === 'all' || c.network === netFilter) &&
        (!search.trim() || c.name.toLowerCase().includes(search.toLowerCase()))
    );
  }, [channels, netFilter, search]);

  const openNewChannel = () => {
    setEditing({
      id: '',
      name: '',
      network: 'jazz_tv',
      main_category: 'sports',
      logo: '',
      base_link: '',
      main_link: '',
      fast_link: '',
    });
    setFormOpen(true);
  };

  const saveChannel = async () => {
    if (!editing || !editing.name.trim()) return;
    const res = await fetch('/api/marko-tv/admin/channel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editing),
    });
    if (res.ok) {
      setFormOpen(false);
      setEditing(null);
      flash('Channel saved — Web/PC player updated');
      await loadOverview();
      onDataUpdated();
    }
  };

  const deleteChannel = async (ch: LiveChannel) => {
    await fetch('/api/marko-tv/admin/channel', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: ch.id, network: ch.network }),
    });
    flash(`Deleted ${ch.name}`);
    await loadOverview();
    onDataUpdated();
  };

  const testChannelStream = async (ch: LiveChannel) => {
    const key = `${ch.network}_${ch.id}`;
    const url = ch.main_link || ch.fast_link || (ch.base_link ? `${ch.base_link}H/chunks.m3u8` : '');
    if (!url) return;
    setProbeMap((p) => ({ ...p, [key]: 'testing' }));
    const res = await fetch('/api/marko-tv/check-channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channels: [{ key, urls: [url] }] }),
    });
    const data = await res.json();
    setProbeMap((p) => ({ ...p, [key]: data?.statuses?.[key] || 'offline' }));
  };

  const testAllStreams = async () => {
    const targetList = filteredChannels.slice(0, 60);
    if (targetList.length === 0) return;
    flash(`Testing ${targetList.length} channels…`);
    const nextTesting: Record<string, string> = {};
    targetList.forEach((c) => {
      nextTesting[`${c.network}_${c.id}`] = 'testing';
    });
    setProbeMap((p) => ({ ...p, ...nextTesting }));
    const payload = targetList.map((c) => ({
      key: `${c.network}_${c.id}`,
      urls: [c.main_link, c.fast_link, c.base_link ? `${c.base_link}H/chunks.m3u8` : ''].filter(Boolean) as string[],
    }));
    const res = await fetch('/api/marko-tv/check-channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channels: payload }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.statuses) {
        setProbeMap((p) => ({ ...p, ...data.statuses }));
        flash('Finished probing visible channels');
      }
    }
  };

  const runBulkImport = async () => {
    const raw = bulkText.trim();
    if (!raw) return;
    let parsed: LiveChannel[] = [];
    if (raw.startsWith('[') || raw.startsWith('{')) {
      try {
        const j = JSON.parse(raw);
        parsed = Array.isArray(j) ? j : Array.isArray(j.channels) ? j.channels : [];
      } catch {
        flash('Invalid JSON payload');
        return;
      }
    } else {
      const lines = raw.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.startsWith('#EXTINF')) {
          const name = line.split(',').pop()?.trim() || `Channel ${parsed.length + 1}`;
          const logo = line.match(/tvg-logo="([^"]*)"/i)?.[1] || '';
          const cat = (line.match(/group-title="([^"]*)"/i)?.[1] || 'others').toLowerCase();
          const url = (lines[i + 1] || '').trim();
          if (/^https?:\/\//i.test(url)) {
            parsed.push({
              id: `ch_${Math.random().toString(36).slice(2, 9)}`,
              name,
              network: bulkNetwork,
              main_category: cat,
              logo,
              base_link: '',
              main_link: url,
              fast_link: '',
            });
          }
        }
      }
    }
    if (parsed.length === 0) {
      flash('No valid channels detected in input');
      return;
    }
    const merged = bulkMode === 'replace' ? parsed : [...parsed, ...channels];
    const res = await fetch('/api/marko-tv/admin/bulk-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channels: merged }),
    });
    if (res.ok) {
      setBulkOpen(false);
      setBulkText('');
      flash(`Imported ${parsed.length} channels`);
      await loadOverview();
      onDataUpdated();
    }
  };

  const saveSettings = async () => {
    if (!settings) return;
    const res = await fetch('/api/marko-tv/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      onThemeApplied(settings.theme);
      onDataUpdated();
      flash('Remote settings applied to Web/PC App');
    }
  };

  const sendPopup = async () => {
    if (!popMsg.trim()) return;
    const res = await fetch('/api/marko-tv/admin/popup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: popTarget, msg: popMsg, link: popLink, media_url: popMedia }),
    });
    if (res.ok) {
      setPopMsg('');
      setPopLink('');
      setPopMedia('');
      flash('Popup broadcasted');
      await loadOverview();
      onDataUpdated();
    }
  };

  const deletePopup = async (id: string) => {
    await fetch(`/api/marko-tv/admin/popup/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await loadOverview();
    onDataUpdated();
  };

  const sendReply = async (userid: string) => {
    if (!replyText.trim()) return;
    await fetch('/api/marko-tv/admin/reply-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userid, msg: replyText }),
    });
    setReplyTargetUid(null);
    setReplyText('');
    flash('Reply sent to user');
    await loadOverview();
  };

  const pushSettingsToLiveSite = async () => {
    if (!settings) return;
    try {
      const res = await fetch('/api/marko-tv/admin/push-remote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminKey: remoteAdminKey,
          action: 'admin_save_settings',
          payload: settings,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        flash(data.error || 'Upload new api.php to markoking.free.nf first to enable live remote push');
      } else {
        flash('Live settings pushed directly to markoking.free.nf!');
      }
    } catch {
      flash('Could not reach markoking.free.nf');
    }
  };

  const pushChannelsToLiveSite = async () => {
    try {
      const res = await fetch('/api/marko-tv/admin/push-remote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminKey: remoteAdminKey,
          action: 'admin_bulk_import',
          payload: { channels },
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        flash(data.error || 'Upload new api.php to markoking.free.nf first');
      } else {
        flash(`Pushed ${channels.length} channels to live markoking.free.nf!`);
      }
    } catch {
      flash('Live push failed');
    }
  };

  return (
    <section id="admin" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white">Complete Admin Control Panel</h2>
          <p className="mt-1 text-sm text-slate-400">
            Manage channels, remote app themes, APK updates, broadcast popups, and user support chat for Web, PC, and Mobile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111318] border border-[#2E3545] rounded-xl">
          {[
            { id: 'users', label: 'Users & Watch Leaderboard', icon: Users },
            { id: 'channels', label: 'Channels', icon: Tv },
            { id: 'remote', label: 'App & Theme Control', icon: Settings },
            { id: 'popups', label: 'Popups & Chat', icon: Bell },
            { id: 'hosting', label: 'Live Website Sync', icon: Globe },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  tab === item.id ? 'bg-[#00FFFF] text-[#031518] font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-[#2E3545] rounded-2xl bg-[#111318] p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-[#00FFFF]" /> Registered Users</div>
          <div className="mt-1.5 text-2xl font-bold text-white font-mono tabular-nums">{totalUsers}</div>
        </div>
        <div className="border border-[#2E3545] rounded-2xl bg-[#111318] p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-[#22C55E]" /> Total Watch Time</div>
          <div className="mt-1.5 text-2xl font-bold text-[#00FFFF] font-mono tabular-nums">
            {formatWatchDuration(users.reduce((sum, u) => sum + (u.watch_seconds || 0), 0))}
          </div>
        </div>
        <div className="border border-[#2E3545] rounded-2xl bg-[#111318] p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5"><Tv className="w-3.5 h-3.5 text-[#00FFFF]" /> Total Channels</div>
          <div className="mt-1.5 text-2xl font-bold text-white font-mono tabular-nums">{channels.length}</div>
        </div>
        <div className="border border-[#2E3545] rounded-2xl bg-[#111318] p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5 text-amber-400" /> Popups / Chats</div>
          <div className="mt-1.5 text-2xl font-bold text-white font-mono tabular-nums">{popups.length} / {chats.length}</div>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-[#00FFFF]/10 border border-[#00FFFF]/40 text-xs text-cyan-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#00FFFF] shrink-0" />
          {notice}
        </div>
      )}

      {/* TAB 0: USERS & WATCH TIME LEADERBOARD (Most Watch Time First) */}
      {tab === 'users' && (
        <div className="border border-[#2E3545] rounded-2xl bg-[#111318] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-white">Users &amp; Watch Time Leaderboard</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Sorted automatically with the highest watch time and most active user ranked #1 at the top, showing IP address and Mobile/PC device.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, IP, ID…"
                  className="w-full pl-8 pr-3 py-2 text-xs bg-[#1E232D] border border-[#2E3545] rounded-lg text-white focus:outline-none focus:border-[#00FFFF]"
                />
              </div>
              <select
                value={deviceFilter}
                onChange={(e) => setDeviceFilter(e.target.value as 'all' | 'Mobile' | 'PC')}
                className="px-3 py-2 text-xs bg-[#1E232D] border border-[#2E3545] rounded-lg text-white cursor-pointer"
              >
                <option value="all">All Devices</option>
                <option value="Mobile">Mobile Only</option>
                <option value="PC">PC Only</option>
              </select>
              <button
                type="button"
                onClick={loadOverview}
                className="px-3 py-2 text-xs rounded-lg border border-[#2E3545] bg-[#1E232D] text-slate-200 hover:border-[#00FFFF] cursor-pointer"
              >
                Refresh
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#2E3545] text-slate-400 sticky top-0 bg-[#111318]">
                <tr>
                  <th className="py-2.5 px-3">Rank</th>
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">Device</th>
                  <th className="py-2.5 px-3">IP Address</th>
                  <th className="py-2.5 px-3">Watch Time</th>
                  <th className="py-2.5 px-3">Last Channel</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2E3545]/60">
                {sortedFilteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No registered web/mobile viewers yet. Click &quot;Create Account&quot; in the Web Player above to test live IP &amp; watch-time tracking.
                    </td>
                  </tr>
                ) : (
                  sortedFilteredUsers.map((u, idx) => {
                    const dev = u.device_type || (String(u.platform || '').includes('mobile') ? 'Mobile' : 'PC');
                    return (
                      <tr key={u.userid} className="hover:bg-[#1E232D]/50">
                        <td className={`py-2.5 px-3 font-mono font-bold ${idx < 3 ? 'text-[#00FFFF]' : 'text-slate-400'}`}>
                          #{idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-white">{u.username || 'Guest'}</div>
                          <div className="font-mono text-[10px] text-slate-400">
                            ID: {u.userid} {u.wa ? `· WA: ${u.wa}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-semibold">
                          <span className={dev === 'Mobile' ? 'text-[#00FFFF]' : 'text-[#22C55E]'}>{dev}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#00FFFF]">{u.ip_address || '—'}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#22C55E]">
                          {formatWatchDuration(u.watch_seconds || 0)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300">{u.last_channel || '—'}</td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch('/api/marko-tv/admin/reset-watch', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ userid: u.userid }),
                              });
                              flash(`Reset watch time for ${u.username}`);
                              loadOverview();
                            }}
                            className="px-2.5 py-1 rounded border border-[#2E3545] text-slate-200 hover:border-[#00FFFF] cursor-pointer"
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/marko-tv/admin/user/${encodeURIComponent(u.userid)}`, { method: 'DELETE' });
                              flash(`Removed user ${u.username}`);
                              loadOverview();
                            }}
                            className="px-2 py-1 rounded border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 1: CHANNELS MANAGER */}
      {tab === 'channels' && (
        <div className="border border-slate-800 rounded-xl bg-[#0D1017] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search channels…"
                  className="w-full pl-8 pr-3 py-2 text-xs bg-[#090B0F] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <select
                value={netFilter}
                onChange={(e) => setNetFilter(e.target.value as 'all' | 'jazz_tv' | 'zong_tv')}
                className="px-3 py-2 text-xs bg-[#090B0F] border border-slate-800 rounded-lg text-white cursor-pointer"
              >
                <option value="all">All Networks</option>
                <option value="jazz_tv">Jazz TV</option>
                <option value="zong_tv">Zong TV</option>
              </select>
              {usingOverride && (
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/marko-tv/admin/reset-upstream', { method: 'POST' });
                    await loadOverview();
                    onDataUpdated();
                    flash('Resynced fresh channel list from markoking.free.nf');
                  }}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-700 text-slate-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Resync Website List
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={testAllStreams}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer whitespace-nowrap"
              >
                Test All Streams
              </button>
              <button
                type="button"
                onClick={() => setBulkOpen((b) => !b)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-400 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Bulk Import (M3U / JSON)
              </button>
              <button
                type="button"
                onClick={openNewChannel}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Channel
              </button>
            </div>
          </div>

          {bulkOpen && (
            <div className="p-4 rounded-xl bg-[#090B0F] border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-white">Bulk Import Channels (M3U Playlist or JSON)</div>
                <div className="flex items-center gap-2">
                  <select
                    value={bulkMode}
                    onChange={(e) => setBulkMode(e.target.value as 'merge' | 'replace')}
                    className="px-2.5 py-1.5 text-xs bg-[#11151E] border border-slate-800 rounded-lg text-white"
                  >
                    <option value="merge">Merge with Existing</option>
                    <option value="replace">Replace All Channels</option>
                  </select>
                  <select
                    value={bulkNetwork}
                    onChange={(e) => setBulkNetwork(e.target.value as 'jazz_tv' | 'zong_tv')}
                    className="px-2.5 py-1.5 text-xs bg-[#11151E] border border-slate-800 rounded-lg text-white"
                  >
                    <option value="jazz_tv">Jazz TV</option>
                    <option value="zong_tv">Zong TV</option>
                  </select>
                </div>
              </div>
              <textarea
                rows={5}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Paste JSON array or M3U playlist (#EXTINF:-1 tvg-logo="...",Channel Name\\nhttps://stream.m3u8)'}
                className="w-full px-3 py-2 text-xs font-mono bg-[#11151E] border border-slate-800 rounded-lg text-white"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={runBulkImport}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 cursor-pointer"
                >
                  Import Channels
                </button>
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="px-4 py-2 text-xs rounded-lg border border-slate-700 text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {formOpen && editing && (
            <div className="p-4 rounded-xl bg-[#090B0F] border border-slate-800 space-y-3">
              <div className="text-sm font-semibold text-white">
                {editing.id ? `Edit Channel: ${editing.name}` : 'Add New Live Channel'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="Channel Name"
                  className="px-3 py-2 text-xs bg-[#11151E] border border-slate-800 rounded-lg text-white"
                />
                <select
                  value={editing.network}
                  onChange={(e) => setEditing({ ...editing, network: e.target.value })}
                  className="px-3 py-2 text-xs bg-[#11151E] border border-slate-800 rounded-lg text-white"
                >
                  <option value="jazz_tv">Jazz TV</option>
                  <option value="zong_tv">Zong TV</option>
                </select>
                <select
                  value={editing.main_category}
                  onChange={(e) => setEditing({ ...editing, main_category: e.target.value })}
                  className="px-3 py-2 text-xs bg-[#11151E] border border-slate-800 rounded-lg text-white"
                >
                  {['sports', 'news', 'drama', 'entertainment', 'islamic', 'movies', 'music', 'others'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editing.logo}
                  onChange={(e) => setEditing({ ...editing, logo: e.target.value })}
                  placeholder="Logo Image URL"
                  className="px-3 py-2 text-xs bg-[#11151E] border border-slate-800 rounded-lg text-white"
                />
                <input
                  type="text"
                  value={editing.main_link || ''}
                  onChange={(e) => setEditing({ ...editing, main_link: e.target.value })}
                  placeholder="Main .m3u8 URL"
                  className="px-3 py-2 text-xs bg-[#11151E] border border-slate-800 rounded-lg text-white sm:col-span-2"
                />
                <input
                  type="text"
                  value={editing.fast_link || ''}
                  onChange={(e) => setEditing({ ...editing, fast_link: e.target.value })}
                  placeholder="Fast Backup .m3u8 URL"
                  className="px-3 py-2 text-xs bg-[#11151E] border border-slate-800 rounded-lg text-white sm:col-span-2"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={saveChannel}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 cursor-pointer"
                >
                  Save Channel
                </button>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-xs rounded-lg border border-slate-700 text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400 sticky top-0 bg-[#0D1017]">
                <tr>
                  <th className="py-2.5 px-3">Channel</th>
                  <th className="py-2.5 px-3">Network</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Stream URL</th>
                  <th className="py-2.5 px-3">Health</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-400">Loading channels…</td></tr>
                ) : filteredChannels.length === 0 ? (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-400">No channels found.</td></tr>
                ) : (
                  filteredChannels.map((ch) => {
                    const key = `${ch.network}_${ch.id}`;
                    const probe = probeMap[key];
                    const stream = ch.main_link || ch.fast_link || ch.base_link || '';
                    return (
                      <tr key={key} className="hover:bg-slate-900/50">
                        <td className="py-2.5 px-3 font-medium text-white">{ch.name}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-400">{ch.network}</td>
                        <td className="py-2.5 px-3 capitalize text-slate-300">{ch.main_category}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-400 max-w-[220px] truncate">{stream}</td>
                        <td className="py-2.5 px-3 font-mono">
                          {probe ? (
                            <span className={probe === 'online' ? 'text-emerald-400' : probe === 'testing' ? 'text-amber-300' : 'text-rose-400'}>
                              {probe}
                            </span>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => testChannelStream(ch)}
                            className="px-2.5 py-1 rounded border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
                          >
                            Test
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(ch);
                              setFormOpen(true);
                            }}
                            className="px-2.5 py-1 rounded border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing({ ...ch, id: '', name: `${ch.name} (Backup)` });
                              setFormOpen(true);
                            }}
                            title="Clone Channel"
                            className="px-2 py-1 rounded border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 inline" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteChannel(ch)}
                            className="px-2 py-1 rounded border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: REMOTE APP & THEME CONTROL */}
      {tab === 'remote' && settings && (
        <div className="border border-slate-800 rounded-xl bg-[#0D1017] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1.5 text-xs text-slate-400">
              <span>App Name</span>
              <input
                type="text"
                value={settings.app_name}
                onChange={(e) => setSettings({ ...settings, app_name: e.target.value })}
                className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white"
              />
            </label>
            <label className="space-y-1.5 text-xs text-slate-400">
              <span>Data Sync Version</span>
              <input
                type="text"
                value={settings.version}
                onChange={(e) => setSettings({ ...settings, version: e.target.value })}
                className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white font-mono"
              />
            </label>
            <label className="space-y-1.5 text-xs text-slate-400">
              <span>Android APK Version</span>
              <input
                type="text"
                value={settings.app_version}
                onChange={(e) => setSettings({ ...settings, app_version: e.target.value })}
                className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white font-mono"
              />
            </label>
            <label className="space-y-1.5 text-xs text-slate-400">
              <span>Web &amp; PC Theme</span>
              <select
                value={settings.theme}
                onChange={(e) => setSettings({ ...settings, theme: e.target.value as RemoteSettings['theme'] })}
                className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white"
              >
                <option value="midnight">Midnight Cyan</option>
                <option value="emerald">Emerald Broadcast</option>
                <option value="crimson">Crimson Cinema</option>
                <option value="light">Clean Light</option>
              </select>
            </label>
            <label className="space-y-1.5 text-xs text-slate-400">
              <span>WhatsApp Channel URL</span>
              <input
                type="text"
                value={settings.whatsapp_url}
                onChange={(e) => setSettings({ ...settings, whatsapp_url: e.target.value })}
                className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white"
              />
            </label>
            <label className="space-y-1.5 text-xs text-slate-400">
              <span>APK Download URL</span>
              <input
                type="text"
                value={settings.apk_url}
                onChange={(e) => setSettings({ ...settings, apk_url: e.target.value })}
                className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white"
              />
            </label>
            <label className="space-y-1.5 text-xs text-slate-400">
              <span>Welcome Menu Title</span>
              <input
                type="text"
                value={settings.welcome_title || ''}
                onChange={(e) => setSettings({ ...settings, welcome_title: e.target.value })}
                className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white"
              />
            </label>
            <label className="space-y-1.5 text-xs text-slate-400">
              <span>Sponsor Banner Text (optional)</span>
              <input
                type="text"
                value={settings.sponsor_banner_text || ''}
                onChange={(e) => setSettings({ ...settings, sponsor_banner_text: e.target.value })}
                placeholder="Leave blank to hide banner"
                className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white"
              />
            </label>
            <label className="space-y-1.5 text-xs text-slate-400">
              <span>Sponsor Banner Link (optional)</span>
              <input
                type="text"
                value={settings.sponsor_banner_link || ''}
                onChange={(e) => setSettings({ ...settings, sponsor_banner_link: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-xs text-slate-400">
            <span>Live Broadcast Ticker Text</span>
            <input
              type="text"
              value={settings.ticker_text}
              onChange={(e) => setSettings({ ...settings, ticker_text: e.target.value })}
              className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white"
            />
          </label>

          <label className="block space-y-1.5 text-xs text-slate-400">
            <span>Maintenance Message</span>
            <input
              type="text"
              value={settings.maintenance_message}
              onChange={(e) => setSettings({ ...settings, maintenance_message: e.target.value })}
              className="w-full px-3 py-2 bg-[#090B0F] border border-slate-800 rounded-lg text-white"
            />
          </label>

          <div className="flex flex-wrap items-center gap-6 pt-1 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.force_update}
                onChange={(e) => setSettings({ ...settings, force_update: e.target.checked })}
                className="accent-cyan-400"
              />
              Force Mobile App Update
            </label>
            <label className="inline-flex items-center gap-2 text-rose-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.maintenance_mode}
                onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked })}
                className="accent-rose-500"
              />
              Enable Maintenance Mode
            </label>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={saveSettings}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer"
            >
              Apply Settings to Web &amp; PC Player
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: POPUPS & LIVE CHAT */}
      {tab === 'popups' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-slate-800 rounded-xl bg-[#0D1017] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Broadcast Popup Notification</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={popTarget}
                onChange={(e) => setPopTarget(e.target.value)}
                placeholder="Target (all or userid)"
                className="px-3 py-2 text-xs bg-[#090B0F] border border-slate-800 rounded-lg text-white"
              />
              <input
                type="text"
                value={popLink}
                onChange={(e) => setPopLink(e.target.value)}
                placeholder="Optional Link URL"
                className="px-3 py-2 text-xs bg-[#090B0F] border border-slate-800 rounded-lg text-white"
              />
            </div>
            <input
              type="text"
              value={popMedia}
              onChange={(e) => setPopMedia(e.target.value)}
              placeholder="Optional Image Banner URL"
              className="w-full px-3 py-2 text-xs bg-[#090B0F] border border-slate-800 rounded-lg text-white"
            />
            <textarea
              value={popMsg}
              onChange={(e) => setPopMsg(e.target.value)}
              rows={2}
              placeholder="Write popup announcement…"
              className="w-full px-3 py-2 text-xs bg-[#090B0F] border border-slate-800 rounded-lg text-white"
            />
            <button
              type="button"
              onClick={sendPopup}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 cursor-pointer"
            >
              Send Broadcast Popup
            </button>

            <div className="space-y-2 pt-2">
              {popups.map((p) => (
                <div key={p.id} className="p-2.5 rounded-lg bg-[#090B0F] border border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 truncate">
                    <span className="font-mono text-cyan-400">[{p.target}]</span> {p.msg}
                  </div>
                  <button
                    type="button"
                    onClick={() => deletePopup(p.id)}
                    className="text-rose-400 hover:text-rose-300 cursor-pointer shrink-0"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-slate-800 rounded-xl bg-[#0D1017] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">User Support Chat Inbox</h3>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {chats.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No messages yet. Send a test message from Support Chat in the Web Player above.
                </div>
              ) : (
                chats
                  .slice()
                  .reverse()
                  .map((c) => (
                    <div key={c.id} className="p-3 rounded-lg bg-[#090B0F] border border-slate-800 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          {c.username} <span className="font-mono text-slate-400">(ID: {c.userid})</span>
                        </span>
                        {!c.from_admin && (
                          <button
                            type="button"
                            onClick={() => setReplyTargetUid(c.userid)}
                            className="text-cyan-400 hover:underline cursor-pointer"
                          >
                            Reply
                          </button>
                        )}
                      </div>
                      <p className={c.from_admin ? 'text-cyan-300' : 'text-slate-300'}>{c.msg}</p>
                    </div>
                  ))
              )}
            </div>

            {replyTargetUid && (
              <div className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply to user ${replyTargetUid}…`}
                  className="flex-1 px-3 py-2 text-xs bg-[#090B0F] border border-slate-800 rounded-lg text-white"
                />
                <button
                  type="button"
                  onClick={() => sendReply(replyTargetUid)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 cursor-pointer"
                >
                  Send
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: LIVE HOSTING SYNC (markoking.free.nf) */}
      {tab === 'hosting' && (
        <div className="border border-slate-800 rounded-xl bg-[#0D1017] p-5 space-y-4">
          <div className="flex items-start gap-3">
            <Activity className="w-5 h-5 text-cyan-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-white">Sync Directly to Your Hosting (markoking.free.nf)</h3>
              <p className="mt-1 text-xs text-slate-400">
                After uploading <span className="font-mono text-slate-200">api.php</span>, <span className="font-mono text-slate-200">index.php</span>, and <span className="font-mono text-slate-200">admin.php</span> to your hosting, enter your <span className="font-mono text-slate-200">api_admin_key</span> below to push channel updates and remote app settings live to both your Website and Android APK.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="password"
              value={remoteAdminKey}
              onChange={(e) => setRemoteAdminKey(e.target.value)}
              placeholder="API Admin Key (default: markoking-admin-2026)"
              className="w-72 px-3 py-2 text-xs font-mono bg-[#090B0F] border border-slate-800 rounded-lg text-white"
            />
            <button
              type="button"
              onClick={pushSettingsToLiveSite}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer"
            >
              Push Settings to markoking.free.nf
            </button>
            <button
              type="button"
              onClick={pushChannelsToLiveSite}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-700 hover:border-cyan-400 text-slate-200 cursor-pointer"
            >
              Push Channels ({channels.length}) Live
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
