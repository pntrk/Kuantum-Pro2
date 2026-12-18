import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Maximize2,
  Megaphone,
  Minimize2,
  Monitor,
  Moon,
  Plus,
  Radio,
  Send,
  Shield,
  Sun,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import {
  extractLessonClassAndSubject,
  getAcademicWeekIndex,
  getAdminForDutyDate,
  getDefaultAcademicYearStart,
  getShiftedTeachersForDay,
  isOfficialHoliday,
} from '../utils/dutyRotationUtils';
import {
  addAnnouncement,
  deleteAnnouncement,
  loadAnnouncements,
  loadCoverAcknowledgements,
  SAAS_LIVE_EVENTS,
} from '../services/tenantService';
import { CoverAcknowledgement, SchoolAnnouncement } from '../types/saas';
import { SchoolSettings } from '../types/workerMessages';
import { DUTY_SYNC_EVENT } from '../utils/liveSchoolRadarUtils';
import { notifyKioskLiveChannels } from '../utils/kioskShareUtils';
import { LiveSchoolRadarPanel } from './LiveSchoolRadarPanel';
import { KioskShareModal } from './KioskShareModal';

interface StaffroomKioskModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId: string;
  schoolName: string;
  schoolLogo?: string;
  academicYear?: string;
  principalName?: string;
  totalTeachers?: number;
  teachers?: string[];
  classes?: string[];
  schoolSettings?: SchoolSettings;
  activeDays: { id: number; name: string; periods?: number }[];
  periods: number[];
  periodTimes?: Record<number, { start: string; end: string }>;
  teacherSchedules?: Record<string, any[][]>;
  classSchedules?: Record<string, any[][]>;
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

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function parseMinutes(hhmm: string): number | null {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function getTodayIso(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
  if (hrs > 0) {
    return `${hrs} sa ${String(mins).padStart(2, '0')} dk`;
  }
  return `${mins} dk ${String(secs).padStart(2, '0')} sn`;
}

export const StaffroomKioskModal: React.FC<StaffroomKioskModalProps> = ({
  isOpen,
  onClose,
  schoolId,
  schoolName,
  schoolLogo = '',
  academicYear = '',
  principalName = '',
  totalTeachers = 0,
  teachers = [],
  classes = [],
  schoolSettings,
  activeDays,
  periods,
  periodTimes = {},
  teacherSchedules = {},
  classSchedules = {},
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boardView, setBoardView] = useState<'board' | 'radar'>('board');
  const [dutySyncTick, setDutySyncTick] = useState(0);
  const [now, setNow] = useState<Date>(() => new Date());
  const [darkBoard, setDarkBoard] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('kuantum_kiosk_theme');
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
    } catch {
      // ignore
    }
    return true; // Default to high-contrast Obsidian Studio TV signage
  });
  const [tvScale, setTvScale] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kuantum_kiosk_tv_scale') === 'large';
    } catch {
      return false;
    }
  });
  const [coverFilter, setCoverFilter] = useState<'all' | 'pending' | 'ack'>('all');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [showNewAnnForm, setShowNewAnnForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPriority, setAnnPriority] = useState<'normal' | 'urgent'>('normal');
  const [announcements, setAnnouncements] = useState<SchoolAnnouncement[]>(() =>
    loadAnnouncements(schoolId)
  );
  const [coverAcks, setCoverAcks] = useState<Record<string, CoverAcknowledgement>>(() =>
    loadCoverAcknowledgements(schoolId)
  );

  // Persist theme & TV scale preferences
  const handleToggleTheme = () => {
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

  const handleToggleTvScale = () => {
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

  // Live 1-second clock & countdown tick
  useEffect(() => {
    if (!isOpen) return;
    setNow(new Date());
    setAnnouncements(loadAnnouncements(schoolId));
    setCoverAcks(loadCoverAcknowledgements(schoolId));

    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    const onAnnUpdate = () => {
      setAnnouncements(loadAnnouncements(schoolId));
      notifyKioskLiveChannels();
    };
    const onAckUpdate = () => {
      setCoverAcks(loadCoverAcknowledgements(schoolId));
      notifyKioskLiveChannels();
    };
    const onDutySync = () => {
      setDutySyncTick((t) => t + 1);
      notifyKioskLiveChannels();
    };
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };

    window.addEventListener(SAAS_LIVE_EVENTS.ANNOUNCEMENTS_UPDATED, onAnnUpdate);
    window.addEventListener(SAAS_LIVE_EVENTS.COVER_ACK_UPDATED, onAckUpdate);
    window.addEventListener(DUTY_SYNC_EVENT, onDutySync);
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener(SAAS_LIVE_EVENTS.ANNOUNCEMENTS_UPDATED, onAnnUpdate);
      window.removeEventListener(SAAS_LIVE_EVENTS.COVER_ACK_UPDATED, onAckUpdate);
      window.removeEventListener(DUTY_SYNC_EVENT, onDutySync);
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, schoolId, onClose]);

  const resolvedTeachers = useMemo(
    () => (teachers.length > 0 ? teachers : Object.keys(teacherSchedules || {})),
    [teachers, teacherSchedules]
  );
  const resolvedClasses = useMemo(
    () => (classes.length > 0 ? classes : Object.keys(classSchedules || {})),
    [classes, classSchedules]
  );
  const resolvedSchoolSettings = useMemo<SchoolSettings>(() => {
    if (schoolSettings) return schoolSettings;
    return {
      weekDays: activeDays.map((d) => ({
        id: d.id,
        name: d.name,
        periods: d.periods || periods.length || 8,
        active: true,
      })),
    };
  }, [schoolSettings, activeDays, periods.length]);

  const todayIso = useMemo(() => getTodayIso(now), [now]);
  const currentMinuteBucket = Math.floor(now.getTime() / 30000); // Re-read duty storage every 30s, not every 1s
  const jsDay = now.getDay();
  const weekDayId = jsDay === 0 ? 7 : jsDay;
  const activeDayIdx = useMemo(
    () => activeDays.findIndex((d) => d.id === weekDayId),
    [activeDays, weekDayId]
  );

  // Read live duty state (refreshed every 30s or on ack/day/dutySync change)
  // Mirrors DutyManager + DutySummaryTab (Gün Özeti) resolution rules 1:1
  const dutySnapshot = useMemo(() => {
    void currentMinuteBucket;
    void dutySyncTick;
    const locations = readJsonStorage<string[]>('ataturk_duty_locations', []);
    const assignments = readJsonStorage<Record<string, string[]>>('ataturk_duty_assignments', {});

    const rawDutyAdmins = readJsonStorage<string[]>('ataturk_duty_admins', []);
    const dutyAdmins = Array.isArray(rawDutyAdmins)
      ? rawDutyAdmins.filter(
          (a) =>
            typeof a === 'string' &&
            a.trim() !== '' &&
            a !== 'Bahadır Ş. KUMCU' &&
            a !== 'Harun B. TAHTACI'
        )
      : [];

    const rawAdminRoles = readJsonStorage<Record<string, string>>('ataturk_admin_roles', {});
    const adminRoles: Record<string, string> = {};
    Object.entries(rawAdminRoles || {}).forEach(([k, v]) => {
      if (k && k !== 'Bahadır Ş. KUMCU' && k !== 'Harun B. TAHTACI' && typeof v === 'string') {
        adminRoles[k] = v;
      }
    });

    const rawAdminSchedule = readJsonStorage<Record<string | number, string>>(
      'ataturk_admin_schedule',
      {}
    );
    const adminSchedule: Record<string | number, string> = {};
    Object.entries(rawAdminSchedule || {}).forEach(([k, v]) => {
      if (v && v !== 'Bahadır Ş. KUMCU' && v !== 'Harun B. TAHTACI') {
        adminSchedule[k] = v;
      }
    });

    const cachedPrincipal =
      typeof localStorage !== 'undefined' ? localStorage.getItem('ataturk_principal_name') : null;
    const dutyPrincipalName =
      cachedPrincipal && cachedPrincipal !== 'Hidayet AS' ? cachedPrincipal : '';

    const rotateTeachersRaw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('ataturk_duty_rotate_teachers')
        : null;
    const rotateTeachers = rotateTeachersRaw !== null ? rotateTeachersRaw === 'true' : true;

    const alternateAdminsRaw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('ataturk_duty_alternate_admins')
        : null;
    const alternateAdmins = alternateAdminsRaw !== null ? alternateAdminsRaw === 'true' : false;

    const markHolidaysRaw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('ataturk_duty_mark_holidays')
        : null;
    const markHolidays = markHolidaysRaw !== null ? markHolidaysRaw === 'true' : true;

    const userHolidays = readJsonStorage<string[]>('ataturk_duty_user_holidays', []);
    const excludedHolidays = readJsonStorage<string[]>('ataturk_duty_excluded_holidays', []);
    const academicStart =
      (typeof localStorage !== 'undefined'
        ? localStorage.getItem('ataturk_duty_academic_start_date')
        : null) || getDefaultAcademicYearStart();

    const rawTeacherStatuses = readJsonStorage<Record<string, any>>(
      'ataturk_teacher_statuses',
      {}
    );
    const coverAssignments = readJsonStorage<Record<string, string>>(
      'ataturk_cover_assignments',
      {}
    );

    const isPrincipal = (name: string) => {
      if (!name) return false;
      const lower = name.trim().toLocaleLowerCase('tr-TR');
      if (dutyPrincipalName && lower === dutyPrincipalName.trim().toLocaleLowerCase('tr-TR')) {
        return true;
      }
      const role = adminRoles[name];
      if (role === 'Okul Müdürü') return true;
      return false;
    };

    const [isoY, isoM, isoD] = todayIso.split('-').map(Number);
    const todayLocalDate = new Date(isoY, isoM - 1, isoD);
    const isHoliday =
      markHolidays && isOfficialHoliday(todayIso, userHolidays, excludedHolidays);
    const isWeekend = jsDay === 0 || jsDay === 6;
    const weekIndex = getAcademicWeekIndex(todayLocalDate, academicStart);
    const shifted = getShiftedTeachersForDay({
      dutyLocations: locations,
      dutyAssignments: assignments,
      weekDayId,
      weekIndex,
      rotateTeachers,
      isPrincipal,
    });

    // Strictly mirror DutySummaryTab (Gün Özeti) resolution so Nöbetçi Müdür Yardımcısı matches 1:1
    const todayAdmin = getAdminForDutyDate({
      date: todayLocalDate,
      weekDayId,
      adminSchedule,
      eligibleDutyAdmins: dutyAdmins.filter((a) => !isPrincipal(a)),
      activeDays: schoolSettings?.weekDays || activeDays || [],
      rotateAdmins: alternateAdmins,
      academicYearStartDate: academicStart,
      isPrincipal,
      isHoliday: false,
      isWeekend,
    });
    const todayAdminRole = todayAdmin ? adminRoles[todayAdmin] || '' : '';

    // Support flat `${todayIso}_${teacher}` format (DutyManager/DutySummaryTab) + legacy nested format
    const absentMap = new Map<string, string>();
    const isAbsentStatus = (st: unknown): st is string => {
      if (typeof st !== 'string') return false;
      const trimmed = st.trim();
      if (!trimmed) return false;
      const lower = trimmed.toLocaleLowerCase('tr-TR');
      return lower !== 'aktif' && lower !== 'görevde' && lower !== 'mevcut' && lower !== 'active';
    };

    const todayPrefix = `${todayIso}_`;
    Object.entries(rawTeacherStatuses || {}).forEach(([key, val]) => {
      if (key.startsWith(todayPrefix) && isAbsentStatus(val)) {
        const teacherName = key.slice(todayPrefix.length);
        if (teacherName) absentMap.set(teacherName, val);
      }
    });
    const nestedToday = rawTeacherStatuses?.[todayIso];
    if (nestedToday && typeof nestedToday === 'object') {
      Object.entries(nestedToday).forEach(([teacherName, val]) => {
        if (teacherName && isAbsentStatus(val) && !absentMap.has(teacherName)) {
          absentMap.set(teacherName, val);
        }
      });
    }
    const absentEntries = Array.from(absentMap.entries());
    const absentStatusMap: Record<string, string> = Object.fromEntries(absentEntries);

    // Count unique assigned duty teachers today
    const dutyTeacherSet = new Set<string>();
    shifted.forEach((arr) => arr.forEach((t) => dutyTeacherSet.add(t)));

    // Build cover rows for today
    const coverRows: Array<{
      slotKey: string;
      period: number;
      absentTeacher: string;
      status: string;
      lessonInfo: string;
      coverTeacher: string;
      acknowledged: boolean;
    }> = [];

    absentEntries.forEach(([absentTeacher, status]) => {
      periods.forEach((period, pIdx) => {
        const slotKey = `${todayIso}_${absentTeacher}_${pIdx}`;
        const coverTeacher = (coverAssignments[slotKey] || '').trim();
        const rawSlot =
          activeDayIdx >= 0 ? teacherSchedules[absentTeacher]?.[activeDayIdx]?.[pIdx] : null;
        if (!rawSlot && !coverTeacher) return;
        const { lessonInfo } = extractLessonClassAndSubject(
          rawSlot,
          absentTeacher,
          activeDayIdx,
          pIdx,
          classSchedules
        );
        coverRows.push({
          slotKey,
          period,
          absentTeacher,
          status,
          lessonInfo,
          coverTeacher,
          acknowledged: Boolean(coverAcks[slotKey]),
        });
      });
    });

    coverRows.sort(
      (a, b) => a.period - b.period || a.absentTeacher.localeCompare(b.absentTeacher, 'tr-TR')
    );

    return {
      locations,
      shifted,
      dutyTeacherCount: dutyTeacherSet.size,
      todayAdmin,
      todayAdminRole,
      weekIndex,
      isHoliday,
      isWeekend,
      absentEntries,
      absentStatusMap,
      coverRows,
    };
  }, [
    currentMinuteBucket,
    dutySyncTick,
    todayIso,
    jsDay,
    weekDayId,
    activeDays,
    schoolSettings,
    activeDayIdx,
    periods,
    teacherSchedules,
    classSchedules,
    coverAcks,
  ]);

  // Live bell schedule state with exact second-level countdown & progress bar
  const bellStatus = useMemo(() => {
    const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const sortedPeriods = [...periods].sort((a, b) => a - b);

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
      return {
        period: p,
        start: times?.start || '',
        end: times?.end || '',
        startSec,
        endSec,
        status,
      };
    });

    if (dutySnapshot.isHoliday || dutySnapshot.isWeekend) {
      return {
        state: 'holiday' as const,
        headline: dutySnapshot.isHoliday ? 'Resmi Tatil' : 'Hafta Sonu',
        subline: `${DAY_NAMES_TR[jsDay]} · Bir sonraki eğitim gününde çizelge otomatik başlar`,
        countdownText: '—',
        progressPercent: 0,
        activePeriod: null as number | null,
        nextPeriod: sortedPeriods[0] ?? null,
        timeline,
      };
    }

    // Check active lesson
    for (let i = 0; i < timeline.length; i++) {
      const slot = timeline[i];
      if (slot.startSec !== null && slot.endSec !== null) {
        if (nowSec >= slot.startSec && nowSec < slot.endSec) {
          const totalDur = Math.max(1, slot.endSec - slot.startSec);
          const elapsed = nowSec - slot.startSec;
          const remaining = slot.endSec - nowSec;
          return {
            state: 'lesson' as const,
            headline: `${slot.period}. Ders İşleniyor`,
            subline: `${slot.start} – ${slot.end} · Teneffüse kalan süre`,
            countdownText: formatCountdown(remaining),
            progressPercent: Math.min(100, Math.max(0, Math.round((elapsed / totalDur) * 100))),
            activePeriod: slot.period,
            nextPeriod: timeline[i + 1]?.period ?? null,
            timeline,
          };
        }
        // Check break between this period and next
        if (i < timeline.length - 1) {
          const nextSlot = timeline[i + 1];
          if (nextSlot.startSec !== null && nowSec >= slot.endSec && nowSec < nextSlot.startSec) {
            const totalDur = Math.max(1, nextSlot.startSec - slot.endSec);
            const elapsed = nowSec - slot.endSec;
            const remaining = nextSlot.startSec - nowSec;
            return {
              state: 'break' as const,
              headline: `Teneffüs · Sıradaki ${nextSlot.period}. Ders`,
              subline: `${nextSlot.period}. ders ${nextSlot.start} saatinde başlayacak`,
              countdownText: formatCountdown(remaining),
              progressPercent: Math.min(100, Math.max(0, Math.round((elapsed / totalDur) * 100))),
              activePeriod: null as number | null,
              nextPeriod: nextSlot.period,
              timeline,
            };
          }
        }
      }
    }

    // Before first period or after last period
    const firstWithTime = timeline.find((t) => t.startSec !== null);
    if (firstWithTime && firstWithTime.startSec !== null && nowSec < firstWithTime.startSec) {
      const remaining = firstWithTime.startSec - nowSec;
      return {
        state: 'before' as const,
        headline: 'Eğitim Günü Başlamak Üzere',
        subline: `1. Ders ${firstWithTime.start} saatinde başlayacak`,
        countdownText: formatCountdown(remaining),
        progressPercent: 0,
        activePeriod: null as number | null,
        nextPeriod: firstWithTime.period,
        timeline,
      };
    }

    return {
      state: 'after' as const,
      headline: 'Ders Saatleri Tamamlandı',
      subline: `${DAY_NAMES_TR[jsDay]} · Günlük ders programı sona erdi`,
      countdownText: 'Tamamlandı',
      progressPercent: 100,
      activePeriod: null as number | null,
      nextPeriod: null as number | null,
      timeline,
    };
  }, [now, periods, periodTimes, jsDay, dutySnapshot.isHoliday, dutySnapshot.isWeekend]);

  // Compute live class occupancy for current or next period (keeps center panel rich on calm days)
  const livePeriodMetrics = useMemo(() => {
    const focusPeriod = bellStatus.activePeriod || bellStatus.nextPeriod || 1;
    const pIdx = focusPeriod - 1;
    let activeClassesCount = 0;
    let totalClassesCount = Object.keys(classSchedules || {}).length;
    if (activeDayIdx >= 0 && pIdx >= 0) {
      Object.values(classSchedules || {}).forEach((grid) => {
        if (grid?.[activeDayIdx]?.[pIdx]) {
          activeClassesCount++;
        }
      });
    }
    return {
      focusPeriod,
      isCurrent: Boolean(bellStatus.activePeriod),
      activeClassesCount,
      totalClassesCount,
    };
  }, [bellStatus.activePeriod, bellStatus.nextPeriod, classSchedules, activeDayIdx]);

  // Filtered cover rows
  const filteredCoverRows = useMemo(() => {
    if (coverFilter === 'pending') return dutySnapshot.coverRows.filter((r) => !r.acknowledged);
    if (coverFilter === 'ack') return dutySnapshot.coverRows.filter((r) => r.acknowledged);
    return dutySnapshot.coverRows;
  }, [dutySnapshot.coverRows, coverFilter]);

  const ackedCount = useMemo(
    () => dutySnapshot.coverRows.filter((r) => r.acknowledged).length,
    [dutySnapshot.coverRows]
  );

  // Compose daily briefing text for WhatsApp / clipboard
  const dailyBriefingText = useMemo(() => {
    const dateLabel = `${now.getDate()} ${MONTH_NAMES_TR[now.getMonth()]} ${now.getFullYear()} ${DAY_NAMES_TR[jsDay]}`;
    const lines: string[] = [
      `*${(schoolName || 'OKUL').toLocaleUpperCase('tr-TR')} — GÜNLÜK NÖBET VE VEKALET ÖZETİ*`,
      `Tarih: ${dateLabel}`,
    ];
    if (dutySnapshot.todayAdmin) {
      lines.push(`Nöbetçi Müdür Yrd.: ${dutySnapshot.todayAdmin}`);
    }
    if (dutySnapshot.locations.length > 0) {
      lines.push('', '*Günün Nöbetçi Öğretmenleri:*');
      dutySnapshot.locations.forEach((loc, idx) => {
        const list = dutySnapshot.shifted[idx] || [];
        if (list.length > 0) {
          lines.push(`• ${loc}: ${list.join(', ')}`);
        }
      });
    }
    if (dutySnapshot.coverRows.length > 0) {
      lines.push('', '*Boş Ders Vekalet Görevlendirmeleri:*');
      dutySnapshot.coverRows.forEach((row) => {
        const cover = row.coverTeacher || 'Atanmadı';
        const ack = row.acknowledged ? ' [Tebliğ Alındı]' : '';
        lines.push(
          `• ${row.period}. Ders · ${row.lessonInfo} (${row.absentTeacher}) → ${cover}${ack}`
        );
      });
    }
    if (announcements.length > 0) {
      lines.push('', '*Kurum Duyuruları:*');
      announcements.slice(0, 3).forEach((ann) => {
        lines.push(`• ${ann.title}: ${ann.body}`);
      });
    }
    return lines.join('\n');
  }, [now, jsDay, schoolName, dutySnapshot, announcements]);

  if (!isOpen) return null;

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside embedded iframes
    }
  };

  const handleCopyBriefing = async () => {
    try {
      await navigator.clipboard.writeText(dailyBriefingText);
      setCopiedNotice('Günlük nöbet ve vekalet özeti panoya kopyalandı.');
      setTimeout(() => setCopiedNotice(null), 2600);
    } catch {
      setCopiedNotice('Pano kopyalaması tarayıcı tarafından engellendi.');
      setTimeout(() => setCopiedNotice(null), 2600);
    }
  };

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    const next = addAnnouncement(schoolId, {
      title: annTitle.trim(),
      body: annBody.trim(),
      audience: 'all',
      priority: annPriority,
      authorName: 'Okul Yönetimi',
      authorRole: 'principal',
    });
    setAnnouncements(next);
    setAnnTitle('');
    setAnnBody('');
    setAnnPriority('normal');
    setShowNewAnnForm(false);
  };

  const handleDeleteAnnouncement = (id: string) => {
    const next = deleteAnnouncement(schoolId, id);
    setAnnouncements(next);
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(dailyBriefingText)}`;
  const formattedFullDate = `${now.getDate()} ${MONTH_NAMES_TR[now.getMonth()]} ${now.getFullYear()} · ${DAY_NAMES_TR[jsDay]}`;
  const hoursMinutes = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const secondsStr = String(now.getSeconds()).padStart(2, '0');

  // Dual Theme Palette Tokens (Obsidian Studio TV Dark vs Warm Porcelain Institutional Light)
  const shellBg = darkBoard ? 'bg-[#0B1120] text-[#F8FAFC]' : 'bg-[#F5F4F0] text-[#141926]';
  const headerBg = darkBoard
    ? 'bg-[#0F172A] border-[#1E293B]'
    : 'bg-white border-[#E5E2DA]';
  const surfacePanel = darkBoard
    ? 'bg-[#111B2E] border-[#1E2B45] text-[#F8FAFC]'
    : 'bg-white border-[#E5E2DA] text-[#141926]';
  const subtleSurface = darkBoard
    ? 'bg-[#0D1526] border-[#1E2B45]'
    : 'bg-[#FAF9F6] border-[#EBE8E1]';
  const borderHairline = darkBoard ? 'border-[#1E2B45]' : 'border-[#EBE8E1]';
  const divideHairline = darkBoard ? 'divide-[#1E2B45]' : 'divide-[#EBE8E1]';
  const textMuted = darkBoard ? 'text-[#94A3B8]' : 'text-[#5A6275]';
  const textSubtle = darkBoard ? 'text-[#64748B]' : 'text-[#7A8194]';
  const accentText = darkBoard ? 'text-[#93B4FF]' : 'text-[#26356B]';
  const controlBtn = darkBoard
    ? 'bg-[#16223A] border-[#263554] text-[#E2E8F0] hover:bg-[#1E2D4B]'
    : 'bg-white border-[#D9D5CC] text-[#2D3446] hover:bg-[#F5F4F0]';

  const progressFillColor =
    bellStatus.state === 'lesson'
      ? darkBoard
        ? 'bg-[#6384F7]'
        : 'bg-[#26356B]'
      : bellStatus.state === 'break'
        ? darkBoard
          ? 'bg-[#34D399]'
          : 'bg-[#15694B]'
        : darkBoard
          ? 'bg-[#475569]'
          : 'bg-[#94A3B8]';

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 z-[270] flex flex-col overflow-hidden select-none transition-colors duration-200 ${shellBg}`}
    >
      {/* Top Institutional Broadcast Bar */}
      <header
        className={`px-4 sm:px-6 lg:px-8 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-3.5 pb-3.5 border-b flex items-center justify-between gap-4 shrink-0 ${headerBg}`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          {schoolLogo ? (
            <img
              src={schoolLogo}
              alt={`${schoolName} logosu`}
              referrerPolicy="no-referrer"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl object-contain p-1 border shrink-0 ${
                darkBoard ? 'bg-white/95 border-[#334155]' : 'bg-[#F7F6F2] border-[#E5E2DA]'
              }`}
            />
          ) : (
            <div
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 font-extrabold text-sm tracking-tight ${
                darkBoard ? 'bg-[#26356B] text-[#E0E7FF]' : 'bg-[#26356B] text-white'
              }`}
            >
              {getInitials(schoolName || 'KP')}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-extrabold tracking-tight leading-tight truncate">
              {schoolName || 'Okul Çalışma Alanı'}
            </h1>
            <div className={`text-xs flex items-center gap-2 mt-0.5 truncate ${textMuted}`}>
              <span className="font-medium">Öğretmenler Odası Dijital Panosu</span>
              {academicYear && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{academicYear}</span>
                </>
              )}
              <span aria-hidden="true" className="hidden md:inline">
                ·
              </span>
              <span className="hidden md:inline font-mono tabular-nums">
                {dutySnapshot.weekIndex + 1}. Eğitim Haftası
              </span>
            </div>
          </div>
        </div>

        {/* Center Segmented View Switcher: Pano Görünümü | Canlı Radar */}
        <div
          role="tablist"
          aria-label="Dijital Pano Görünümü"
          className={`inline-flex items-center p-1 rounded-xl border shrink-0 ${
            darkBoard ? 'bg-[#0B1120] border-[#1E2B45]' : 'bg-[#F3F2EE] border-[#E5E2DA]'
          }`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={boardView === 'board'}
            onClick={() => setBoardView('board')}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              boardView === 'board'
                ? 'bg-[#26356B] text-white shadow-2xs'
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
            className={`min-h-[34px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              boardView === 'radar'
                ? 'bg-[#15694B] text-white shadow-2xs'
                : darkBoard
                  ? 'text-[#94A3B8] hover:text-white'
                  : 'text-[#5A6275] hover:text-[#141926]'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 shrink-0 ${boardView === 'radar' ? 'text-white animate-pulse' : 'text-[#34D399]'}`} />
            <span>Canlı Radar</span>
          </button>
        </div>

        {/* Right Controls — Single-Line, High-Contrast Affordances */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#26356B] hover:bg-[#1D2A57] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors shadow-2xs"
            title="Öğretmenler odası TV ve telefonları için salt okunur link & QR oluştur"
          >
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span>Link / Yansıt</span>
          </button>

          <button
            type="button"
            onClick={handleToggleTvScale}
            className={`hidden md:flex min-h-[40px] px-3 rounded-xl border text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              tvScale
                ? 'bg-[#26356B] border-[#26356B] text-white'
                : controlBtn
            }`}
            title="Akıllı tahta ve TV ekranları için büyük yazı tipi modu"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>{tvScale ? 'TV Modu: Büyük' : 'TV Modu'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyBriefing}
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${controlBtn}`}
            title="Günlük özeti panoya kopyala"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Özeti Kopyala</span>
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#15694B] hover:bg-[#11563D] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            title="Günlük özeti WhatsApp ile paylaş"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">WhatsApp Tebliğ</span>
          </a>

          <button
            type="button"
            onClick={handleToggleTheme}
            className={`min-w-[40px] min-h-[40px] px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${controlBtn}`}
            title={darkBoard ? 'Gündüz Kurumsal Temaya Geç' : 'Gece TV Stüdyo Temasına Geç'}
            aria-label="Tema Değiştir"
          >
            {darkBoard ? (
              <Sun className="w-4 h-4 text-[#FBBF24]" />
            ) : (
              <Moon className="w-4 h-4 text-[#26356B]" />
            )}
            <span className="hidden xl:inline">{darkBoard ? 'Gündüz' : 'Gece TV'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className={`hidden sm:flex min-w-[40px] min-h-[40px] rounded-xl border items-center justify-center cursor-pointer shrink-0 transition-colors ${controlBtn}`}
            title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran TV Modu'}
            aria-label="Tam Ekran"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            aria-label="Panoyu Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {copiedNotice && (
        <div className="px-4 sm:px-6 lg:px-8 pt-3 shrink-0">
          <div
            className={`max-w-[1680px] mx-auto px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              darkBoard
                ? 'bg-[#064E3B]/40 border-[#065F46] text-[#A7F3D0]'
                : 'bg-[#EDF6F0] border-[#CAE4D4] text-[#14432E]'
            }`}
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{copiedNotice}</span>
          </div>
        </div>
      )}

      {/* Main Broadcast Canvas */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
        {boardView === 'radar' ? (
          <div className={`max-w-[1680px] mx-auto ${darkBoard ? 'dark' : ''}`}>
            <LiveSchoolRadarPanel
              teachers={resolvedTeachers}
              classes={resolvedClasses}
              schedules={teacherSchedules}
              classSchedules={classSchedules}
              schoolSettings={resolvedSchoolSettings}
            />
          </div>
        ) : (
        <div className="max-w-[1680px] mx-auto space-y-4 sm:space-y-5">
          {/* HERO FOCAL ANCHOR: Monumental Clock + Live Bell Countdown + Daily Period Timeline */}
          <section className={`rounded-2xl border overflow-hidden ${surfacePanel}`}>
            <div className={`grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x ${divideHairline}`}>
              {/* Left 5 cols: Monumental Digital Clock & Date */}
              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div className={`flex items-center gap-2 text-xs sm:text-sm font-semibold ${textMuted}`}>
                    <Calendar className="w-4 h-4 shrink-0" />
                    <span>{formattedFullDate}</span>
                  </div>
                </div>

                <div className="flex items-baseline gap-2 font-mono tabular-nums leading-none">
                  <span
                    className={`font-black tracking-tight ${
                      tvScale
                        ? 'text-6xl sm:text-7xl xl:text-8xl'
                        : 'text-5xl sm:text-6xl xl:text-[68px]'
                    }`}
                  >
                    {hoursMinutes}
                  </span>
                  <span
                    className={`font-bold ${textSubtle} ${
                      tvScale ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                    }`}
                  >
                    :{secondsStr}
                  </span>
                </div>

                {/* Quiet unboxed operational stats */}
                <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-medium ${textMuted}`}>
                  <span className="font-mono tabular-nums">
                    Nöbetçi Öğretmen: <strong className={darkBoard ? 'text-white' : 'text-[#141926]'}>{dutySnapshot.dutyTeacherCount}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Vekalet Dersi: <strong className={darkBoard ? 'text-white' : 'text-[#141926]'}>{dutySnapshot.coverRows.length}</strong>
                  </span>
                  {totalTeachers > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Kadro: <strong className={darkBoard ? 'text-white' : 'text-[#141926]'}>{totalTeachers}</strong>
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Right 7 cols: Live Bell Countdown & Period Progress Strip */}
              <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p
                      className={`text-xs font-semibold ${
                        bellStatus.state === 'lesson'
                          ? accentText
                          : bellStatus.state === 'break'
                            ? darkBoard
                              ? 'text-[#34D399]'
                              : 'text-[#15694B]'
                            : textMuted
                      }`}
                    >
                      {bellStatus.state === 'lesson'
                        ? 'Zil Takibi · Ders Devam Ediyor'
                        : bellStatus.state === 'break'
                          ? 'Zil Takibi · Teneffüs Arası'
                          : 'Zil Takibi · Günlük Durum'}
                    </p>
                    <h2
                      className={`font-extrabold tracking-tight leading-tight ${
                        tvScale ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                      }`}
                    >
                      {bellStatus.headline}
                    </h2>
                    <p className={`text-xs sm:text-sm ${textMuted}`}>{bellStatus.subline}</p>
                  </div>

                  {/* Large Tabular Countdown Display */}
                  <div className="text-left sm:text-right shrink-0">
                    <div className={`text-xs font-medium ${textSubtle}`}>Kalan Süre</div>
                    <div
                      className={`font-mono tabular-nums font-black tracking-tight mt-0.5 ${
                        tvScale ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'
                      } ${
                        bellStatus.state === 'break'
                          ? darkBoard
                            ? 'text-[#34D399]'
                            : 'text-[#15694B]'
                          : bellStatus.state === 'lesson'
                            ? accentText
                            : ''
                      }`}
                    >
                      {bellStatus.countdownText}
                    </div>
                  </div>
                </div>

                {/* Linear Progress Track */}
                <div className="space-y-3">
                  <div
                    className={`w-full h-2 rounded-full overflow-hidden ${
                      darkBoard ? 'bg-[#1E2B45]' : 'bg-[#EAE7DF]'
                    }`}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${progressFillColor}`}
                      style={{ width: `${bellStatus.progressPercent}%` }}
                    />
                  </div>

                  {/* Horizontal Daily Bell Timeline */}
                  {bellStatus.timeline.length > 0 && (
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2">
                      {bellStatus.timeline.map((slot) => {
                        const isCurrent = slot.status === 'current';
                        const isPast = slot.status === 'past';
                        return (
                          <div
                            key={slot.period}
                            className={`px-2 py-2 rounded-xl border text-center transition-colors ${
                              isCurrent
                                ? darkBoard
                                  ? 'bg-[#26356B] border-[#4B63B8] text-white'
                                  : 'bg-[#26356B] border-[#26356B] text-white'
                                : isPast
                                  ? darkBoard
                                    ? 'bg-[#0D1526] border-[#1A253D] text-[#64748B]'
                                    : 'bg-[#F5F4F0] border-[#EBE8E1] text-[#8E95A6]'
                                  : darkBoard
                                    ? 'bg-[#0D1526] border-[#1E2B45] text-[#CBD5E1]'
                                    : 'bg-[#FAF9F6] border-[#E5E2DA] text-[#2D3446]'
                            }`}
                          >
                            <div className="text-[11px] font-bold font-mono tabular-nums leading-tight">
                              {slot.period}. Ders
                            </div>
                            <div
                              className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                                isCurrent ? 'text-white/85' : isPast ? 'opacity-70' : textSubtle
                              }`}
                            >
                              {slot.start || '—'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* MAIN 3-COLUMN ARCHITECTURAL BOARD */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
            {/* COLUMN 1: GÜNÜN NÖBETÇİ KADROSU (5 cols) */}
            <section className={`lg:col-span-5 rounded-2xl border overflow-hidden flex flex-col ${surfacePanel}`}>
              <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${borderHairline}`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Shield className={`w-4 h-4 shrink-0 ${accentText}`} />
                  <h2 className={`font-extrabold tracking-tight truncate ${tvScale ? 'text-lg' : 'text-base'}`}>
                    Günün Nöbetçi Kadrosu
                  </h2>
                </div>
                <span className={`text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${textMuted}`}>
                  {dutySnapshot.locations.length} bölge · {DAY_NAMES_TR[jsDay]}
                </span>
              </div>

              {/* Executive On-Duty Vice Principal Banner */}
              <div
                className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 ${borderHairline} ${
                  darkBoard ? 'bg-[#172544]' : 'bg-[#EFF2FA]'
                }`}
              >
                <div className="min-w-0">
                  <div className={`text-[11px] font-semibold flex items-center gap-1.5 ${textMuted}`}>
                    <span>Nöbetçi Müdür Yardımcısı</span>
                    {dutySnapshot.todayAdminRole && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          darkBoard
                            ? 'bg-[#26356B]/80 text-[#C7D2FE]'
                            : 'bg-[#DCE3F6] text-[#1E2B58]'
                        }`}
                      >
                        {dutySnapshot.todayAdminRole}
                      </span>
                    )}
                  </div>
                  <div
                    className={`font-extrabold tracking-tight truncate mt-0.5 ${
                      tvScale ? 'text-xl' : 'text-base'
                    } ${darkBoard ? 'text-[#E0E7FF]' : 'text-[#1E2B58]'}`}
                  >
                    {dutySnapshot.todayAdmin || 'Belirtilmedi'}
                  </div>
                </div>
                {dutySnapshot.todayAdmin && (
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 ${
                      darkBoard ? 'bg-[#26356B] text-[#E0E7FF]' : 'bg-[#26356B] text-white'
                    }`}
                  >
                    {getInitials(dutySnapshot.todayAdmin)}
                  </div>
                )}
              </div>

              {dutySnapshot.isHoliday || dutySnapshot.isWeekend ? (
                <div className="p-10 text-center flex-1 flex flex-col items-center justify-center">
                  <Calendar className={`w-8 h-8 mb-3 ${textSubtle}`} />
                  <p className="text-base font-bold">
                    {dutySnapshot.isHoliday ? 'Bugün Resmi Tatil' : 'Hafta Sonu Tatili'}
                  </p>
                  <p className={`text-xs sm:text-sm mt-1.5 max-w-xs ${textMuted}`}>
                    Nöbet çizelgesi bir sonraki aktif eğitim gününde otomatik olarak güncellenir.
                  </p>
                </div>
              ) : dutySnapshot.locations.length === 0 ? (
                <div className="p-10 text-center flex-1 flex flex-col items-center justify-center">
                  <Shield className={`w-8 h-8 mb-3 ${textSubtle}`} />
                  <p className="text-base font-bold">Nöbet bölgesi tanımlı değil</p>
                  <p className={`text-xs sm:text-sm mt-1.5 max-w-xs ${textMuted}`}>
                    Nöbet &amp; Vekalet modülünden nöbet bölgelerini eklediğinizde günlük liste burada görünür.
                  </p>
                </div>
              ) : (
                <div
                  className={`grid grid-cols-1 ${
                    dutySnapshot.locations.length >= 6 ? 'sm:grid-cols-2' : ''
                  } flex-1`}
                >
                  {dutySnapshot.locations.map((loc, idx) => {
                    const assigned = dutySnapshot.shifted[idx] || [];
                    const isEmpty = assigned.length === 0;
                    const zoneIndex = String(idx + 1).padStart(2, '0');
                    return (
                      <div
                        key={loc}
                        className={`px-5 py-3.5 border-b ${borderHairline} ${
                          dutySnapshot.locations.length >= 6 && idx % 2 === 0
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
                              const absentStatus = dutySnapshot.absentStatusMap[teacher];
                              return (
                                <div key={teacher} className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 ${
                                      absentStatus
                                        ? darkBoard
                                          ? 'bg-[#4C1D24] text-[#FDA4AF]'
                                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                                        : darkBoard
                                          ? 'bg-[#1E2B45] text-[#CBD5E1]'
                                          : 'bg-[#F0EFEA] text-[#26356B]'
                                    }`}
                                  >
                                    {getInitials(teacher)}
                                  </span>
                                  <span
                                    className={`font-bold truncate ${
                                      absentStatus ? 'line-through opacity-75' : ''
                                    } ${
                                      tvScale ? 'text-lg leading-snug' : 'text-sm sm:text-[15px]'
                                    }`}
                                  >
                                    {teacher}
                                  </span>
                                  {absentStatus && (
                                    <span
                                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                                        darkBoard
                                          ? 'bg-[#4C1D24] text-[#FDA4AF]'
                                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                                      }`}
                                    >
                                      {absentStatus}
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

            {/* COLUMN 2: GÜNLÜK VEKALET & BOŞ DERSLER (4 cols) */}
            <section className={`lg:col-span-4 rounded-2xl border overflow-hidden flex flex-col ${surfacePanel}`}>
              <div className={`px-5 py-4 border-b flex items-center justify-between gap-2 ${borderHairline}`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserCheck
                    className={`w-4 h-4 shrink-0 ${
                      darkBoard ? 'text-[#FBBF24]' : 'text-[#B45309]'
                    }`}
                  />
                  <h2 className={`font-extrabold tracking-tight truncate ${tvScale ? 'text-lg' : 'text-base'}`}>
                    Günlük Vekalet Panosu
                  </h2>
                </div>

                {dutySnapshot.coverRows.length > 0 && (
                  <div
                    className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg text-[11px] font-semibold shrink-0 ${
                      darkBoard ? 'bg-[#0B1120]' : 'bg-[#F1EFEA]'
                    }`}
                  >
                    {(
                      [
                        { id: 'all', label: 'Tümü' },
                        { id: 'pending', label: 'Bekleyen' },
                        { id: 'ack', label: 'Onaylı' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCoverFilter(tab.id)}
                        className={`px-2 py-1 rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                          coverFilter === tab.id
                            ? 'bg-[#26356B] text-white'
                            : textMuted
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Clean 3-Metric Operational Strip (Tabular, Zero Pills) */}
              <div className={`grid grid-cols-3 divide-x border-b ${divideHairline} ${borderHairline} ${subtleSurface}`}>
                <div className="px-4 py-3">
                  <div className={`text-[11px] font-medium ${textMuted}`}>İzinli / Raporlu</div>
                  <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5">
                    {dutySnapshot.absentEntries.length}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className={`text-[11px] font-medium ${textMuted}`}>Boş Ders</div>
                  <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5">
                    {dutySnapshot.coverRows.length}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className={`text-[11px] font-medium ${textMuted}`}>Tebliğ Alınan</div>
                  <div
                    className={`text-xl font-extrabold font-mono tabular-nums mt-0.5 ${
                      ackedCount > 0
                        ? darkBoard
                          ? 'text-[#34D399]'
                          : 'text-[#15694B]'
                        : ''
                    }`}
                  >
                    {ackedCount}/{dutySnapshot.coverRows.length}
                  </div>
                </div>
              </div>

              {/* Absent Teachers List Strip */}
              {dutySnapshot.absentEntries.length > 0 && (
                <div
                  className={`px-5 py-3 border-b text-xs flex items-start gap-2.5 ${borderHairline} ${
                    darkBoard
                      ? 'bg-[#451A03]/35 text-[#FDE68A]'
                      : 'bg-[#FEF7EC] text-[#78350F]'
                  }`}
                >
                  <UserX className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">
                    <span className="font-bold mr-1.5">Görevde Olmayanlar:</span>
                    <span>
                      {dutySnapshot.absentEntries
                        .map(([t, s]) => `${t} (${s})`)
                        .join(' · ')}
                    </span>
                  </div>
                </div>
              )}

              {dutySnapshot.coverRows.length === 0 ? (
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                  <div className="text-center pt-2">
                    <CheckCircle2
                      className={`w-10 h-10 mx-auto mb-3 ${
                        darkBoard ? 'text-[#34D399]' : 'text-[#15694B]'
                      }`}
                    />
                    <p className={`font-extrabold tracking-tight ${tvScale ? 'text-lg' : 'text-base'}`}>
                      Bugün bekleyen boş ders yok
                    </p>
                    <p className={`text-xs sm:text-sm mt-1.5 ${textMuted}`}>
                      Tüm kadro planlı ders akışında. Yeni devamsızlık veya vekalet girildiğinde anında bu ekrana yansır.
                    </p>
                  </div>

                  {/* Live Schedule Readiness Summary so calm days remain informative */}
                  <div className={`pt-4 border-t space-y-2.5 ${borderHairline}`}>
                    <div className={`text-xs font-bold ${textMuted}`}>
                      Anlık Ders Programı Özeti
                    </div>
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className={textMuted}>
                        {livePeriodMetrics.isCurrent
                          ? `${livePeriodMetrics.focusPeriod}. Derste İşlenen Şube`
                          : `${livePeriodMetrics.focusPeriod}. Ders İçin Planlı Şube`}
                      </span>
                      <span className="font-mono tabular-nums font-extrabold">
                        {livePeriodMetrics.activeClassesCount}
                        {livePeriodMetrics.totalClassesCount > 0
                          ? ` / ${livePeriodMetrics.totalClassesCount}`
                          : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className={textMuted}>Zil Programı Durumu</span>
                      <span className="font-semibold">
                        {periodTimes[livePeriodMetrics.focusPeriod]
                          ? `${periodTimes[livePeriodMetrics.focusPeriod].start} – ${periodTimes[livePeriodMetrics.focusPeriod].end}`
                          : `${periods.length} Ders Saati`}
                      </span>
                    </div>
                  </div>
                </div>
              ) : filteredCoverRows.length === 0 ? (
                <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
                  <p className="text-sm font-bold">Seçili filtrede kayıt bulunmuyor</p>
                  <button
                    type="button"
                    onClick={() => setCoverFilter('all')}
                    className={`mt-2 text-xs font-semibold underline cursor-pointer ${accentText}`}
                  >
                    Tüm vekaletleri göster
                  </button>
                </div>
              ) : (
                <div className={`divide-y flex-1 overflow-y-auto ${divideHairline}`}>
                  {filteredCoverRows.map((row) => {
                    const pTime = periodTimes[row.period]?.start;
                    const statusColor = row.acknowledged
                      ? darkBoard
                        ? 'text-[#34D399]'
                        : 'text-[#15694B]'
                      : row.coverTeacher
                        ? darkBoard
                          ? 'text-[#FBBF24]'
                          : 'text-[#B45309]'
                        : darkBoard
                          ? 'text-[#F87171]'
                          : 'text-[#B91C1C]';

                    return (
                      <div key={row.slotKey} className="px-5 py-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`font-mono tabular-nums font-extrabold shrink-0 ${
                                tvScale ? 'text-base' : 'text-xs'
                              } ${accentText}`}
                            >
                              {row.period}. Ders
                            </span>
                            {pTime && (
                              <span className={`text-[11px] font-mono tabular-nums ${textSubtle}`}>
                                {pTime}
                              </span>
                            )}
                            <span aria-hidden="true" className={textSubtle}>
                              ·
                            </span>
                            <span className={`font-bold truncate ${tvScale ? 'text-base' : 'text-sm'}`}>
                              {row.lessonInfo}
                            </span>
                          </div>
                          <span className={`text-[11px] font-bold shrink-0 ${statusColor}`}>
                            {row.acknowledged
                              ? 'Tebliğ Alındı'
                              : row.coverTeacher
                                ? 'Tebliğ Bekliyor'
                                : 'Vekil Bekliyor'}
                          </span>
                        </div>

                        <div className={`flex items-center justify-between gap-2 ${tvScale ? 'text-sm' : 'text-xs'} ${textMuted}`}>
                          <span className="truncate">{row.absentTeacher}</span>
                          <span
                            className={`font-bold shrink-0 ${
                              row.coverTeacher
                                ? darkBoard
                                  ? 'text-white'
                                  : 'text-[#141926]'
                                : darkBoard
                                  ? 'text-[#F87171]'
                                  : 'text-[#B91C1C]'
                            }`}
                          >
                            → {row.coverTeacher || 'Atanmadı'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* COLUMN 3: KURUM DUYURULARI & YAYIN MERKEZİ (3 cols) */}
            <section className={`lg:col-span-3 rounded-2xl border overflow-hidden flex flex-col ${surfacePanel}`}>
              <div className={`px-5 py-4 border-b flex items-center justify-between gap-2 ${borderHairline}`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Megaphone className={`w-4 h-4 shrink-0 ${accentText}`} />
                  <h2 className={`font-extrabold tracking-tight truncate ${tvScale ? 'text-lg' : 'text-base'}`}>
                    Kurum Duyuruları
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewAnnForm((prev) => !prev)}
                  className="min-h-[34px] px-3 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showNewAnnForm ? 'Vazgeç' : 'Duyuru'}</span>
                </button>
              </div>

              {showNewAnnForm && (
                <form
                  onSubmit={handleCreateAnnouncement}
                  className={`p-4 border-b space-y-3 ${borderHairline} ${subtleSurface}`}
                >
                  <input
                    type="text"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Duyuru başlığı"
                    required
                    className={`w-full min-h-[42px] px-3.5 rounded-xl border text-[16px] sm:text-xs font-medium ${
                      darkBoard
                        ? 'bg-[#111B2E] border-[#263554] text-white placeholder:text-[#64748B]'
                        : 'bg-white border-[#D5D0C5] text-[#141926] placeholder:text-[#8E95A6]'
                    }`}
                  />
                  <textarea
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Öğretmenler odası için duyuru metni..."
                    rows={3}
                    required
                    className={`w-full p-3.5 rounded-xl border text-[16px] sm:text-xs leading-relaxed ${
                      darkBoard
                        ? 'bg-[#111B2E] border-[#263554] text-white placeholder:text-[#64748B]'
                        : 'bg-white border-[#D5D0C5] text-[#141926] placeholder:text-[#8E95A6]'
                    }`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg ${
                        darkBoard ? 'bg-[#1E2B45]' : 'bg-[#EAE7DF]'
                      }`}
                    >
                      {(['normal', 'urgent'] as const).map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setAnnPriority(level)}
                          className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                            annPriority === level
                              ? level === 'urgent'
                                ? 'bg-[#B91C1C] text-white'
                                : 'bg-[#26356B] text-white'
                              : textMuted
                          }`}
                        >
                          {level === 'urgent' ? 'Acil' : 'Normal'}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="min-h-[38px] px-4 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Yayınla
                    </button>
                  </div>
                </form>
              )}

              {announcements.length === 0 ? (
                <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
                  <Bell className={`w-8 h-8 mb-3 ${textSubtle}`} />
                  <p className="text-sm font-bold">Aktif duyuru bulunmuyor</p>
                  <p className={`text-xs mt-1.5 max-w-[240px] ${textMuted}`}>
                    Toplantı saati, sınav hatırlatması veya acil bildirimleri üstteki Duyuru butonundan anında yayınlayabilirsiniz.
                  </p>
                </div>
              ) : (
                <div className={`divide-y flex-1 overflow-y-auto ${divideHairline}`}>
                  {announcements.slice(0, 10).map((ann) => {
                    const isUrgent = ann.priority === 'urgent';
                    return (
                      <article
                        key={ann.id}
                        className={`p-4 sm:p-5 space-y-1.5 group transition-colors ${
                          isUrgent
                            ? darkBoard
                              ? 'bg-[#450A0A]/30'
                              : 'bg-[#FEF2F2]/75'
                            : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-bold ${
                                isUrgent
                                  ? darkBoard
                                    ? 'text-[#FCA5A5]'
                                    : 'text-[#B91C1C]'
                                  : accentText
                              }`}
                            >
                              {isUrgent ? 'Acil Duyuru' : 'Kurum Duyurusu'}
                            </span>
                            <span aria-hidden="true" className={textSubtle}>
                              ·
                            </span>
                            <span className={`font-mono tabular-nums ${textSubtle}`}>
                              {new Date(ann.createdAt).toLocaleDateString('tr-TR')}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteAnnouncement(ann.id)}
                            className={`p-1 rounded-md opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer ${
                              darkBoard
                                ? 'text-[#94A3B8] hover:text-[#FCA5A5] hover:bg-[#1E2B45]'
                                : 'text-[#7A8194] hover:text-[#B91C1C] hover:bg-[#F5F4F0]'
                            }`}
                            title="Duyuruyu kaldır"
                            aria-label="Duyuruyu kaldır"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <h3
                          className={`font-extrabold leading-snug ${
                            tvScale ? 'text-base' : 'text-sm'
                          }`}
                        >
                          {ann.title}
                        </h3>
                        <p
                          className={`leading-relaxed whitespace-pre-line ${
                            tvScale ? 'text-sm' : 'text-xs'
                          } ${textMuted}`}
                        >
                          {ann.body}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
        )}
      </main>

      <KioskShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        schoolId={schoolId}
        schoolName={schoolName || 'Okul Çalışma Alanı'}
        academicYear={academicYear}
        totalTeachers={totalTeachers}
        teachers={resolvedTeachers}
        classes={resolvedClasses}
        schoolSettings={resolvedSchoolSettings}
        activeDays={activeDays}
        periods={periods}
        periodTimes={periodTimes}
        teacherSchedules={teacherSchedules}
        classSchedules={classSchedules}
        darkBoard={darkBoard}
      />
    </div>
  );
};
