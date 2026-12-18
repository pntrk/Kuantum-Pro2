import { SchedulesMap, SchoolSettings } from '../types/workerMessages';
import {
  getAcademicWeekIndex,
  getDefaultAcademicYearStart,
  getShiftedTeachersForDay,
  parseDateLocal,
} from './dutyRotationUtils';

export interface BellPeriodSlot {
  periodNumber: number; // 1-based
  start: string; // HH:MM
  end: string; // HH:MM
}

export interface LiveClockStatus {
  phase: 'in_lesson' | 'recess' | 'before_school' | 'after_school' | 'weekend';
  currentPeriodIndex: number; // 0-based active or upcoming period index
  label: string;
  sublabel: string;
  remainingMinutes: number;
  timeLabel: string;
  dayId: number; // 1=Mon..7=Sun
}

export interface LiveActiveClassEntry {
  className: string;
  subject: string;
  teacherName: string;
  absentTeacherName?: string;
  room: string;
  isAbsent: boolean;
  absenceReason?: string;
  coverTeacher?: string;
  rawCell: string;
}

export interface LiveFreeTeacherEntry {
  teacherName: string;
  isOnDutyToday: boolean;
  dutyLocation?: string;
  todayLessonCount: number;
  monthlyCoverCount: number;
  isInSchoolWindow: boolean; // has lessons before and/or after today
  isAbsent: boolean;
  absenceReason?: string;
  score: number; // higher = better substitute candidate
}

export interface MonthlyCoverFairnessEntry {
  teacherName: string;
  monthCount: number;
  todayCount: number;
  isOnDutyToday: boolean;
}

const DEFAULT_BELL_TIMES: BellPeriodSlot[] = [
  { periodNumber: 1, start: '08:30', end: '09:10' },
  { periodNumber: 2, start: '09:20', end: '10:00' },
  { periodNumber: 3, start: '10:10', end: '10:50' },
  { periodNumber: 4, start: '11:00', end: '11:40' },
  { periodNumber: 5, start: '11:50', end: '12:30' },
  { periodNumber: 6, start: '13:20', end: '14:00' },
  { periodNumber: 7, start: '14:10', end: '14:50' },
  { periodNumber: 8, start: '15:00', end: '15:40' },
  { periodNumber: 9, start: '15:50', end: '16:30' },
  { periodNumber: 10, start: '16:40', end: '17:20' },
];

export const BELL_SCHEDULE_STORAGE_KEY = 'kuantum_bell_schedule_v1';
export const DUTY_SYNC_EVENT = 'kuantum-duty-live-updated';

function readJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function getBellSchedule(schoolSettings?: SchoolSettings): BellPeriodSlot[] {
  const stored = readJson<BellPeriodSlot[]>(BELL_SCHEDULE_STORAGE_KEY, []);
  const maxPeriods = Math.max(
    8,
    ...(schoolSettings?.weekDays?.filter((d) => d.active).map((d) => d.periods || 8) || [8])
  );

  // Also check schoolSettings.lessonTimes / periodTimes if present
  const settingsTimes = ((schoolSettings as any)?.lessonTimes ||
    (schoolSettings as any)?.periodTimes) as
    | Array<{ start?: string; end?: string } | string>
    | undefined;

  const result: BellPeriodSlot[] = [];
  for (let i = 0; i < maxPeriods; i++) {
    const fromStored = stored[i];
    if (fromStored && fromStored.start && fromStored.end) {
      result.push({ periodNumber: i + 1, start: fromStored.start, end: fromStored.end });
      continue;
    }
    const fromSettings = settingsTimes?.[i];
    if (typeof fromSettings === 'string' && fromSettings.includes('-')) {
      const [s, e] = fromSettings.split('-').map((x) => x.trim());
      if (s && e) {
        result.push({ periodNumber: i + 1, start: s, end: e });
        continue;
      }
    } else if (fromSettings && typeof fromSettings === 'object' && fromSettings.start && fromSettings.end) {
      result.push({ periodNumber: i + 1, start: fromSettings.start, end: fromSettings.end });
      continue;
    }
    const fallback = DEFAULT_BELL_TIMES[i] || {
      periodNumber: i + 1,
      start: `${String(8 + i).padStart(2, '0')}:30`,
      end: `${String(9 + i).padStart(2, '0')}:10`,
    };
    result.push(fallback);
  }
  return result;
}

export function saveBellSchedule(slots: BellPeriodSlot[]) {
  try {
    localStorage.setItem(BELL_SCHEDULE_STORAGE_KEY, JSON.stringify(slots));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DUTY_SYNC_EVENT));
    }
  } catch {
    // ignore
  }
}

function toMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map((n) => Number(n) || 0);
  return h * 60 + m;
}

export function formatLocalDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getLiveClockStatus(
  now: Date,
  bellSlots: BellPeriodSlot[],
  schoolSettings?: SchoolSettings
): LiveClockStatus {
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const dayId = jsDay === 0 ? 7 : jsDay;
  const activeDays = schoolSettings?.weekDays?.filter((d) => d.active) || [];
  const isTodayActive = activeDays.length === 0 ? dayId <= 5 : activeDays.some((d) => d.id === dayId);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  if (!isTodayActive) {
    return {
      phase: 'weekend',
      currentPeriodIndex: 0,
      label: 'Tatil / Hafta Sonu',
      sublabel: 'Önizleme için aşağıdan gün ve ders saati seçebilirsiniz',
      remainingMinutes: 0,
      timeLabel,
      dayId: activeDays[0]?.id || 1,
    };
  }

  for (let i = 0; i < bellSlots.length; i++) {
    const slot = bellSlots[i];
    const startMin = toMinutes(slot.start);
    const endMin = toMinutes(slot.end);

    if (nowMinutes >= startMin && nowMinutes < endMin) {
      return {
        phase: 'in_lesson',
        currentPeriodIndex: i,
        label: `${slot.periodNumber}. Ders Devam Ediyor`,
        sublabel: `${slot.start} – ${slot.end}`,
        remainingMinutes: Math.max(1, endMin - nowMinutes),
        timeLabel,
        dayId,
      };
    }

    if (i === 0 && nowMinutes < startMin) {
      return {
        phase: 'before_school',
        currentPeriodIndex: 0,
        label: 'İlk Ders Bekleniyor',
        sublabel: `1. Ders ${slot.start} itibarıyla başlayacak`,
        remainingMinutes: Math.max(1, startMin - nowMinutes),
        timeLabel,
        dayId,
      };
    }

    if (i < bellSlots.length - 1) {
      const nextSlot = bellSlots[i + 1];
      const nextStartMin = toMinutes(nextSlot.start);
      if (nowMinutes >= endMin && nowMinutes < nextStartMin) {
        return {
          phase: 'recess',
          currentPeriodIndex: i + 1,
          label: `Teneffüs · Sıradaki ${nextSlot.periodNumber}. Ders`,
          sublabel: `${nextSlot.periodNumber}. ders ${nextSlot.start} saatinde`,
          remainingMinutes: Math.max(1, nextStartMin - nowMinutes),
          timeLabel,
          dayId,
        };
      }
    }
  }

  return {
    phase: 'after_school',
    currentPeriodIndex: Math.max(0, bellSlots.length - 1),
    label: 'Dersler Sona Erdi',
    sublabel: 'İstediğiniz gün ve saati seçip önizleme yapabilirsiniz',
    remainingMinutes: 0,
    timeLabel,
    dayId,
  };
}

export interface ParsedRadarCell {
  subject: string;
  teachers: string[];
  classes: string[];
  rooms: string[];
}

export function parseRadarCell(raw: unknown): ParsedRadarCell | null {
  if (!raw) return null;

  if (typeof raw === 'object') {
    const obj = raw as Record<string, any>;
    const teachers = Array.isArray(obj.teachers)
      ? obj.teachers.filter((x: unknown) => typeof x === 'string' && x.trim())
      : obj.teacher
        ? [String(obj.teacher).trim()]
        : [];
    const classes = Array.isArray(obj.classes)
      ? obj.classes.filter((x: unknown) => typeof x === 'string' && x.trim())
      : obj.className
        ? [String(obj.className).trim()]
        : obj.cls
          ? [String(obj.cls).trim()]
          : [];
    const rooms = Array.isArray(obj.rooms)
      ? obj.rooms.filter((x: unknown) => typeof x === 'string' && x.trim())
      : obj.room
        ? [String(obj.room).trim()]
        : [];
    const subject = String(obj.subject || obj.lessonName || obj.name || '').trim();
    return { subject, teachers, classes, rooms };
  }

  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/\|LOCKED$/i, '').trim();
  if (!cleaned) return null;

  // 1. Primary format in Kuantum Pro: serialized JSON object string
  if (cleaned.startsWith('{')) {
    try {
      const parsed = JSON.parse(cleaned);
      if (parsed && typeof parsed === 'object') {
        const teachers: string[] = Array.isArray(parsed.teachers)
          ? parsed.teachers.filter((x: unknown) => typeof x === 'string' && x.trim())
          : parsed.teacher
            ? [String(parsed.teacher).trim()]
            : [];
        const classes: string[] = Array.isArray(parsed.classes)
          ? parsed.classes.filter((x: unknown) => typeof x === 'string' && x.trim())
          : parsed.className
            ? [String(parsed.className).trim()]
            : parsed.cls
              ? [String(parsed.cls).trim()]
              : [];
        const rooms: string[] = Array.isArray(parsed.rooms)
          ? parsed.rooms.filter((x: unknown) => typeof x === 'string' && x.trim())
          : parsed.room
            ? [String(parsed.room).trim()]
            : [];
        let subject = String(parsed.subject || parsed.lessonName || parsed.name || '').trim();
        if (!subject && Array.isArray(parsed.items) && parsed.items.length > 0) {
          subject = parsed.items
            .map((it: any) => String(it?.subject || '').trim())
            .filter(Boolean)
            .join(' / ');
        }
        return { subject, teachers, classes, rooms };
      }
    } catch {
      // fall through to string parsers
    }
  }

  // 2. Legacy "ENTITY::SUBJECT" format
  if (cleaned.includes('::')) {
    const [entityPart, subjPart] = cleaned.split('::');
    const ent = (entityPart || '').trim();
    const subj = (subjPart || '').trim();
    return {
      subject: subj || ent,
      teachers: ent ? [ent] : [],
      classes: ent ? [ent] : [],
      rooms: [],
    };
  }

  // 3. Multi-line or plain text fallback
  const lines = cleaned
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length >= 2) {
    const roomMatch = lines.find((l) => l.startsWith('[') && l.endsWith(']'));
    return {
      subject: lines[0],
      teachers: [lines[1]],
      classes: [lines[1]],
      rooms: roomMatch ? [roomMatch.slice(1, -1)] : lines[2] ? [lines[2]] : [],
    };
  }

  const roomRegex = /\[([^\]]+)\]|\(([^)]+)\)/;
  const roomM = cleaned.match(roomRegex);
  const withoutRoom = cleaned.replace(roomRegex, '').trim();
  const parts = withoutRoom.split(/\s+[-–/]\s+/);
  const roomVal = roomM ? (roomM[1] || roomM[2] || '').trim() : '';
  return {
    subject: parts[0]?.trim() || withoutRoom,
    teachers: parts[1]?.trim() ? [parts.slice(1).join(' - ').trim()] : [],
    classes: parts[1]?.trim() ? [parts.slice(1).join(' - ').trim()] : [],
    rooms: roomVal ? [roomVal] : [],
  };
}

function isAbsentStatusValue(st: unknown): boolean {
  if (typeof st !== 'string') return false;
  const trimmed = st.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLocaleLowerCase('tr-TR');
  return lower !== 'aktif' && lower !== 'görevde' && lower !== 'mevcut' && lower !== 'active';
}

function stripAdminSuffix(name: string): string {
  return String(name || '')
    .replace(/\s*\(İdareci\)\s*$/i, '')
    .trim();
}

function isActualRadarLesson(raw: unknown): boolean {
  if (!raw) return false;
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/\|LOCKED$/i, '').trim();
    if (!cleaned) return false;
    if (cleaned.startsWith('{')) {
      try {
        const card = JSON.parse(cleaned);
        if (card && typeof card === 'object') {
          if (Array.isArray(card.classes) && card.classes.length > 0) return true;
          if (card.cls || card.className || card.class) return true;
          if (Array.isArray(card.items) && card.items.length > 0) return true;
          return false;
        }
      } catch {
        return true;
      }
    }
    return true;
  }
  if (typeof raw === 'object') {
    const card = raw as Record<string, any>;
    if (Array.isArray(card.classes) && card.classes.length > 0) return true;
    if (card.cls || card.className || card.class) return true;
    if (Array.isArray(card.items) && card.items.length > 0) return true;
    return false;
  }
  return false;
}

export function getDutyTeachersForDay(dayId: number, dateOrKey?: Date | string): Map<string, string> {
  const result = new Map<string, string>();
  const targetDate = dateOrKey ? parseDateLocal(dateOrKey) : new Date();

  const locations = readJson<string[]>('ataturk_duty_locations', []);
  const assignments = readJson<Record<string, string[]>>('ataturk_duty_assignments', {});
  const adminRoles = readJson<Record<string, string>>('ataturk_admin_roles', {});
  const principalName = (() => {
    try {
      return typeof localStorage !== 'undefined' ? (localStorage.getItem('ataturk_principal_name') || '') : '';
    } catch {
      return '';
    }
  })();
  const rotateTeachersRaw = (() => {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem('ataturk_duty_rotate_teachers') : null;
    } catch {
      return null;
    }
  })();
  const rotateTeachers = rotateTeachersRaw !== null ? rotateTeachersRaw === 'true' : true;
  const academicStartRaw = (() => {
    try {
      return typeof localStorage !== 'undefined' ? (localStorage.getItem('ataturk_duty_academic_start_date') || '') : '';
    } catch {
      return '';
    }
  })();
  const academicYearStartDate = academicStartRaw || getDefaultAcademicYearStart(targetDate);

  const isPrincipal = (name: string) => {
    if (!name) return false;
    const n = name.trim().toLocaleLowerCase('tr-TR');
    if (principalName && n === principalName.trim().toLocaleLowerCase('tr-TR')) return true;
    return adminRoles[name] === 'Okul Müdürü';
  };

  // 1. Primary rotated DutyManager schedule (matches DutySummaryTab & Dijital Pano 1:1)
  if (locations.length > 0) {
    const weekIndex = getAcademicWeekIndex(targetDate, academicYearStartDate);
    const shifted = getShiftedTeachersForDay({
      dutyLocations: locations,
      dutyAssignments: assignments,
      weekDayId: dayId,
      weekIndex,
      rotateTeachers,
      isPrincipal,
    });
    locations.forEach((loc, idx) => {
      (shifted[idx] || []).forEach((t) => {
        if (typeof t === 'string' && t.trim()) {
          result.set(t.trim(), loc);
        }
      });
    });
    if (result.size > 0) return result;
  }

  // 2. Direct unrotated fallback when locations array isn't stored separately
  const suffix = `_${dayId}`;
  Object.entries(assignments).forEach(([key, val]) => {
    if (!key.endsWith(suffix)) return;
    const location = key.slice(0, -suffix.length);
    if (Array.isArray(val)) {
      val.forEach((t) => {
        if (typeof t === 'string' && t.trim() && !isPrincipal(t)) result.set(t.trim(), location);
      });
    }
  });

  if (result.size > 0) return result;

  // 3. Legacy fallback key if present
  const dutyMap = readJson<Record<string, Record<string, string[] | string>>>('ataturk_duty_schedule', {});
  const dayData = dutyMap[String(dayId)] || (dutyMap as any)[dayId];
  if (!dayData || typeof dayData !== 'object') return result;

  Object.entries(dayData).forEach(([location, val]) => {
    if (Array.isArray(val)) {
      val.forEach((t) => {
        if (typeof t === 'string' && t.trim() && !isPrincipal(t)) result.set(t.trim(), location);
      });
    } else if (typeof val === 'string' && val.trim() && !isPrincipal(val)) {
      result.set(val.trim(), location);
    }
  });
  return result;
}

export function getMonthlyCoverCounts(yearMonthPrefix?: string): Record<string, number> {
  const prefix = yearMonthPrefix || formatLocalDateKey().slice(0, 7); // YYYY-MM
  const covers = readJson<Record<string, string>>('ataturk_cover_assignments', {});
  const counts: Record<string, number> = {};
  Object.entries(covers).forEach(([slotKey, coverTeacher]) => {
    if (!slotKey.startsWith(prefix) || typeof coverTeacher !== 'string' || !coverTeacher.trim()) return;
    const t = stripAdminSuffix(coverTeacher);
    if (t) counts[t] = (counts[t] || 0) + 1;
  });
  return counts;
}

export function assignLiveCoverToStorage(params: {
  dateKey: string;
  absentTeacher: string;
  periodIndex?: number; // 0-based (matches DutyManager & DutySummaryTab key format)
  periodNumber?: number; // legacy 1-based fallback
  coverTeacher: string;
}) {
  const covers = readJson<Record<string, string>>('ataturk_cover_assignments', {});
  const resolvedPeriodIdx =
    typeof params.periodIndex === 'number'
      ? Math.max(0, params.periodIndex)
      : Math.max(0, (params.periodNumber ?? 1) - 1);
  const key = `${params.dateKey}_${params.absentTeacher}_${resolvedPeriodIdx}`;
  if (!params.coverTeacher.trim()) {
    delete covers[key];
  } else {
    covers[key] = params.coverTeacher.trim();
  }
  try {
    localStorage.setItem('ataturk_cover_assignments', JSON.stringify(covers));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DUTY_SYNC_EVENT));
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel('kuantum_kiosk_live_v1');
        ch.postMessage({ type: 'refresh', ts: Date.now() });
        ch.close();
      }
    }
  } catch {
    // ignore
  }
}

export function setTeacherAbsenceStatusInStorage(dateKey: string, teacherName: string, status: string) {
  const statuses = readJson<Record<string, string>>('ataturk_teacher_statuses', {});
  const key = `${dateKey}_${teacherName}`;
  if (!status || status === 'aktif') {
    delete statuses[key];
  } else {
    statuses[key] = status;
  }
  try {
    localStorage.setItem('ataturk_teacher_statuses', JSON.stringify(statuses));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DUTY_SYNC_EVENT));
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel('kuantum_kiosk_live_v1');
        ch.postMessage({ type: 'refresh', ts: Date.now() });
        ch.close();
      }
    }
  } catch {
    // ignore
  }
}

export interface LiveRadarExternalOverrides {
  teacherStatuses?: Record<string, string>;
  coverAssignments?: Record<string, string>;
  dutyTeachersMap?: Map<string, string>;
  dutyDateKey?: string;
}

export function computeLiveSchoolSnapshot(params: {
  teachers: string[];
  classes: string[];
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  dayIndex: number; // 0-based index into schedules[entity][dayIndex]
  dayId: number; // 1=Mon..7=Sun
  periodIndex: number; // 0-based (0 = 1. Ders, 1 = 2. Ders, ...)
  dateKey?: string;
  overrides?: LiveRadarExternalOverrides;
}): {
  activeClasses: LiveActiveClassEntry[];
  freeTeachers: LiveFreeTeacherEntry[];
  fairnessList: MonthlyCoverFairnessEntry[];
  absentTeachersToday: Array<{ teacherName: string; reason: string }>;
} {
  const dateKey = params.dateKey || formatLocalDateKey();
  const statuses =
    params.overrides?.teacherStatuses ?? readJson<Record<string, any>>('ataturk_teacher_statuses', {});
  const covers =
    params.overrides?.coverAssignments ?? readJson<Record<string, string>>('ataturk_cover_assignments', {});
  const dutyTeachersMap = params.overrides?.dutyTeachersMap
    ? !params.overrides.dutyDateKey || params.overrides.dutyDateKey === dateKey
      ? params.overrides.dutyTeachersMap
      : new Map<string, string>()
    : getDutyTeachersForDay(params.dayId, dateKey);
  const monthlyCounts = params.overrides?.coverAssignments ? {} : getMonthlyCoverCounts(dateKey.slice(0, 7));

  const todayCoverCounts: Record<string, number> = {};
  Object.entries(covers).forEach(([slotKey, coverT]) => {
    if (!slotKey.startsWith(`${dateKey}_`) || typeof coverT !== 'string' || !coverT.trim()) return;
    const t = stripAdminSuffix(coverT);
    if (t) todayCoverCounts[t] = (todayCoverCounts[t] || 0) + 1;
  });

  // Match DutySummaryTab & StaffroomKioskModal: support both flat `${dateKey}_${teacher}` and nested `[dateKey][teacher]`
  const absentSet = new Map<string, string>();
  const datePrefix = `${dateKey}_`;
  Object.entries(statuses || {}).forEach(([k, val]) => {
    if (k.startsWith(datePrefix) && isAbsentStatusValue(val)) {
      const tName = k.slice(datePrefix.length);
      if (tName) absentSet.set(tName, String(val).trim());
    }
  });
  const nestedDay = (statuses as Record<string, any>)?.[dateKey];
  if (nestedDay && typeof nestedDay === 'object') {
    Object.entries(nestedDay).forEach(([tName, val]) => {
      if (tName && isAbsentStatusValue(val) && !absentSet.has(tName)) {
        absentSet.set(tName, String(val).trim());
      }
    });
  }

  // Build teacher-at-period lookup to find exact teacher for each class
  const classTeacherAtSlot = new Map<
    string,
    { teachers: string[]; subject: string; room: string; raw: string }
  >();
  const busyTeachersNow = new Set<string>();

  params.teachers.forEach((t) => {
    const dayRow = params.schedules?.[t]?.[params.dayIndex];
    const cell = dayRow?.[params.periodIndex];
    if (isActualRadarLesson(cell)) {
      busyTeachersNow.add(t);
      const parsed = parseRadarCell(cell);
      if (!parsed) return;

      const matchedClasses =
        parsed.classes.length > 0
          ? parsed.classes
          : params.classes.filter((c) => parsed.subject === c || String(cell).includes(`"${c}"`));

      matchedClasses.forEach((cls) => {
        const existing = classTeacherAtSlot.get(cls);
        if (existing) {
          if (!existing.teachers.includes(t)) existing.teachers.push(t);
        } else {
          classTeacherAtSlot.set(cls, {
            teachers: parsed.teachers.length > 0 ? [...parsed.teachers] : [t],
            subject: parsed.subject || 'Ders',
            room: parsed.rooms.join(', '),
            raw: String(cell),
          });
        }
      });
    }
  });

  // Active classes right now
  const activeClasses: LiveActiveClassEntry[] = [];
  params.classes.forEach((cls) => {
    const fromTeacher = classTeacherAtSlot.get(cls);
    const clsCell = params.classSchedules?.[cls]?.[params.dayIndex]?.[params.periodIndex] || '';
    const hasClsCell = Boolean(clsCell && String(clsCell).trim());
    if (!fromTeacher && !hasClsCell) return;

    const parsedCls = parseRadarCell(clsCell);
    const teacherList =
      parsedCls && parsedCls.teachers.length > 0
        ? parsedCls.teachers
        : fromTeacher?.teachers || [];
    const primaryTeacher = teacherList[0] || '';
    const teacherName = teacherList.length > 0 ? teacherList.join(', ') : 'Belirtilmemiş';
    const subject = parsedCls?.subject || fromTeacher?.subject || 'Ders';
    const room =
      (parsedCls && parsedCls.rooms.length > 0 ? parsedCls.rooms.join(', ') : '') ||
      fromTeacher?.room ||
      '';

    // Lookup cover using 0-based params.periodIndex (exact match with DutyManager & DutySummaryTab)
    const absentTeachersInSlot = teacherList.filter((t) => absentSet.has(t));
    const absentTarget =
      absentTeachersInSlot.find((t) => Boolean((covers[`${dateKey}_${t}_${params.periodIndex}`] || '').trim())) ||
      absentTeachersInSlot[0] ||
      primaryTeacher;
    const isAbsent = Boolean(absentTarget && absentSet.has(absentTarget));
    const coverKey = `${dateKey}_${absentTarget || teacherName}_${params.periodIndex}`;
    const coverTeacher = isAbsent ? (covers[coverKey] || '').trim() : '';

    activeClasses.push({
      className: cls,
      subject,
      teacherName,
      absentTeacherName: isAbsent ? absentTarget : undefined,
      room,
      isAbsent,
      absenceReason: isAbsent && absentTarget ? absentSet.get(absentTarget) : undefined,
      coverTeacher: coverTeacher || undefined,
      rawCell: fromTeacher?.raw || String(clsCell),
    });
  });

  // Mark teachers currently covering another class during THIS exact 0-based periodIndex as busy
  const periodSuffix = `_${params.periodIndex}`;
  Object.entries(covers).forEach(([slotKey, coverT]) => {
    if (
      typeof coverT === 'string' &&
      coverT.trim() &&
      slotKey.startsWith(datePrefix) &&
      slotKey.endsWith(periodSuffix)
    ) {
      const slotTeacher = slotKey.slice(datePrefix.length, -periodSuffix.length);
      // Only mark busy if the covered teacher is actually absent on this date
      if (!slotTeacher || absentSet.has(slotTeacher)) {
        const trimmed = coverT.trim();
        busyTeachersNow.add(trimmed);
        const stripped = stripAdminSuffix(trimmed);
        if (stripped) busyTeachersNow.add(stripped);
      }
    }
  });

  // Free teachers ranked by smart substitute score
  const freeTeachers: LiveFreeTeacherEntry[] = [];
  params.teachers.forEach((t) => {
    if (busyTeachersNow.has(t)) return;
    const dayRow = params.schedules?.[t]?.[params.dayIndex] || [];
    const filledIndices: number[] = [];
    dayRow.forEach((c, idx) => {
      if (isActualRadarLesson(c)) filledIndices.push(idx);
    });
    const todayLessonCount = filledIndices.length;
    const isInSchoolWindow =
      filledIndices.length > 0 &&
      (filledIndices[0] <= params.periodIndex || filledIndices[filledIndices.length - 1] >= params.periodIndex);
    const isOnDutyToday = dutyTeachersMap.has(t);
    const monthlyCoverCount = monthlyCounts[t] || 0;
    const isAbsent = absentSet.has(t);

    let score = 50;
    if (isOnDutyToday) score += 40;
    if (isInSchoolWindow) score += 18;
    score -= todayLessonCount * 4;
    score -= monthlyCoverCount * 6;
    if (isAbsent) score -= 500;

    freeTeachers.push({
      teacherName: t,
      isOnDutyToday,
      dutyLocation: dutyTeachersMap.get(t),
      todayLessonCount,
      monthlyCoverCount,
      isInSchoolWindow,
      isAbsent,
      absenceReason: absentSet.get(t),
      score,
    });
  });

  freeTeachers.sort((a, b) => {
    if (a.isAbsent !== b.isAbsent) return a.isAbsent ? 1 : -1;
    if (b.score !== a.score) return b.score - a.score;
    return a.teacherName.localeCompare(b.teacherName, 'tr');
  });

  const fairnessList: MonthlyCoverFairnessEntry[] = params.teachers
    .map((t) => ({
      teacherName: t,
      monthCount: monthlyCounts[t] || 0,
      todayCount: todayCoverCounts[t] || 0,
      isOnDutyToday: dutyTeachersMap.has(t),
    }))
    .sort((a, b) => b.monthCount - a.monthCount || b.todayCount - a.todayCount || a.teacherName.localeCompare(b.teacherName, 'tr'));

  const absentTeachersToday = Array.from(absentSet.entries()).map(([teacherName, reason]) => ({
    teacherName,
    reason,
  }));

  return {
    activeClasses,
    freeTeachers,
    fairnessList,
    absentTeachersToday,
  };
}
