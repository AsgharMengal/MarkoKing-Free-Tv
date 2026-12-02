import { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  AlertTriangle,
  BatteryCharging,
  Bell,
  ChevronLeft,
  Circle,
  Clock,
  Lock,
  Unlock,
  Maximize2,
  MessageCircle,
  MessageSquare,
  MoreVertical,
  Pause,
  Play,
  RefreshCw,
  RotateCw,
  Search,
  Share2,
  ShieldAlert,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Square,
  Star,
  Sun,
  Tv,
  User,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';

interface ApiChannel {
  id: string;
  name: string;
  network: string;
  main_category: string;
  logo: string;
  base_link?: string;
  main_link?: string;
  fast_link?: string;
  hidden?: boolean;
}

interface ChatItem {
  id?: number;
  msg: string;
  from_admin: boolean;
  date?: string;
}

type ShellStage = 'splash' | 'live' | 'offline';
type AspectMode = 'contain' | 'cover' | 'fill';

const CATEGORIES = [
  'all',
  'recent',
  'favorites',
  'sports',
  'news',
  'drama',
  'entertainment',
  'islamic',
  'movies',
  'music',
  'others',
];

function formatWatchDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(r).padStart(2, '0')}s`;
  if (m > 0) return `${String(m).padStart(2, '0')}m ${String(r).padStart(2, '0')}s`;
  return `${String(r).padStart(2, '0')}s`;
}

const SPEEDS = [0.5, 1.0, 1.25, 1.5, 2.0];

function getOrderedChannelUrls(ch: ApiChannel | null, kbPerSec: number): { url: string; tier: string }[] {
  if (!ch) return [];
  const b = (ch.base_link || '').trim();
  const m = (ch.main_link || '').trim();
  const f = (ch.fast_link || '').trim();
  const highUrl = b && !b.endsWith('.m3u8') ? `${b}H/chunks.m3u8` : m || b;
  const normalUrl = b && !b.endsWith('.m3u8') ? `${b}M/chunks.m3u8` : m || b;
  const lowUrl = b && !b.endsWith('.m3u8') ? `${b}L/chunks.m3u8` : m || b;

  const ordered: { url: string; tier: string }[] = [];
  const seen = new Set<string>();
  const add = (url: string | undefined, tier: string) => {
    const clean = (url || '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      ordered.push({ url: clean, tier });
    }
  };

  if (kbPerSec <= 0 || kbPerSec >= 220) {
    add(highUrl, 'Full HD');
  } else if (kbPerSec >= 90) {
    add(normalUrl, 'Normal');
  } else {
    add(lowUrl, 'Low');
  }
  add(f, 'Fast');
  add(normalUrl, 'Normal');
  add(highUrl, 'Full HD');
  add(lowUrl, 'Low');
  return ordered;
}

function getChannelProbeUrls(ch: ApiChannel): string[] {
  const b = (ch.base_link || '').trim();
  const m = (ch.main_link || '').trim();
  const f = (ch.fast_link || '').trim();
  const urls: string[] = [];
  if (b && !b.endsWith('.m3u8')) {
    urls.push(`${b}H/chunks.m3u8`, `${b}M/chunks.m3u8`);
  } else if (m || b) {
    urls.push(m || b);
  }
  if (f) urls.push(f);
  return urls;
}

function formatPerSecondSpeed(bytesPerSec: number): string {
  const kb = bytesPerSec / 1024;
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(2)} MB/s`;
  }
  return `${Math.round(kb)} KB/s`;
}

export default function DevicePreview() {
  const [stage, setStage] = useState<ShellStage>('splash');
  const [channels, setChannels] = useState<ApiChannel[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('marko_sim_channels') || '[]');
    } catch {
      return [];
    }
  });
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('marko_sim_favs') || '[]');
    } catch {
      return [];
    }
  });
  const [version, setVersion] = useState('7.1');
  const [totalUsers, setTotalUsers] = useState(0);
  const [network, setNetwork] = useState<'jazz_tv' | 'zong_tv'>('jazz_tv');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [activeChannel, setActiveChannel] = useState<ApiChannel | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('marko_sim_recent') || '[]');
    } catch {
      return [];
    }
  });

  // Account IP Binding, Warning, Block Lock & Telemetry State
  const [userId, setUserId] = useState<string>(() => localStorage.getItem('marko_sim_userid') || '');
  const [username, setUsername] = useState<string>(() => localStorage.getItem('marko_sim_username') || '');
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [registerName, setRegisterName] = useState('');
  const [registerWa, setRegisterWa] = useState('');
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [watchSeconds, setWatchSeconds] = useState<number>(() =>
    parseInt(localStorage.getItem('marko_sim_watch_sec') || '0', 10)
  );
  const [channelHistory, setChannelHistory] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem('marko_sim_ch_hist') || '{}');
    } catch {
      return {};
    }
  });
  const [tickerText, setTickerText] = useState(
    'Welcome to MarkoKING Live TV! Watch Free Live Sports, News, Dramas & Islamic Channels.'
  );
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState('Your account has been restricted by Admin.');
  const [hasUnreadChat, setHasUnreadChat] = useState(false);

  // Player & Auto-rotate state
  const [isLandscape, setIsLandscape] = useState(false);
  const [hlsLevels, setHlsLevels] = useState<{ index: number; height: number; bitrate: number }[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number>(-1);
  const [autoDetectedHeight, setAutoDetectedHeight] = useState<number | null>(null);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [aspect, setAspect] = useState<AspectMode>('contain');
  const [isLocked, setIsLocked] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [boost2x, setBoost2x] = useState(false);
  const [brightness, setBrightness] = useState(85);
  const [volume, setVolume] = useState(75);
  const [netSpeedPerSec, setNetSpeedPerSec] = useState('0 KB/s');
  const [netKbPerSec, setNetKbPerSec] = useState(0);
  const [autoTierLabel, setAutoTierLabel] = useState('Full HD');
  const [channelStatuses, setChannelStatuses] = useState<
    Record<string, 'checking' | 'online' | 'offline' | 'geo_blocked'>
  >({});
  const [showThreeDotMenu, setShowThreeDotMenu] = useState(false);
  const [simToast, setSimToast] = useState<string | null>(null);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [hudOverlay, setHudOverlay] = useState<{ type: 'brightness' | 'volume' | 'seek'; text: string; pct: number } | null>(null);
  const [loadingPercent, setLoadingPercent] = useState<number | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatItem[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [streamStatus, setStreamStatus] = useState<'idle' | 'loading' | 'ready' | 'blocked'>('idle');
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [pendingChannel, setPendingChannel] = useState<ApiChannel | null>(null);
  const [pendingPercent, setPendingPercent] = useState<number>(0);
  const [autoUpdateModal, setAutoUpdateModal] = useState<{ version: string; message: string; url?: string } | null>(null);

  const videoRefA = useRef<HTMLVideoElement | null>(null);
  const videoRefB = useRef<HTMLVideoElement | null>(null);
  const hlsRefA = useRef<Hls | null>(null);
  const hlsRefB = useRef<Hls | null>(null);
  const activeSlotRef = useRef<0 | 1>(0);
  const lastChannelsSigRef = useRef<string>('');
  const lastVersionRef = useRef<string>('7.1');
  const pendingTimerRef = useRef<number | null>(null);
  const bytesThisSecondRef = useRef(0);
  const lastEstimatedBpsRef = useRef(0);
  const verifiedOnlineAtRef = useRef<Record<string, number>>({});
  const pendingWatchDeltaRef = useRef(0);
  const latestAdminChatIdRef = useRef<number>(
    parseInt(localStorage.getItem('marko_sim_seen_chat_id') || '0', 10)
  );

  const getSlotVideo = (slot: 0 | 1) => (slot === 0 ? videoRefA.current : videoRefB.current);
  const getSlotHls = (slot: 0 | 1) => (slot === 0 ? hlsRefA.current : hlsRefB.current);
  const setSlotHls = (slot: 0 | 1, hls: Hls | null) => {
    if (slot === 0) hlsRefA.current = hls;
    else hlsRefB.current = hls;
  };

  const showToast = (msg: string) => {
    setSimToast(msg);
    window.setTimeout(() => setSimToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const probeInBrowserCors = async (urls: string[]): Promise<'online' | 'offline' | 'cors_err'> => {
    let saw403Or404 = false;
    for (const url of urls) {
      if (!url) continue;
      try {
        const res = await fetch(url, { mode: 'cors', signal: AbortSignal.timeout(2200) });
        if (res.ok) {
          const text = (await res.text()).slice(0, 200);
          if (text.includes('#EXTM3U') || res.headers.get('content-type')?.includes('mpegurl')) {
            return 'online';
          }
          return 'online';
        }
        saw403Or404 = true;
      } catch {
        // Might be CORS or network error
      }
    }
    return saw403Or404 ? 'offline' : 'cors_err';
  };

  const checkChannelsHealth = async (list: ApiChannel[]) => {
    if (list.length === 0) return;
    const prioritized = [...list].sort((a, b) => (a.network === network ? 0 : 1) - (b.network === network ? 0 : 1));
    setChannelStatuses((prev) => {
      const next = { ...prev };
      let changed = false;
      prioritized.forEach((ch) => {
        const key = `${ch.network}_${ch.id}`;
        if (!next[key]) {
          next[key] = 'checking';
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    const chunkSize = 10;
    for (let i = 0; i < prioritized.length; i += chunkSize) {
      const batch = prioritized.slice(i, i + chunkSize);
      const fallbackNeeded: { key: string; urls: string[] }[] = [];

      const directResults = await Promise.all(
        batch.map(async (ch) => {
          const key = `${ch.network}_${ch.id}`;
          const urls = getChannelProbeUrls(ch);
          const direct = await probeInBrowserCors(urls);
          return { key, urls, direct };
        })
      );

      const immediateUpdates: Record<string, 'online' | 'offline'> = {};
      const now = Date.now();
      for (const item of directResults) {
        if (item.direct === 'online') {
          verifiedOnlineAtRef.current[item.key] = now;
          immediateUpdates[item.key] = 'online';
        } else if (item.direct === 'offline') {
          const recentlyLive = now - (verifiedOnlineAtRef.current[item.key] || 0) < 300_000;
          immediateUpdates[item.key] = recentlyLive ? 'online' : 'offline';
        } else {
          fallbackNeeded.push({ key: item.key, urls: item.urls });
        }
      }
      if (Object.keys(immediateUpdates).length > 0) {
        setChannelStatuses((prev) => ({ ...prev, ...immediateUpdates }));
      }

      if (fallbackNeeded.length > 0) {
        try {
          const res = await fetch('/api/marko-tv/check-channels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ channels: fallbackNeeded }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.statuses) {
              const merged: Record<string, 'online' | 'offline' | 'geo_blocked'> = {};
              const ts = Date.now();
              for (const [k, v] of Object.entries(data.statuses as Record<string, 'online' | 'offline' | 'geo_blocked'>)) {
                if (v === 'online') {
                  verifiedOnlineAtRef.current[k] = ts;
                  merged[k] = 'online';
                } else if (v === 'offline' && ts - (verifiedOnlineAtRef.current[k] || 0) < 300_000) {
                  merged[k] = 'online';
                } else {
                  merged[k] = v;
                }
              }
              setChannelStatuses((prev) => ({ ...prev, ...merged }));
            }
          }
        } catch {
          // Ignore probe batch failure
        }
      }
    }
  };

  const syncChannelsFromWebsite = async (withToast = false, isAutoPoll = false) => {
    setSyncing(true);
    try {
      const start = performance.now();
      const res = await fetch('/api/marko-tv/bootstrap', { cache: 'no-store' });
      if (!res.ok) throw new Error('Sync error');
      const data = await res.json();
      const elapsedSec = Math.max(0.05, (performance.now() - start) / 1000);
      const approxBytes = JSON.stringify(data).length;
      bytesThisSecondRef.current += approxBytes;
      lastEstimatedBpsRef.current = Math.round((approxBytes * 8) / elapsedSec);

      if (Array.isArray(data.channels) && data.channels.length > 0) {
        const freshList = data.channels as ApiChannel[];
        const newSig = freshList
          .map(
            (c) =>
              `${c.network}:${c.id}:${c.name}:${c.main_category}:${c.logo}:${c.base_link || ''}:${c.main_link || ''}:${c.fast_link || ''}`
          )
          .join('||');
        const changed = newSig !== lastChannelsSigRef.current;
        const hadPrior = lastChannelsSigRef.current.length > 0;
        const prevMap = new Map(channels.map((c) => [`${c.network}_${c.id}`, c]));
        const addedCount = freshList.filter((c) => !prevMap.has(`${c.network}_${c.id}`)).length;

        if (changed || channels.length === 0) {
          lastChannelsSigRef.current = newSig;
          setChannels(freshList);
          localStorage.setItem('marko_sim_channels', JSON.stringify(freshList));
          checkChannelsHealth(freshList);

          // If active live channel link updated in API, switch seamlessly in background
          if (activeChannel) {
            const updatedCur = freshList.find(
              (c) => `${c.network}_${c.id}` === `${activeChannel.network}_${activeChannel.id}`
            );
            if (
              updatedCur &&
              (updatedCur.base_link !== activeChannel.base_link ||
                updatedCur.main_link !== activeChannel.main_link ||
                updatedCur.fast_link !== activeChannel.fast_link)
            ) {
              requestChannelSwitch(updatedCur, true);
            }
          }

          if (hadPrior) {
            showToast(
              addedCount > 0
                ? `Auto-updated: +${addedCount} new channels synced!`
                : `Channels auto-updated (${freshList.length} live)`
            );
          } else if (withToast) {
            showToast(`Loaded ${freshList.length} channels & checking status…`);
          }
        } else if (withToast) {
          checkChannelsHealth(freshList);
          showToast(`All ${freshList.length} channels are up to date`);
        }
      }

      if (data.version && data.version !== lastVersionRef.current) {
        const hadVersion = lastVersionRef.current && isAutoPoll;
        lastVersionRef.current = data.version;
        setVersion(data.version);
        if (hadVersion) {
          showToast(`App data auto-updated to v${data.version}`);
        }
      } else if (data.version) {
        lastVersionRef.current = data.version;
        setVersion(data.version);
      }

      if (data.tickerText) setTickerText(data.tickerText);
      const vInfo = data.versionInfo as
        | { app_version?: string; apk_url?: string; update_url?: string; download_url?: string; message?: string }
        | undefined;
      const dlUrl = vInfo?.apk_url || vInfo?.update_url || vInfo?.download_url;
      if (vInfo?.app_version && vInfo.app_version !== '3.0.0') {
        setAutoUpdateModal({
          version: vInfo.app_version,
          message: vInfo.message || 'New MarkoKING Live Tv update available from markoking.free.nf',
          url: dlUrl,
        });
      }

      if (data.totalUsers) setTotalUsers(data.totalUsers);
    } catch {
      if (withToast) showToast('Could not reload channels');
    } finally {
      setSyncing(false);
    }
  };

  const checkIpAccountStatus = async (showRestoredToast = false) => {
    try {
      const res = await fetch('/api/marko-tv/ip-status?device=Android+Mobile', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      if (data.ticker_text) setTickerText(data.ticker_text);
      if (data.blocked) {
        setIsBlocked(true);
        setBlockReason(data.block_reason || 'Your access has been restricted by Admin.');
        return data;
      }
      if (data.has_account && data.existing_user?.id) {
        const ex = data.existing_user;
        const idStr = String(ex.id);
        setUserId(idStr);
        setUsername(ex.name || 'Member');
        localStorage.setItem('marko_sim_userid', idStr);
        localStorage.setItem('marko_sim_username', ex.name || 'Member');
        if (typeof ex.watch_seconds === 'number' && ex.watch_seconds > watchSeconds) {
          setWatchSeconds(ex.watch_seconds);
          localStorage.setItem('marko_sim_watch_sec', String(ex.watch_seconds));
        }
        if (ex.channel_history && !Array.isArray(ex.channel_history)) {
          setChannelHistory(ex.channel_history);
          localStorage.setItem('marko_sim_ch_hist', JSON.stringify(ex.channel_history));
        }
        if (ex.warning_msg && !ex.warning_acked) {
          setWarningMsg(ex.warning_msg);
        }
        if (ex.latest_admin_chat_id && ex.latest_admin_chat_id > latestAdminChatIdRef.current) {
          setHasUnreadChat(true);
        }
        if (showRestoredToast) {
          showToast(`Welcome back, ${ex.name}! (#${idStr})`);
        }
      } else if (!localStorage.getItem('marko_sim_username')) {
        setShowRegisterModal(true);
      }
      return data;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStage('live');
      if (localStorage.getItem('marko_sim_username')) {
        setShowWelcome(true);
      }
    }, 850);
    if (channels.length > 0) {
      lastChannelsSigRef.current = channels
        .map(
          (c) =>
            `${c.network}:${c.id}:${c.name}:${c.main_category}:${c.logo}:${c.base_link || ''}:${c.main_link || ''}:${c.fast_link || ''}`
        )
        .join('||');
      checkChannelsHealth(channels);
    }
    syncChannelsFromWebsite(false, false);
    checkIpAccountStatus(false);

    // Real-time background API auto-sync every 25 seconds
    const pollId = window.setInterval(() => {
      syncChannelsFromWebsite(false, true);
    }, 25_000);

    return () => {
      window.clearTimeout(timer);
      window.clearInterval(pollId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 1-second Watch Time ticker + 15-second heartbeat telemetry
  useEffect(() => {
    const watchTimer = window.setInterval(() => {
      if (!isBlocked && isPlaying && activeChannel) {
        pendingWatchDeltaRef.current += 1;
        setWatchSeconds((prev) => {
          const next = prev + 1;
          if (next % 5 === 0) localStorage.setItem('marko_sim_watch_sec', String(next));
          return next;
        });
        setChannelHistory((prev) => {
          const next = { ...prev, [activeChannel.name]: (prev[activeChannel.name] || 0) + 1 };
          localStorage.setItem('marko_sim_ch_hist', JSON.stringify(next));
          return next;
        });
      }
    }, 1000);

    const hbTimer = window.setInterval(async () => {
      if (!userId || stage === 'offline') return;
      const delta = pendingWatchDeltaRef.current;
      pendingWatchDeltaRef.current = 0;
      try {
        const res = await fetch('/api/marko-tv/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userid: userId,
            channel_id: activeChannel?.id || '',
            channel_name: activeChannel?.name || 'Idle',
            watch_seconds: delta,
            network,
            device: 'Android Mobile',
            favorites,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.blocked) {
            setIsBlocked(true);
            setBlockReason(data.block_reason || 'Blocked by Admin.');
          }
          if (data.warning_msg && !data.warning_acked) setWarningMsg(data.warning_msg);
          if (data.ticker_text) setTickerText(data.ticker_text);
          if (data.latest_admin_chat_id && data.latest_admin_chat_id > latestAdminChatIdRef.current) {
            setHasUnreadChat(true);
          }
        }
      } catch {
        pendingWatchDeltaRef.current += delta;
      }
    }, 15_000);

    return () => {
      window.clearInterval(watchTimer);
      window.clearInterval(hbTimer);
    };
  }, [isBlocked, isPlaying, activeChannel, userId, stage, network, favorites]);

  // Per-second KB/s & MB/s real-time network speed sampler + Smart Auto ABR adjustment
  useEffect(() => {
    const id = window.setInterval(() => {
      if (stage === 'offline') {
        bytesThisSecondRef.current = 0;
        setNetKbPerSec(0);
        setNetSpeedPerSec('Offline · 0 KB/s');
        setAutoTierLabel('Offline');
        return;
      }
      let bytes = bytesThisSecondRef.current;
      bytesThisSecondRef.current = 0;
      if (bytes <= 0 && lastEstimatedBpsRef.current > 0 && isPlaying) {
        bytes = Math.round(lastEstimatedBpsRef.current / 8);
      }
      const kb = bytes / 1024;
      setNetKbPerSec(kb);
      setNetSpeedPerSec(formatPerSecondSpeed(bytes));

      const activeHls = getSlotHls(activeSlotRef.current);
      if (selectedLevel === -1) {
        const tier = kb <= 0 || kb >= 220 ? 'Full HD' : kb >= 90 ? 'Normal' : 'Low';
        setAutoTierLabel(tier);
        if (activeHls && activeHls.levels.length > 1) {
          const levels = activeHls.levels;
          const capIdx =
            kb <= 0 || kb >= 220
              ? levels.length - 1
              : kb >= 90
              ? Math.max(0, Math.floor(levels.length / 2))
              : 0;
          activeHls.autoLevelCapping = capIdx;
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, isPlaying, selectedLevel]);

  const filteredChannels = useMemo(() => {
    const base = channels
      .filter((ch) => !ch.hidden && ch.network === network)
      .filter((ch) => {
        if (category === 'all') return true;
        if (category === 'recent') return recentIds.includes(ch.id);
        if (category === 'favorites') return favorites.includes(ch.id);
        return ch.main_category?.toLowerCase() === category;
      })
      .filter((ch) => !search.trim() || ch.name.toLowerCase().includes(search.toLowerCase()));

    if (category === 'recent') {
      return [...base].sort((a, b) => recentIds.indexOf(a.id) - recentIds.indexOf(b.id));
    }
    return base.sort((a, b) => (favorites.includes(a.id) ? 0 : 1) - (favorites.includes(b.id) ? 0 : 1));
  }, [channels, network, category, search, favorites, recentIds]);

  const destroySlot = (slot: 0 | 1) => {
    const h = getSlotHls(slot);
    if (h) {
      h.destroy();
      setSlotHls(slot, null);
    }
    const v = getSlotVideo(slot);
    if (v) {
      v.pause();
      v.removeAttribute('src');
      v.load();
    }
  };

  const loadChannelDirect = (ch: ApiChannel) => {
    const slot = activeSlotRef.current;
    const video = getSlotVideo(slot);
    if (!video) return;

    if (pendingTimerRef.current) {
      window.clearInterval(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setPendingChannel(null);
    destroySlot((1 - slot) as 0 | 1);

    const queue = getOrderedChannelUrls(ch, netKbPerSec);
    if (queue.length === 0) return;

    let queueIdx = 0;
    const activeKey = `${ch.network}_${ch.id}`;
    setActiveChannel(ch);
    setIsPlaying(false);
    setStreamStatus('loading');
    setLoadingPercent(stage === 'offline' ? 0 : 12);
    setHlsLevels([]);
    setSelectedLevel(-1);
    setAutoDetectedHeight(null);

    const tick = window.setInterval(() => {
      setLoadingPercent((p) => {
        if (p === null) return null;
        if (stage === 'offline') return 0;
        return Math.min(94, p + 12);
      });
    }, 140);

    const tryCandidate = (idx: number) => {
      destroySlot(slot);
      const { url: streamUrl, tier } = queue[idx];
      setAutoTierLabel(tier);

      if (Hls.isSupported() && streamUrl.includes('.m3u8')) {
        const hls = new Hls({ enableWorker: true, startLevel: -1, liveSyncDurationCount: 2 });
        setSlotHls(slot, hls);
        hls.loadSource(streamUrl);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
          window.clearInterval(tick);
          const mapped = data.levels
            .map((lvl, index) => ({ index, height: lvl.height || 0, bitrate: lvl.bitrate || 0 }))
            .filter((l) => l.height > 0);
          setHlsLevels(mapped);
          verifiedOnlineAtRef.current[activeKey] = Date.now();
          setChannelStatuses((prev) => ({ ...prev, [activeKey]: 'online' }));
          setStreamStatus('ready');
          video.volume = isMuted ? 0 : volume / 100;
          video.playbackRate = boost2x ? 2.0 : speed;
          video
            .play()
            .then(() => {
              setIsPlaying(true);
              setLoadingPercent(100);
              window.setTimeout(() => setLoadingPercent(null), 160);
            })
            .catch(() => {
              setIsPlaying(false);
              setLoadingPercent(null);
            });
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_evt, data) => {
          const lvl = hls.levels[data.level];
          if (lvl?.height) setAutoDetectedHeight(lvl.height);
          if (lvl?.bitrate) lastEstimatedBpsRef.current = lvl.bitrate;
        });

        hls.on(Hls.Events.FRAG_LOADED, (_evt, data) => {
          const loaded = data?.frag?.stats?.total || 0;
          if (loaded > 0) {
            bytesThisSecondRef.current += loaded;
          }
        });

        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (data.fatal) {
            if (queueIdx + 1 < queue.length) {
              queueIdx += 1;
              tryCandidate(queueIdx);
              return;
            }
            window.clearInterval(tick);
            setLoadingPercent(null);
            setIsPlaying(false);
            setStreamStatus('blocked');
            if (data.response?.code === 403) {
              setChannelStatuses((prev) => ({ ...prev, [activeKey]: 'geo_blocked' }));
            }
          }
        });
      } else {
        video.src = streamUrl;
        video
          .play()
          .then(() => {
            window.clearInterval(tick);
            verifiedOnlineAtRef.current[activeKey] = Date.now();
            setChannelStatuses((prev) => ({ ...prev, [activeKey]: 'online' }));
            setLoadingPercent(null);
            setStreamStatus('ready');
            setIsPlaying(true);
          })
          .catch(() => {
            if (queueIdx + 1 < queue.length) {
              queueIdx += 1;
              tryCandidate(queueIdx);
              return;
            }
            window.clearInterval(tick);
            setLoadingPercent(null);
            setIsPlaying(false);
            setStreamStatus('blocked');
          });
      }
    };

    tryCandidate(0);
  };

  /**
   * Seamless Dual-Player Pre-Buffering:
   * When a channel is already playing live, keep it playing uninterrupted while
   * preparing the newly selected channel in standby; switch live only once ready!
   */
  const recordRecent = (chId: string) => {
    setRecentIds((prev) => {
      const next = [chId, ...prev.filter((id) => id !== chId)].slice(0, 20);
      localStorage.setItem('marko_sim_recent', JSON.stringify(next));
      return next;
    });
  };

  const requestChannelSwitch = (ch: ApiChannel, forceReload = false) => {
    if (isBlocked) return;
    recordRecent(ch.id);
    if (!forceReload && activeChannel?.id === ch.id && activeChannel?.network === ch.network && isPlaying) {
      return;
    }

    const oldSlot = activeSlotRef.current;
    const oldVideo = getSlotVideo(oldSlot);
    const hasLiveNow = Boolean(activeChannel && isPlaying && oldVideo && !oldVideo.paused);

    if (!hasLiveNow) {
      loadChannelDirect(ch);
      return;
    }

    const queue = getOrderedChannelUrls(ch, netKbPerSec);
    if (queue.length === 0) return;

    const standbySlot = (1 - oldSlot) as 0 | 1;
    const standbyVideo = getSlotVideo(standbySlot);
    if (!standbyVideo) {
      loadChannelDirect(ch);
      return;
    }

    if (pendingTimerRef.current) {
      window.clearInterval(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }

    setPendingChannel(ch);
    setPendingPercent(14);
    pendingTimerRef.current = window.setInterval(() => {
      setPendingPercent((p) => Math.min(95, p + 12));
    }, 150);

    const standbyKey = `${ch.network}_${ch.id}`;
    let queueIdx = 0;

    const promoteToLive = (levels: { index: number; height: number; bitrate: number }[], tier: string) => {
      if (pendingTimerRef.current) {
        window.clearInterval(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      standbyVideo.muted = false;
      standbyVideo.volume = isMuted ? 0 : volume / 100;
      standbyVideo.playbackRate = boost2x ? 2.0 : speed;
      activeSlotRef.current = standbySlot;
      setActiveSlot(standbySlot);
      setActiveChannel(ch);
      setAutoTierLabel(tier);
      setHlsLevels(levels);
      setSelectedLevel(-1);
      setAutoDetectedHeight(null);
      setPendingChannel(null);
      setStreamStatus('ready');
      setIsPlaying(true);
      verifiedOnlineAtRef.current[standbyKey] = Date.now();
      setChannelStatuses((prev) => ({ ...prev, [standbyKey]: 'online' }));
      destroySlot(oldSlot);
    };

    const tryStandbyCandidate = (idx: number) => {
      destroySlot(standbySlot);
      const { url: streamUrl, tier } = queue[idx];

      if (Hls.isSupported() && streamUrl.includes('.m3u8')) {
        const hls = new Hls({ enableWorker: true, startLevel: -1, liveSyncDurationCount: 2 });
        setSlotHls(standbySlot, hls);
        standbyVideo.muted = true;
        hls.loadSource(streamUrl);
        hls.attachMedia(standbyVideo);

        let mappedLevels: { index: number; height: number; bitrate: number }[] = [];

        hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
          mappedLevels = data.levels
            .map((lvl, index) => ({ index, height: lvl.height || 0, bitrate: lvl.bitrate || 0 }))
            .filter((l) => l.height > 0);
          standbyVideo
            .play()
            .then(() => {
              promoteToLive(mappedLevels, tier);
            })
            .catch(() => {
              promoteToLive(mappedLevels, tier);
            });
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_evt, data) => {
          if (activeSlotRef.current !== standbySlot) return;
          const lvl = hls.levels[data.level];
          if (lvl?.height) setAutoDetectedHeight(lvl.height);
          if (lvl?.bitrate) lastEstimatedBpsRef.current = lvl.bitrate;
        });

        hls.on(Hls.Events.FRAG_LOADED, (_evt, data) => {
          const loaded = data?.frag?.stats?.total || 0;
          if (loaded > 0) bytesThisSecondRef.current += loaded;
        });

        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (data.fatal) {
            if (queueIdx + 1 < queue.length) {
              queueIdx += 1;
              tryStandbyCandidate(queueIdx);
              return;
            }
            if (pendingTimerRef.current) {
              window.clearInterval(pendingTimerRef.current);
              pendingTimerRef.current = null;
            }
            destroySlot(standbySlot);
            setPendingChannel(null);
            if (data.response?.code === 403) {
              setChannelStatuses((prev) => ({ ...prev, [standbyKey]: 'geo_blocked' }));
            }
            showToast(`${ch.name} unavailable — keeping ${activeChannel?.name} live`);
          }
        });
      } else {
        standbyVideo.muted = true;
        standbyVideo.src = streamUrl;
        standbyVideo
          .play()
          .then(() => promoteToLive([], tier))
          .catch(() => {
            if (queueIdx + 1 < queue.length) {
              queueIdx += 1;
              tryStandbyCandidate(queueIdx);
              return;
            }
            if (pendingTimerRef.current) {
              window.clearInterval(pendingTimerRef.current);
              pendingTimerRef.current = null;
            }
            destroySlot(standbySlot);
            setPendingChannel(null);
            showToast(`${ch.name} unavailable — keeping ${activeChannel?.name} live`);
          });
      }
    };

    tryStandbyCandidate(0);
  };

  useEffect(() => {
    if (!activeChannel && filteredChannels.length > 0 && stage === 'live') {
      loadChannelDirect(filteredChannels[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredChannels, stage]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current) window.clearInterval(pendingTimerRef.current);
      destroySlot(0);
      destroySlot(1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const activeVideo = getSlotVideo(activeSlotRef.current);
    if (activeVideo) {
      activeVideo.volume = isMuted ? 0 : volume / 100;
      activeVideo.playbackRate = boost2x ? 2.0 : speed;
    }
  }, [volume, isMuted, speed, boost2x, activeSlot]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('marko_sim_favs', JSON.stringify(next));
      return next;
    });
  };

  const handleSelectQuality = (levelIndex: number) => {
    setSelectedLevel(levelIndex);
    setShowQualityMenu(false);
    const activeHls = getSlotHls(activeSlotRef.current);
    if (activeHls) {
      activeHls.currentLevel = levelIndex;
    }
  };

  const handleZapChannel = (delta: number) => {
    if (isLocked || filteredChannels.length === 0) return;
    const idx = filteredChannels.findIndex(
      (c) => c.id === activeChannel?.id && c.network === activeChannel?.network
    );
    const nextIdx = idx === -1 ? 0 : (idx + delta + filteredChannels.length) % filteredChannels.length;
    requestChannelSwitch(filteredChannels[nextIdx]);
  };

  const handleTriggerLoaderDemo = () => {
    setLoadingPercent(stage === 'offline' ? 0 : 8);
    if (stage === 'offline') return;
    let pct = 8;
    const id = window.setInterval(() => {
      pct += 14;
      if (pct >= 100) {
        setLoadingPercent(100);
        window.clearInterval(id);
        window.setTimeout(() => setLoadingPercent(null), 220);
      } else {
        setLoadingPercent(pct);
      }
    }, 120);
  };

  const handleTogglePlay = () => {
    const video = getSlotVideo(activeSlotRef.current);
    if (!video || isLocked) return;
    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleSeekOffset = (sec: number) => {
    if (isLocked) return;
    const video = getSlotVideo(activeSlotRef.current);
    if (video) {
      video.currentTime = Math.max(0, video.currentTime + sec);
    }
    setHudOverlay({ type: 'seek', text: sec > 0 ? `+${sec}s` : `${sec}s`, pct: sec > 0 ? 75 : 30 });
    window.setTimeout(() => setHudOverlay(null), 700);
  };

  const handleOpenChat = async (prefill = '') => {
    if (prefill) setChatInput(prefill);
    setShowChatModal(true);
    const uid = userId || '123456';
    try {
      const res = await fetch(`/api/marko-tv/chat?userid=${encodeURIComponent(uid)}`);
      const data = await res.json();
      const list = (data.chats || []) as ChatItem[];
      setChatHistory(list);
      const maxId = list.reduce((m, c) => (c.from_admin && c.id && c.id > m ? c.id : m), 0);
      if (maxId > 0) {
        latestAdminChatIdRef.current = maxId;
        localStorage.setItem('marko_sim_seen_chat_id', String(maxId));
        setHasUnreadChat(false);
      }
    } catch {
      setChatHistory([]);
    }
  };

  const handleSendChat = async () => {
    if (!chatInput.trim()) return;
    const msg = chatInput.trim();
    const uid = userId || '123456';
    const uname = username || 'AndroidPreview';
    setChatInput('');
    setChatHistory((prev) => [...prev, { msg, from_admin: false }]);
    try {
      await fetch('/api/marko-tv/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: uname, userid: uid, msg }),
      });
    } catch {
      // Ignore preview network failure
    }
  };

  const handleSaveAccount = async () => {
    const cleanName = registerName.trim();
    if (cleanName.length < 3) {
      showToast('Enter at least 3 characters');
      return;
    }
    const genId = String(Math.floor(100000 + Math.random() * 900000));
    try {
      const res = await fetch('/api/marko-tv/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanName,
          userid: genId,
          wa: registerWa.trim(),
          device: 'Android Mobile',
          network,
        }),
      });
      const data = await res.json();
      const finalId = String(data.userid || genId);
      const finalName = data.username || cleanName;
      setUserId(finalId);
      setUsername(finalName);
      localStorage.setItem('marko_sim_userid', finalId);
      localStorage.setItem('marko_sim_username', finalName);
      if (data.blocked) {
        setIsBlocked(true);
        setBlockReason(data.block_reason || 'Account blocked by Admin.');
      }
      if (data.warning_msg && !data.warning_acked) setWarningMsg(data.warning_msg);
      if (data.total_users) setTotalUsers(data.total_users);
      showToast(data.existing_account ? `Restored #${finalId} (${finalName})` : `Welcome, ${finalName}!`);
    } catch {
      setUserId(genId);
      setUsername(cleanName);
      localStorage.setItem('marko_sim_userid', genId);
      localStorage.setItem('marko_sim_username', cleanName);
    }
    setShowRegisterModal(false);
    setShowWelcome(true);
  };

  const handleAckWarning = async () => {
    setWarningMsg(null);
    if (!userId) return;
    try {
      await fetch('/api/marko-tv/ack-warning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userid: userId }),
      });
    } catch {
      // Ignore
    }
  };

  const cycleAspect = () => {
    if (isLocked) return;
    setAspect((prev) => (prev === 'contain' ? 'cover' : prev === 'cover' ? 'fill' : 'contain'));
  };

  const cycleSpeed = () => {
    if (isLocked) return;
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
  };

  const cycleSleepTimer = () => {
    if (isLocked) return;
    const opts = [0, 15, 30, 60];
    setSleepMinutes((cur) => opts[(opts.indexOf(cur) + 1) % opts.length]);
  };

  const qualityLabel =
    selectedLevel === -1
      ? autoDetectedHeight
        ? `Auto · ${autoDetectedHeight}p`
        : `Auto · ${autoTierLabel}`
      : `${hlsLevels.find((l) => l.index === selectedLevel)?.height || ''}p`;

  const speedColorClasses =
    stage === 'offline'
      ? 'from-rose-950/90 to-red-900/90 border-rose-400/70 text-rose-300'
      : netKbPerSec >= 220
      ? 'from-emerald-950/90 to-cyan-950/90 border-emerald-400/70 text-emerald-300'
      : netKbPerSec >= 90
      ? 'from-cyan-950/90 to-slate-900/90 border-cyan-400/70 text-cyan-300'
      : 'from-amber-950/90 to-slate-900/90 border-amber-400/70 text-amber-300';

  const objectFitClass =
    aspect === 'contain' ? 'object-contain' : aspect === 'cover' ? 'object-cover' : 'object-fill';

  return (
    <section id="preview" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-6">
        <div className="space-y-3">
          <p className="text-xs font-medium text-cyan-400 tracking-wide">
            Auto-Rotate · Pro Media3 1.5.1 · Smart Network Auto HD
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white [text-wrap:balance]">
            MarkoKING Live Tv &amp; MX Pro App
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Powered by dual hardware-accelerated Media3 ExoPlayer 1.5.1 slots: keeps the current channel playing live until the next channel is ready, auto-syncs new channels &amp; updates from the website API, and shows live Online/Offline badges with an animated MarkoKING Live TV bubbles backdrop.
          </p>
        </div>

        <div className="border border-slate-800 rounded-xl bg-[#0E1219] divide-y divide-slate-800/80">
          <div className="p-4 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-400">Auto-Rotate &amp; Orientation</span>
            <span className="text-xs font-mono text-slate-100">fullSensor · Auto Landscape Fullscreen</span>
          </div>
          <div className="p-4 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-400">Pro Player Engine</span>
            <span className="text-xs font-mono text-cyan-300">Media3 1.5.1 · 250ms Start · {qualityLabel}</span>
          </div>
          <div className="p-4 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-400">Live Website Sync</span>
            <span className="text-xs font-mono text-slate-100 tabular-nums">
              {channels.length} Channels · Data v{version} · {totalUsers} Users
            </span>
          </div>
          <div className="p-4 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-400">Smart Auto Quality</span>
            <span className="text-xs font-mono text-emerald-300 tabular-nums">
              {stage === 'offline' ? 'Offline' : `Auto → ${autoTierLabel} (${netSpeedPerSec})`}
            </span>
          </div>
        </div>

        {/* Interactive MX Player & App Controls */}
        <div className="border border-slate-800 rounded-xl bg-[#0E1219] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-200">Interactive Pro Feature Controls</span>
            <span className="text-[11px] font-mono text-slate-400">
              {isLandscape ? 'Landscape' : 'Portrait'} · {speed}x
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1"><Sun className="w-3.5 h-3.5 text-cyan-400" /> Left Brightness</span>
                <span className="font-mono tabular-nums text-slate-200">{brightness}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={brightness}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setBrightness(val);
                  setHudOverlay({ type: 'brightness', text: `${val}%`, pct: val });
                  window.setTimeout(() => setHudOverlay(null), 900);
                }}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </label>

            <label className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1"><Volume2 className="w-3.5 h-3.5 text-cyan-400" /> Right Volume</span>
                <span className="font-mono tabular-nums text-slate-200">{volume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVolume(val);
                  setHudOverlay({ type: 'volume', text: `${val}%`, pct: val });
                  window.setTimeout(() => setHudOverlay(null), 900);
                }}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIsLandscape((l) => !l)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-cyan-400/15 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-400/25 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              {isLandscape ? 'Rotate to Portrait' : 'Auto-Rotate Landscape'}
            </button>
            <button
              type="button"
              onClick={handleTriggerLoaderDemo}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
            >
              Test Loader &amp; Net Check
            </button>
            <button
              type="button"
              onClick={() => setShowAccountModal(true)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
            >
              My Account &amp; Watch Time
            </button>
            <button
              type="button"
              onClick={() =>
                setWarningMsg((cur) =>
                  cur ? null : 'Admin Warning: Please follow MarkoKING Live TV rules.'
                )
              }
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              {warningMsg ? 'Clear Warning' : 'Test Warning Banner'}
            </button>
            <button
              type="button"
              onClick={() => setIsBlocked((b) => !b)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              {isBlocked ? 'Unblock Account' : 'Test Ban / Block Lock'}
            </button>
            <button
              type="button"
              onClick={() => setStage((s) => (s === 'offline' ? 'live' : 'offline'))}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
            >
              {stage === 'offline' ? 'Go Online' : 'Test Offline Check'}
            </button>
          </div>
        </div>
      </div>

      {/* Live Native App Phone Frame (Auto-rotates between Portrait & Landscape!) */}
      <div className="lg:col-span-7 flex justify-center lg:justify-end">
        <div
          className={`${
            isLandscape ? 'w-full max-w-[660px] h-[380px]' : 'w-[376px] h-[748px]'
          } rounded-[38px] border-[6px] border-slate-800 bg-black shadow-2xl shadow-black/80 flex flex-col overflow-hidden relative transition-all duration-300`}
        >
          {/* Android Status Bar (Hidden in Landscape Fullscreen) */}
          {!isLandscape && (
            <div className="h-7 bg-[#0D1017] px-5 flex items-center justify-between text-[11px] font-medium text-white shrink-0 select-none">
              <span className="font-mono tabular-nums">9:41</span>
              <div className="w-16 h-3.5 bg-black rounded-full border border-slate-800" />
              <div className="flex items-center gap-1.5">
                {stage === 'offline' ? (
                  <WifiOff className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Wifi className="w-3.5 h-3.5 text-cyan-300" />
                )}
                <BatteryCharging className="w-3.5 h-3.5" />
              </div>
            </div>
          )}

          {/* Native Top App Bar (Hidden in Landscape Fullscreen — Clean Without Duplicate Speed) */}
          {!isLandscape && (
            <div className="h-12 bg-[#11151E] px-3 flex items-center justify-between gap-2 border-b border-slate-800/80 shrink-0 relative z-30">
              <div className="flex items-center gap-2 min-w-0">
                <img src="/marko-icon-192.png" alt="MarkoKING Live Tv" className="w-7 h-7 rounded-lg object-cover shrink-0" />
                <span className="text-sm font-semibold text-white truncate">MarkoKING Live Tv</span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(true)}
                  title="Watch Time"
                  className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 cursor-pointer tabular-nums"
                >
                  {formatWatchDuration(watchSeconds)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNetwork((n) => (n === 'jazz_tv' ? 'zong_tv' : 'jazz_tv'));
                    setCategory('all');
                    setActiveChannel(null);
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg border border-cyan-400/70 text-cyan-300 hover:bg-cyan-400/10 cursor-pointer"
                >
                  {network === 'jazz_tv' ? 'Jazz TV' : 'Zong TV'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowWelcome(true)}
                  title="Welcome & Notifications"
                  className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowThreeDotMenu((v) => !v)}
                    title="More Options"
                    className="p-1.5 text-white hover:text-cyan-300 cursor-pointer relative"
                  >
                    <MoreVertical className="w-4 h-4" />
                    {hasUnreadChat && (
                      <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500" />
                    )}
                  </button>

                  {showThreeDotMenu && (
                    <div className="absolute right-0 top-9 w-48 rounded-xl bg-[#161B24] border border-slate-700 p-1.5 shadow-2xl z-50 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowThreeDotMenu(false);
                          setShowAccountModal(true);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg text-left text-xs text-slate-100 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5 text-emerald-400" />
                        My Account &amp; Watch Time
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowThreeDotMenu(false);
                          handleOpenChat();
                        }}
                        className="w-full px-2.5 py-2 rounded-lg text-left text-xs text-slate-100 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                          Chats
                        </span>
                        {hasUnreadChat && <span className="w-2 h-2 rounded-full bg-rose-500" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowThreeDotMenu(false);
                          syncChannelsFromWebsite(true);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg text-left text-xs text-slate-100 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${syncing ? 'animate-spin' : ''}`} />
                        Channels Load
                      </button>
                      <a
                        href="https://whatsapp.com/channel/0029VbBJZvC5Ui2OhMKedO3m"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setShowThreeDotMenu(false)}
                        className="w-full px-2.5 py-2 rounded-lg text-left text-xs text-slate-100 hover:bg-slate-800 flex items-center gap-2"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                        WhatsApp Channel
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setShowThreeDotMenu(false);
                          const shareUrl = 'https://markoking.free.nf/';
                          if (navigator.share) {
                            navigator.share({ title: 'MarkoKING Live Tv', url: shareUrl }).catch(() => {});
                          } else if (navigator.clipboard) {
                            navigator.clipboard.writeText(shareUrl).catch(() => {});
                          }
                          showToast('App share link copied!');
                        }}
                        className="w-full px-2.5 py-2 rounded-lg text-left text-xs text-slate-100 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                        Share App
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Admin Account Warning Banner */}
          {!isLandscape && warningMsg && (
            <div className="mx-2 mt-1.5 px-2.5 py-2 rounded-lg bg-amber-950/85 border border-amber-400/70 flex items-center gap-2 shrink-0">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-[11px] text-amber-100 font-medium flex-1 leading-tight">{warningMsg}</span>
              <button
                type="button"
                onClick={handleAckWarning}
                className="px-2 py-1 rounded bg-amber-400 text-slate-950 text-[10px] font-bold shrink-0 cursor-pointer"
              >
                OK
              </button>
            </div>
          )}

          {/* MX Player Native Video Viewport */}
          <div
            onMouseDown={() => !isLocked && setBoost2x(true)}
            onMouseUp={() => setBoost2x(false)}
            onMouseLeave={() => setBoost2x(false)}
            className={`relative bg-black shrink-0 overflow-hidden ${isLandscape ? 'flex-1' : 'h-[212px]'}`}
          >
            {/* Animated MarkoKING Live TV Backdrop with Stylish Multi-Colored Floating Bubbles */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#040710] via-[#0B172B] to-[#130A29] pointer-events-none overflow-hidden">
              {/* Broadcast Pulse Rings */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border border-cyan-400/20 animate-ping" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-52 h-52 rounded-full border border-purple-400/15" />

              {/* Stylish Multi-Colored Floating Bubbles */}
              {[
                { left: '8%', size: 28, color: 'from-cyan-300/60 to-cyan-500/10 border-cyan-300/60', dur: '7s', delay: '0s' },
                { left: '19%', size: 18, color: 'from-emerald-300/60 to-emerald-500/10 border-emerald-300/60', dur: '6s', delay: '-1.8s' },
                { left: '31%', size: 36, color: 'from-purple-400/55 to-fuchsia-600/10 border-purple-300/55', dur: '8.5s', delay: '-3.1s' },
                { left: '46%', size: 22, color: 'from-sky-300/60 to-blue-600/10 border-sky-300/60', dur: '6.5s', delay: '-0.9s' },
                { left: '61%', size: 34, color: 'from-amber-300/55 to-orange-500/10 border-amber-300/55', dur: '9s', delay: '-4.2s' },
                { left: '74%', size: 20, color: 'from-rose-400/60 to-pink-600/10 border-rose-300/60', dur: '7.2s', delay: '-2.4s' },
                { left: '86%', size: 30, color: 'from-cyan-300/55 to-indigo-600/10 border-cyan-300/55', dur: '8s', delay: '-5.1s' },
                { left: '25%', size: 14, color: 'from-teal-300/65 to-teal-500/10 border-teal-200/60', dur: '5.5s', delay: '-2.7s' },
                { left: '54%', size: 16, color: 'from-violet-300/60 to-violet-600/10 border-violet-300/60', dur: '6.8s', delay: '-1.4s' },
                { left: '91%', size: 18, color: 'from-emerald-300/60 to-cyan-500/10 border-emerald-300/60', dur: '7.5s', delay: '-3.8s' },
              ].map((b, i) => (
                <div
                  key={i}
                  style={
                    {
                      left: b.left,
                      bottom: '-24px',
                      width: `${b.size}px`,
                      height: `${b.size}px`,
                      '--dur': b.dur,
                      '--delay': b.delay,
                    } as React.CSSProperties
                  }
                  className={`marko-bubble absolute rounded-full bg-gradient-to-br border shadow-[0_0_14px_rgba(0,255,255,0.2)] ${b.color}`}
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-white/75 mt-1.5 ml-1.5" />
                </div>
              ))}
            </div>

            <video
              ref={videoRefA}
              playsInline
              style={{ filter: `brightness(${brightness / 100})` }}
              className={`absolute inset-0 w-full h-full ${objectFitClass} transition-opacity duration-150 ${
                activeSlot === 0 ? 'z-[2] opacity-100' : 'z-[1] opacity-0 pointer-events-none'
              }`}
            />
            <video
              ref={videoRefB}
              playsInline
              style={{ filter: `brightness(${brightness / 100})` }}
              className={`absolute inset-0 w-full h-full ${objectFitClass} transition-opacity duration-150 ${
                activeSlot === 1 ? 'z-[2] opacity-100' : 'z-[1] opacity-0 pointer-events-none'
              }`}
            />

            {/* Non-Blocking Background Channel Pre-Buffer Indicator */}
            {pendingChannel && (
              <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/85 border border-cyan-400/60 flex items-center gap-2 shadow-lg">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
                <span className="text-[10px] font-mono font-bold text-cyan-300 whitespace-nowrap tabular-nums">
                  Preparing {pendingChannel.name}… {pendingPercent}% · ↓ {netSpeedPerSec}
                </span>
              </div>
            )}

            {/* 2.0x Long-Press Boost Badge */}
            {boost2x && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-xl bg-black/85 border border-cyan-400/50 text-[11px] font-bold text-cyan-300">
                2.0x Fast Speed ▶▶
              </div>
            )}

            {/* MarkoKING Live TV Animated Loading + Percent + Colored Speed (Visible Until Video Plays Live) */}
            {(loadingPercent !== null || !isPlaying) && (
              <div className="absolute inset-0 z-30 bg-[#040710]/30 flex flex-col items-center justify-center p-3 text-center">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-[3px] border-cyan-400/20 border-t-cyan-400 border-r-emerald-400 animate-spin shadow-[0_0_18px_rgba(0,255,255,0.5)]" />
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500/25 via-blue-600/25 to-purple-600/30 border border-cyan-400/50 flex items-center justify-center gap-0.5">
                    <span
                      style={{ '--dur': '0.7s', '--delay': '0s' } as React.CSSProperties}
                      className="marko-eq-bar w-1 h-4 rounded-full bg-cyan-400"
                    />
                    <span
                      style={{ '--dur': '0.55s', '--delay': '-0.2s' } as React.CSSProperties}
                      className="marko-eq-bar w-1 h-5 rounded-full bg-emerald-400"
                    />
                    <span
                      style={{ '--dur': '0.8s', '--delay': '-0.4s' } as React.CSSProperties}
                      className="marko-eq-bar w-1 h-4 rounded-full bg-purple-400"
                    />
                  </div>
                </div>
                <span className="mt-2 px-3 py-0.5 rounded-full bg-gradient-to-r from-emerald-600/80 via-cyan-600/80 to-violet-600/80 border border-cyan-300/50 text-[11px] font-bold tracking-wider text-white shadow-lg">
                  MarkoKING Live TV
                </span>
                <span className="mt-1 text-xs font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                  {activeChannel?.name || 'Connecting...'}
                </span>
                <span className="mt-1 px-3 py-0.5 rounded-xl bg-black/80 border border-cyan-400/40 text-[11px] font-mono font-bold text-cyan-300 tabular-nums">
                  {stage === 'offline'
                    ? 'Offline · 0%'
                    : loadingPercent !== null
                    ? `Loading... ${loadingPercent}%`
                    : streamStatus === 'blocked'
                    ? 'Buffering / Native Android ExoPlayer · 0%'
                    : 'Connecting Live...'}
                </span>
                <span
                  className={`mt-1.5 px-3 py-1 rounded-full bg-gradient-to-r border text-[10px] font-mono font-bold tabular-nums shadow-lg ${speedColorClasses}`}
                >
                  {stage === 'offline' ? 'Offline · 0 KB/s' : `Wi-Fi / 4G · ↓ ${netSpeedPerSec}`}
                </span>
              </div>
            )}

            {/* MX Brightness / Volume / Seek HUD */}
            {hudOverlay && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-25">
                <div className="w-32 rounded-xl bg-black/85 border border-cyan-400/40 p-3 flex flex-col items-center gap-1.5">
                  {hudOverlay.type === 'brightness' ? (
                    <Sun className="w-5 h-5 text-cyan-400" />
                  ) : hudOverlay.type === 'volume' ? (
                    <Volume2 className="w-5 h-5 text-cyan-400" />
                  ) : (
                    <SkipForward className="w-5 h-5 text-cyan-400" />
                  )}
                  <span className="text-xs font-mono font-bold text-white tabular-nums">{hudOverlay.text}</span>
                  <div className="w-full h-1 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-400" style={{ width: `${hudOverlay.pct}%` }} />
                  </div>
                </div>
              </div>
            )}

            {/* MX Controls Overlay (Shown During Live Playback) */}
            {loadingPercent === null && isPlaying && (!isLocked ? (
              <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/80 flex flex-col justify-between p-2.5 z-10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">
                    {activeChannel?.name || 'Select a Channel'}
                  </span>
                  <div className="flex items-center gap-1.5 relative">
                    <button
                      type="button"
                      onClick={cycleSleepTimer}
                      title="Sleep Timer"
                      className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-black/60 text-slate-200 hover:text-cyan-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Clock className="w-3 h-3" />
                      {sleepMinutes > 0 ? `${sleepMinutes}m` : ''}
                    </button>
                    <button
                      type="button"
                      onClick={cycleSpeed}
                      className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-black/60 text-white hover:text-cyan-300 cursor-pointer"
                    >
                      {speed}x
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQualityMenu((v) => !v)}
                      className="px-2 py-0.5 text-[10px] font-semibold rounded bg-black/60 border border-cyan-400/60 text-cyan-300 cursor-pointer"
                    >
                      {qualityLabel}
                    </button>
                    {showQualityMenu && (
                      <div className="absolute right-0 top-7 w-36 rounded-xl bg-[#11151E] border border-slate-700 p-1 shadow-xl z-40">
                        <button
                          type="button"
                          onClick={() => handleSelectQuality(-1)}
                          className={`w-full text-left px-2.5 py-1.5 text-[11px] rounded-lg cursor-pointer ${
                            selectedLevel === -1 ? 'bg-cyan-400/20 text-cyan-300 font-semibold' : 'text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          Auto (Adaptive)
                        </button>
                        {hlsLevels.map((lvl) => (
                          <button
                            key={lvl.index}
                            type="button"
                            onClick={() => handleSelectQuality(lvl.index)}
                            className={`w-full text-left px-2.5 py-1.5 text-[11px] rounded-lg cursor-pointer ${
                              selectedLevel === lvl.index ? 'bg-cyan-400/20 text-cyan-300 font-semibold' : 'text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            {lvl.height}p ({Math.round(lvl.bitrate / 1000)} kbps)
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Center Prev / Play-Pause / Next */}
                <div className="flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleZapChannel(-1)}
                    title="Previous Channel"
                    className="w-9 h-9 rounded-full bg-black/65 border border-white/25 flex items-center justify-center text-white hover:border-cyan-400 cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="w-11 h-11 rounded-full bg-black/75 border border-white/35 flex items-center justify-center text-white hover:border-cyan-400 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleZapChannel(1)}
                    title="Next Channel"
                    className="w-9 h-9 rounded-full bg-black/65 border border-white/25 flex items-center justify-center text-white hover:border-cyan-400 cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsLocked(true)}
                      title="Lock MX Controls"
                      className="p-1 text-white hover:text-cyan-300 cursor-pointer"
                    >
                      <Unlock className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsMuted((m) => !m)}
                      title="Mute / Unmute"
                      className="p-1 text-white hover:text-cyan-300 cursor-pointer"
                    >
                      {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <span className="text-[10px] font-bold text-rose-500 tracking-wider">● LIVE</span>
                    <span
                      className={`px-2 py-0.5 rounded-full bg-gradient-to-r border text-[9px] font-mono font-bold tabular-nums ${speedColorClasses}`}
                    >
                      ↓ {netSpeedPerSec}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cycleAspect}
                      title="Aspect Fit/Crop/Stretch"
                      className="p-1 text-white hover:text-cyan-300 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsLandscape((l) => !l)}
                      title="Auto-Rotate / Fullscreen"
                      className="p-1 text-white hover:text-cyan-300 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsLocked(false)}
                title="Unlock Controls"
                className="absolute bottom-3 left-3 z-20 w-9 h-9 rounded-full bg-black/80 border border-cyan-400 flex items-center justify-center text-cyan-300 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
              </button>
            ))}
          </div>

          {!isLandscape && (
            <>
              {/* Live Announcement Marquee Ticker */}
              <div className="bg-[#10141D] border-y border-slate-800/80 px-2.5 py-1 flex items-center gap-2 shrink-0">
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-[8px] font-bold text-white shrink-0">
                  LIVE
                </span>
                <div className="flex-1 overflow-hidden whitespace-nowrap text-[10px] text-cyan-300 font-medium">
                  <span className="inline-block truncate max-w-full">{tickerText}</span>
                </div>
              </div>

              {/* Offline Cached Indicator */}
              {stage === 'offline' && (
                <div className="bg-rose-950/70 border-b border-rose-500/40 px-3 py-1.5 flex items-center justify-between text-[11px] text-rose-200 shrink-0">
                  <span>Offline: Playing locally saved channels</span>
                  <button
                    type="button"
                    onClick={() => setStage('live')}
                    className="text-cyan-300 font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Search & Category Bar */}
              <div className="px-3 pt-2 pb-1.5 bg-[#090B0F] space-y-2 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate flex-1">
                    {activeChannel?.name || 'Channels'}
                  </span>
                  <button
                    type="button"
                    onClick={() => activeChannel && requestChannelSwitch(activeChannel, true)}
                    title="Reload Stream"
                    className="p-1 text-cyan-300 hover:text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => activeChannel && toggleFavorite(activeChannel.id)}
                    title="Toggle Favorite"
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        activeChannel && favorites.includes(activeChannel.id)
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-400'
                      }`}
                    />
                  </button>
                  <div className="relative w-36">
                    <Search className="w-3.5 h-3.5 text-cyan-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search channel…"
                      className="w-full pl-7 pr-2.5 py-1 text-[11px] bg-[#151A24] border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-lg capitalize shrink-0 cursor-pointer transition-colors ${
                        category === cat
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'bg-[#151A24] text-slate-300 border border-slate-800 hover:text-white'
                      }`}
                    >
                      {cat === 'favorites' ? '★ Favorites' : cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live 3-Column Channel Grid */}
              <div className="flex-1 overflow-y-auto p-2.5 bg-[#090B0F]">
                {filteredChannels.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-xs text-slate-400 space-y-2.5">
                    <span>{syncing ? 'Syncing channels from markoking.free.nf…' : 'No channels match your filter.'}</span>
                    {!syncing && (
                      <button
                        type="button"
                        onClick={() => handleOpenChat(search ? `Please add channel: ${search}` : 'Please add channel: ')}
                        className="px-3 py-1.5 rounded-lg border border-cyan-400/60 text-cyan-300 text-[11px] font-medium cursor-pointer"
                      >
                        Request Channel in Chat
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {filteredChannels.map((ch) => {
                      const active = activeChannel?.id === ch.id && activeChannel?.network === ch.network;
                      const isFav = favorites.includes(ch.id);
                      const statusKey = `${ch.network}_${ch.id}`;
                      const chStatus = channelStatuses[statusKey] || 'checking';
                      return (
                        <div
                          key={`${ch.network}-${ch.id}`}
                          className={`p-2 rounded-xl bg-[#11151E] border text-center flex flex-col items-center gap-1.5 transition-colors relative ${
                            active ? 'border-cyan-400' : 'border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleFavorite(ch.id)}
                            title="Favorite"
                            className="absolute top-1.5 left-1.5 z-10 p-0.5 cursor-pointer"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                isFav ? 'text-cyan-400 fill-cyan-400' : 'text-slate-600 hover:text-slate-300'
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              requestChannelSwitch(ch);
                            }}
                            className="w-full flex flex-col items-center gap-1.5 cursor-pointer"
                          >
                            <div className="w-full h-12 flex items-center justify-center relative">
                              <img
                                src={ch.logo}
                                alt={ch.name}
                                referrerPolicy="no-referrer"
                                className={`max-h-11 max-w-full object-contain ${
                                  chStatus === 'offline' ? 'opacity-50' : 'opacity-100'
                                }`}
                              />
                              {active && (
                                <span className="absolute -top-0.5 -right-0.5 px-1 py-0.5 text-[7px] font-bold bg-rose-600 text-white rounded">
                                  LIVE
                                </span>
                              )}
                              {/* Online / Offline Status Badge Right on Channel Logo */}
                              <span
                                className={`absolute bottom-0 right-0 px-1 py-0.5 rounded text-[7px] font-bold flex items-center gap-1 bg-black/85 border border-white/15 ${
                                  chStatus === 'online'
                                    ? 'text-emerald-400'
                                    : chStatus === 'geo_blocked'
                                    ? 'text-cyan-300'
                                    : chStatus === 'offline'
                                    ? 'text-rose-400'
                                    : 'text-amber-300'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    chStatus === 'online'
                                      ? 'bg-emerald-400'
                                      : chStatus === 'geo_blocked'
                                      ? 'bg-cyan-400'
                                      : chStatus === 'offline'
                                      ? 'bg-rose-500'
                                      : 'bg-amber-400'
                                  }`}
                                />
                                {chStatus === 'online'
                                  ? 'Online'
                                  : chStatus === 'geo_blocked'
                                  ? 'PK Live'
                                  : chStatus === 'offline'
                                  ? 'Offline'
                                  : 'Check'}
                              </span>
                            </div>
                            <span className="text-[11px] font-medium text-white truncate w-full">{ch.name}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Splash Overlay */}
          {stage === 'splash' && (
            <div className="absolute inset-0 z-40 bg-black flex flex-col items-center justify-center">
              <img src="/marko-icon-192.png" alt="MarkoKING Live Tv" className="w-24 h-24 rounded-2xl object-cover" />
              <span className="mt-4 text-lg font-semibold text-white">MarkoKING Live Tv</span>
              <span className="mt-1 text-xs text-cyan-400">Syncing Website Channels…</span>
            </div>
          )}

          {/* App Opening Welcome Screen */}
          {showWelcome && stage === 'live' && (
            <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
              <div className="w-full max-w-[300px] rounded-2xl bg-[#141923] border border-cyan-400/35 p-5 text-center space-y-3 shadow-2xl">
                <img src="/marko-icon-192.png" alt="MarkoKING Live Tv" className="w-16 h-16 rounded-2xl mx-auto object-cover" />
                <div>
                  <div className="text-[10px] font-bold tracking-widest text-cyan-400">WELCOME</div>
                  <div className="text-lg font-bold text-white">MarkoKING Live Tv</div>
                  <div className="mt-1 inline-block px-3 py-1 rounded-lg bg-[#090B0F] border border-slate-800 text-[11px] text-cyan-300 font-medium">
                    {totalUsers > 0 ? `${totalUsers} Family Members` : 'Live Sports & TV Ready'}
                  </div>
                </div>
                <div className="text-left bg-[#090B0F] border border-slate-800 rounded-xl p-3 text-[11px] text-slate-300 space-y-1">
                  <div className="font-semibold text-white">MX Pro Controls:</div>
                  <div>• Left Swipe: Brightness · Right: Volume</div>
                  <div>• Hold Player: 2.0x Fast Speed Boost</div>
                  <div>• Auto-Rotate: Instant Landscape Fullscreen</div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWelcome(false)}
                  className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Start Watching TV
                </button>
              </div>
            </div>
          )}

          {/* Admin Support Chat Modal */}
          {showChatModal && (
            <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
              <div className="w-full rounded-2xl bg-[#141923] border border-slate-700 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300">Website Admin Chat</span>
                  <button
                    type="button"
                    onClick={() => setShowChatModal(false)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="h-36 overflow-y-auto bg-black/60 rounded-lg p-2.5 space-y-1.5 text-[11px]">
                  {chatHistory.length === 0 ? (
                    <div className="text-slate-500 text-center pt-10">No messages yet. Connected to markoking.free.nf/api.php</div>
                  ) : (
                    chatHistory.map((c, idx) => (
                      <div key={idx} className={c.from_admin ? 'text-cyan-300' : 'text-white text-right'}>
                        <span className="font-semibold">{c.from_admin ? 'Admin: ' : 'You: '}</span>
                        {c.msg}
                      </div>
                    ))
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Message Admin…"
                    className="flex-1 px-2.5 py-1.5 text-xs bg-black border border-slate-700 rounded-lg text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSendChat}
                    className="px-3 py-1.5 text-xs font-semibold bg-cyan-400 text-slate-950 rounded-lg cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Exit Confirmation Dialog */}
          {showExitDialog && (
            <div className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-6">
              <div className="w-full max-w-[270px] rounded-2xl bg-[#161B24] border border-slate-700 p-5">
                <h4 className="text-sm font-semibold text-white">Exit MarkoKING Live Tv?</h4>
                <p className="mt-1.5 text-xs text-slate-300">Are you sure you want to close the application?</p>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowExitDialog(false)}
                    className="px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                  >
                    Stay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExitDialog(false);
                      setStage('splash');
                      window.setTimeout(() => setStage('live'), 800);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-cyan-400 text-slate-950 rounded-lg cursor-pointer"
                  >
                    Exit
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Account Registration Modal (IP Single-Account Enforced) */}
          {showRegisterModal && !isBlocked && (
            <div className="absolute inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
              <div className="w-full max-w-[300px] rounded-2xl bg-[#141923] border border-cyan-400/40 p-5 space-y-3 shadow-2xl">
                <div className="text-base font-bold text-cyan-300">Create / Restore Account</div>
                <p className="text-[11px] text-slate-300">
                  Enter your name to sync channels, watch time &amp; Admin support.
                </p>
                <input
                  type="text"
                  value={registerName}
                  onChange={(e) => setRegisterName(e.target.value)}
                  placeholder="Your Name (min 3 letters)"
                  className="w-full px-3 py-2 text-xs bg-black border border-slate-700 rounded-lg text-white"
                />
                <input
                  type="tel"
                  value={registerWa}
                  onChange={(e) => setRegisterWa(e.target.value)}
                  placeholder="WhatsApp Number (optional)"
                  className="w-full px-3 py-2 text-xs bg-black border border-slate-700 rounded-lg text-white"
                />
                <button
                  type="button"
                  onClick={handleSaveAccount}
                  className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* My Account & Watch Time Modal */}
          {showAccountModal && (
            <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
              <div className="w-full max-w-[300px] rounded-2xl bg-[#141923] border border-slate-700 p-4 space-y-3 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-cyan-300">My Account &amp; Watch Time</span>
                  <button
                    type="button"
                    onClick={() => setShowAccountModal(false)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="p-3 rounded-xl bg-black/60 border border-slate-800 space-y-1 text-xs">
                  <div className="font-bold text-white">{username || 'Member'}</div>
                  <div className="text-[11px] font-mono text-slate-400">
                    ID: #{userId || '------'} · {network === 'jazz_tv' ? 'Jazz TV' : 'Zong TV'}
                  </div>
                  <div className="pt-1 text-base font-mono font-bold text-emerald-400">
                    Watch Time: {formatWatchDuration(watchSeconds)}
                  </div>
                  <div className="text-[11px] text-slate-400">Device: Android Mobile</div>
                </div>
                {Object.keys(channelHistory).length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto text-[11px]">
                    <div className="font-semibold text-slate-200">Top Watched Channels:</div>
                    {Object.entries(channelHistory)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 5)
                      .map(([chName, secs]) => (
                        <div key={chName} className="flex justify-between text-slate-300">
                          <span className="truncate">{chName}</span>
                          <span className="font-mono text-cyan-300">{formatWatchDuration(secs)}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Full-Screen Account Ban / IP Block Lock Overlay */}
          {isBlocked && (
            <div className="absolute inset-0 z-50 bg-black/95 flex items-center justify-center p-5">
              <div className="w-full max-w-[300px] rounded-2xl bg-[#190B10] border border-rose-500 p-5 text-center space-y-3 shadow-2xl">
                <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
                <div className="text-lg font-bold text-white">Access Restricted</div>
                <p className="text-xs text-rose-200">{blockReason}</p>
                <div className="inline-block px-3 py-1 rounded-full bg-black/60 border border-slate-700 text-[11px] font-mono text-cyan-300">
                  Account ID: #{userId || '------'}
                </div>
                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleOpenChat(`Account Appeal (#${userId || '000000'}): `)}
                    className="w-full py-2 rounded-xl bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Contact Support / Appeal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsBlocked(false);
                      checkIpAccountStatus(true);
                    }}
                    className="w-full py-2 rounded-xl border border-slate-700 text-white text-xs font-medium cursor-pointer"
                  >
                    Check Unblock Status
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Automatic App Update Modal (Triggered by API check_version) */}
          {autoUpdateModal && (
            <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
              <div className="w-full max-w-[290px] rounded-2xl bg-[#141923] border border-cyan-400/45 p-5 space-y-3 shadow-2xl">
                <div className="text-[10px] font-bold tracking-widest text-cyan-400">AUTO UPDATE AVAILABLE</div>
                <div className="text-base font-bold text-white">MarkoKING Live Tv v{autoUpdateModal.version}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{autoUpdateModal.message}</p>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setAutoUpdateModal(null)}
                    className="px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                  >
                    Later
                  </button>
                  {autoUpdateModal.url && (
                    <a
                      href={autoUpdateModal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setAutoUpdateModal(null)}
                      className="px-3 py-1.5 text-xs font-semibold bg-cyan-400 text-slate-950 rounded-lg"
                    >
                      Update Now
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* In-Phone Toast Notification */}
          {simToast && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-50 px-3 py-1.5 rounded-xl bg-[#161B24] border border-cyan-400/50 text-[11px] font-medium text-white shadow-xl whitespace-nowrap">
              {simToast}
            </div>
          )}

          {/* Android Navigation Bar */}
          <div className="h-10 bg-black border-t border-slate-900 px-10 flex items-center justify-between text-slate-400 shrink-0">
            <button
              type="button"
              onClick={() => (isLandscape ? setIsLandscape(false) : setShowExitDialog(true))}
              className="p-1.5 hover:text-cyan-300 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => setStage('live')} className="p-1.5 hover:text-white cursor-pointer">
              <Circle className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => syncChannelsFromWebsite(true)} className="p-1.5 hover:text-white cursor-pointer">
              <Square className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
