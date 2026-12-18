import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  KeyRound,
  Lock,
  Maximize2,
  Megaphone,
  Minimize2,
  Monitor,
  Moon,
  Radio,
  RefreshCw,
  Repeat,
  Shield,
  Sun,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  buildLocalTvPayloadFromStorage,
  decodePublicKioskPayload,
  expandCompactRadarData,
  KIOSK_LIVE_BROADCAST_CHANNEL,
  KioskBroadcastPayload,
  KioskUrlMode,
  loadCachedKioskPayload,
  saveCachedKioskPayload,
  unlockPinKioskPayload,
} from '../utils/kioskShareUtils';
import { SchoolSettings } from '../types/workerMessages';
import { LiveRadarExternalOverrides } from '../utils/liveSchoolRadarUtils';
import { LiveSchoolRadarPanel } from './LiveSchoolRadarPanel';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallControls';
import { subscribeToCloudKioskBoard } from '../services/kioskCloudSyncService';

interface StandaloneKioskPageProps {
  mode: Exclude<KioskUrlMode, { kind: 'none' }>;
}

const DAY_NAMES_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const MONTH_NAMES_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

function parseMinutes(hhmm: string): number | null {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function getInitials(fullName: string): string {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'Ö';
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('tr-TR');
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs} sa ${String(mins).padStart(2, '0')} dk`;
  return `${mins} dk ${String(secs).padStart(2, '0')} sn`;
}

export const StandaloneKioskPage: React.FC<StandaloneKioskPageProps> = ({ mode }) => {
  const [payload, setPayload] = useState<KioskBroadcastPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorText, setErrorText] = useState<string>('');
  const [usingOfflineCache, setUsingOfflineCache] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(0);

  // PIN gate state
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');
  const [pinChecking, setPinChecking] = useState<boolean>(false);
  const [needsPin, setNeedsPin] = useState<boolean>(mode.kind === 'inline_pin');

  // Display state
  const [now, setNow] = useState<Date>(() => new Date());
  const [boardView, setBoardView] = useState<'board' | 'radar'>('board');
  const [darkBoard, setDarkBoard] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('kuantum_kiosk_theme');
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
    } catch {
      // ignore
    }
    return true;
  });
  const [tvScale, setTvScale] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kuantum_kiosk_tv_scale') === 'large';
    } catch {
      return false;
    }
  });
  const [autoCycleSec, setAutoCycleSec] = useState<0 | 30 | 60>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Live 1-second clock
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Keep TV / kiosk screen awake via Screen Wake Lock API when supported
  useEffect(() => {
    let sentinel: { release?: () => Promise<void> } | null = null;
    const requestLock = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          sentinel = await nav.wakeLock.request('screen');
        }
      } catch {
        // ignore if unsupported or hidden tab
      }
    };
    requestLock();
    const onVis = () => {
      if (document.visibilityState === 'visible') requestLock();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      try {
        sentinel?.release?.();
      } catch {
        // ignore
      }
    };
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Update document title to school name
  useEffect(() => {
    if (payload?.schoolName) {
      document.title = `${payload.schoolName} · Dijital Pano`;
    }
  }, [payload?.schoolName]);

  // Fetch helper for ?pano=okul or ?pano=url&src=...
  const fetchRemoteJson = useCallback(async (url: string, silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const sep = url.includes('?') ? '&' : '?';
      const resp = await fetch(`${url}${sep}t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as KioskBroadcastPayload;
      if (!data || data.v !== 1 || !data.schoolName) {
        throw new Error('Geçersiz pano verisi');
      }
      setPayload(data);
      saveCachedKioskPayload(data);
      setUsingOfflineCache(false);
      setErrorText('');
      setLastSyncedAt(Date.now());
    } catch {
      const cached = loadCachedKioskPayload();
      if (cached) {
        setPayload(cached);
        setUsingOfflineCache(true);
        setErrorText('');
      } else {
        setErrorText(
          mode.kind === 'okul'
            ? 'Sunucuda güncel pano dosyası (/pano-data.json) bulunamadı. İdare ekranındaki Dijital Pano → Paylaş / TV Linki bölümünden pano-data.json indirip yayın klasörüne yükleyebilirsiniz.'
            : 'Harici pano bağlantısına ulaşılamadı. Bağlantının geçerli bir pano JSON dosyası olduğundan emin olun.'
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mode.kind]);

  // Initial load & live sync per mode
  useEffect(() => {
    setErrorText('');
    setUsingOfflineCache(false);

    if (mode.kind === 'inline_public') {
      const decoded = decodePublicKioskPayload(mode.encoded);
      if (decoded) {
        setPayload(decoded);
        saveCachedKioskPayload(decoded);
        setLastSyncedAt(decoded.ts || Date.now());
      } else {
        setErrorText('Bu pano bağlantısı eksik veya bozuk görünüyor. Lütfen idareden güncel bağlantıyı isteyin.');
      }
      setLoading(false);
      return;
    }

    if (mode.kind === 'inline_pin') {
      setNeedsPin(true);
      const storageKey = `kuantum_kiosk_pin_${mode.salt}`;
      const savedPin = (() => {
        try {
          return sessionStorage.getItem(storageKey) || '';
        } catch {
          return '';
        }
      })();
      if (savedPin) {
        unlockPinKioskPayload(mode.salt, mode.tag, mode.cipher, savedPin).then((decoded) => {
          if (decoded) {
            setPayload(decoded);
            setNeedsPin(false);
            setLastSyncedAt(decoded.ts || Date.now());
          }
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
      return;
    }

    if (mode.kind === 'tv') {
      const refreshLocal = () => {
        const snap = buildLocalTvPayloadFromStorage(new Date());
        if (snap) {
          setPayload(snap);
          setLastSyncedAt(Date.now());
          setErrorText('');
        } else {
          setErrorText(
            'Bu tarayıcıda kayıtlı okul verisi bulunamadı. 2. Ekran Canlı TV modu, idare panelinin açık olduğu aynı bilgisayarda çalışır. Farklı bir cihazdan izlemek için Anlık Paylaşım Linkini veya Sabit Vercel Linkini (?pano=okul) kullanın.'
          );
        }
        setLoading(false);
      };
      refreshLocal();

      const onStorage = () => refreshLocal();
      window.addEventListener('storage', onStorage);
      let ch: BroadcastChannel | null = null;
      try {
        if ('BroadcastChannel' in window) {
          ch = new BroadcastChannel(KIOSK_LIVE_BROADCAST_CHANNEL);
          ch.onmessage = () => refreshLocal();
        }
      } catch {
        // ignore
      }
      const intervalId = window.setInterval(refreshLocal, 30000);
      return () => {
        window.removeEventListener('storage', onStorage);
        window.clearInterval(intervalId);
        try {
          ch?.close();
        } catch {
          // ignore
        }
      };
    }

    if (mode.kind === 'okul') {
      fetchRemoteJson('/pano-data.json');
      const id = window.setInterval(() => fetchRemoteJson('/pano-data.json', true), 60000);
      return () => window.clearInterval(id);
    }

    if (mode.kind === 'cloud') {
      setLoading(true);
      const unsubscribe = subscribeToCloudKioskBoard(mode.boardId, {
        onData: (data) => {
          setPayload(data);
          saveCachedKioskPayload(data);
          setUsingOfflineCache(false);
          setErrorText('');
          setLastSyncedAt(Date.now());
          setLoading(false);
        },
        onNotFound: () => {
          const cached = loadCachedKioskPayload();
          if (cached) {
            setPayload(cached);
            setUsingOfflineCache(true);
            setErrorText('');
          } else {
            setErrorText(
              'Bu canlı pano henüz yayınlanmadı. İdare bilgisayarındaki Dijital Pano → Link / Yansıt bölümünden "Canlı Yayını Başlat" butonuna basın.'
            );
          }
          setLoading(false);
        },
        onError: (friendlyMessage) => {
          const cached = loadCachedKioskPayload();
          if (cached) {
            setPayload(cached);
            setUsingOfflineCache(true);
            setErrorText('');
          } else {
            setErrorText(friendlyMessage);
          }
          setLoading(false);
        },
      });
      return () => unsubscribe();
    }

    if (mode.kind === 'remote_url') {
      fetchRemoteJson(mode.src);
      const id = window.setInterval(() => fetchRemoteJson(mode.src, true), 60000);
      return () => window.clearInterval(id);
    }
  }, [mode, fetchRemoteJson]);

  // Optional TV auto-cycle between Pano & Canlı Radar
  const hasRadar = Boolean(payload?.radar && payload.radar.classes.length > 0);
  useEffect(() => {
    if (!hasRadar || autoCycleSec === 0) return;
    const id = window.setInterval(() => {
      setBoardView((prev) => (prev === 'board' ? 'radar' : 'board'));
    }, autoCycleSec * 1000);
    return () => window.clearInterval(id);
  }, [hasRadar, autoCycleSec]);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode.kind !== 'inline_pin') return;
    const clean = pinInput.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) {
      setPinError('Lütfen 4 haneli PIN kodunu girin.');
      return;
    }
    setPinChecking(true);
    setPinError('');
    const decoded = await unlockPinKioskPayload(mode.salt, mode.tag, mode.cipher, clean);
    setPinChecking(false);
    if (decoded) {
      try {
        sessionStorage.setItem(`kuantum_kiosk_pin_${mode.salt}`, clean);
      } catch {
        // ignore
      }
      setPayload(decoded);
      setNeedsPin(false);
      setLastSyncedAt(decoded.ts || Date.now());
    } else {
      setPinError('PIN kodu hatalı. Lütfen idareden aldığınız 4 haneli kodu tekrar deneyin.');
      setPinInput('');
    }
  };

  const toggleDarkBoard = () => {
    setDarkBoard((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('kuantum_kiosk_theme', next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleTvScale = () => {
    setTvScale((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('kuantum_kiosk_tv_scale', next ? 'large' : 'standard');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && rootRef.current) {
        await rootRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const cycleAutoRotate = () => {
    setAutoCycleSec((prev) => (prev === 0 ? 30 : prev === 30 ? 60 : 0));
  };

  // Expand compact radar data for read-only LiveSchoolRadarPanel
  const radarProps = useMemo(() => {
    if (!payload?.radar || payload.radar.classes.length === 0) return null;
    const expanded = expandCompactRadarData(
      payload.radar,
      payload.activeDays.length,
      payload.periods.length
    );

    const lessonTimes = payload.periods.map((p) => ({
      start: payload.periodTimes?.[p]?.start || '',
      end: payload.periodTimes?.[p]?.end || '',
    }));

    const radarSchoolSettings: SchoolSettings = {
      weekDays: payload.activeDays.map((d) => ({
        id: d.id,
        name: d.name,
        periods: d.periods || payload.periods.length || 8,
        active: true,
      })),
      lessonTimes,
    };

    const teacherStatuses: Record<string, string> = {};
    Object.entries(payload.absentStatusMap || {}).forEach(([t, st]) => {
      if (typeof st === 'string') {
        teacherStatuses[`${payload.dateIso}_${t}`] = st;
      }
    });

    const coverAssignments: Record<string, string> = {};
    (payload.coverRows || []).forEach((r) => {
      if (r.coverTeacher) {
        const pIdx = payload.periods.indexOf(r.period);
        const resolvedIdx = pIdx >= 0 ? pIdx : Math.max(0, r.period - 1);
        coverAssignments[`${payload.dateIso}_${r.absentTeacher}_${resolvedIdx}`] = r.coverTeacher;
      }
    });

    const dutyTeachersMap = new Map<string, string>();
    (payload.locations || []).forEach((loc, idx) => {
      (payload.shifted?.[idx] || []).forEach((t) => {
        if (t) dutyTeachersMap.set(t, loc);
      });
    });

    const externalOverrides: LiveRadarExternalOverrides = {
      teacherStatuses,
      coverAssignments,
      dutyTeachersMap,
      dutyDateKey: payload.dateIso,
    };

    return {
      ...expanded,
      schoolSettings: radarSchoolSettings,
      externalOverrides,
    };
  }, [payload]);

  // Bell status live calculation
  const bellStatus = useMemo(() => {
    const periodsList = payload?.periods || [];
    const periodTimes = payload?.periodTimes || {};
    const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const sortedPeriods = [...periodsList].sort((a, b) => a - b);

    const timeline = sortedPeriods.map((p) => {
      const times = periodTimes[p];
      const startMin = times ? parseMinutes(times.start) : null;
      const endMin = times ? parseMinutes(times.end) : null;
      const startSec = startMin !== null ? startMin * 60 : null;
      const endSec = endMin !== null ? endMin * 60 : null;
      let status: 'past' | 'current' | 'upcoming' = 'upcoming';
      if (startSec !== null && endSec !== null) {
        if (nowSec >= endSec) status = 'past';
        else if (nowSec >= startSec && nowSec < endSec) status = 'current';
      }
      return { period: p, start: times?.start || '', end: times?.end || '', startSec, endSec, status };
    });

    const activeSlot = timeline.find((t) => t.status === 'current');
    if (activeSlot && activeSlot.startSec !== null && activeSlot.endSec !== null) {
      const total = Math.max(1, activeSlot.endSec - activeSlot.startSec);
      const elapsed = Math.max(0, nowSec - activeSlot.startSec);
      const remaining = Math.max(0, activeSlot.endSec - nowSec);
      return {
        state: 'in_lesson' as const,
        label: `${activeSlot.period}. Ders Devam Ediyor`,
        sublabel: `${activeSlot.start} – ${activeSlot.end}`,
        remainingText: formatCountdown(remaining),
        remainingCaption: 'Teneffüse kalan',
        progressPct: Math.min(100, Math.max(0, (elapsed / total) * 100)),
        timeline,
      };
    }

    const nextSlot = timeline.find((t) => t.startSec !== null && t.startSec > nowSec);
    if (nextSlot && nextSlot.startSec !== null) {
      const prevSlot = [...timeline].reverse().find((t) => t.endSec !== null && t.endSec <= nowSec);
      const remaining = Math.max(0, nextSlot.startSec - nowSec);
      const breakStart = prevSlot?.endSec ?? Math.max(0, nextSlot.startSec - 900);
      const breakTotal = Math.max(1, nextSlot.startSec - breakStart);
      const breakElapsed = Math.max(0, nowSec - breakStart);
      return {
        state: 'break' as const,
        label: prevSlot ? 'Teneffüs' : 'İlk Ders Bekleniyor',
        sublabel: `Sıradaki: ${nextSlot.period}. Ders (${nextSlot.start})`,
        remainingText: formatCountdown(remaining),
        remainingCaption: `${nextSlot.period}. derse kalan`,
        progressPct: Math.min(100, Math.max(0, (breakElapsed / breakTotal) * 100)),
        timeline,
      };
    }

    return {
      state: 'finished' as const,
      label: timeline.some((t) => t.startSec !== null) ? 'Ders Günü Tamamlandı' : 'Zil Saatleri Tanımlı Değil',
      sublabel: 'İyi dinlenmeler dileriz',
      remainingText: '—',
      remainingCaption: 'Son ders tamamlandı',
      progressPct: 100,
      timeline,
    };
  }, [now, payload]);

  const timeString = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const secondsString = String(now.getSeconds()).padStart(2, '0');
  const dateString = `${now.getDate()} ${MONTH_NAMES_TR[now.getMonth()]} ${now.getFullYear()} · ${DAY_NAMES_TR[now.getDay()]}`;

  // Surface tokens (Obsidian TV Dark vs Warm Porcelain Light)
  const bgCanvas = darkBoard ? 'bg-[#0B101D] text-[#F1F5F9]' : 'bg-[#F5F4F0] text-[#141926]';
  const surfaceCard = darkBoard ? 'bg-[#131B2E] border-[#1F2A44]' : 'bg-white border-[#E4E1D8]';
  const surfaceSubtle = darkBoard ? 'bg-[#0F1627] border-[#1E2942]' : 'bg-[#FAF9F5] border-[#EAE7DF]';
  const borderHairline = darkBoard ? 'border-[#1F2A44]' : 'border-[#E6E3DC]';
  const textMuted = darkBoard ? 'text-[#94A3B8]' : 'text-[#5A6275]';
  const textSubtle = darkBoard ? 'text-[#64748B]' : 'text-[#7A8294]';
  const accentText = darkBoard ? 'text-[#93C5FD]' : 'text-[#26356B]';

  // ---- PIN GATE ----
  if (needsPin && mode.kind === 'inline_pin') {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 ${bgCanvas}`}>
        <div className={`w-full max-w-sm rounded-2xl border p-6 shadow-xl ${surfaceCard}`}>
          <div className="w-12 h-12 rounded-2xl bg-[#26356B] text-white flex items-center justify-center mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-extrabold tracking-tight">Öğretmenler Odası Dijital Pano</h1>
          <p className={`text-sm mt-1.5 leading-relaxed ${textMuted}`}>
            Bu canlı pano 4 haneli erişim PIN kodu ile korunmaktadır. Devam etmek için okul idaresinin paylaştığı kodu girin.
          </p>

          <form onSubmit={handlePinSubmit} className="mt-5 space-y-3">
            <div className="relative">
              <KeyRound className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${textSubtle}`} />
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  if (pinError) setPinError('');
                }}
                placeholder="4 haneli PIN"
                className={`w-full h-12 pl-10 pr-4 rounded-xl border text-center text-xl font-mono tracking-[0.5em] font-extrabold outline-none focus:ring-2 focus:ring-[#26356B]/40 ${
                  darkBoard
                    ? 'bg-[#0B101D] border-[#263352] text-white placeholder:text-[#475569] placeholder:tracking-normal placeholder:text-sm'
                    : 'bg-[#F7F6F2] border-[#DCD8CE] text-[#141926] placeholder:text-[#8E96A8] placeholder:tracking-normal placeholder:text-sm'
                }`}
              />
            </div>

            {pinError && (
              <div className="flex items-start gap-2 text-xs font-semibold text-[#F87171] bg-[#7F1D1D]/20 border border-[#991B1B]/40 rounded-xl px-3 py-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{pinError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={pinChecking || pinInput.length < 4}
              className="w-full min-h-[48px] rounded-xl bg-[#26356B] hover:bg-[#1D2A57] disabled:opacity-45 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
            >
              {pinChecking ? 'Doğrulanıyor...' : 'Panoyu Aç'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---- LOADING / ERROR ----
  if (loading) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center p-6 ${bgCanvas}`}>
        <div className="w-10 h-10 rounded-xl border-2 border-[#26356B] border-t-transparent animate-spin mb-3" />
        <p className={`text-sm font-semibold ${textMuted}`}>Dijital Pano yükleniyor...</p>
      </div>
    );
  }

  if (errorText || !payload) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 ${bgCanvas}`}>
        <div className={`w-full max-w-md rounded-2xl border p-6 shadow-xl ${surfaceCard}`}>
          <div className="w-11 h-11 rounded-xl bg-[#FEE2E2] dark:bg-[#4C1D24] text-[#B91C1C] dark:text-[#FCA5A5] flex items-center justify-center mb-3.5">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h1 className="text-base font-extrabold">Dijital Pano Açılamadı</h1>
          <p className={`text-sm mt-2 leading-relaxed ${textMuted}`}>
            {errorText || 'Pano verisi okunamadı.'}
          </p>
          {(mode.kind === 'okul' || mode.kind === 'remote_url') && (
            <button
              type="button"
              onClick={() =>
                fetchRemoteJson(mode.kind === 'okul' ? '/pano-data.json' : mode.src)
              }
              className="mt-4 min-h-[44px] px-4 rounded-xl bg-[#26356B] hover:bg-[#1D2A57] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Tekrar Dene</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const coveredCount = payload.coverRows.filter((r) => r.coverTeacher).length;
  const uncoveredCount = payload.coverRows.length - coveredCount;
  const absentCount = Object.keys(payload.absentStatusMap || {}).length;
  const activeTeachersCount = Math.max(0, (payload.totalTeachers || 0) - absentCount);
  const lastSyncStr = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
    : '';
  const sourceLabel =
    mode.kind === 'tv'
      ? 'Canlı TV Senkronizasyonu'
      : mode.kind === 'cloud'
        ? 'Anlık Bulut Senkronizasyonu'
        : mode.kind === 'okul'
          ? 'Otomatik Güncel Pano'
          : mode.kind === 'remote_url'
            ? 'Uzaktan Pano Yayını'
            : 'Salt Okunur Pano';

  return (
    <div ref={rootRef} className={`min-h-screen flex flex-col transition-colors duration-200 ${bgCanvas}`}>
      {/* Sticky Single-Row Top Header */}
      <header
        className={`sticky top-0 z-30 shrink-0 px-3 sm:px-6 h-14 sm:h-16 border-b ${borderHairline} flex items-center justify-between gap-2 sm:gap-4 backdrop-blur-md ${
          darkBoard ? 'bg-[#0D1322]/95' : 'bg-white/95'
        }`}
      >
        {/* Left: School Name + Date */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#26356B] text-white flex items-center justify-center shrink-0">
            <Monitor className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="font-extrabold tracking-tight truncate text-sm sm:text-base leading-tight">
              {payload.schoolName}
            </h1>
            <div className={`text-[11px] font-medium truncate ${textMuted}`}>
              {dateString}
              {lastSyncStr && (
                <span className="hidden sm:inline">
                  {' · '}
                  {sourceLabel} ({lastSyncStr})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center: Desktop Pano | Canlı Radar Switcher */}
        {hasRadar && (
          <div
            role="tablist"
            aria-label="Dijital Pano Görünümü"
            className={`hidden md:flex items-center p-1 rounded-xl border shrink-0 ${
              darkBoard
                ? 'bg-[#0B101D] border-[#1F2A44]'
                : 'bg-[#F0EFEA] border-[#E4E1D8]'
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={boardView === 'board'}
              onClick={() => setBoardView('board')}
              className={`min-h-[34px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                boardView === 'board'
                  ? darkBoard
                    ? 'bg-[#26356B] text-white'
                    : 'bg-white text-[#141926] shadow-2xs'
                  : darkBoard
                    ? 'text-[#94A3B8] hover:text-white'
                    : 'text-[#5A6275] hover:text-[#141926]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5 shrink-0" />
              <span>Pano</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={boardView === 'radar'}
              onClick={() => setBoardView('radar')}
              className={`min-h-[34px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                boardView === 'radar'
                  ? darkBoard
                    ? 'bg-[#15694B] text-white'
                    : 'bg-white text-[#15694B] shadow-2xs'
                  : darkBoard
                    ? 'text-[#94A3B8] hover:text-white'
                    : 'text-[#5A6275] hover:text-[#141926]'
              }`}
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>Canlı Radar</span>
            </button>
          </div>
        )}

        {/* Right: TV & Install Utility Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {(mode.kind === 'okul' || mode.kind === 'remote_url') && (
            <button
              type="button"
              onClick={() =>
                fetchRemoteJson(mode.kind === 'okul' ? '/pano-data.json' : mode.src)
              }
              disabled={refreshing}
              className={`min-h-[38px] min-w-[38px] sm:min-h-[36px] sm:min-w-0 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${
                darkBoard
                  ? 'border-[#263352] hover:bg-[#19233B] text-[#CBD5E1]'
                  : 'border-[#E2DFD6] hover:bg-[#F5F4F0] text-[#3F4656]'
              }`}
              title="Panoyu şimdi yenile"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden lg:inline">Yenile</span>
            </button>
          )}

          {hasRadar && (
            <button
              type="button"
              onClick={cycleAutoRotate}
              className={`hidden md:inline-flex min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                autoCycleSec > 0
                  ? darkBoard
                    ? 'bg-[#0F2922] border-[#1E4F40] text-[#34D399]'
                    : 'bg-[#EDF6F0] border-[#B8DEC6] text-[#15694B]'
                  : darkBoard
                    ? 'border-[#263352] hover:bg-[#19233B] text-[#CBD5E1]'
                    : 'border-[#E2DFD6] hover:bg-[#F5F4F0] text-[#3F4656]'
              }`}
              title="TV ekranında Pano ve Canlı Radar arası otomatik geçiş"
            >
              <Repeat className="w-3.5 h-3.5 shrink-0" />
              <span>{autoCycleSec === 0 ? 'Oto Tur' : `${autoCycleSec} sn`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleTvScale}
            className={`hidden sm:inline-flex min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold items-center cursor-pointer whitespace-nowrap ${
              tvScale
                ? 'bg-[#26356B] text-white border-[#26356B]'
                : darkBoard
                  ? 'border-[#263352] hover:bg-[#19233B] text-[#CBD5E1]'
                  : 'border-[#E2DFD6] hover:bg-[#F5F4F0] text-[#3F4656]'
            }`}
            title="TV için büyük yazı boyutu"
          >
            {tvScale ? 'Büyük Yazı' : 'Standart'}
          </button>

          <button
            type="button"
            onClick={toggleDarkBoard}
            className={`min-h-[38px] min-w-[38px] sm:min-h-[36px] sm:min-w-0 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${
              darkBoard
                ? 'border-[#263352] hover:bg-[#19233B] text-[#E2E8F0]'
                : 'border-[#E2DFD6] hover:bg-[#F5F4F0] text-[#3F4656]'
            }`}
            title={darkBoard ? 'Gündüz moduna geç' : 'Gece TV moduna geç'}
          >
            {darkBoard ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span className="hidden lg:inline">{darkBoard ? 'Gündüz' : 'Gece TV'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className={`hidden sm:inline-flex min-h-[36px] min-w-[36px] px-2 rounded-lg border items-center justify-center cursor-pointer ${
              darkBoard
                ? 'border-[#263352] hover:bg-[#19233B] text-[#CBD5E1]'
                : 'border-[#E2DFD6] hover:bg-[#F5F4F0] text-[#3F4656]'
            }`}
            title={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran TV modu'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <PWAInstallButton darkSurface={darkBoard} compact />
        </div>
      </header>

      {usingOfflineCache && (
        <div
          className={`px-4 py-2 text-xs font-semibold text-center border-b ${borderHairline} ${
            darkBoard ? 'bg-[#3B2608] text-[#FDE68A]' : 'bg-[#FEF3C7] text-[#92400E]'
          }`}
        >
          Bağlantı kurulamadı — Son alınan güncel pano önbellekten gösteriliyor.
        </div>
      )}

      {/* Main Content */}
      <main
        className={`flex-1 px-3 sm:px-6 lg:px-8 py-4 sm:py-6 ${
          hasRadar ? 'pb-20 md:pb-6' : 'pb-6'
        }`}
      >
        {boardView === 'radar' && radarProps ? (
          <div className={`max-w-[1680px] mx-auto ${darkBoard ? 'dark' : ''}`}>
            <LiveSchoolRadarPanel
              teachers={radarProps.teachers}
              classes={radarProps.classes}
              schedules={radarProps.teacherSchedules}
              classSchedules={radarProps.classSchedules}
              schoolSettings={radarProps.schoolSettings}
              readOnly
              externalOverrides={radarProps.externalOverrides}
            />
          </div>
        ) : (
          <div className="max-w-[1680px] mx-auto space-y-4 sm:space-y-6">
            {/* HERO BAND: Live Clock + Bell Countdown */}
            <section className={`rounded-2xl border overflow-hidden ${surfaceCard}`}>
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                {/* Digital Clock */}
                <div
                  className={`lg:col-span-4 px-5 sm:px-7 py-5 sm:py-6 flex flex-col justify-between border-b lg:border-b-0 lg:border-r ${borderHairline}`}
                >
                  <div className={`text-xs font-semibold ${textMuted}`}>Canlı Okul Saati</div>
                  <div className="flex items-baseline gap-1.5 my-2">
                    <span
                      className={`font-mono font-extrabold tracking-tight tabular-nums leading-none ${
                        tvScale ? 'text-6xl sm:text-7xl' : 'text-5xl sm:text-6xl'
                      }`}
                    >
                      {timeString}
                    </span>
                    <span className={`font-mono font-semibold tabular-nums text-2xl sm:text-3xl ${textSubtle}`}>
                      :{secondsString}
                    </span>
                  </div>
                  <div className={`text-xs sm:text-sm font-medium ${textMuted}`}>
                    {payload.academicYear ? `${payload.academicYear} Eğitim Öğretim Yılı` : dateString}
                  </div>
                </div>

                {/* Live Bell Countdown & Timeline */}
                <div className="lg:col-span-8 px-5 sm:px-7 py-5 sm:py-6 flex flex-col justify-between gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Bell
                          className={`w-4 h-4 shrink-0 ${
                            bellStatus.state === 'in_lesson'
                              ? darkBoard
                                ? 'text-[#34D399]'
                                : 'text-[#15694B]'
                              : bellStatus.state === 'break'
                                ? darkBoard
                                  ? 'text-[#FBBF24]'
                                  : 'text-[#B45309]'
                                : textMuted
                          }`}
                        />
                        <h2
                          className={`font-extrabold tracking-tight truncate ${
                            tvScale ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                          }`}
                        >
                          {bellStatus.label}
                        </h2>
                      </div>
                      <p className={`text-sm font-medium mt-1 ${textMuted}`}>{bellStatus.sublabel}</p>
                    </div>

                    <div className="sm:text-right shrink-0">
                      <div className={`text-xs font-medium ${textMuted}`}>{bellStatus.remainingCaption}</div>
                      <div
                        className={`font-mono font-extrabold tabular-nums tracking-tight ${
                          tvScale ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'
                        } ${
                          bellStatus.state === 'in_lesson'
                            ? darkBoard
                              ? 'text-[#34D399]'
                              : 'text-[#15694B]'
                            : bellStatus.state === 'break'
                              ? darkBoard
                                ? 'text-[#FBBF24]'
                                : 'text-[#B45309]'
                              : textMuted
                        }`}
                      >
                        {bellStatus.remainingText}
                      </div>
                    </div>
                  </div>

                  {/* Progress Track */}
                  <div
                    className={`h-2 rounded-full overflow-hidden ${
                      darkBoard ? 'bg-[#1C2742]' : 'bg-[#EAE7DF]'
                    }`}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        bellStatus.state === 'in_lesson'
                          ? darkBoard
                            ? 'bg-[#10B981]'
                            : 'bg-[#15694B]'
                          : bellStatus.state === 'break'
                            ? 'bg-[#D97706]'
                            : 'bg-[#64748B]'
                      }`}
                      style={{ width: `${bellStatus.progressPct}%` }}
                    />
                  </div>

                  {/* Period Timeline */}
                  {bellStatus.timeline.length > 0 && (
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                      {bellStatus.timeline.slice(0, 8).map((slot) => {
                        const isCurrent = slot.status === 'current';
                        const isPast = slot.status === 'past';
                        return (
                          <div
                            key={slot.period}
                            className={`rounded-lg px-2 py-1.5 text-center border transition-colors ${
                              isCurrent
                                ? darkBoard
                                  ? 'bg-[#16342D] border-[#10B981]/50 text-[#ECFDF5]'
                                  : 'bg-[#EDF6F0] border-[#15694B]/40 text-[#10533B]'
                                : isPast
                                  ? darkBoard
                                    ? 'bg-[#0E1525] border-[#1B243B] text-[#64748B]'
                                    : 'bg-[#F5F4F0] border-[#E8E5DD] text-[#949CAE]'
                                  : darkBoard
                                    ? 'bg-[#11192B] border-[#1F2A44] text-[#CBD5E1]'
                                    : 'bg-[#FAF9F5] border-[#E6E3DC] text-[#3F4656]'
                            }`}
                          >
                            <div className="text-[11px] font-extrabold font-mono tabular-nums">
                              {slot.period}. Ders
                            </div>
                            <div className="text-[10px] font-mono tabular-nums opacity-80 truncate">
                              {slot.start || '—'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* 4-Column Summary Strip */}
              <div className={`grid grid-cols-2 lg:grid-cols-4 border-t ${borderHairline}`}>
                <div className={`px-5 py-3.5 border-b lg:border-b-0 border-r ${borderHairline}`}>
                  <div className={`text-xs font-medium ${textMuted}`}>Görevdeki Kadro</div>
                  <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
                    <span className="text-xl sm:text-2xl font-extrabold">{activeTeachersCount}</span>
                    {payload.totalTeachers > 0 && (
                      <span className={`text-xs font-semibold ${textSubtle}`}>/ {payload.totalTeachers}</span>
                    )}
                  </div>
                </div>
                <div className={`px-5 py-3.5 border-b lg:border-b-0 lg:border-r ${borderHairline}`}>
                  <div className={`text-xs font-medium ${textMuted}`}>Bugünkü Nöbetçi</div>
                  <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
                    <span className="text-xl sm:text-2xl font-extrabold">{payload.dutyTeacherCount}</span>
                    <span className={`text-xs font-semibold ${textSubtle}`}>öğretmen</span>
                  </div>
                </div>
                <div className={`px-5 py-3.5 border-r ${borderHairline}`}>
                  <div className={`text-xs font-medium ${textMuted}`}>İzinli / Raporlu</div>
                  <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
                    <span
                      className={`text-xl sm:text-2xl font-extrabold ${
                        absentCount > 0 ? (darkBoard ? 'text-[#FBBF24]' : 'text-[#B45309]') : ''
                      }`}
                    >
                      {absentCount}
                    </span>
                    <span className={`text-xs font-semibold ${textSubtle}`}>personel</span>
                  </div>
                </div>
                <div className="px-5 py-3.5">
                  <div className={`text-xs font-medium ${textMuted}`}>Vekalet Durumu</div>
                  <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
                    <span
                      className={`text-xl sm:text-2xl font-extrabold ${
                        uncoveredCount > 0
                          ? darkBoard
                            ? 'text-[#F87171]'
                            : 'text-[#B91C1C]'
                          : darkBoard
                            ? 'text-[#34D399]'
                            : 'text-[#15694B]'
                      }`}
                    >
                      {coveredCount}/{payload.coverRows.length}
                    </span>
                    <span className={`text-xs font-semibold ${textSubtle}`}>
                      {uncoveredCount > 0 ? `${uncoveredCount} açık` : 'tamamlandı'}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* MAIN 2-COLUMN WORKSPACE: Duty Roster & Covers/Announcements */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch">
              {/* LEFT: Günün Nöbetçi Kadrosu */}
              <section className={`lg:col-span-7 rounded-2xl border overflow-hidden flex flex-col ${surfaceCard}`}>
                <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${borderHairline}`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Shield className={`w-4 h-4 shrink-0 ${accentText}`} />
                    <h2 className={`font-extrabold tracking-tight truncate ${tvScale ? 'text-lg' : 'text-base'}`}>
                      Günün Nöbetçi Kadrosu
                    </h2>
                  </div>
                  <span className={`text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${textMuted}`}>
                    {payload.locations.length} bölge · {DAY_NAMES_TR[payload.weekDayId % 7]}
                  </span>
                </div>

                {/* On-Duty Vice Principal Banner */}
                <div
                  className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 ${borderHairline} ${
                    darkBoard ? 'bg-[#172544]' : 'bg-[#EFF2FA]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`text-[11px] font-semibold flex items-center gap-1.5 ${textMuted}`}>
                      <span>Nöbetçi Müdür Yardımcısı</span>
                      {payload.todayAdminRole && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            darkBoard
                              ? 'bg-[#26356B]/80 text-[#C7D2FE]'
                              : 'bg-[#DCE3F6] text-[#1E2B58]'
                          }`}
                        >
                          {payload.todayAdminRole}
                        </span>
                      )}
                    </div>
                    <div
                      className={`font-extrabold tracking-tight truncate mt-0.5 ${
                        tvScale ? 'text-xl' : 'text-base'
                      } ${darkBoard ? 'text-[#E0E7FF]' : 'text-[#1E2B58]'}`}
                    >
                      {payload.todayAdmin || 'Belirtilmedi'}
                    </div>
                  </div>
                  {payload.todayAdmin && (
                    <div className="w-10 h-10 rounded-xl bg-[#26356B] text-white flex items-center justify-center font-extrabold text-xs shrink-0">
                      {getInitials(payload.todayAdmin)}
                    </div>
                  )}
                </div>

                {payload.isHoliday || payload.isWeekend ? (
                  <div className="p-10 text-center flex-1 flex flex-col items-center justify-center">
                    <Calendar className={`w-8 h-8 mb-3 ${textSubtle}`} />
                    <p className="text-base font-bold">
                      {payload.isHoliday ? 'Bugün Resmi Tatil' : 'Hafta Sonu Tatili'}
                    </p>
                    <p className={`text-xs sm:text-sm mt-1.5 max-w-xs ${textMuted}`}>
                      Nöbet çizelgesi bir sonraki eğitim gününde güncellenir.
                    </p>
                  </div>
                ) : payload.locations.length === 0 ? (
                  <div className="p-10 text-center flex-1 flex flex-col items-center justify-center">
                    <Shield className={`w-8 h-8 mb-3 ${textSubtle}`} />
                    <p className="text-base font-bold">Nöbet bölgesi tanımlı değil</p>
                  </div>
                ) : (
                  <div
                    className={`grid grid-cols-1 ${
                      payload.locations.length >= 6 ? 'sm:grid-cols-2' : ''
                    } flex-1`}
                  >
                    {payload.locations.map((loc, idx) => {
                      const assigned = payload.shifted[idx] || [];
                      const isEmpty = assigned.length === 0;
                      const zoneIndex = String(idx + 1).padStart(2, '0');
                      return (
                        <div
                          key={loc}
                          className={`px-5 py-3.5 border-b ${borderHairline} ${
                            payload.locations.length >= 6 && idx % 2 === 0
                              ? `sm:border-r ${borderHairline}`
                              : ''
                          } flex flex-col justify-center gap-1.5`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-bold tracking-tight ${textMuted}`}>
                              <span className={`font-mono tabular-nums mr-1.5 ${textSubtle}`}>
                                {zoneIndex}.
                              </span>
                              {loc}
                            </span>
                            {!isEmpty && assigned.length > 1 && (
                              <span className={`text-[11px] font-mono tabular-nums ${textSubtle}`}>
                                {assigned.length} kişi
                              </span>
                            )}
                          </div>

                          {isEmpty ? (
                            <div className={`text-sm font-medium ${textSubtle}`}>Atama yok</div>
                          ) : (
                            <div className="space-y-1.5">
                              {assigned.map((teacher) => {
                                const absentSt = payload.absentStatusMap?.[teacher];
                                return (
                                  <div key={teacher} className="flex items-center gap-2 min-w-0">
                                    <span
                                      className={`font-bold truncate ${
                                        absentSt ? 'line-through opacity-75' : ''
                                      } ${tvScale ? 'text-lg leading-snug' : 'text-sm sm:text-[15px]'}`}
                                    >
                                      {teacher}
                                    </span>
                                    {absentSt && (
                                      <span
                                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                                          darkBoard
                                            ? 'bg-[#4C1D24] text-[#FDA4AF]'
                                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                                        }`}
                                      >
                                        {absentSt}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* RIGHT: Günlük Vekaletler + Duyurular (Strictly Read-Only) */}
              <div className="lg:col-span-5 flex flex-col gap-4 sm:gap-6">
                {/* Daily Covers */}
                <section className={`rounded-2xl border overflow-hidden flex flex-col ${surfaceCard}`}>
                  <div className={`px-5 py-4 border-b flex items-center justify-between gap-2 ${borderHairline}`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserX
                        className={`w-4 h-4 shrink-0 ${
                          uncoveredCount > 0
                            ? darkBoard
                              ? 'text-[#F87171]'
                              : 'text-[#B91C1C]'
                            : darkBoard
                              ? 'text-[#34D399]'
                              : 'text-[#15694B]'
                        }`}
                      />
                      <h2 className={`font-extrabold tracking-tight truncate ${tvScale ? 'text-lg' : 'text-base'}`}>
                        Günlük Vekaletler
                      </h2>
                    </div>
                    <span className={`text-xs font-mono tabular-nums ${textMuted}`}>
                      {payload.coverRows.length} ders
                    </span>
                  </div>

                  {payload.coverRows.length === 0 ? (
                    <div className="px-5 py-8 text-center">
                      <UserCheck
                        className={`w-7 h-7 mx-auto mb-2 ${
                          darkBoard ? 'text-[#34D399]' : 'text-[#15694B]'
                        }`}
                      />
                      <p className="text-sm font-bold">Tam kadro görev başında</p>
                      <p className={`text-xs mt-1 ${textMuted}`}>
                        Bugün için girilmiş devamsızlık veya vekalet kaydı bulunmuyor.
                      </p>
                    </div>
                  ) : (
                    <div className={`divide-y ${darkBoard ? 'divide-[#1F2A44]' : 'divide-[#EAE7DF]'}`}>
                      {payload.coverRows.map((row, i) => (
                        <div
                          key={`${row.period}_${row.absentTeacher}_${i}`}
                          className="px-5 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`font-mono tabular-nums text-xs font-extrabold px-1.5 py-0.5 rounded ${
                                  darkBoard
                                    ? 'bg-[#1E2B45] text-[#93C5FD]'
                                    : 'bg-[#EFF2FA] text-[#26356B]'
                                }`}
                              >
                                {row.period}. Ders
                              </span>
                              <span className={`font-bold truncate ${tvScale ? 'text-base' : 'text-sm'}`}>
                                {row.lessonInfo || 'Ders'}
                              </span>
                            </div>
                            <div className={`text-xs mt-1 truncate ${textMuted}`}>
                              {row.absentTeacher} ({row.status})
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            {row.coverTeacher ? (
                              <div>
                                <div className={`text-[10px] font-semibold ${textSubtle}`}>Vekil</div>
                                <div
                                  className={`font-extrabold ${
                                    tvScale ? 'text-base' : 'text-xs sm:text-sm'
                                  } ${darkBoard ? 'text-[#34D399]' : 'text-[#15694B]'}`}
                                >
                                  {row.coverTeacher}
                                </div>
                              </div>
                            ) : (
                              <span
                                className={`text-xs font-bold ${
                                  darkBoard ? 'text-[#F87171]' : 'text-[#B91C1C]'
                                }`}
                              >
                                Vekil Bekliyor
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Read-Only Announcements */}
                <section className={`rounded-2xl border overflow-hidden flex-1 flex flex-col ${surfaceCard}`}>
                  <div className={`px-5 py-4 border-b flex items-center justify-between gap-2 ${borderHairline}`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Megaphone className={`w-4 h-4 shrink-0 ${accentText}`} />
                      <h2 className={`font-extrabold tracking-tight truncate ${tvScale ? 'text-lg' : 'text-base'}`}>
                        Okul Duyuruları
                      </h2>
                    </div>
                    <span className={`text-xs font-mono tabular-nums ${textMuted}`}>
                      {payload.announcements.length}
                    </span>
                  </div>

                  {payload.announcements.length === 0 ? (
                    <div className="px-5 py-8 text-center flex-1 flex flex-col items-center justify-center">
                      <Megaphone className={`w-7 h-7 mb-2 ${textSubtle}`} />
                      <p className={`text-sm font-semibold ${textMuted}`}>Aktif duyuru bulunmuyor</p>
                    </div>
                  ) : (
                    <div className={`divide-y ${darkBoard ? 'divide-[#1F2A44]' : 'divide-[#EAE7DF]'}`}>
                      {payload.announcements.map((ann) => (
                        <article
                          key={ann.id}
                          className={`px-5 py-3.5 ${
                            ann.priority === 'urgent'
                              ? darkBoard
                                ? 'bg-[#2C1419]/60'
                                : 'bg-[#FEF2F2]/70'
                              : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3 className={`font-extrabold leading-snug ${tvScale ? 'text-base' : 'text-sm'}`}>
                              {ann.title}
                            </h3>
                            {ann.priority === 'urgent' && (
                              <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#B91C1C] text-white shrink-0">
                                Acil
                              </span>
                            )}
                          </div>
                          {ann.body && (
                            <p className={`mt-1 leading-relaxed whitespace-pre-line ${tvScale ? 'text-sm' : 'text-xs'} ${textMuted}`}>
                              {ann.body}
                            </p>
                          )}
                          <div className={`mt-2 text-[11px] font-medium ${textSubtle}`}>
                            {ann.author || 'Okul Yönetimi'}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar (Only when radar exists) */}
      {hasRadar && (
        <nav
          aria-label="Mobil Pano Gezinme"
          className={`md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 border-t grid grid-cols-2 backdrop-blur-md ${borderHairline} ${
            darkBoard ? 'bg-[#0D1322]/95' : 'bg-white/95'
          }`}
        >
          <button
            type="button"
            onClick={() => setBoardView('board')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-bold transition-colors cursor-pointer touch-manipulation ${
              boardView === 'board'
                ? darkBoard
                  ? 'text-[#93C5FD]'
                  : 'text-[#26356B]'
                : textMuted
            }`}
          >
            <Monitor className="w-4 h-4" />
            <span>Pano</span>
          </button>
          <button
            type="button"
            onClick={() => setBoardView('radar')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-bold transition-colors cursor-pointer touch-manipulation ${
              boardView === 'radar'
                ? darkBoard
                  ? 'text-[#34D399]'
                  : 'text-[#15694B]'
                : textMuted
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>Canlı Radar</span>
          </button>
        </nav>
      )}

      <OfflineIndicator />
    </div>
  );
};
