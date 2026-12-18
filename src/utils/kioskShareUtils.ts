import LZString from 'lz-string';
import {
  extractLessonClassAndSubject,
  getAcademicWeekIndex,
  getAdminForDutyDate,
  getDefaultAcademicYearStart,
  getShiftedTeachersForDay,
  isOfficialHoliday,
} from './dutyRotationUtils';
import { parseRadarCell } from './liveSchoolRadarUtils';
import { loadAnnouncements } from '../services/tenantService';
import { SchoolSettings } from '../types/workerMessages';

export const KIOSK_LIVE_BROADCAST_CHANNEL = 'kuantum_kiosk_live_v1';
export const KIOSK_CACHE_STORAGE_KEY = 'kuantum_kiosk_last_remote_payload_v1';

export interface KioskCoverRow {
  period: number;
  absentTeacher: string;
  status: string;
  lessonInfo: string;
  coverTeacher: string;
}

export interface KioskAnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: 'normal' | 'urgent';
  author: string;
  createdAt: string;
}

export interface KioskCompactRadarData {
  teachers: string[];
  classes: string[];
  /**
   * Compact per-class schedule: classSlots[classIdx][dayIdx][periodIdx] = "subject\tteacher\troom" | ""
   */
  classSlots: Array<Array<Array<string>>>;
}

export interface KioskBroadcastPayload {
  v: 1;
  ts: number;
  schoolName: string;
  academicYear?: string;
  dateIso: string;
  weekDayId: number;
  isHoliday: boolean;
  isWeekend: boolean;
  todayAdmin: string | null;
  todayAdminRole?: string;
  locations: string[];
  shifted: string[][];
  dutyTeacherCount: number;
  totalTeachers: number;
  absentStatusMap: Record<string, string>;
  coverRows: KioskCoverRow[];
  announcements: KioskAnnouncementItem[];
  activeDays: Array<{ id: number; name: string; periods: number }>;
  periods: number[];
  periodTimes: Record<number, { start: string; end: string }>;
  radar?: KioskCompactRadarData;
}

export type KioskUrlMode =
  | { kind: 'none' }
  | { kind: 'tv' }
  | { kind: 'okul' }
  | { kind: 'cloud'; boardId: string }
  | { kind: 'remote_url'; src: string }
  | { kind: 'inline_public'; encoded: string }
  | { kind: 'inline_pin'; salt: string; tag: string; cipher: string };

const BOARD_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export function notifyKioskLiveChannels(): void {
  if (typeof window === 'undefined') return;
  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel(KIOSK_LIVE_BROADCAST_CHANNEL);
      ch.postMessage({ type: 'refresh', ts: Date.now() });
      ch.close();
    }
  } catch {
    // ignore unsupported environments
  }
}

export function detectKioskUrlMode(loc: Location = window.location): KioskUrlMode {
  try {
    const hashRaw = (loc.hash || '').replace(/^#/, '');
    if (hashRaw.startsWith('pano=')) {
      const val = hashRaw.slice('pano='.length);
      if (val === 'tv') return { kind: 'tv' };
      if (val === 'okul') return { kind: 'okul' };
      if (val.startsWith('okul.') || val.startsWith('canli.')) {
        const boardId = val.split('.')[1]?.trim() || '';
        if (BOARD_ID_REGEX.test(boardId)) return { kind: 'cloud', boardId };
      }
      if (val.startsWith('p.')) {
        return { kind: 'inline_public', encoded: val.slice(2) };
      }
      if (val.startsWith('k.')) {
        const parts = val.slice(2).split('.');
        if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
          return { kind: 'inline_pin', salt: parts[0], tag: parts[1], cipher: parts[2] };
        }
      }
    }

    const params = new URLSearchParams(loc.search || '');
    const panoParam = (params.get('pano') || '').trim();
    if (!panoParam) return { kind: 'none' };
    if (panoParam === 'tv') return { kind: 'tv' };
    if (panoParam === 'okul' || panoParam === 'canli') {
      const boardId = (params.get('id') || '').trim();
      if (BOARD_ID_REGEX.test(boardId)) {
        return { kind: 'cloud', boardId };
      }
      if (panoParam === 'okul') return { kind: 'okul' };
    }
    if (panoParam === 'url') {
      const src = (params.get('src') || '').trim();
      if (src) return { kind: 'remote_url', src };
    }
    if (panoParam.startsWith('p.')) {
      return { kind: 'inline_public', encoded: panoParam.slice(2) };
    }
    if (panoParam.startsWith('k.')) {
      const parts = panoParam.slice(2).split('.');
      if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
        return { kind: 'inline_pin', salt: parts[0], tag: parts[1], cipher: parts[2] };
      }
    }
  } catch {
    // ignore malformed URL
  }
  return { kind: 'none' };
}

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getTodayIso(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildCompactRadarData(params: {
  teachers: string[];
  classes: string[];
  classSchedules: Record<string, any[][]>;
  activeDaysCount: number;
  periodsCount: number;
}): KioskCompactRadarData {
  const { teachers, classes, classSchedules, activeDaysCount, periodsCount } = params;
  const classSlots: Array<Array<Array<string>>> = classes.map((cls) => {
    const daysArr: Array<Array<string>> = [];
    for (let d = 0; d < activeDaysCount; d++) {
      const periodsArr: string[] = [];
      for (let p = 0; p < periodsCount; p++) {
        const raw = classSchedules?.[cls]?.[d]?.[p];
        const parsed = parseRadarCell(raw);
        if (!parsed || (!parsed.subject && parsed.teachers.length === 0)) {
          periodsArr.push('');
        } else {
          const subj = (parsed.subject || '').replace(/\t/g, ' ').trim();
          const teach = (parsed.teachers.join(', ') || '').replace(/\t/g, ' ').trim();
          const room = (parsed.rooms.join(', ') || '').replace(/\t/g, ' ').trim();
          periodsArr.push(room ? `${subj}\t${teach}\t${room}` : `${subj}\t${teach}`);
        }
      }
      // Trim trailing empty strings to keep payload ultra-compact
      while (periodsArr.length > 0 && periodsArr[periodsArr.length - 1] === '') {
        periodsArr.pop();
      }
      daysArr.push(periodsArr);
    }
    return daysArr;
  });

  return { teachers, classes, classSlots };
}

export function expandCompactRadarData(radar: KioskCompactRadarData, activeDaysCount: number, periodsCount: number): {
  teachers: string[];
  classes: string[];
  classSchedules: Record<string, any[][]>;
  teacherSchedules: Record<string, any[][]>;
} {
  const classSchedules: Record<string, any[][]> = {};
  const teacherSchedules: Record<string, any[][]> = {};

  radar.teachers.forEach((t) => {
    teacherSchedules[t] = Array.from({ length: activeDaysCount }, () =>
      Array.from({ length: periodsCount }, () => null)
    );
  });

  radar.classes.forEach((cls, cIdx) => {
    const cDays: any[][] = [];
    const srcDays = radar.classSlots[cIdx] || [];
    for (let d = 0; d < activeDaysCount; d++) {
      const cPeriods: any[] = [];
      const srcPeriods = srcDays[d] || [];
      for (let p = 0; p < periodsCount; p++) {
        const compactStr = srcPeriods[p] || '';
        if (!compactStr) {
          cPeriods.push(null);
          continue;
        }
        const [subject = '', teacherStr = '', roomStr = ''] = compactStr.split('\t');
        const cellTeachers = teacherStr
          ? teacherStr.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
        const cellRooms = roomStr
          ? roomStr.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
        const cellObj = {
          subject,
          teachers: cellTeachers,
          classes: [cls],
          rooms: cellRooms,
        };
        cPeriods.push(cellObj);

        cellTeachers.forEach((t) => {
          if (!teacherSchedules[t]) {
            teacherSchedules[t] = Array.from({ length: activeDaysCount }, () =>
              Array.from({ length: periodsCount }, () => null)
            );
          }
          teacherSchedules[t][d][p] = cellObj;
        });
      }
      cDays.push(cPeriods);
    }
    classSchedules[cls] = cDays;
  });

  return {
    teachers: radar.teachers,
    classes: radar.classes,
    classSchedules,
    teacherSchedules,
  };
}

export function buildKioskBroadcastPayload(params: {
  schoolId: string;
  schoolName: string;
  academicYear?: string;
  totalTeachers?: number;
  teachers?: string[];
  classes?: string[];
  schoolSettings?: SchoolSettings;
  activeDays: Array<{ id: number; name: string; periods?: number }>;
  periods: number[];
  periodTimes: Record<number, { start: string; end: string }>;
  teacherSchedules?: Record<string, any[][]>;
  classSchedules?: Record<string, any[][]>;
  includeRadar?: boolean;
  now?: Date;
}): KioskBroadcastPayload {
  const now = params.now || new Date();
  const todayIso = getTodayIso(now);
  const jsDay = now.getDay();
  const weekDayId = jsDay === 0 ? 7 : jsDay;
  const activeDayIdx = params.activeDays.findIndex((d) => d.id === weekDayId);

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

  const rawTeacherStatuses = readJsonStorage<Record<string, any>>('ataturk_teacher_statuses', {});
  const coverAssignments = readJsonStorage<Record<string, string>>('ataturk_cover_assignments', {});

  const isPrincipal = (name: string) => {
    if (!name) return false;
    const lower = name.trim().toLocaleLowerCase('tr-TR');
    if (dutyPrincipalName && lower === dutyPrincipalName.trim().toLocaleLowerCase('tr-TR')) {
      return true;
    }
    return adminRoles[name] === 'Okul Müdürü';
  };

  const [isoY, isoM, isoD] = todayIso.split('-').map(Number);
  const todayLocalDate = new Date(isoY, isoM - 1, isoD);
  const isHoliday = markHolidays && isOfficialHoliday(todayIso, userHolidays, excludedHolidays);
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

  const todayAdmin = getAdminForDutyDate({
    date: todayLocalDate,
    weekDayId,
    adminSchedule,
    eligibleDutyAdmins: dutyAdmins.filter((a) => !isPrincipal(a)),
    activeDays: params.schoolSettings?.weekDays || params.activeDays || [],
    rotateAdmins: alternateAdmins,
    academicYearStartDate: academicStart,
    isPrincipal,
    isHoliday: false,
    isWeekend,
  });
  const todayAdminRole = todayAdmin ? adminRoles[todayAdmin] || '' : '';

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
      const tName = key.slice(todayPrefix.length);
      if (tName) absentMap.set(tName, val);
    }
  });
  const nestedToday = rawTeacherStatuses?.[todayIso];
  if (nestedToday && typeof nestedToday === 'object') {
    Object.entries(nestedToday).forEach(([tName, val]) => {
      if (tName && isAbsentStatus(val) && !absentMap.has(tName)) {
        absentMap.set(tName, val);
      }
    });
  }
  const absentEntries = Array.from(absentMap.entries());
  const absentStatusMap: Record<string, string> = Object.fromEntries(absentEntries);

  const dutyTeacherSet = new Set<string>();
  shifted.forEach((arr) => arr.forEach((t) => dutyTeacherSet.add(t)));

  const coverRows: KioskCoverRow[] = [];
  const tSched = params.teacherSchedules || {};
  const cSched = params.classSchedules || {};

  absentEntries.forEach(([absentTeacher, status]) => {
    params.periods.forEach((period, pIdx) => {
      const slotKey = `${todayIso}_${absentTeacher}_${pIdx}`;
      const coverTeacher = (coverAssignments[slotKey] || '').trim();
      const rawSlot = activeDayIdx >= 0 ? tSched[absentTeacher]?.[activeDayIdx]?.[pIdx] : null;
      if (!rawSlot && !coverTeacher) return;
      const { lessonInfo } = extractLessonClassAndSubject(
        rawSlot,
        absentTeacher,
        activeDayIdx,
        pIdx,
        cSched
      );
      coverRows.push({
        period,
        absentTeacher,
        status,
        lessonInfo,
        coverTeacher,
      });
    });
  });

  coverRows.sort(
    (a, b) => a.period - b.period || a.absentTeacher.localeCompare(b.absentTeacher, 'tr-TR')
  );

  const announcements = loadAnnouncements(params.schoolId)
    .slice(0, 15)
    .map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      priority: a.priority,
      author: a.authorName || 'Okul Yönetimi',
      createdAt: a.createdAt,
    }));

  const normalizedActiveDays = params.activeDays.map((d) => ({
    id: d.id,
    name: d.name,
    periods: d.periods || params.periods.length || 8,
  }));

  const teachersList =
    params.teachers && params.teachers.length > 0
      ? params.teachers
      : Object.keys(tSched).sort((a, b) => a.localeCompare(b, 'tr-TR'));
  const classesList =
    params.classes && params.classes.length > 0
      ? params.classes
      : Object.keys(cSched).sort((a, b) => a.localeCompare(b, 'tr-TR'));

  const payload: KioskBroadcastPayload = {
    v: 1,
    ts: Date.now(),
    schoolName: params.schoolName,
    academicYear: params.academicYear,
    dateIso: todayIso,
    weekDayId,
    isHoliday,
    isWeekend,
    todayAdmin,
    todayAdminRole: todayAdminRole || undefined,
    locations,
    shifted,
    dutyTeacherCount: dutyTeacherSet.size,
    totalTeachers: params.totalTeachers || teachersList.length,
    absentStatusMap,
    coverRows,
    announcements,
    activeDays: normalizedActiveDays,
    periods: params.periods,
    periodTimes: params.periodTimes,
  };

  if (params.includeRadar && classesList.length > 0) {
    payload.radar = buildCompactRadarData({
      teachers: teachersList,
      classes: classesList,
      classSchedules: cSched,
      activeDaysCount: normalizedActiveDays.length,
      periodsCount: params.periods.length,
    });
  }

  return payload;
}

/**
 * Rebuilds a KioskBroadcastPayload directly from current browser localStorage
 * (used by ?pano=tv live same-browser 2nd-screen mode).
 */
export function buildLocalTvPayloadFromStorage(now: Date = new Date()): KioskBroadcastPayload | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const activeSchoolId = localStorage.getItem('kuantum_saas_active_school_v1') || 'sch_default';
    const schools = readJsonStorage<any[]>('kuantum_saas_schools_v1', []);
    const activeProfile = schools.find((s) => s?.id === activeSchoolId) || schools[0] || null;
    const ws =
      readJsonStorage<any>(`kuantum_ws_${activeSchoolId}`, null) ||
      readJsonStorage<any>('kuantum_pro_local_workspace_state', null);

    const schoolName =
      activeProfile?.name || ws?.schoolInfo?.name || 'Okul Dijital Panosu';
    const academicYear = activeProfile?.year || ws?.schoolInfo?.year || '';
    const schoolSettings: SchoolSettings | undefined = ws?.schoolSettings;
    const rawDays = Array.isArray(schoolSettings?.weekDays)
      ? schoolSettings!.weekDays.filter((d: any) => d.active)
      : [
          { id: 1, name: 'Pazartesi', periods: 8, active: true },
          { id: 2, name: 'Salı', periods: 8, active: true },
          { id: 3, name: 'Çarşamba', periods: 8, active: true },
          { id: 4, name: 'Perşembe', periods: 8, active: true },
          { id: 5, name: 'Cuma', periods: 8, active: true },
        ];
    const maxP = Math.max(8, ...rawDays.map((d: any) => Number(d?.periods || 0)));
    const periods = Array.from({ length: maxP }, (_, i) => i + 1);
    const periodTimes: Record<number, { start: string; end: string }> = {};
    const rawTimes = (schoolSettings as any)?.lessonTimes;
    if (Array.isArray(rawTimes)) {
      rawTimes.forEach((item: any, idx: number) => {
        if (item?.start && item?.end) {
          periodTimes[idx + 1] = { start: item.start, end: item.end };
        }
      });
    }

    const teacherSchedules = ws?.schedules || {};
    const classSchedules = ws?.classSchedules || {};
    const teachers: string[] = Array.isArray(ws?.teachers)
      ? ws.teachers
      : Object.keys(teacherSchedules);
    const classes: string[] = Array.isArray(ws?.classes)
      ? ws.classes
      : Object.keys(classSchedules);

    return buildKioskBroadcastPayload({
      schoolId: activeSchoolId,
      schoolName,
      academicYear,
      totalTeachers: teachers.length,
      teachers,
      classes,
      schoolSettings,
      activeDays: rawDays,
      periods,
      periodTimes,
      teacherSchedules,
      classSchedules,
      includeRadar: classes.length > 0,
      now,
    });
  } catch {
    return null;
  }
}

// ---- Lightweight Deterministic PIN Protection (SHA-256 stream XOR + HMAC-style tag) ----

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return new Uint8Array(buf);
  }
  // Fallback deterministic FNV-1a / xorshift 32-byte digest for non-secure HTTP local dev
  const out = new Uint8Array(32);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < data.length; i++) {
    h1 = Math.imul(h1 ^ data[i], 0x01000193);
    h2 = Math.imul(h2 ^ (data[i] + i), 0x85ebca6b);
  }
  for (let i = 0; i < 32; i++) {
    h1 = Math.imul(h1 ^ (h1 >>> 13), 0x5bd1e995);
    h2 = Math.imul(h2 ^ (h2 >>> 15), 0x27d4eb2d);
    out[i] = ((h1 + h2 + i * 31) >>> 0) & 0xff;
  }
  return out;
}

async function xorWithPinStream(bytes: Uint8Array, pin: string, salt: string): Promise<Uint8Array> {
  const result = new Uint8Array(bytes.length);
  let blockIndex = 0;
  let offset = 0;
  while (offset < bytes.length) {
    const keyBlock = await sha256Bytes(`kuantum-pano-v1:${pin}:${salt}:${blockIndex}`);
    const take = Math.min(keyBlock.length, bytes.length - offset);
    for (let i = 0; i < take; i++) {
      result[offset + i] = bytes[offset + i] ^ keyBlock[i];
    }
    offset += take;
    blockIndex++;
  }
  return result;
}

function bytesToHex(bytes: Uint8Array, maxBytes = 6): string {
  return Array.from(bytes.slice(0, maxBytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function encodeKioskShareHash(
  payload: KioskBroadcastPayload,
  pin4?: string
): Promise<string> {
  const json = JSON.stringify(payload);
  const cleanPin = (pin4 || '').trim();
  if (!cleanPin) {
    const compressed = LZString.compressToEncodedURIComponent(json);
    return `#pano=p.${compressed}`;
  }

  const compressedUint8 = LZString.compressToUint8Array(json);
  const saltBytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(saltBytes);
  } else {
    for (let i = 0; i < 6; i++) saltBytes[i] = Math.floor(Math.random() * 256);
  }
  const salt = toBase64Url(saltBytes);
  const cipherBytes = await xorWithPinStream(compressedUint8, cleanPin, salt);
  const cipher = toBase64Url(cipherBytes);
  const tagBytes = await sha256Bytes(`kuantum-pano-tag:${cleanPin}:${salt}:${cipher.slice(0, 64)}`);
  const tag = bytesToHex(tagBytes, 6);
  return `#pano=k.${salt}.${tag}.${cipher}`;
}

export function decodePublicKioskPayload(encoded: string): KioskBroadcastPayload | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const parsed = JSON.parse(json) as KioskBroadcastPayload;
    if (!parsed || parsed.v !== 1 || !parsed.schoolName) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function unlockPinKioskPayload(
  salt: string,
  tag: string,
  cipher: string,
  pin4: string
): Promise<KioskBroadcastPayload | null> {
  try {
    const cleanPin = pin4.trim();
    const expectedTagBytes = await sha256Bytes(
      `kuantum-pano-tag:${cleanPin}:${salt}:${cipher.slice(0, 64)}`
    );
    const expectedTag = bytesToHex(expectedTagBytes, 6);
    if (expectedTag !== tag) return null;

    const cipherBytes = fromBase64Url(cipher);
    const plainBytes = await xorWithPinStream(cipherBytes, cleanPin, salt);
    const json = LZString.decompressFromUint8Array(plainBytes);
    if (!json) return null;
    const parsed = JSON.parse(json) as KioskBroadcastPayload;
    if (!parsed || parsed.v !== 1 || !parsed.schoolName) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedKioskPayload(payload: KioskBroadcastPayload): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KIOSK_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function loadCachedKioskPayload(): KioskBroadcastPayload | null {
  return readJsonStorage<KioskBroadcastPayload | null>(KIOSK_CACHE_STORAGE_KEY, null);
}
