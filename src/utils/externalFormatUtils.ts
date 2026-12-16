import * as XLSX from 'xlsx';
import { CourseCard, SchedulesMap, SchoolSettings } from '../types/workerMessages';
import { CORPORATE_EXCEL_PALETTE, loadExcelJS, triggerBlobDownload } from './exportLoaders';

export interface ParsedExternalWorkspace {
  teachers: string[];
  classes: string[];
  subjects: string[];
  rooms: string[];
  shortNames: Record<string, string>;
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  roomSchedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  warnings: string[];
  stats: {
    teachersCount: number;
    classesCount: number;
    subjectsCount: number;
    placedBlocks: number;
    unplacedBlocks: number;
  };
}

export interface ExcelPreviewSheet {
  sheetName: string;
  headers: string[];
  rows: string[][];
  suggestedMapping: ExcelColumnMapping;
}

export interface ExcelColumnMapping {
  teacherCol: number; // -1 if unmapped
  classCol: number;
  subjectCol: number;
  hoursCol: number;
  blocksCol: number;
  roomCol: number;
  dayCol: number;
  periodCol: number;
}

export interface ExcelValidationRow {
  rowIndex: number;
  teacher: string;
  cls: string;
  subject: string;
  hours: number;
  blocks: number[];
  room: string;
  dayIdx: number | null;
  periodIdx: number | null;
  error?: string;
}

function emptyGrid(): string[][] {
  return Array.from({ length: 7 }, () => Array(15).fill(''));
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parseCell(raw: string): any | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Parses aSc Timetables XML (<timetable><teachers><classes><subjects><classrooms><lessons><cards>)
 * safely without DOMParser dependency issues in Node/Vitest or Browser.
 */
export function parseAscTimetablesXml(xmlText: string): ParsedExternalWorkspace {
  const warnings: string[] = [];
  const teachersMap: Record<string, string> = {};
  const classesMap: Record<string, string> = {};
  const subjectsMap: Record<string, string> = {};
  const roomsMap: Record<string, string> = {};
  const shortNames: Record<string, string> = {};

  const parseTagAttrs = (tagName: string): Record<string, string>[] => {
    const results: Record<string, string>[] = [];
    const regex = new RegExp(`<${tagName}\\b([^>]*?)(?:/>|>)`, 'gi');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(xmlText)) !== null) {
      const attrStr = match[1] || '';
      const attrs: Record<string, string> = {};
      const attrRegex = /([a-zA-Z0-9_:-]+)\s*=\s*"([^"]*)"/g;
      let am: RegExpExecArray | null;
      while ((am = attrRegex.exec(attrStr)) !== null) {
        attrs[am[1].toLowerCase()] = am[2]
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'")
          .trim();
      }
      if (Object.keys(attrs).length > 0) results.push(attrs);
    }
    return results;
  };

  parseTagAttrs('teacher').forEach((a) => {
    if (!a.id) return;
    const name = a.name || a.short || a.id;
    teachersMap[a.id] = name;
    if (a.short && a.short !== name) shortNames[name] = a.short;
  });

  parseTagAttrs('class').forEach((a) => {
    if (!a.id) return;
    classesMap[a.id] = a.name || a.short || a.id;
  });

  parseTagAttrs('subject').forEach((a) => {
    if (!a.id) return;
    const name = a.name || a.short || a.id;
    subjectsMap[a.id] = name;
    if (a.short && a.short !== name) shortNames[name] = a.short;
  });

  parseTagAttrs('classroom').forEach((a) => {
    if (!a.id) return;
    roomsMap[a.id] = a.name || a.short || a.id;
  });

  interface AscLesson {
    id: string;
    teachers: string[];
    classes: string[];
    subject: string;
    rooms: string[];
    duration: number;
    periodsPerWeek: number;
  }

  const lessonsMap: Record<string, AscLesson> = {};
  parseTagAttrs('lesson').forEach((a) => {
    if (!a.id) return;
    const tIds = (a.teacherids || '').split(',').map((s) => s.trim()).filter(Boolean);
    const cIds = (a.classids || '').split(',').map((s) => s.trim()).filter(Boolean);
    const rIds = (a.classroomids || '').split(',').map((s) => s.trim()).filter(Boolean);

    const tNames = tIds.map((id) => teachersMap[id] || id);
    const cNames = cIds.map((id) => classesMap[id] || id);
    const rNames = rIds.map((id) => roomsMap[id] || id);
    const subj = subjectsMap[a.subjectid || ''] || a.subjectid || 'Ders';
    const duration = Math.max(1, Number(a.durationperiods || 1));
    const periodsPerWeek = Math.max(duration, Number(a.periodsperweek || a.periodspercard || duration));

    lessonsMap[a.id] = {
      id: a.id,
      teachers: tNames,
      classes: cNames,
      subject: subj,
      rooms: rNames,
      duration,
      periodsPerWeek,
    };
  });

  const teachersSet = new Set<string>(Object.values(teachersMap));
  const classesSet = new Set<string>(Object.values(classesMap));
  const subjectsSet = new Set<string>(Object.values(subjectsMap));
  const roomsSet = new Set<string>(Object.values(roomsMap));

  const schedules: SchedulesMap = {};
  const classSchedules: SchedulesMap = {};
  const roomSchedules: SchedulesMap = {};

  const ensureTeacher = (t: string) => {
    teachersSet.add(t);
    if (!schedules[t]) schedules[t] = emptyGrid();
  };
  const ensureClass = (c: string) => {
    classesSet.add(c);
    if (!classSchedules[c]) classSchedules[c] = emptyGrid();
  };
  const ensureRoom = (r: string) => {
    roomsSet.add(r);
    if (!roomSchedules[r]) roomSchedules[r] = emptyGrid();
  };

  teachersSet.forEach(ensureTeacher);
  classesSet.forEach(ensureClass);
  roomsSet.forEach(ensureRoom);

  const cards = parseTagAttrs('card');
  const placedHoursByLesson: Record<string, number> = {};
  let placedBlocks = 0;

  cards.forEach((card, idx) => {
    const lesson = lessonsMap[card.lessonid || ''];
    if (!lesson) return;

    const daysMask = card.days || '';
    const periodNum = Number(card.period || 0);
    const cardRooms = (card.classroomids || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((id) => roomsMap[id] || id);
    const roomsList = cardRooms.length > 0 ? cardRooms : lesson.rooms;

    // Decode day index from aSc bitmask ("10000" -> 0, "01000" -> 1, etc.)
    let dIdx = -1;
    if (/^[01]{5,7}$/.test(daysMask)) {
      dIdx = daysMask.indexOf('1');
    } else if (/^\d+$/.test(daysMask)) {
      dIdx = Math.max(0, Number(daysMask) - 1);
    }
    const pIdx = periodNum > 0 ? periodNum - 1 : -1;

    if (dIdx >= 0 && dIdx < 7 && pIdx >= 0 && pIdx < 15) {
      const span = lesson.duration;
      const cellPayload = JSON.stringify({
        id: `asc_${lesson.id}_${idx}`,
        teachers: lesson.teachers,
        classes: lesson.classes,
        rooms: roomsList,
        subject: lesson.subject,
        span,
        hours: span,
      });

      lesson.teachers.forEach(ensureTeacher);
      lesson.classes.forEach(ensureClass);
      roomsList.forEach(ensureRoom);

      for (let i = 0; i < span && pIdx + i < 15; i++) {
        lesson.teachers.forEach((t) => {
          schedules[t][dIdx][pIdx + i] = cellPayload;
        });
        lesson.classes.forEach((c) => {
          classSchedules[c][dIdx][pIdx + i] = cellPayload;
        });
        roomsList.forEach((r) => {
          roomSchedules[r][dIdx][pIdx + i] = cellPayload;
        });
      }
      placedHoursByLesson[lesson.id] = (placedHoursByLesson[lesson.id] || 0) + span;
      placedBlocks++;
    }
  });

  // Any remaining unplaced lesson hours go into unplacedCourses pool
  const unplacedCourses: CourseCard[] = [];
  Object.values(lessonsMap).forEach((lesson) => {
    subjectsSet.add(lesson.subject);
    lesson.teachers.forEach(ensureTeacher);
    lesson.classes.forEach(ensureClass);
    lesson.rooms.forEach(ensureRoom);

    let remaining = lesson.periodsPerWeek - (placedHoursByLesson[lesson.id] || 0);
    let seq = 1;
    while (remaining > 0) {
      const blk = Math.min(lesson.duration, remaining);
      unplacedCourses.push({
        id: `asc_pool_${lesson.id}_${seq++}`,
        teachers: lesson.teachers,
        classes: lesson.classes,
        rooms: lesson.rooms,
        subject: lesson.subject,
        span: blk,
        hours: blk,
        format: String(blk),
      });
      remaining -= blk;
    }
  });

  if (Object.keys(lessonsMap).length === 0 && teachersSet.size === 0) {
    warnings.push('Geçerli aSc Timetables <teacher>/<lesson> etiketi bulunamadı.');
  }

  return {
    teachers: Array.from(teachersSet),
    classes: Array.from(classesSet),
    subjects: Array.from(subjectsSet),
    rooms: Array.from(roomsSet),
    shortNames,
    schedules,
    classSchedules,
    roomSchedules,
    unplacedCourses,
    warnings,
    stats: {
      teachersCount: teachersSet.size,
      classesCount: classesSet.size,
      subjectsCount: subjectsSet.size,
      placedBlocks,
      unplacedBlocks: unplacedCourses.length,
    },
  };
}

/**
 * Exports the current school timetable into standards-compliant aSc Timetables XML.
 */
export function exportAscTimetablesXml(params: {
  teachers: string[];
  classes: string[];
  subjects: string[];
  rooms: string[];
  shortNames: Record<string, string>;
  schedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  schoolSettings: SchoolSettings;
}): string {
  const { teachers, classes, subjects, rooms, shortNames, schedules, unplacedCourses, schoolSettings } = params;

  const tIdMap: Record<string, string> = {};
  const cIdMap: Record<string, string> = {};
  const sIdMap: Record<string, string> = {};
  const rIdMap: Record<string, string> = {};

  teachers.forEach((t, i) => (tIdMap[t] = `T${i + 1}`));
  classes.forEach((c, i) => (cIdMap[c] = `C${i + 1}`));
  subjects.forEach((s, i) => (sIdMap[s] = `S${i + 1}`));
  rooms.forEach((r, i) => (rIdMap[r] = `R${i + 1}`));

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<timetable ascttversion="2025.0" importtype="database" options="export:idprefix:KNT">');

  // Periods
  const maxPeriods = Math.max(
    7,
    ...(schoolSettings?.weekDays || []).filter((d) => d.active).map((d) => d.periods || 0)
  );
  lines.push('  <periods options="canadd,export:silent" columns="period,name,short,starttime,endtime">');
  for (let p = 0; p < maxPeriods; p++) {
    const lt = schoolSettings?.lessonTimes?.[p];
    lines.push(
      `    <period period="${p + 1}" name="${p + 1}. Ders" short="${p + 1}" starttime="${escapeXml(lt?.start || '')}" endtime="${escapeXml(lt?.end || '')}"/>`
    );
  }
  lines.push('  </periods>');

  // Subjects
  lines.push('  <subjects options="canadd,export:silent" columns="id,name,short">');
  subjects.forEach((s) => {
    lines.push(
      `    <subject id="${sIdMap[s]}" name="${escapeXml(s)}" short="${escapeXml(shortNames[s] || s.slice(0, 6))}"/>`
    );
  });
  lines.push('  </subjects>');

  // Teachers
  lines.push('  <teachers options="canadd,export:silent" columns="id,name,short">');
  teachers.forEach((t) => {
    lines.push(
      `    <teacher id="${tIdMap[t]}" name="${escapeXml(t)}" short="${escapeXml(shortNames[t] || t)}"/>`
    );
  });
  lines.push('  </teachers>');

  // Classrooms
  lines.push('  <classrooms options="canadd,export:silent" columns="id,name,short">');
  rooms.forEach((r) => {
    lines.push(`    <classroom id="${rIdMap[r]}" name="${escapeXml(r)}" short="${escapeXml(r)}"/>`);
  });
  lines.push('  </classrooms>');

  // Classes
  lines.push('  <classes options="canadd,export:silent" columns="id,name,short">');
  classes.forEach((c) => {
    lines.push(`    <class id="${cIdMap[c]}" name="${escapeXml(c)}" short="${escapeXml(c)}"/>`);
  });
  lines.push('  </classes>');

  // Collect placed blocks & unplaced blocks as lessons + cards
  const lessonLines: string[] = [];
  const cardLines: string[] = [];
  const seenBlocks = new Set<string>();
  let lessonSeq = 1;

  Object.entries(schedules || {}).forEach(([teacher, grid]) => {
    if (!Array.isArray(grid)) return;
    for (let d = 0; d < 7; d++) {
      const row = grid[d];
      if (!Array.isArray(row)) continue;
      for (let p = 0; p < 15; p++) {
        const val = row[p];
        if (!val) continue;
        const parsed = parseCell(val);
        if (!parsed) continue;
        // Skip continuation slots of same block
        if (p > 0 && row[p - 1] === val) continue;

        let span = 1;
        while (p + span < 15 && row[p + span] === val) span++;

        const blockKey = `${parsed.id}_${d}_${p}`;
        if (seenBlocks.has(blockKey)) continue;
        seenBlocks.add(blockKey);

        const lid = `L${lessonSeq++}`;
        const tIds = (parsed.teachers?.length ? parsed.teachers : [teacher])
          .map((t: string) => tIdMap[t])
          .filter(Boolean)
          .join(',');
        const cIds = (parsed.classes || []).map((c: string) => cIdMap[c]).filter(Boolean).join(',');
        const rIds = (parsed.rooms || []).map((r: string) => rIdMap[r]).filter(Boolean).join(',');
        const sId = sIdMap[parsed.subject] || '';

        lessonLines.push(
          `    <lesson id="${lid}" classids="${cIds}" subjectid="${sId}" periodspercard="${span}" periodsperweek="${span}" durationperiods="${span}" teacherids="${tIds}" classroomids="${rIds}"/>`
        );

        const dayMask = Array.from({ length: 5 }, (_, i) => (i === d ? '1' : '0')).join('');
        cardLines.push(
          `    <card lessonid="${lid}" classroomids="${rIds}" period="${p + 1}" days="${dayMask}"/>`
        );
      }
    }
  });

  (unplacedCourses || []).forEach((c) => {
    const lid = `L${lessonSeq++}`;
    const span = c.hours || c.span || 1;
    const tIds = (c.teachers || []).map((t) => tIdMap[t]).filter(Boolean).join(',');
    const cIds = (c.classes || []).map((cl) => cIdMap[cl]).filter(Boolean).join(',');
    const rIds = (c.rooms || []).map((r) => rIdMap[r]).filter(Boolean).join(',');
    const sId = sIdMap[c.subject] || '';
    lessonLines.push(
      `    <lesson id="${lid}" classids="${cIds}" subjectid="${sId}" periodspercard="${span}" periodsperweek="${span}" durationperiods="${span}" teacherids="${tIds}" classroomids="${rIds}"/>`
    );
  });

  lines.push('  <lessons options="canadd,export:silent" columns="id,classids,subjectid,periodspercard,periodsperweek,durationperiods,teacherids,classroomids">');
  lines.push(...lessonLines);
  lines.push('  </lessons>');

  lines.push('  <cards options="canadd,export:silent" columns="lessonid,classroomids,period,days">');
  lines.push(...cardLines);
  lines.push('  </cards>');
  lines.push('</timetable>');
  return lines.join('\n');
}

// ---- Bilsa / e-Okul Excel Import & Column Mapping ----

function detectHeaderColumn(headers: string[], keywords: string[]): number {
  const normHeaders = headers.map((h) => (h || '').toLocaleLowerCase('tr-TR').trim());
  for (const kw of keywords) {
    const idx = normHeaders.findIndex((h) => h.includes(kw));
    if (idx >= 0) return idx;
  }
  return -1;
}

export function parseExcelWorkbookForPreview(buffer: ArrayBuffer): ExcelPreviewSheet {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0] || 'Sayfa1';
  const sheet = wb.Sheets[sheetName];
  const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as any[][];

  // Find first non-empty header row
  const headerIdx = rawRows.findIndex((r) => Array.isArray(r) && r.some((cell) => String(cell).trim() !== ''));
  const headers =
    headerIdx >= 0
      ? rawRows[headerIdx].map((h, i) => String(h || '').trim() || `Sütun ${i + 1}`)
      : [];
  const rows =
    headerIdx >= 0
      ? rawRows
          .slice(headerIdx + 1)
          .filter((r) => Array.isArray(r) && r.some((c) => String(c || '').trim() !== ''))
          .map((r) => headers.map((_, i) => String(r[i] ?? '').trim()))
      : [];

  const suggestedMapping: ExcelColumnMapping = {
    teacherCol: detectHeaderColumn(headers, ['öğretmen', 'ogretmen', 'eğitmen', 'teacher']),
    classCol: detectHeaderColumn(headers, ['sınıf', 'sinif', 'şube', 'sube', 'class']),
    subjectCol: detectHeaderColumn(headers, ['ders', 'branş', 'brans', 'subject']),
    hoursCol: detectHeaderColumn(headers, ['saat', 'yük', 'yuk', 'haftalık', 'hours']),
    blocksCol: detectHeaderColumn(headers, ['dağılım', 'dagilim', 'blok', 'format']),
    roomCol: detectHeaderColumn(headers, ['derslik', 'salon', 'oda', 'lab', 'room']),
    dayCol: detectHeaderColumn(headers, ['gün', 'gun', 'day']),
    periodCol: detectHeaderColumn(headers, ['ders saati', 'periyot', 'period', 'sıra']),
  };

  return { sheetName, headers, rows, suggestedMapping };
}

function parseBlockFormat(blockStr: string, totalHours: number): number[] {
  const cleaned = (blockStr || '').trim();
  if (cleaned) {
    const parts = cleaned
      .split(/[+,;\-/\s]+/)
      .map((p) => Number(p))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 8);
    if (parts.length > 0) return parts;
  }
  // Auto-split into MEB-friendly 2-hour blocks (e.g. 5 -> [2, 2, 1])
  const out: number[] = [];
  let rem = Math.max(1, Math.min(12, totalHours || 2));
  while (rem > 0) {
    const chunk = rem >= 2 ? 2 : 1;
    out.push(chunk);
    rem -= chunk;
  }
  return out;
}

const DAY_NAME_MAP: Record<string, number> = {
  pazartesi: 0,
  pzt: 0,
  '1': 0,
  salı: 1,
  sali: 1,
  sal: 1,
  '2': 1,
  çarşamba: 2,
  carsamba: 2,
  çar: 2,
  '3': 2,
  perşembe: 3,
  persembe: 3,
  per: 3,
  '4': 3,
  cuma: 4,
  cum: 4,
  '5': 4,
  cumartesi: 5,
  cmt: 5,
  '6': 5,
};

export function validateMappedExcelRows(
  rows: string[][],
  mapping: ExcelColumnMapping
): ExcelValidationRow[] {
  return rows.map((row, idx) => {
    const teacher = mapping.teacherCol >= 0 ? (row[mapping.teacherCol] || '').trim() : '';
    const cls = mapping.classCol >= 0 ? (row[mapping.classCol] || '').trim() : '';
    const subject = mapping.subjectCol >= 0 ? (row[mapping.subjectCol] || '').trim() : '';
    const rawHours = mapping.hoursCol >= 0 ? Number(row[mapping.hoursCol]) : NaN;
    const rawBlocks = mapping.blocksCol >= 0 ? (row[mapping.blocksCol] || '').trim() : '';
    const room = mapping.roomCol >= 0 ? (row[mapping.roomCol] || '').trim() : '';
    const rawDay = mapping.dayCol >= 0 ? (row[mapping.dayCol] || '').toLocaleLowerCase('tr-TR').trim() : '';
    const rawPeriod = mapping.periodCol >= 0 ? Number(row[mapping.periodCol]) : NaN;

    const blocks = parseBlockFormat(rawBlocks, Number.isFinite(rawHours) && rawHours > 0 ? rawHours : 2);
    const hours =
      Number.isFinite(rawHours) && rawHours > 0
        ? rawHours
        : blocks.reduce((a, b) => a + b, 0);

    const dayIdx = rawDay && DAY_NAME_MAP[rawDay] !== undefined ? DAY_NAME_MAP[rawDay] : null;
    const periodIdx =
      Number.isFinite(rawPeriod) && rawPeriod >= 1 && rawPeriod <= 12 ? rawPeriod - 1 : null;

    let error: string | undefined;
    if (!teacher) error = 'Öğretmen adı eksik';
    else if (!cls) error = 'Sınıf/Şube bilgisi eksik';
    else if (!subject) error = 'Ders adı eksik';
    else if (hours <= 0 || hours > 20) error = 'Geçersiz haftalık saat';

    return {
      rowIndex: idx + 2,
      teacher,
      cls,
      subject,
      hours,
      blocks,
      room,
      dayIdx,
      periodIdx,
      error,
    };
  });
}

export function buildWorkspaceFromValidatedExcel(
  validatedRows: ExcelValidationRow[]
): ParsedExternalWorkspace {
  const validRows = validatedRows.filter((r) => !r.error);
  const teachersSet = new Set<string>();
  const classesSet = new Set<string>();
  const subjectsSet = new Set<string>();
  const roomsSet = new Set<string>();

  const schedules: SchedulesMap = {};
  const classSchedules: SchedulesMap = {};
  const roomSchedules: SchedulesMap = {};
  const unplacedCourses: CourseCard[] = [];
  let placedBlocks = 0;

  let seq = 1;
  validRows.forEach((r) => {
    teachersSet.add(r.teacher);
    classesSet.add(r.cls);
    subjectsSet.add(r.subject);
    if (r.room) roomsSet.add(r.room);

    if (!schedules[r.teacher]) schedules[r.teacher] = emptyGrid();
    if (!classSchedules[r.cls]) classSchedules[r.cls] = emptyGrid();
    if (r.room && !roomSchedules[r.room]) roomSchedules[r.room] = emptyGrid();

    if (r.dayIdx !== null && r.periodIdx !== null) {
      const span = Math.min(r.hours, 15 - r.periodIdx);
      const cellPayload = JSON.stringify({
        id: `xls_${seq++}`,
        teachers: [r.teacher],
        classes: [r.cls],
        rooms: r.room ? [r.room] : [],
        subject: r.subject,
        span,
        hours: span,
      });
      for (let i = 0; i < span; i++) {
        schedules[r.teacher][r.dayIdx][r.periodIdx + i] = cellPayload;
        classSchedules[r.cls][r.dayIdx][r.periodIdx + i] = cellPayload;
        if (r.room) roomSchedules[r.room][r.dayIdx][r.periodIdx + i] = cellPayload;
      }
      placedBlocks++;
    } else {
      r.blocks.forEach((blk) => {
        unplacedCourses.push({
          id: `xls_pool_${seq++}`,
          teachers: [r.teacher],
          classes: [r.cls],
          rooms: r.room ? [r.room] : [],
          subject: r.subject,
          span: blk,
          hours: blk,
          format: String(blk),
        });
      });
    }
  });

  return {
    teachers: Array.from(teachersSet),
    classes: Array.from(classesSet),
    subjects: Array.from(subjectsSet),
    rooms: Array.from(roomsSet),
    shortNames: {},
    schedules,
    classSchedules,
    roomSchedules,
    unplacedCourses,
    warnings: [],
    stats: {
      teachersCount: teachersSet.size,
      classesCount: classesSet.size,
      subjectsCount: subjectsSet.size,
      placedBlocks,
      unplacedBlocks: unplacedCourses.length,
    },
  };
}

export async function downloadBilsaEokulTemplateExcel(): Promise<void> {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Ders Yükü (Bilsa-eOkul)', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  ws.columns = [
    { header: 'Öğretmen', key: 'teacher', width: 24 },
    { header: 'Sınıf / Şube', key: 'cls', width: 14 },
    { header: 'Ders', key: 'subject', width: 26 },
    { header: 'Haftalık Saat', key: 'hours', width: 14 },
    { header: 'Dağılım (Blok)', key: 'blocks', width: 16 },
    { header: 'Derslik (Opsiyonel)', key: 'room', width: 20 },
  ];

  const headerRow = ws.getRow(1);
  headerRow.height = 24;
  headerRow.font = { name: 'Calibri', bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF' + CORPORATE_EXCEL_PALETTE.titleBg },
  };

  const samples = [
    { teacher: 'Ayhan Kaya', cls: '5-A', subject: 'Türkçe', hours: 5, blocks: '2+2+1', room: '' },
    { teacher: 'Mehmet Yılmaz', cls: '5-A', subject: 'Matematik', hours: 5, blocks: '2+2+1', room: '' },
    { teacher: 'Emre Çelik', cls: '5-A', subject: 'Fen Bilimleri', hours: 4, blocks: '2+2', room: 'Fen Lab' },
    { teacher: 'Tuğba Şahin', cls: '5-A', subject: 'İngilizce', hours: 4, blocks: '2+2', room: '' },
  ];
  samples.forEach((s) => ws.addRow(s));

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, 'KuantumPro_Bilsa_eOkul_Sablon.xlsx');
}

export async function exportEokulBilsaExcelWorkbook(params: {
  schoolName: string;
  teachers: string[];
  classes: string[];
  schedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  schoolSettings: SchoolSettings;
}): Promise<void> {
  const ExcelJS = await loadExcelJS();
  const { schoolName, teachers, schedules, unplacedCourses, schoolSettings } = params;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Kuantum Pro';
  wb.lastModifiedBy = schoolName || 'Kuantum Pro';

  // Sheet 1: Bilsa / e-Okul Ders Yükü Listesi
  const wsLoad = wb.addWorksheet('e-Okul Ders Yükü', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  wsLoad.columns = [
    { header: 'Öğretmen', key: 'teacher', width: 24 },
    { header: 'Sınıf / Şube', key: 'cls', width: 14 },
    { header: 'Ders', key: 'subject', width: 26 },
    { header: 'Haftalık Saat', key: 'hours', width: 14 },
    { header: 'Dağılım (Blok)', key: 'blocks', width: 16 },
    { header: 'Derslik', key: 'room', width: 18 },
  ];
  wsLoad.getRow(1).height = 24;
  wsLoad.getRow(1).font = { name: 'Calibri', bold: true, color: { argb: 'FFFFFFFF' } };
  wsLoad.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF' + CORPORATE_EXCEL_PALETTE.titleBg },
  };

  const grouped: Record<string, { teacher: string; cls: string; subject: string; blocks: number[]; room: string }> = {};
  const seenBlock = new Set<string>();

  Object.entries(schedules || {}).forEach(([teacher, grid]) => {
    if (!Array.isArray(grid)) return;
    for (let d = 0; d < 7; d++) {
      const row = grid[d];
      if (!Array.isArray(row)) continue;
      for (let p = 0; p < 15; p++) {
        const val = row[p];
        if (!val) continue;
        if (p > 0 && row[p - 1] === val) continue;
        const parsed = parseCell(val);
        if (!parsed) continue;
        const bKey = `${parsed.id}_${d}_${p}`;
        if (seenBlock.has(bKey)) continue;
        seenBlock.add(bKey);

        let span = 1;
        while (p + span < 15 && row[p + span] === val) span++;
        const tName = parsed.teachers?.[0] || teacher;
        const cName = (parsed.classes || []).join(', ');
        const gKey = `${tName}||${cName}||${parsed.subject}`;
        if (!grouped[gKey]) {
          grouped[gKey] = {
            teacher: tName,
            cls: cName,
            subject: parsed.subject,
            blocks: [],
            room: (parsed.rooms || []).join(', '),
          };
        }
        grouped[gKey].blocks.push(span);
      }
    }
  });

  (unplacedCourses || []).forEach((c) => {
    const tName = c.teachers?.[0] || '';
    const cName = (c.classes || []).join(', ');
    const gKey = `${tName}||${cName}||${c.subject}`;
    if (!grouped[gKey]) {
      grouped[gKey] = {
        teacher: tName,
        cls: cName,
        subject: c.subject,
        blocks: [],
        room: (c.rooms || []).join(', '),
      };
    }
    grouped[gKey].blocks.push(c.hours || c.span || 1);
  });

  Object.values(grouped).forEach((item) => {
    wsLoad.addRow({
      teacher: item.teacher,
      cls: item.cls,
      subject: item.subject,
      hours: item.blocks.reduce((a, b) => a + b, 0),
      blocks: item.blocks.join('+'),
      room: item.room,
    });
  });

  // Sheet 2: e-Okul Öğretmen Haftalık Özet
  const wsSummary = wb.addWorksheet('Öğretmen Saat Özeti');
  const activeDays = (schoolSettings?.weekDays || []).filter((d) => d.active);
  wsSummary.columns = [
    { header: 'Öğretmen', key: 'teacher', width: 26 },
    ...activeDays.map((d) => ({ header: d.name, key: `d_${d.id}`, width: 12 })),
    { header: 'Haftalık Toplam', key: 'total', width: 16 },
  ];
  wsSummary.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  wsSummary.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3730A3' } };

  teachers.forEach((t) => {
    const grid = schedules[t];
    const rowObj: Record<string, any> = { teacher: t };
    let total = 0;
    activeDays.forEach((d, idx) => {
      const count = (grid?.[idx] || []).slice(0, d.periods).filter(Boolean).length;
      rowObj[`d_${d.id}`] = count;
      total += count;
    });
    rowObj.total = total;
    wsSummary.addRow(rowObj);
  });

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(schoolName || 'Okul').replace(/\s+/g, '_')}_eOkul_Bilsa_Program.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
