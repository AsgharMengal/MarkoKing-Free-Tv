import { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Bell,
  Clock,
  LayoutGrid,
  List,
  Maximize2,
  MessageSquare,
  Monitor,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  Search,
  Share2,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Star,
  Tv,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';

export interface LiveChannel {
  id: string;
  name: string;
  network: string;
  main_category: string;
  logo: string;
  base_link?: string;
  main_link?: string;
  fast_link?: string;
}

export interface RemoteSettings {
  app_name: string;
  version: string;
  app_version: string;
  apk_url: string;
  update_url: string;
  message: string;
  force_update: boolean;
  maintenance_mode: boolean;
  maintenance_message: string;
  theme: 'midnight' | 'emerald' | 'crimson' | 'light';
  default_quality: 'auto' | 'high' | 'medium';
  whatsapp_url: string;
  ticker_text: string;
  welcome_title?: string;
  welcome_message?: string;
  sponsor_banner_text?: string;
  sponsor_banner_link?: string;
  auto_sync_sec: number;
}

interface ChatItem {
  msg: string;
  from_admin: boolean;
  created_at?: string;
}

interface PopupItem {
  id: string;
  target: string;
  msg: string;
  link?: string;
  media_url?: string;
}

interface WebPcPlayerProps {
  theme: 'midnight' | 'emerald' | 'crimson' | 'light';
  onThemeChange: (next: 'midnight' | 'emerald' | 'crimson' | 'light') => void;
  refreshSignal?: number;
}

const CATEGORIES = [
  'all',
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

function getOrderedUrls(ch: LiveChannel | null, kbPerSec: number): { url: string; tier: string }[] {
  if (!ch) return [];
  const b = (ch.base_link || '').trim();
  const m = (ch.main_link || '').trim();
  const f = (ch.fast_link || '').trim();
  const highUrl = b && !b.endsWith('.m3u8') ? `${b}H/chunks.m3u8` : m || b;
  const normalUrl = b && !b.endsWith('.m3u8') ? `${b}M/chunks.m3u8` : m || b;
  const lowUrl = b && !b.endsWith('.m3u8') ? `${b}L/chunks.m3u8` : m || b;

  const list: { url: string; tier: string }[] = [];
  const seen = new Set<string>();
  const add = (url: string | undefined, tier: string) => {
    const clean = (url || '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      list.push({ url: clean, tier });
    }
  };

  if (kbPerSec <= 0 || kbPerSec >= 220) add(highUrl, 'Full HD');
  else if (kbPerSec >= 90) add(normalUrl, 'Normal');
  else add(lowUrl, 'Low');

  add(f, 'Fast');
  add(normalUrl, 'Normal');
  add(highUrl, 'Full HD');
  add(lowUrl, 'Low');
  return list;
}

function getProbeUrls(ch: LiveChannel): string[] {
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

function formatSpeed(bytesPerSec: number): string {
  const kb = bytesPerSec / 1024;
  if (kb >= 1024) return `${(kb / 1024).toFixed(2)} MB/s`;
  return `${Math.round(kb)} KB/s`;
}

function formatWatch(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

export default function WebPcPlayer({ theme, onThemeChange, refreshSignal = 0 }: WebPcPlayerProps) {
  const [channels, setChannels] = useState<LiveChannel[]>([]);
  const [settings, setSettings] = useState<RemoteSettings | null>(null);
  const [totalUsers, setTotalUsers] = useState(0);
  const [network, setNetwork] = useState<'jazz_tv' | 'zong_tv'>('jazz_tv');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mk_web_favs') || '[]');
    } catch {
      return [];
    }
  });
  const [statuses, setStatuses] = useState<Record<string, 'checking' | 'online' | 'offline' | 'geo_blocked'>>({});
  const [activeChannel, setActiveChannel] = useState<LiveChannel | null>(null);
  const [pendingChannel, setPendingChannel] = useState<LiveChannel | null>(null);
  const [pendingPct, setPendingPct] = useState(0);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(80);
  const [aspect, setAspect] = useState<'contain' | 'cover' | 'fill'>('contain');
  const [hlsLevels, setHlsLevels] = useState<{ index: number; height: number }[]>([]);
  const [selectedLevel, setSelectedLevel] = useState(-1);
  const [autoTier, setAutoTier] = useState('Full HD');
  const [loadingPct, setLoadingPct] = useState<number | null>(null);
  const [speedText, setSpeedText] = useState('0 KB/s');
  const [kbPerSec, setKbPerSec] = useState(0);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [popups, setPopups] = useState<PopupItem[]>([]);
  const [activePopup, setActivePopup] = useState<PopupItem | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [chatMsg, setChatMsg] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [theatreMode, setTheatreMode] = useState(false);
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [listMode, setListMode] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [jumpDigits, setJumpDigits] = useState('');
  const [userName, setUserName] = useState(() => localStorage.getItem('mk_web_uname') || '');
  const [userWa, setUserWa] = useState(() => localStorage.getItem('mk_web_uwa') || '');
  const [userIp, setUserIp] = useState(() => localStorage.getItem('mk_web_uip') || 'Detecting…');
  const [deviceType, setDeviceType] = useState<'Mobile' | 'PC'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'Mobile' : 'PC'
  );
  const [watchSeconds, setWatchSeconds] = useState(() => parseInt(localStorage.getItem('mk_web_watch_sec') || '0', 10) || 0);
  const [accountOpen, setAccountOpen] = useState(() => !localStorage.getItem('mk_web_account_saved'));
  const [mutedByAutoplay, setMutedByAutoplay] = useState(false);
  const [stageHudOpen, setStageHudOpen] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const jumpTimerRef = useRef<number | null>(null);
  const pendingWatchRef = useRef(0);
  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const hlsARef = useRef<Hls | null>(null);
  const hlsBRef = useRef<Hls | null>(null);
  const activeSlotRef = useRef<0 | 1>(0);
  const bytesThisSecRef = useRef(0);
  const lastBpsRef = useRef(0);
  const verifiedOnlineRef = useRef<Record<string, number>>({});
  const pendingTimerRef = useRef<number | null>(null);
  const userIdRef = useRef<string>(
    localStorage.getItem('mk_web_uid') ||
      (() => {
        const id = String(Math.floor(100000 + Math.random() * 899999));
        localStorage.setItem('mk_web_uid', id);
        return id;
      })()
  );

  const getVideo = (s: 0 | 1) => (s === 0 ? videoARef.current : videoBRef.current);
  const getHls = (s: 0 | 1) => (s === 0 ? hlsARef.current : hlsBRef.current);
  const setHls = (s: 0 | 1, h: Hls | null) => {
    if (s === 0) hlsARef.current = h;
    else hlsBRef.current = h;
  };

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const destroySlot = (slot: 0 | 1) => {
    const h = getHls(slot);
    if (h) {
      h.destroy();
      setHls(slot, null);
    }
    const v = getVideo(slot);
    if (v) {
      v.pause();
      v.removeAttribute('src');
      v.load();
    }
  };

  const probeHealth = async (list: LiveChannel[]) => {
    if (list.length === 0) return;
    const prioritized = [...list].sort((a, b) => (a.network === network ? 0 : 1) - (b.network === network ? 0 : 1));
    setStatuses((prev) => {
      const next = { ...prev };
      let changed = false;
      prioritized.forEach((c) => {
        const k = `${c.network}_${c.id}`;
        if (!next[k]) {
          next[k] = 'checking';
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    const chunkSize = 12;
    for (let i = 0; i < prioritized.length; i += chunkSize) {
      const batch = prioritized.slice(i, i + chunkSize).map((c) => ({
        key: `${c.network}_${c.id}`,
        urls: getProbeUrls(c),
      }));
      try {
        const res = await fetch('/api/marko-tv/check-channels', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channels: batch }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.statuses) {
            const now = Date.now();
            const merged: Record<string, 'online' | 'offline' | 'geo_blocked'> = {};
            for (const [k, v] of Object.entries(data.statuses as Record<string, 'online' | 'offline' | 'geo_blocked'>)) {
              if (v === 'online') {
                verifiedOnlineRef.current[k] = now;
                merged[k] = 'online';
              } else if (v === 'offline' && now - (verifiedOnlineRef.current[k] || 0) < 300_000) {
                merged[k] = 'online';
              } else {
                merged[k] = v;
              }
            }
            setStatuses((prev) => ({ ...prev, ...merged }));
          }
        }
      } catch {
        // Ignore transient probe batch errors
      }
    }
  };

  const syncBootstrap = async (showNotice = false) => {
    setSyncing(true);
    try {
      const start = performance.now();
      const res = await fetch('/api/marko-tv/bootstrap', { cache: 'no-store' });
      if (!res.ok) throw new Error('Sync error');
      const data = await res.json();
      const elapsed = Math.max(0.05, (performance.now() - start) / 1000);
      const size = JSON.stringify(data).length;
      bytesThisSecRef.current += size;
      lastBpsRef.current = Math.round((size * 8) / elapsed);

      if (Array.isArray(data.channels)) {
        setChannels(data.channels);
        probeHealth(data.channels);
      }
      if (data.settings) {
        setSettings(data.settings);
      }
      if (Array.isArray(data.popups)) {
        setPopups(data.popups);
      }
      if (typeof data.totalUsers === 'number') {
        setTotalUsers(data.totalUsers);
      }
      if (showNotice) notify('Channels & settings synced');
    } catch {
      if (showNotice) notify('Could not sync upstream right now');
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    syncBootstrap(false);
    const id = window.setInterval(() => syncBootstrap(false), 30_000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  useEffect(() => {
    const plat = window.innerWidth < 768 ? 'mobile_web' : 'pc_web';
    setDeviceType(window.innerWidth < 768 ? 'Mobile' : 'PC');
    fetch(`/api/marko-tv/whoami?userid=${encodeURIComponent(userIdRef.current)}&platform=${plat}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.ip) {
          setUserIp(d.ip);
          localStorage.setItem('mk_web_uip', d.ip);
        }
        if (d.device) setDeviceType(d.device);
        if (d.user?.username && !localStorage.getItem('mk_web_uname')) {
          setUserName(d.user.username);
          localStorage.setItem('mk_web_uname', d.user.username);
        }
        if (typeof d.user?.watch_seconds === 'number') {
          setWatchSeconds((cur) => Math.max(cur, d.user.watch_seconds));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      let bytes = bytesThisSecRef.current;
      bytesThisSecRef.current = 0;
      if (bytes <= 0 && lastBpsRef.current > 0 && isPlaying) {
        bytes = Math.round(lastBpsRef.current / 8);
      }
      const kb = bytes / 1024;
      setKbPerSec(kb);
      setSpeedText(formatSpeed(bytes));

      if (selectedLevel === -1) {
        setAutoTier(kb <= 0 || kb >= 220 ? 'Full HD' : kb >= 90 ? 'Normal' : 'Low');
      }

      if (!document.hidden && (isPlaying || activeChannel)) {
        setWatchSeconds((prev) => {
          const next = prev + 1;
          localStorage.setItem('mk_web_watch_sec', String(next));
          return next;
        });
        pendingWatchRef.current += 1;
        if (pendingWatchRef.current >= 15) {
          const sec = pendingWatchRef.current;
          pendingWatchRef.current = 0;
          fetch('/api/marko-tv/track-watch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userid: userIdRef.current,
              username: userName || 'Guest',
              platform: window.innerWidth < 768 ? 'mobile_web' : 'pc_web',
              channel_name: activeChannel?.name || '',
              seconds: sec,
            }),
          })
            .then((r) => r.json())
            .then((d) => {
              if (d?.ip) setUserIp(d.ip);
            })
            .catch(() => {});
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, selectedLevel, activeChannel, userName]);

  useEffect(() => {
    const v = getVideo(activeSlotRef.current);
    if (v) {
      v.volume = isMuted ? 0 : volume / 100;
    }
  }, [volume, isMuted, activeSlot]);

  useEffect(() => {
    if (sleepMinutes <= 0) return;
    const id = window.setTimeout(() => {
      const v = getVideo(activeSlotRef.current);
      v?.pause();
      setIsPlaying(false);
      setSleepMinutes(0);
      notify('Sleep timer finished — playback paused');
    }, sleepMinutes * 60_000);
    return () => window.clearTimeout(id);
  }, [sleepMinutes]);

  useEffect(() => {
    const v = getVideo(activeSlotRef.current);
    if (v) {
      v.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, activeSlot]);

  const filteredChannels = useMemo(() => {
    return channels
      .filter((c) => c.network === network)
      .filter((c) => {
        if (category === 'all') return true;
        if (category === 'favorites') return favorites.includes(c.id);
        return (c.main_category || '').toLowerCase() === category;
      })
      .filter((c) => {
        if (!onlineOnly) return true;
        const st = statuses[`${c.network}_${c.id}`];
        return st === 'online' || st === 'geo_blocked';
      })
      .filter((c) => !search.trim() || c.name.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => (favorites.includes(a.id) ? 0 : 1) - (favorites.includes(b.id) ? 0 : 1));
  }, [channels, network, category, search, favorites, onlineOnly, statuses]);

  const loadDirect = (ch: LiveChannel) => {
    const slot = activeSlotRef.current;
    const video = getVideo(slot);
    if (!video) return;

    if (pendingTimerRef.current) {
      window.clearInterval(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setPendingChannel(null);
    destroySlot((1 - slot) as 0 | 1);

    const queue = getOrderedUrls(ch, kbPerSec);
    if (queue.length === 0) return;
    let idx = 0;
    const key = `${ch.network}_${ch.id}`;

    setActiveChannel(ch);
    setIsPlaying(false);
    setLoadingPct(15);
    setHlsLevels([]);
    setSelectedLevel(-1);

    const tick = window.setInterval(() => {
      setLoadingPct((p) => (p === null ? null : Math.min(94, p + 12)));
    }, 140);

    const startPlayback = (v: HTMLVideoElement) => {
      v.playbackRate = playbackSpeed;
      v.muted = isMuted;
      v.volume = isMuted ? 0 : volume / 100;
      v.play()
        .then(() => {
          setIsPlaying(true);
          setMutedByAutoplay(false);
          setLoadingPct(100);
          window.setTimeout(() => setLoadingPct(null), 160);
        })
        .catch(() => {
          // Mobile & Chrome browsers block unmuted autoplay — auto-start muted so live video works immediately
          v.muted = true;
          setIsMuted(true);
          v.play()
            .then(() => {
              setIsPlaying(true);
              setMutedByAutoplay(true);
              setLoadingPct(100);
              window.setTimeout(() => setLoadingPct(null), 160);
            })
            .catch(() => {
              setIsPlaying(false);
              setLoadingPct(null);
            });
        });
    };

    const tryCandidate = (i: number) => {
      destroySlot(slot);
      const { url, tier } = queue[i];
      setAutoTier(tier);

      if (Hls.isSupported() && url.includes('.m3u8')) {
        const hls = new Hls({ enableWorker: true, startLevel: -1, liveSyncDurationCount: 2 });
        setHls(slot, hls);
        hls.loadSource(url);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
          window.clearInterval(tick);
          setHlsLevels(data.levels.map((l, index) => ({ index, height: l.height || 0 })).filter((l) => l.height > 0));
          verifiedOnlineRef.current[key] = Date.now();
          setStatuses((prev) => ({ ...prev, [key]: 'online' }));
          startPlayback(video);
        });

        hls.on(Hls.Events.FRAG_LOADED, (_e, data) => {
          const loaded = data?.frag?.stats?.total || 0;
          if (loaded > 0) bytesThisSecRef.current += loaded;
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_e, data) => {
          const lvl = hls.levels[data.level];
          if (lvl?.bitrate) lastBpsRef.current = lvl.bitrate;
        });

        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal) {
            if (idx + 1 < queue.length) {
              idx += 1;
              tryCandidate(idx);
              return;
            }
            window.clearInterval(tick);
            setLoadingPct(null);
            setIsPlaying(false);
            if (data.response?.code === 403) {
              setStatuses((prev) => ({ ...prev, [key]: 'geo_blocked' }));
            }
          }
        });
      } else {
        video.src = url;
        video.oncanplay = () => {
          window.clearInterval(tick);
          verifiedOnlineRef.current[key] = Date.now();
          setStatuses((prev) => ({ ...prev, [key]: 'online' }));
          startPlayback(video);
        };
        video.onerror = () => {
          if (idx + 1 < queue.length) {
            idx += 1;
            tryCandidate(idx);
            return;
          }
          window.clearInterval(tick);
          setIsPlaying(false);
          setLoadingPct(null);
        };
        startPlayback(video);
      }
    };

    tryCandidate(0);
  };

  const switchChannel = (ch: LiveChannel) => {
    if (activeChannel?.id === ch.id && activeChannel?.network === ch.network && isPlaying) return;
    const oldSlot = activeSlotRef.current;
    const oldVideo = getVideo(oldSlot);
    const hasLive = Boolean(activeChannel && isPlaying && oldVideo && !oldVideo.paused);

    if (!hasLive) {
      loadDirect(ch);
      return;
    }

    const queue = getOrderedUrls(ch, kbPerSec);
    if (queue.length === 0) return;

    const standbySlot = (1 - oldSlot) as 0 | 1;
    const standbyVideo = getVideo(standbySlot);
    if (!standbyVideo) {
      loadDirect(ch);
      return;
    }

    if (pendingTimerRef.current) {
      window.clearInterval(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setPendingChannel(ch);
    setPendingPct(15);
    pendingTimerRef.current = window.setInterval(() => {
      setPendingPct((p) => Math.min(95, p + 12));
    }, 150);

    let idx = 0;
    const key = `${ch.network}_${ch.id}`;

    const promote = (levels: { index: number; height: number }[], tier: string) => {
      if (pendingTimerRef.current) {
        window.clearInterval(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      standbyVideo.muted = isMuted;
      standbyVideo.volume = isMuted ? 0 : volume / 100;
      activeSlotRef.current = standbySlot;
      setActiveSlot(standbySlot);
      setActiveChannel(ch);
      setAutoTier(tier);
      setHlsLevels(levels);
      setSelectedLevel(-1);
      setPendingChannel(null);
      setIsPlaying(true);
      verifiedOnlineRef.current[key] = Date.now();
      setStatuses((prev) => ({ ...prev, [key]: 'online' }));
      destroySlot(oldSlot);
    };

    const tryStandby = (i: number) => {
      destroySlot(standbySlot);
      const { url, tier } = queue[i];
      if (Hls.isSupported() && url.includes('.m3u8')) {
        const hls = new Hls({ enableWorker: true, startLevel: -1, liveSyncDurationCount: 2 });
        setHls(standbySlot, hls);
        standbyVideo.muted = true;
        hls.loadSource(url);
        hls.attachMedia(standbyVideo);

        hls.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
          const levels = data.levels.map((l, index) => ({ index, height: l.height || 0 })).filter((l) => l.height > 0);
          standbyVideo.play().then(() => promote(levels, tier)).catch(() => promote(levels, tier));
        });

        hls.on(Hls.Events.FRAG_LOADED, (_e, data) => {
          const loaded = data?.frag?.stats?.total || 0;
          if (loaded > 0) bytesThisSecRef.current += loaded;
        });

        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal) {
            if (idx + 1 < queue.length) {
              idx += 1;
              tryStandby(idx);
              return;
            }
            if (pendingTimerRef.current) window.clearInterval(pendingTimerRef.current);
            destroySlot(standbySlot);
            setPendingChannel(null);
            notify(`${ch.name} unavailable — keeping ${activeChannel?.name} live`);
          }
        });
      } else {
        standbyVideo.muted = true;
        standbyVideo.src = url;
        standbyVideo
          .play()
          .then(() => promote([], tier))
          .catch(() => {
            if (idx + 1 < queue.length) {
              idx += 1;
              tryStandby(idx);
              return;
            }
            if (pendingTimerRef.current) window.clearInterval(pendingTimerRef.current);
            destroySlot(standbySlot);
            setPendingChannel(null);
            notify(`${ch.name} unavailable`);
          });
      }
    };

    tryStandby(0);
  };

  useEffect(() => {
    if (!activeChannel && filteredChannels.length > 0) {
      loadDirect(filteredChannels[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredChannels]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current) window.clearInterval(pendingTimerRef.current);
      destroySlot(0);
      destroySlot(1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zapChannel = (delta: number) => {
    if (filteredChannels.length === 0) return;
    const idx = filteredChannels.findIndex(
      (c) => c.id === activeChannel?.id && c.network === activeChannel?.network
    );
    const nextIdx = idx === -1 ? 0 : (idx + delta + filteredChannels.length) % filteredChannels.length;
    switchChannel(filteredChannels[nextIdx]);
  };

  const togglePlay = () => {
    const v = getVideo(activeSlotRef.current);
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const toggleFullscreen = () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      stageRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const togglePip = () => {
    const v = getVideo(activeSlotRef.current);
    if (v && document.pictureInPictureEnabled && v.requestPictureInPicture) {
      v.requestPictureInPicture().catch(() => {});
    }
  };

  // PC Keyboard Shortcuts (including Theatre Mode L + Channel Quick-Jump 0-9)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        zapChannel(-1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        zapChannel(1);
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 'l') {
        setTheatreMode((t) => !t);
      } else if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (/^[0-9]$/.test(e.key)) {
        const nextDigits = jumpDigits + e.key;
        setJumpDigits(nextDigits);
        if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
        jumpTimerRef.current = window.setTimeout(() => {
          const num = parseInt(nextDigits, 10);
          setJumpDigits('');
          if (num >= 1 && num <= filteredChannels.length) {
            switchChannel(filteredChannels[num - 1]);
          }
        }, 850);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const openChat = async () => {
    setChatOpen(true);
    try {
      const res = await fetch(`/api/marko-tv/chat?userid=${encodeURIComponent(userIdRef.current)}`);
      const data = await res.json();
      setChats(data.chats || []);
    } catch {
      setChats([]);
    }
  };

  const sendChat = async () => {
    if (!chatMsg.trim()) return;
    const msg = chatMsg.trim();
    setChatMsg('');
    setChats((prev) => [...prev, { msg, from_admin: false }]);
    try {
      await fetch('/api/marko-tv/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'WebPCUser', userid: userIdRef.current, msg }),
      });
    } catch {
      // Ignored
    }
  };

  const toggleFav = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('mk_web_favs', JSON.stringify(next));
      return next;
    });
  };

  const saveAccountProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userName.trim().length < 3) {
      notify('Enter at least 3 letters for your name');
      return;
    }
    const plat = window.innerWidth < 768 ? 'mobile_web' : 'pc_web';
    try {
      const res = await fetch('/api/marko-tv/register-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userid: userIdRef.current,
          username: userName.trim(),
          wa: userWa.trim(),
          platform: plat,
        }),
      });
      const d = await res.json();
      if (d?.ip) {
        setUserIp(d.ip);
        localStorage.setItem('mk_web_uip', d.ip);
      }
    } catch {
      // Ignore transient network failure
    }
    localStorage.setItem('mk_web_uname', userName.trim());
    localStorage.setItem('mk_web_uwa', userWa.trim());
    localStorage.setItem('mk_web_account_saved', '1');
    setAccountOpen(false);
    notify(`Account saved · IP: ${userIp}`);
  };

  const isLight = theme === 'light';
  const accentBtn =
    theme === 'emerald'
      ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
      : theme === 'crimson'
      ? 'bg-rose-500 text-white hover:bg-rose-400'
      : theme === 'light'
      ? 'bg-sky-600 text-white hover:bg-sky-700'
      : 'bg-[#00FFFF] text-[#031518] hover:bg-cyan-300';

  const cardSurface = isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#111318] border-[#2E3545] text-white';
  const subSurface = isLight ? 'bg-slate-100 border-slate-200 text-slate-800' : 'bg-[#1E232D] border-[#2E3545] text-slate-100';
  const fitClass = aspect === 'contain' ? 'object-contain' : aspect === 'cover' ? 'object-cover' : 'object-fill';

  return (
    <div className="space-y-4">
      {/* Live Broadcast Ticker & Quick Web/PC Controls */}
      <div className={`rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}>
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Tv className="w-4 h-4 text-cyan-400 shrink-0" />
          <p className="text-xs font-medium truncate">
            {settings?.ticker_text || 'MarkoKING Live Tv · Smart Web, PC & Mobile Live TV'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <span className="text-xs font-mono tabular-nums opacity-75">
            {channels.length} Ch · {totalUsers} Users · {formatWatch(watchSeconds)}
          </span>

          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${subSurface}`}
            title="Viewer Account, IP Address & Watch Time"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#00FFFF]" />
            {userName ? `${userName} (${userIp})` : `Create Account (${userIp})`}
          </button>

          <select
            value={theme}
            onChange={(e) => onThemeChange(e.target.value as 'midnight' | 'emerald' | 'crimson' | 'light')}
            aria-label="App Theme"
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${subSurface}`}
          >
            <option value="midnight">Theme: Mobile Black</option>
            <option value="emerald">Theme: Emerald</option>
            <option value="crimson">Theme: Crimson</option>
            <option value="light">Theme: Light</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setNetwork((n) => (n === 'jazz_tv' ? 'zong_tv' : 'jazz_tv'));
              setCategory('all');
              setActiveChannel(null);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap ${subSurface}`}
          >
            {network === 'jazz_tv' ? 'Jazz TV' : 'Zong TV'}
          </button>

          {popups.length > 0 && (
            <button
              type="button"
              onClick={() => setActivePopup(popups[0])}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${subSurface}`}
            >
              <Bell className="w-3.5 h-3.5 text-cyan-400" />
              Alerts ({popups.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => setTheatreMode((t) => !t)}
            title="PC Theatre Mode (L)"
            className={`hidden md:inline-flex px-2.5 py-1.5 text-xs font-medium rounded-lg border items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              theatreMode ? accentBtn : subSurface
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            Theatre
          </button>

          <button
            type="button"
            onClick={openChat}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${subSurface}`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
            Support Chat
          </button>

          <button
            type="button"
            onClick={() => {
              const url = window.location.href;
              navigator.clipboard?.writeText(url).catch(() => {});
              notify('Web TV link copied');
            }}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${subSurface}`}
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
        </div>
      </div>

      {/* Optional Remote Sponsor / Notice Banner */}
      {settings?.sponsor_banner_text && (
        <div className={`rounded-xl border px-4 py-2 flex items-center justify-between gap-3 ${subSurface} border-cyan-400/50`}>
          <span className="text-xs font-semibold truncate">{settings.sponsor_banner_text}</span>
          {settings.sponsor_banner_link && (
            <a
              href={settings.sponsor_banner_link}
              target="_blank"
              rel="noopener noreferrer"
              className={`px-3 py-1 text-xs font-semibold rounded-lg shrink-0 ${accentBtn}`}
            >
              Open
            </a>
          )}
        </div>
      )}

      {/* Dual Responsive Mode: Sticky Native Mobile App Player (<md) + PC Smart TV Grid (>=md) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Main Widescreen Player (Sticky top on mobile so channel list scrolls underneath) */}
        <div
          className={`${
            theatreMode ? 'lg:col-span-12' : 'lg:col-span-8'
          } sticky top-14 lg:static z-30 rounded-2xl border overflow-hidden ${cardSurface}`}
        >
          <div
            ref={stageRef}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button, select, input, a')) return;
              const v = getVideo(activeSlotRef.current);
              if (v && v.paused && activeChannel) {
                v.play()
                  .then(() => setIsPlaying(true))
                  .catch(() => {});
              }
              setStageHudOpen((s) => !s);
            }}
            className="relative w-full aspect-video bg-[#000000] overflow-hidden group cursor-pointer"
          >
            {/* Animated Colorful Bubbles Backdrop */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#040710] via-[#0B172B] to-[#130A29] pointer-events-none overflow-hidden">
              {[
                { left: '8%', size: 28, color: 'from-cyan-300/60 to-cyan-500/10 border-cyan-300/60', dur: '7s', delay: '0s' },
                { left: '20%', size: 20, color: 'from-emerald-300/60 to-emerald-500/10 border-emerald-300/60', dur: '6s', delay: '-1.8s' },
                { left: '34%', size: 38, color: 'from-purple-400/55 to-fuchsia-600/10 border-purple-300/55', dur: '8.5s', delay: '-3.1s' },
                { left: '49%', size: 24, color: 'from-sky-300/60 to-blue-600/10 border-sky-300/60', dur: '6.5s', delay: '-0.9s' },
                { left: '64%', size: 34, color: 'from-amber-300/55 to-orange-500/10 border-amber-300/55', dur: '9s', delay: '-4.2s' },
                { left: '78%', size: 22, color: 'from-rose-400/60 to-pink-600/10 border-rose-300/60', dur: '7.2s', delay: '-2.4s' },
                { left: '89%', size: 30, color: 'from-cyan-300/55 to-indigo-600/10 border-cyan-300/55', dur: '8s', delay: '-5.1s' },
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
                  className={`marko-bubble absolute rounded-full bg-gradient-to-br border ${b.color}`}
                />
              ))}
            </div>

            <video
              ref={videoARef}
              playsInline
              className={`absolute inset-0 w-full h-full ${fitClass} transition-opacity duration-150 ${
                activeSlot === 0 ? 'z-[2] opacity-100' : 'z-[1] opacity-0 pointer-events-none'
              }`}
            />
            <video
              ref={videoBRef}
              playsInline
              className={`absolute inset-0 w-full h-full ${fitClass} transition-opacity duration-150 ${
                activeSlot === 1 ? 'z-[2] opacity-100' : 'z-[1] opacity-0 pointer-events-none'
              }`}
            />

            {/* Pending Seamless Switch Indicator */}
            {pendingChannel && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full bg-black/85 border border-cyan-400/60 text-xs font-mono font-semibold text-cyan-300 whitespace-nowrap tabular-nums">
                Preparing {pendingChannel.name}… {pendingPct}% · ↓ {speedText}
              </div>
            )}

            {/* Channel Quick-Jump OSD */}
            {jumpDigits && (
              <div className="absolute top-3 right-3 z-30 px-3 py-1 rounded-lg bg-black/85 border border-cyan-400 font-mono text-sm font-bold text-cyan-300 tabular-nums">
                CH {jumpDigits}
              </div>
            )}

            {/* MX-Style Floating Player HUD inside Stage (Works on Mobile Tap & PC Hover) */}
            <div
              className={`absolute inset-0 z-25 bg-gradient-to-b from-black/70 via-transparent to-black/80 flex flex-col justify-between p-3 transition-opacity duration-200 ${
                stageHudOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white truncate">{activeChannel?.name || 'Select a Channel'}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAspect((a) => (a === 'contain' ? 'cover' : a === 'cover' ? 'fill' : 'contain'))}
                    className="px-2 py-1 rounded bg-black/70 border border-white/20 text-[10px] font-semibold text-white cursor-pointer"
                  >
                    {aspect === 'contain' ? 'Fit' : aspect === 'cover' ? 'Crop' : 'Fill'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    className="px-2 py-1 rounded bg-black/70 border border-white/20 text-[10px] font-semibold text-white cursor-pointer"
                  >
                    Full
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => zapChannel(-1)}
                  className="w-10 h-10 rounded-full bg-black/65 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                  title="Previous Channel"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-13 h-13 rounded-full bg-black/75 border-2 border-[#00FFFF] text-white flex items-center justify-center cursor-pointer"
                  title="Play / Pause"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => zapChannel(1)}
                  className="w-10 h-10 rounded-full bg-black/65 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                  title="Next Channel"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextMute = !isMuted;
                      setIsMuted(nextMute);
                      setMutedByAutoplay(false);
                      const v = getVideo(activeSlotRef.current);
                      if (v) v.muted = nextMute;
                    }}
                    className="px-2 py-0.5 rounded bg-black/70 border border-white/20 text-white cursor-pointer"
                  >
                    {isMuted ? 'Muted' : 'Audio'}
                  </button>
                  <span className="font-bold text-[#E50914]">● LIVE</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-black/75 border border-[#00FFFF]/40 font-mono text-[#00FFFF] tabular-nums">
                  ↓ {speedText}
                </span>
              </div>
            </div>

            {/* Tap to Unmute Banner when Browser Muted Autoplay */}
            {mutedByAutoplay && isPlaying && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const v = getVideo(activeSlotRef.current);
                  if (v) {
                    v.muted = false;
                    v.volume = volume / 100;
                  }
                  setIsMuted(false);
                  setMutedByAutoplay(false);
                }}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-[#00FFFF] text-[#031518] text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
              >
                🔇 Tap to Unmute Sound
              </button>
            )}

            {/* Animated Loader Overlay (Only when loadingPct !== null) */}
            {loadingPct !== null && (
              <div className="absolute inset-0 z-20 bg-[#040710]/45 flex flex-col items-center justify-center p-4 text-center pointer-events-none">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-[3px] border-cyan-400/20 border-t-cyan-400 border-r-emerald-400 animate-spin" />
                  <div className="w-10 h-10 rounded-full bg-slate-900/80 border border-cyan-400/50 flex items-center justify-center gap-0.5">
                    <span style={{ '--dur': '0.7s', '--delay': '0s' } as React.CSSProperties} className="marko-eq-bar w-1 h-4 rounded-full bg-cyan-400" />
                    <span style={{ '--dur': '0.55s', '--delay': '-0.2s' } as React.CSSProperties} className="marko-eq-bar w-1 h-5 rounded-full bg-emerald-400" />
                    <span style={{ '--dur': '0.8s', '--delay': '-0.4s' } as React.CSSProperties} className="marko-eq-bar w-1 h-4 rounded-full bg-purple-400" />
                  </div>
                </div>
                <span className="mt-2.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-emerald-600/85 via-cyan-600/85 to-violet-600/85 text-xs font-bold text-white">
                  {settings?.app_name || 'MarkoKING Live Tv'}
                </span>
                <span className="mt-1.5 text-sm font-semibold text-white">
                  {activeChannel?.name || 'Select a Channel'}
                </span>
                <span className="mt-1 text-xs font-mono font-semibold text-cyan-300 tabular-nums">
                  Loading... {loadingPct}%
                </span>
              </div>
            )}

            {/* Clickable Play Button when Paused / Waiting for Tap */}
            {loadingPct === null && !isPlaying && activeChannel && (
              <div className="absolute inset-0 z-20 bg-black/45 flex flex-col items-center justify-center gap-2 p-4 text-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const v = getVideo(activeSlotRef.current);
                    if (v) {
                      v.muted = false;
                      setIsMuted(false);
                      v.play()
                        .then(() => setIsPlaying(true))
                        .catch(() => {
                          v.muted = true;
                          setIsMuted(true);
                          v.play().then(() => { setIsPlaying(true); setMutedByAutoplay(true); }).catch(() => {});
                        });
                    }
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#00FFFF] text-[#031518] text-xs font-bold inline-flex items-center gap-2 shadow-xl cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Tap to Play {activeChannel.name}
                </button>
              </div>
            )}

            {/* Admin Maintenance Lockout */}
            {settings?.maintenance_mode && (
              <div className="absolute inset-0 z-40 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center">
                <h3 className="text-xl font-bold text-white">Maintenance Mode Active</h3>
                <p className="mt-2 max-w-md text-sm text-slate-300">{settings.maintenance_message}</p>
              </div>
            )}
          </div>

          {/* Smart Player Controls Bar (Desktop / PC Smart TV Only — Mobile uses clean MX stage HUD) */}
          <div className="hidden md:flex p-3.5 border-t border-slate-800/40 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{activeChannel?.name || 'Select a Channel'}</div>
              <div className="text-xs font-mono opacity-75 tabular-nums">
                {autoTier} · ↓ {speedText}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => zapChannel(-1)}
                title="Previous Channel (Arrow Up)"
                className={`p-2 rounded-lg border cursor-pointer ${subSurface}`}
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${accentBtn}`}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => zapChannel(1)}
                title="Next Channel (Arrow Down)"
                className={`p-2 rounded-lg border cursor-pointer ${subSurface}`}
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 px-2">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className="cursor-pointer"
                  title="Mute (M)"
                >
                  {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    setIsMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="w-16 accent-cyan-400 cursor-pointer"
                />
              </div>

              <select
                value={selectedLevel}
                onChange={(e) => {
                  const lvl = Number(e.target.value);
                  setSelectedLevel(lvl);
                  const h = getHls(activeSlotRef.current);
                  if (h) h.currentLevel = lvl;
                }}
                className={`px-2.5 py-1.5 text-xs rounded-lg border cursor-pointer ${subSurface}`}
              >
                <option value={-1}>Auto ({autoTier})</option>
                {hlsLevels.map((l) => (
                  <option key={l.index} value={l.index}>
                    {l.height}p
                  </option>
                ))}
              </select>

              <select
                value={playbackSpeed}
                onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                aria-label="Playback Speed"
                className={`hidden sm:inline-block px-2 py-1.5 text-xs rounded-lg border cursor-pointer ${subSurface}`}
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2.0x</option>
              </select>

              <button
                type="button"
                onClick={() => setAspect((a) => (a === 'contain' ? 'cover' : a === 'cover' ? 'fill' : 'contain'))}
                className={`px-2.5 py-1.5 text-xs rounded-lg border inline-flex items-center gap-1 cursor-pointer ${subSurface}`}
                title="Aspect Ratio"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {aspect === 'contain' ? 'Fit' : aspect === 'cover' ? 'Crop' : 'Fill'}
              </button>

              <button
                type="button"
                onClick={() => setSleepMinutes((m) => (m === 0 ? 15 : m === 15 ? 30 : m === 30 ? 60 : 0))}
                className={`px-2.5 py-1.5 text-xs rounded-lg border inline-flex items-center gap-1 cursor-pointer ${subSurface}`}
                title="Sleep Timer"
              >
                <Clock className="w-3.5 h-3.5" />
                {sleepMinutes > 0 ? `${sleepMinutes}m` : 'Timer'}
              </button>

              <button
                type="button"
                onClick={togglePip}
                className={`p-2 rounded-lg border cursor-pointer hidden sm:inline-flex ${subSurface}`}
                title="Picture in Picture"
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className={`p-2 rounded-lg border cursor-pointer ${subSurface}`}
                title="Fullscreen (F)"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* PC Keyboard Shortcuts Legend */}
          <div className="hidden sm:flex items-center justify-between px-4 py-2 text-[11px] font-mono opacity-75 border-t border-slate-800/30">
            <span>PC Keys: ↑/↓ Zap · 0-9 Jump · Space Play · M Mute · F Full · L Theatre · / Search</span>
            <span>Dual-Slot Pre-Buffering Active</span>
          </div>
        </div>

        {/* Right Smart Channel Guide */}
        <div
          className={`${
            theatreMode ? 'lg:col-span-12 lg:h-[420px]' : 'lg:col-span-4 lg:h-[580px]'
          } rounded-2xl border p-4 flex flex-col gap-3 pb-16 md:pb-4 ${cardSurface}`}
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 opacity-60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search channels… (/)"
                className={`w-full pl-8 pr-3 py-2 text-xs rounded-lg border focus:outline-none focus:border-cyan-400 ${subSurface}`}
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlineOnly((o) => !o)}
              title="Show Online Channels Only"
              className={`px-2.5 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                onlineOnly ? accentBtn : subSurface
              }`}
            >
              Online
            </button>
            <button
              type="button"
              onClick={() => setListMode((l) => !l)}
              title="Toggle Grid / List Layout"
              className={`hidden sm:inline-flex p-2 rounded-lg border cursor-pointer ${subSurface}`}
            >
              {listMode ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => syncBootstrap(true)}
              title="Refresh Channels"
              className={`p-2 rounded-lg border cursor-pointer ${subSurface}`}
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg capitalize shrink-0 cursor-pointer ${
                  category === cat ? accentBtn : `${subSurface} opacity-80 hover:opacity-100`
                }`}
              >
                {cat === 'favorites' ? '★ Favorites' : cat}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto pr-1">
            {filteredChannels.length === 0 ? (
              <div className="py-12 text-center text-xs opacity-70">
                {syncing ? 'Syncing channels…' : 'No channels match your filter.'}
              </div>
            ) : (
              <div
                className={
                  listMode
                    ? 'grid grid-cols-1 gap-2'
                    : theatreMode
                    ? 'grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-8 gap-2'
                    : 'grid grid-cols-3 gap-2'
                }
              >
                {filteredChannels.map((ch, idx) => {
                  const active = activeChannel?.id === ch.id && activeChannel?.network === ch.network;
                  const key = `${ch.network}_${ch.id}`;
                  const st = statuses[key] || 'checking';
                  const isFav = favorites.includes(ch.id);
                  return (
                    <div
                      key={key}
                      onClick={() => switchChannel(ch)}
                      className={`relative p-2.5 rounded-2xl border cursor-pointer transition-colors ${
                        listMode ? 'flex items-center gap-3 text-left' : 'text-center flex flex-col items-center gap-1.5'
                      } ${active ? 'border-[#00FFFF] bg-[#00FFFF]/10' : `${cardSurface} hover:border-[#00FFFF]/60`}`}
                    >
                      {active ? (
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#E50914] text-white text-[8px] font-bold">
                          PLAYING
                        </span>
                      ) : (
                        <span className="absolute top-1.5 right-1.5 text-[9px] font-mono opacity-55 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFav(ch.id);
                        }}
                        className={listMode ? 'cursor-pointer shrink-0' : 'absolute top-1.5 left-1.5 cursor-pointer'}
                        title="Favorite"
                      >
                        <Star className={`w-3.5 h-3.5 ${isFav ? 'text-[#00FFFF] fill-[#00FFFF]' : 'opacity-40'}`} />
                      </button>

                      <div className={`${listMode ? 'w-14 h-9 shrink-0' : 'w-full h-12'} flex items-center justify-center relative`}>
                        <img
                          src={ch.logo}
                          alt={ch.name}
                          referrerPolicy="no-referrer"
                          className={`max-h-10 max-w-full object-contain ${st === 'offline' ? 'opacity-45' : ''}`}
                        />
                        <span
                          className={`absolute bottom-0 right-0 px-1 py-0.5 rounded text-[8px] font-bold bg-black/85 ${
                            st === 'online'
                              ? 'text-[#22C55E]'
                              : st === 'geo_blocked'
                              ? 'text-[#00FFFF]'
                              : st === 'offline'
                              ? 'text-[#E50914]'
                              : 'text-[#F59E0B]'
                          }`}
                        >
                          {st === 'online' ? 'Online' : st === 'geo_blocked' ? 'PK Live' : st === 'offline' ? 'Offline' : 'Check'}
                        </span>
                      </div>
                      <div className="w-full min-w-0">
                        <div className="text-[11.5px] font-semibold truncate w-full">{ch.name}</div>
                        <div className="text-[9.5px] opacity-60 capitalize truncate">{ch.main_category || 'Live'}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Native-Style Mobile Bottom App Nav Bar (< md only) */}
      <div className={`md:hidden fixed bottom-0 inset-x-0 z-40 h-14 border-t grid grid-cols-5 ${cardSurface}`}>
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            category === 'all' ? 'text-[#00FFFF]' : 'opacity-70'
          }`}
        >
          <Tv className="w-4 h-4" />
          Live TV
        </button>
        <button
          type="button"
          onClick={() => setCategory('favorites')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            category === 'favorites' ? 'text-[#00FFFF]' : 'opacity-70'
          }`}
        >
          <Star className="w-4 h-4" />
          Favorites
        </button>
        <button
          type="button"
          onClick={() => searchRef.current?.focus()}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold opacity-70 cursor-pointer"
        >
          <Search className="w-4 h-4" />
          Search
        </button>
        <button
          type="button"
          onClick={() => setAccountOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold opacity-80 cursor-pointer"
        >
          <UserCheck className="w-4 h-4 text-[#00FFFF]" />
          Account
        </button>
        <button
          type="button"
          onClick={openChat}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold opacity-70 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          Chat
        </button>
      </div>

      {/* Admin Broadcast Popup Modal */}
      {activePopup && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-2xl border p-5 space-y-3 ${cardSurface}`}>
            <div className="text-xs font-semibold text-cyan-400">Admin Announcement</div>
            {activePopup.media_url && (
              <img src={activePopup.media_url} alt="Announcement" referrerPolicy="no-referrer" className="w-full max-h-48 object-cover rounded-xl" />
            )}
            <p className="text-sm">{activePopup.msg}</p>
            <div className="flex justify-end gap-2">
              {activePopup.link && (
                <a href={activePopup.link} target="_blank" rel="noopener noreferrer" className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${accentBtn}`}>
                  Open Link
                </a>
              )}
              <button type="button" onClick={() => setActivePopup(null)} className={`px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${subSurface}`}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Support Chat Modal */}
      {chatOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-2xl border p-5 space-y-3 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Admin Support Chat (ID: {userIdRef.current})</span>
              <button type="button" onClick={() => setChatOpen(false)} className="text-xs opacity-70 hover:opacity-100 cursor-pointer">
                Close
              </button>
            </div>
            <div className="h-52 overflow-y-auto rounded-xl bg-black/40 border border-slate-800 p-3 space-y-2 text-xs">
              {chats.length === 0 ? (
                <div className="text-center opacity-60 pt-16">No messages yet. Ask Admin anything.</div>
              ) : (
                chats.map((c, i) => (
                  <div key={i} className={c.from_admin ? 'text-cyan-300' : 'text-right'}>
                    <span className="font-semibold">{c.from_admin ? 'Admin: ' : 'You: '}</span>
                    {c.msg}
                  </div>
                ))
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={chatMsg}
                onChange={(e) => setChatMsg(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                placeholder="Write a message to Admin…"
                className={`flex-1 px-3 py-2 text-xs rounded-lg border ${subSurface}`}
              />
              <button type="button" onClick={sendChat} className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${accentBtn}`}>
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {accountOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={saveAccountProfile} className={`w-full max-w-md rounded-2xl border p-5 space-y-3 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#00FFFF]">Create Account &amp; Watch Stats</h3>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('mk_web_account_saved', '1');
                  setAccountOpen(false);
                }}
                className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
              >
                Skip
              </button>
            </div>
            <p className="text-xs opacity-75">
              Your Mobile/PC IP address is detected automatically and your watch time is synced to the Admin Panel leaderboard.
            </p>
            <div className={`grid grid-cols-3 gap-2 rounded-xl border p-3 text-xs ${subSurface}`}>
              <div>
                <div className="text-[10px] opacity-65">IP ADDRESS</div>
                <div className="font-mono font-semibold text-[#00FFFF] truncate">{userIp}</div>
              </div>
              <div>
                <div className="text-[10px] opacity-65">DEVICE</div>
                <div className="font-semibold">{deviceType}</div>
              </div>
              <div>
                <div className="text-[10px] opacity-65">WATCH TIME</div>
                <div className="font-mono font-semibold text-[#22C55E]">{formatWatch(watchSeconds)}</div>
              </div>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="opacity-75">Your Name (min 3 letters)</span>
              <input
                type="text"
                required
                minLength={3}
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Enter your name"
                className={`w-full px-3 py-2 text-xs rounded-lg border ${subSurface}`}
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="opacity-75">WhatsApp / Phone (Optional)</span>
              <input
                type="text"
                value={userWa}
                onChange={(e) => setUserWa(e.target.value)}
                placeholder="03001234567"
                className={`w-full px-3 py-2 text-xs rounded-lg border ${subSurface}`}
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button type="submit" className={`w-full py-2.5 text-xs font-bold rounded-lg cursor-pointer ${accentBtn}`}>
                Save Account &amp; Watch Live
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('mk_web_account_saved', '1');
                  setAccountOpen(false);
                }}
                className={`w-full py-2.5 text-xs font-semibold rounded-lg border cursor-pointer ${subSurface}`}
              >
                Continue as Guest
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#111318] border border-[#00FFFF]/60 text-xs font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
