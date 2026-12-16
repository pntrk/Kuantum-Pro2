import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  MapPin,
  Megaphone,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CoverAcknowledgement,
  SchoolAnnouncement,
} from '../types/saas';
import { SchedulesMap, SchoolSettings } from '../types/workerMessages';
import { getSubjectColorSpec } from '../utils/subjectColors';

interface TeacherMobilePortalProps {
  schoolName: string;
  teachers: string[];
  selectedTeacher: string;
  onSelectTeacher: (teacher: string) => void;
  schedules: SchedulesMap;
  schoolSettings: SchoolSettings;
  coverAcknowledgements: Record<string, CoverAcknowledgement>;
  onAcknowledgeCover: (payload: Omit<CoverAcknowledgement, 'acknowledgedAt'>) => void;
  announcements: SchoolAnnouncement[];
  onMarkAnnouncementRead: (announcementId: string, teacherName: string) => void;
  onExitTeacherPortal?: () => void;
}

const WEEKDAY_NAMES = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

function parseCell(raw: string): any | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function parseMinutes(hhmm?: string): number | null {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export const TeacherMobilePortal: React.FC<TeacherMobilePortalProps> = ({
  schoolName,
  teachers,
  selectedTeacher,
  onSelectTeacher,
  schedules,
  schoolSettings,
  coverAcknowledgements,
  onAcknowledgeCover,
  announcements,
  onMarkAnnouncementRead,
  onExitTeacherPortal,
}) => {
  const now = new Date();
  const todayDateKey = getTodayDateKey();
  const jsDay = now.getDay();
  const todayIdx = jsDay === 0 ? 6 : jsDay - 1;
  const defaultDayIdx = todayIdx <= 4 ? todayIdx : 0;
  const isWeekend = todayIdx >= 5;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const [tab, setTab] = useState<'today' | 'covers' | 'schedule' | 'announcements'>('today');
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(defaultDayIdx);
  const [teacherSheetOpen, setTeacherSheetOpen] = useState(false);
  const [teacherSearch, setTeacherSearch] = useState('');

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const sheetTouchYRef = useRef<number | null>(null);

  const activeTeacher = selectedTeacher && teachers.includes(selectedTeacher)
    ? selectedTeacher
    : teachers[0] || '';

  const activeWeekDays = useMemo(() => {
    const raw = schoolSettings?.weekDays || [];
    const filtered = raw
      .map((wd, idx) => ({ wd, dIdx: wd.id ? wd.id - 1 : idx }))
      .filter(({ wd }) => wd.active);
    if (filtered.length > 0) return filtered;
    return [0, 1, 2, 3, 4].map((idx) => ({
      wd: { id: idx + 1, name: WEEKDAY_NAMES[idx], active: true, periods: 8 },
      dIdx: idx,
    }));
  }, [schoolSettings]);

  const activeDayPos = Math.max(
    0,
    activeWeekDays.findIndex((item) => item.dIdx === selectedDayIdx)
  );
  const currentDayEntry = activeWeekDays[activeDayPos] || activeWeekDays[0];
  const effectiveDayIdx = currentDayEntry?.dIdx ?? defaultDayIdx;
  const isViewingActualToday = !isWeekend && effectiveDayIdx === todayIdx;

  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLocaleLowerCase('tr-TR');
    if (!q) return teachers;
    return teachers.filter((t) => t.toLocaleLowerCase('tr-TR').includes(q));
  }, [teachers, teacherSearch]);

  const dutyAssignments = useMemo(
    () => readLocalJson<Record<string, string[]>>('ataturk_duty_assignments', {}),
    [activeTeacher, tab]
  );

  const coverAssignments = useMemo(
    () => readLocalJson<Record<string, string>>('ataturk_cover_assignments', {}),
    [activeTeacher, tab, coverAcknowledgements]
  );

  // Unified contiguous block lessons for the selected day
  const dayLessonBlocks = useMemo(() => {
    const grid = schedules?.[activeTeacher];
    const row = grid?.[effectiveDayIdx] || [];
    const maxP = currentDayEntry?.wd?.periods || 7;
    const out: {
      startPeriod: number;
      endPeriod: number;
      hours: number;
      timeStart: string;
      timeEnd: string;
      subject: string;
      classes: string;
      rooms: string;
      status: 'current' | 'next' | 'normal';
    }[] = [];

    let p = 0;
    let foundNext = false;
    while (p < maxP) {
      const val = row[p];
      if (!val) {
        p++;
        continue;
      }
      const parsed = parseCell(val);
      if (!parsed) {
        p++;
        continue;
      }
      let span = 1;
      while (p + span < maxP && row[p + span] === val) span++;

      const ltStart = schoolSettings?.lessonTimes?.[p];
      const ltEnd = schoolSettings?.lessonTimes?.[p + span - 1];
      const startMin = parseMinutes(ltStart?.start);
      const endMin = parseMinutes(ltEnd?.end);
      let status: 'current' | 'next' | 'normal' = 'normal';
      if (isViewingActualToday && startMin !== null && endMin !== null) {
        if (currentMinutes >= startMin && currentMinutes <= endMin) {
          status = 'current';
        } else if (!foundNext && currentMinutes < startMin) {
          status = 'next';
          foundNext = true;
        }
      }

      out.push({
        startPeriod: p + 1,
        endPeriod: p + span,
        hours: span,
        timeStart: ltStart?.start || `${p + 1}. Ders`,
        timeEnd: ltEnd?.end || '',
        subject: parsed.subject || 'Ders',
        classes: (parsed.classes || []).join(', ') || '—',
        rooms: (parsed.rooms || []).join(', '),
        status,
      });
      p += span;
    }
    return out;
  }, [schedules, activeTeacher, effectiveDayIdx, currentDayEntry, schoolSettings, isViewingActualToday, currentMinutes]);

  const dayTotalHours = useMemo(
    () => dayLessonBlocks.reduce((acc, b) => acc + b.hours, 0),
    [dayLessonBlocks]
  );

  const teacherDutyDays = useMemo(() => {
    const list: { dayName: string; dayIdx: number; location: string }[] = [];
    Object.entries(dutyAssignments || {}).forEach(([k, assigned]) => {
      if (!Array.isArray(assigned) || !assigned.includes(activeTeacher)) return;
      const dIdx = WEEKDAY_NAMES.findIndex((dn) => k.startsWith(`${dn}_`));
      if (dIdx >= 0) {
        const loc = k.slice(WEEKDAY_NAMES[dIdx].length + 1);
        list.push({ dayName: WEEKDAY_NAMES[dIdx], dayIdx: dIdx, location: loc });
      }
    });
    return list;
  }, [dutyAssignments, activeTeacher]);

  const selectedDayDuty = teacherDutyDays.find((d) => d.dayIdx === effectiveDayIdx);

  const myCovers = useMemo(() => {
    const items: {
      slotKey: string;
      date: string;
      period: number;
      absentTeacher: string;
      subject: string;
      className: string;
      acknowledgedAt?: string;
    }[] = [];

    Object.entries(coverAssignments || {}).forEach(([slotKey, coverT]) => {
      if (typeof coverT !== 'string' || coverT.trim() !== activeTeacher) return;
      const parts = slotKey.split('_');
      if (parts.length < 3) return;
      const date = parts[0];
      const period = Number(parts[parts.length - 1]);
      const absentTeacher = parts.slice(1, parts.length - 1).join('_');

      const dt = new Date(`${date}T12:00:00`);
      const dIdx = dt.getDay() === 0 ? 6 : dt.getDay() - 1;
      const parsed = parseCell(schedules?.[absentTeacher]?.[dIdx]?.[period - 1]);

      items.push({
        slotKey,
        date,
        period,
        absentTeacher,
        subject: parsed?.subject || 'Ders Vekaleti',
        className: parsed?.classes?.join(', ') || '—',
        acknowledgedAt: coverAcknowledgements?.[slotKey]?.acknowledgedAt,
      });
    });

    items.sort((a, b) => {
      if (Boolean(a.acknowledgedAt) !== Boolean(b.acknowledgedAt)) {
        return a.acknowledgedAt ? 1 : -1;
      }
      return b.date.localeCompare(a.date) || a.period - b.period;
    });
    return items;
  }, [coverAssignments, activeTeacher, schedules, coverAcknowledgements]);

  const pendingCoverCount = myCovers.filter((c) => !c.acknowledgedAt).length;

  const relevantAnnouncements = useMemo(() => {
    return announcements.filter((a) => {
      if (a.audience === 'all') return true;
      if (a.audience === 'duty') return teacherDutyDays.length > 0;
      return true;
    });
  }, [announcements, teacherDutyDays]);

  const unreadAnnouncements = useMemo(
    () => relevantAnnouncements.filter((a) => !a.readBy.includes(activeTeacher)),
    [relevantAnnouncements, activeTeacher]
  );
  const unreadAnnouncementCount = unreadAnnouncements.length;

  const weeklyHours = useMemo(() => {
    const grid = schedules?.[activeTeacher];
    if (!Array.isArray(grid)) return 0;
    let total = 0;
    (schoolSettings?.weekDays || []).forEach((wd, dIdx) => {
      if (!wd.active) return;
      for (let p = 0; p < (wd.periods || 0); p++) {
        if (grid[dIdx]?.[p]) total++;
      }
    });
    return total;
  }, [schedules, activeTeacher, schoolSettings]);

  const handleMarkAllAnnouncementsRead = () => {
    unreadAnnouncements.forEach((ann) => onMarkAnnouncementRead(ann.id, activeTeacher));
  };

  const handleDaySwipeStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleDaySwipeEnd = (e: React.TouchEvent) => {
    if (!swipeStartRef.current || activeWeekDays.length <= 1) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - swipeStartRef.current.x;
    const dy = t.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && activeDayPos < activeWeekDays.length - 1) {
        setSelectedDayIdx(activeWeekDays[activeDayPos + 1].dIdx);
      } else if (dx > 0 && activeDayPos > 0) {
        setSelectedDayIdx(activeWeekDays[activeDayPos - 1].dIdx);
      }
    }
  };

  return (
    <div className="h-[100dvh] w-full bg-[#F7F6F2] text-[#141926] flex flex-col overflow-hidden">
      {/* Compact Warm Porcelain Sticky Header (52px mobile / 56px desktop) */}
      <header className="h-[52px] md:h-14 px-3 sm:px-6 bg-white border-b border-[#E6E3DC] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {onExitTeacherPortal && (
            <button
              type="button"
              onClick={onExitTeacherPortal}
              className="btn-tactile min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-[#F7F6F2] hover:bg-[#F0EFEA] border border-[#E6E3DC] text-[#353C4D] text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer touch-manipulation"
              title="Yönetici Paneline Dön"
              aria-label="Yönetici Paneline Dön"
            >
              <ArrowLeft className="w-4 h-4 text-[#4B5263]" />
              <span className="hidden sm:inline">İdareye Dön</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="text-[13.5px] sm:text-sm font-bold text-[#141926] truncate leading-tight">
              {schoolName || 'Öğretmen Portalı'}
            </div>
            <div className="text-[10.5px] text-[#717889] truncate leading-tight">
              Öğretmen Günlük &amp; Tebliğ Portalı
            </div>
          </div>
        </div>

        {/* Searchable Teacher Picker Trigger */}
        <button
          type="button"
          onClick={() => {
            setTeacherSearch('');
            setTeacherSheetOpen(true);
          }}
          className="btn-tactile min-h-[44px] max-w-[165px] sm:max-w-[240px] px-3 rounded-xl bg-[#F7F6F2] hover:bg-[#F0EFEA] border border-[#E6E3DC] text-xs font-semibold text-[#141926] flex items-center justify-between gap-1.5 cursor-pointer touch-manipulation shrink-0"
          title="Öğretmen Değiştir"
        >
          <span className="truncate">{activeTeacher || 'Öğretmen Seç'}</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#717889] shrink-0" />
        </button>
      </header>

      {/* Desktop Top Section Switcher */}
      <div className="hidden md:flex bg-white border-b border-[#ECE9E2] px-6 shrink-0">
        <div className="max-w-5xl w-full mx-auto flex items-center gap-1 py-2">
          {[
            { id: 'today' as const, label: 'Günlük Dersler', icon: Clock, badge: 0 },
            { id: 'covers' as const, label: 'Vekaletlerim', icon: ClipboardCheck, badge: pendingCoverCount },
            { id: 'schedule' as const, label: 'Haftalık Program', icon: Calendar, badge: 0 },
            { id: 'announcements' as const, label: 'Okul Duyuruları', icon: Bell, badge: unreadAnnouncementCount },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`h-9 px-3.5 rounded-lg text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#EDF0FA] text-[#1D2A59] font-bold'
                    : 'text-[#4B5263] hover:bg-[#F7F6F2] hover:text-[#141926] font-medium'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#26356B]' : 'text-[#717889]'}`} />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span className="font-mono tabular-nums text-[10.5px] font-bold text-[#B91C1C]">
                    · {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Scrollable Content (1-col mobile, 2-col desktop) */}
      <main className="flex-1 overflow-y-auto custom-scrollbar scroll-contain px-3.5 sm:px-6 py-4 pb-[78px] md:pb-8 max-w-5xl w-full mx-auto space-y-4">
        {tab === 'today' && pendingCoverCount > 0 && (
          <div className="p-4 rounded-2xl bg-[#FEF7EC] border border-[#E7C697] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#78350F]">
                Onay Bekleyen {pendingCoverCount} Vekalet Göreviniz Var
              </div>
              <div className="text-xs text-[#92400E] mt-0.5">
                Tebliğ onayı vererek okul idaresini anında bilgilendirebilirsiniz.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab('covers')}
              className="btn-tactile min-h-[44px] px-4 rounded-xl bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-semibold shrink-0 cursor-pointer touch-manipulation whitespace-nowrap"
            >
              Vekaletleri Görüntüle
            </button>
          </div>
        )}

        {tab === 'today' && (
          <div
            onTouchStart={handleDaySwipeStart}
            onTouchEnd={handleDaySwipeEnd}
            className="space-y-3.5"
          >
            {/* Horizontal Weekday Selector Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 hide-scrollbar touch-pan-x">
              {activeWeekDays.map(({ wd, dIdx }) => {
                const row = schedules?.[activeTeacher]?.[dIdx] || [];
                let count = 0;
                for (let p = 0; p < (wd.periods || 0); p++) {
                  if (row[p]) count++;
                }
                const isSelected = effectiveDayIdx === dIdx;
                const isTodayChip = !isWeekend && dIdx === todayIdx;
                return (
                  <button
                    key={wd.id}
                    type="button"
                    onClick={() => setSelectedDayIdx(dIdx)}
                    className={`flex-1 min-w-[62px] min-h-[40px] px-2.5 rounded-xl text-xs flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer touch-manipulation tabular-nums ${
                      isSelected
                        ? 'bg-[#26356B] text-white font-bold shadow-2xs'
                        : 'bg-white hover:bg-[#F0EFEA] text-[#4B5263] border border-[#E6E3DC] font-medium'
                    }`}
                  >
                    <span>{wd.name.substring(0, 3)}</span>
                    <span className={`text-[10.5px] font-mono ${isSelected ? 'text-white/80' : 'text-[#717889]'}`}>
                      {count}
                    </span>
                    {isTodayChip && !isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#26356B]" aria-label="Bugün" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Day Summary Header */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E6E3DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#717889] tabular-nums">
                  {isViewingActualToday
                    ? `Bugün · ${WEEKDAY_NAMES[effectiveDayIdx]} · ${todayDateKey}`
                    : isWeekend && effectiveDayIdx === 0
                      ? 'Hafta Sonu · Pazartesi Programı'
                      : `${WEEKDAY_NAMES[effectiveDayIdx]} Ders Programı`}
                </div>
                <div className="text-xl font-extrabold text-[#141926] mt-0.5 font-mono tabular-nums">
                  {dayTotalHours} Ders Saati
                </div>
              </div>
              {selectedDayDuty ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#EDF0FA] border border-[#C7D0EE] flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-[#26356B] shrink-0" />
                  <div>
                    <div className="text-[10.5px] font-semibold text-[#26356B]">
                      {isViewingActualToday ? 'Bugün Nöbetiniz' : `${WEEKDAY_NAMES[effectiveDayIdx]} Nöbetiniz`}
                    </div>
                    <div className="text-xs font-bold text-[#141926]">{selectedDayDuty.location}</div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[#717889]">
                  {isViewingActualToday ? 'Bugün nöbet göreviniz yok' : 'Bu gün nöbet göreviniz yok'}
                </div>
              )}
            </div>

            {/* Unified Multi-Hour Pastel Lesson Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dayLessonBlocks.map((item) => {
                const pastel = getSubjectColorSpec(item.subject);
                const periodLabel =
                  item.hours > 1 ? `${item.startPeriod}–${item.endPeriod}.` : `${item.startPeriod}.`;
                return (
                  <div
                    key={`${effectiveDayIdx}-${item.startPeriod}`}
                    className={`p-3.5 rounded-2xl border flex items-center gap-3.5 transition-all ${pastel.cardClass} ${
                      item.status === 'current'
                        ? 'ring-2 ring-[#26356B]'
                        : item.status === 'next'
                          ? 'ring-1 ring-[#26356B]/45'
                          : ''
                    }`}
                  >
                    <div className="min-w-[60px] px-2 py-2 rounded-xl bg-white/90 border border-black/5 text-center shrink-0 font-mono tabular-nums">
                      <div className="text-sm font-extrabold text-[#141926]">{periodLabel}</div>
                      <div className="text-[10px] text-[#717889]">{item.timeStart}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold truncate">{item.subject}</span>
                        {item.hours > 1 && (
                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${pastel.metaChipClass}`}>
                            {item.hours}s
                          </span>
                        )}
                      </div>
                      <div className={`text-xs mt-0.5 flex items-center gap-1.5 flex-wrap font-medium ${pastel.subTextClass}`}>
                        <span className="font-bold">{item.classes}</span>
                        {item.rooms && <span>· {item.rooms}</span>}
                        {item.status === 'current' && (
                          <span className="text-[10.5px] font-bold text-[#26356B]">· Şu An</span>
                        )}
                        {item.status === 'next' && (
                          <span className="text-[10.5px] font-semibold text-[#15694B]">· Sıradaki</span>
                        )}
                      </div>
                    </div>
                    {item.timeEnd && (
                      <div className="text-[11px] opacity-75 font-mono tabular-nums shrink-0 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.timeEnd}
                      </div>
                    )}
                  </div>
                );
              })}
              {dayLessonBlocks.length === 0 && (
                <div className="md:col-span-2 p-10 rounded-2xl bg-white border border-[#E6E3DC] text-center text-xs text-[#717889]">
                  {WEEKDAY_NAMES[effectiveDayIdx]} günü için tanımlı dersiniz bulunmuyor.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'covers' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#141926]">Vekalet Görevlerim ve Tebliğ</h2>
              <span className="text-xs text-[#717889] font-mono tabular-nums">{myCovers.length} kayıt</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myCovers.map((cov) => {
                const isAck = Boolean(cov.acknowledgedAt);
                return (
                  <div
                    key={cov.slotKey}
                    className={`p-4 rounded-2xl border space-y-3 ${
                      isAck
                        ? 'bg-white border-[#CAE4D4]'
                        : 'bg-[#FEF7EC]/75 border-[#E7C697]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-medium text-[#717889] font-mono tabular-nums">
                          {cov.date} · {cov.period}. Ders
                        </div>
                        <div className="text-sm font-bold text-[#141926] mt-0.5">
                          {cov.className} — {cov.subject}
                        </div>
                        <div className="text-xs text-[#4B5263] mt-0.5">
                          Devamsız: <strong className="font-semibold text-[#141926]">{cov.absentTeacher}</strong>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          isAck ? 'text-[#15694B]' : 'text-[#B45309]'
                        }`}
                      >
                        {isAck ? 'Onaylandı' : 'Onay Bekliyor'}
                      </span>
                    </div>

                    {isAck ? (
                      <div className="text-xs font-medium text-[#15694B] flex items-center gap-1.5 pt-2 border-t border-[#F0EFEA]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span className="tabular-nums">
                          {new Date(cov.acknowledgedAt!).toLocaleString('tr-TR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          saatinde tebliğ alındı.
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onAcknowledgeCover({
                            slotKey: cov.slotKey,
                            date: cov.date,
                            absentTeacher: cov.absentTeacher,
                            coverTeacher: activeTeacher,
                            period: cov.period,
                            subject: cov.subject,
                            className: cov.className,
                          })
                        }
                        className="btn-tactile w-full min-h-[46px] rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>Tebliğ Aldım ve Onaylıyorum</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {myCovers.length === 0 && (
              <div className="p-10 rounded-2xl bg-white border border-[#E6E3DC] text-center space-y-1.5">
                <ClipboardCheck className="w-7 h-7 text-[#C9C5BC] mx-auto" />
                <div className="text-sm font-bold text-[#353C4D]">Aktif vekalet göreviniz yok</div>
                <p className="text-xs text-[#717889]">
                  Okul idaresi size vekalet dersi atadığında buradan tek dokunuşla onaylayabilirsiniz.
                </p>
              </div>
            )}
          </div>
        )}

        {tab === 'schedule' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E6E3DC] flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
              <div>
                <div className="text-[#717889]">Haftalık Ders Yükü</div>
                <div className="text-lg font-extrabold text-[#141926] font-mono">{weeklyHours} Saat</div>
              </div>
              <div className="sm:text-right">
                <div className="text-[#717889]">Nöbet Görevi</div>
                <div className="font-semibold text-[#26356B] mt-0.5">
                  {teacherDutyDays.length > 0
                    ? teacherDutyDays.map((d) => `${d.dayName} (${d.location})`).join(', ')
                    : 'Atanmamış'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {activeWeekDays.map(({ wd, dIdx }) => {
                const row = schedules?.[activeTeacher]?.[dIdx] || [];
                const blocks: { label: string; hours: number; subj: string; cls: string }[] = [];
                let totalDayHrs = 0;
                let p = 0;
                while (p < wd.periods) {
                  const val = row[p];
                  const parsed = parseCell(val);
                  if (val && parsed) {
                    let span = 1;
                    while (p + span < wd.periods && row[p + span] === val) span++;
                    totalDayHrs += span;
                    blocks.push({
                      label: span > 1 ? `${p + 1}–${p + span}.` : `${p + 1}.`,
                      hours: span,
                      subj: parsed.subject,
                      cls: (parsed.classes || []).join(', '),
                    });
                    p += span;
                  } else {
                    p++;
                  }
                }
                return (
                  <div key={wd.id} className="rounded-2xl bg-white border border-[#E6E3DC] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDayIdx(dIdx);
                        setTab('today');
                      }}
                      className="w-full px-4 py-2.5 bg-[#F7F6F2] hover:bg-[#F0EFEA] border-b border-[#ECE9E2] flex items-center justify-between cursor-pointer touch-manipulation"
                    >
                      <span className="text-xs font-bold text-[#141926]">{wd.name}</span>
                      <span className="text-[11px] font-mono text-[#717889] tabular-nums">
                        {totalDayHrs} saat
                      </span>
                    </button>
                    {blocks.length === 0 ? (
                      <div className="px-4 py-4 text-xs text-[#15694B] font-medium">Boş Gün</div>
                    ) : (
                      <div className="divide-y divide-[#F0EFEA]">
                        {blocks.map((b) => {
                          const spec = getSubjectColorSpec(b.subj);
                          return (
                            <div
                              key={`${wd.id}-${b.label}`}
                              className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="min-w-[28px] font-mono font-bold text-[#717889] tabular-nums shrink-0">
                                  {b.label}
                                </span>
                                <span className={`w-2 h-2 rounded-full shrink-0 ${spec.dotClass}`} aria-hidden="true" />
                                <span className="font-semibold text-[#141926] truncate">{b.subj}</span>
                              </div>
                              <span className="font-semibold text-[#26356B] shrink-0">{b.cls}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'announcements' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#141926]">Okul Duyuruları</h2>
              {unreadAnnouncementCount > 1 && (
                <button
                  type="button"
                  onClick={handleMarkAllAnnouncementsRead}
                  className="btn-tactile min-h-[38px] px-3 rounded-xl bg-[#EDF0FA] hover:bg-[#DFE4F7] border border-[#C7D0EE] text-[#26356B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Tümünü Okundu İşaretle</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {relevantAnnouncements.map((ann) => {
                const isRead = ann.readBy.includes(activeTeacher);
                return (
                  <div
                    key={ann.id}
                    className={`p-4 rounded-2xl border space-y-2.5 ${
                      ann.priority === 'urgent'
                        ? 'bg-[#FEF2F2]/60 border-[#F0D3D7]'
                        : 'bg-white border-[#E6E3DC]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        {ann.priority === 'urgent' && (
                          <span className="text-[11px] font-bold text-[#B91C1C]">Acil ·</span>
                        )}
                        <h3 className="text-sm font-bold text-[#141926]">{ann.title}</h3>
                      </div>
                      <div className="text-[11px] text-[#717889] mt-0.5 tabular-nums">
                        {ann.authorName} ·{' '}
                        {new Date(ann.createdAt).toLocaleDateString('tr-TR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <p className="text-xs text-[#353C4D] leading-relaxed whitespace-pre-wrap">{ann.body}</p>
                    <div className="pt-2 border-t border-[#F0EFEA] flex justify-end">
                      {isRead ? (
                        <span className="text-xs font-semibold text-[#15694B] flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          Okundu
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onMarkAnnouncementRead(ann.id, activeTeacher)}
                          className="btn-tactile min-h-[44px] px-4 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold cursor-pointer touch-manipulation"
                        >
                          Okudum Olarak İşaretle
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {relevantAnnouncements.length === 0 && (
              <div className="p-10 rounded-2xl bg-white border border-[#E6E3DC] text-center space-y-1.5">
                <Megaphone className="w-7 h-7 text-[#C9C5BC] mx-auto" />
                <div className="text-sm font-bold text-[#353C4D]">Henüz okul duyurusu yok</div>
                <p className="text-xs text-[#717889]">
                  Okul yönetimi duyuru yayınladığında burada anında listelenir.
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Searchable Teacher Picker Bottom Sheet (Mobile & Desktop) */}
      <AnimatePresence>
        {teacherSheetOpen && (
          <div className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-[#141926]/45 backdrop-blur-xs p-0 sm:p-4">
            <div className="absolute inset-0" onClick={() => setTeacherSheetOpen(false)} />
            <motion.div
              initial={{ y: '100%', opacity: 0.9 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0.9 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E6E3DC] overflow-hidden flex flex-col max-h-[82vh] z-10"
            >
              <div
                className="w-full flex justify-center pt-3 pb-1.5 sm:hidden cursor-pointer touch-none"
                onClick={() => setTeacherSheetOpen(false)}
                onTouchStart={(e) => {
                  sheetTouchYRef.current = e.touches[0]?.clientY ?? null;
                }}
                onTouchEnd={(e) => {
                  if (sheetTouchYRef.current === null) return;
                  const dy = (e.changedTouches[0]?.clientY ?? 0) - sheetTouchYRef.current;
                  sheetTouchYRef.current = null;
                  if (dy > 55) setTeacherSheetOpen(false);
                }}
              >
                <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
              </div>
              <div className="px-4 py-3 border-b border-[#ECE9E2] flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#141926]">Öğretmen Seçin</h3>
                <button
                  type="button"
                  onClick={() => setTeacherSheetOpen(false)}
                  className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#F7F6F2] text-[#717889] flex items-center justify-center cursor-pointer touch-manipulation"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 bg-[#F7F6F2] border-b border-[#ECE9E2]">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#717889] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    placeholder="Öğretmen adı ara..."
                    className="w-full h-11 pl-9 pr-10 rounded-xl bg-white border border-[#E2DED5] focus:border-[#26356B] outline-none text-[16px] sm:text-xs text-[#141926]"
                  />
                  {teacherSearch && (
                    <button
                      type="button"
                      onClick={() => setTeacherSearch('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#717889]"
                      aria-label="Temizle"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar scroll-contain divide-y divide-[#F0EFEA] pb-safe">
                {filteredTeachers.map((t) => {
                  const isSel = t === activeTeacher;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        onSelectTeacher(t);
                        setTeacherSheetOpen(false);
                      }}
                      className={`w-full min-h-[50px] px-4 py-2.5 text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation ${
                        isSel ? 'bg-[#EDF0FA] text-[#26356B] font-bold' : 'text-[#141926] hover:bg-[#F7F6F2] font-medium'
                      }`}
                    >
                      <span className="truncate">{t}</span>
                      {isSel && <Check className="w-4 h-4 text-[#26356B] shrink-0" />}
                    </button>
                  );
                })}
                {filteredTeachers.length === 0 && (
                  <div className="py-10 text-center text-xs text-[#717889]">Eşleşen öğretmen bulunamadı.</div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Fixed 4-Tab Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-[130] bg-white/95 backdrop-blur-md border-t border-[#E6E3DC] px-2 pt-1 pb-safe">
        <div className="grid grid-cols-4 gap-1">
          {[
            { id: 'today' as const, label: 'Günlük', icon: Clock, badge: 0 },
            { id: 'covers' as const, label: 'Vekalet', icon: ClipboardCheck, badge: pendingCoverCount },
            { id: 'schedule' as const, label: 'Haftalık', icon: Calendar, badge: 0 },
            { id: 'announcements' as const, label: 'Duyuru', icon: Bell, badge: unreadAnnouncementCount },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer touch-manipulation ${
                  active ? 'text-[#26356B] bg-[#EDF0FA] font-bold' : 'text-[#666E80] hover:text-[#141926] font-medium'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" />
                <span className="text-[10.5px] leading-tight">{item.label}</span>
                {item.badge > 0 && (
                  <span className="absolute top-1 right-3 min-w-[16px] h-[16px] px-1 rounded-full bg-[#B91C1C] text-white text-[9px] font-bold flex items-center justify-center font-mono tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
