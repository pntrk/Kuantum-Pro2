import {
  CoverAcknowledgement,
  DEFAULT_PAYROLL_SETTINGS,
  PayrollSettings,
} from '../types/saas';
import { SchedulesMap, SchoolSettings } from '../types/workerMessages';
import { CORPORATE_EXCEL_PALETTE, loadExcelJS, triggerBlobDownload } from './exportLoaders';
import { printHtmlViaHiddenIframe } from './schoolMasterSheetUtils';

export interface CalendarDayMeta {
  day: number; // 1..31
  dateKey: string; // YYYY-MM-DD
  weekdayIdx: number; // 0=Pzt .. 6=Paz
  weekdayShort: string;
  isWeekend: boolean;
  holidayName?: string;
}

export interface TeacherMonthlyPayrollRow {
  teacher: string;
  isClassTeacher: boolean;
  salaryBaseHours: number; // 15 or 18
  weeklyScheduledHours: number;
  dailyCells: {
    day: number;
    dateKey: string;
    ekDersHours: number; // total billable ek ders on this date (ders + nöbet + vekalet)
    lessonEkDers: number;
    dutyHours: number;
    coverHours: number;
    tag?: 'HT' | 'T' | 'R' | 'İ' | 'G';
    isManualOverride?: boolean;
  }[];
  totalLessonEkDers: number;
  totalDutyEkDers: number;
  totalCoverEkDers: number;
  totalPrepEkDers: number;
  totalGuidanceEkDers: number;
  grandTotalEkDers: number;
}

export interface MonthlyCoverArchiveItem {
  slotKey: string;
  date: string;
  period: number;
  absentTeacher: string;
  coverTeacher: string;
  className: string;
  subject: string;
  acknowledgedAt?: string;
}

const WEEKDAY_SHORTS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const WEEKDAY_FULL = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

export const TURKISH_MONTH_NAMES = [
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

const FIXED_TR_HOLIDAYS: Record<string, string> = {
  '01-01': 'Yılbaşı',
  '04-23': '23 Nisan Ulusal Egemenlik',
  '05-01': 'Emek ve Dayanışma Günü',
  '05-19': '19 Mayıs Gençlik ve Spor',
  '07-15': '15 Temmuz Demokrasi Günü',
  '08-30': '30 Ağustos Zafer Bayramı',
  '10-29': '29 Ekim Cumhuriyet Bayramı',
};

function parseCell(raw: string): any | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getMonthCalendarDays(
  year: number,
  month: number, // 1..12
  customHolidays: { date: string; name: string }[] = []
): CalendarDayMeta[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const customMap = new Map<string, string>();
  customHolidays.forEach((h) => {
    if (h?.date) customMap.set(h.date, h.name || 'Resmi Tatil');
  });

  const out: CalendarDayMeta[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month - 1, d);
    const jsDay = dt.getDay(); // 0=Sun..6=Sat
    const weekdayIdx = jsDay === 0 ? 6 : jsDay - 1; // 0=Mon..6=Sun
    const mm = String(month).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    const dateKey = `${year}-${mm}-${dd}`;
    const mmdd = `${mm}-${dd}`;
    const holidayName = customMap.get(dateKey) || FIXED_TR_HOLIDAYS[mmdd];

    out.push({
      day: d,
      dateKey,
      weekdayIdx,
      weekdayShort: WEEKDAY_SHORTS[weekdayIdx],
      isWeekend: weekdayIdx >= 5,
      holidayName,
    });
  }
  return out;
}

/**
 * Pure Turkish MEB Ek Ders Calculation Engine:
 * Combines weekly scheduled hours, weekly duty allowance (+3h), daily cover assignments (+1h),
 * absent/leave deductions, official holidays, 10-to-1 prep/planning, and class guidance (+2h).
 */
export function calculateMonthlyEkDers(params: {
  year: number;
  month: number; // 1..12
  teachers: string[];
  schedules: SchedulesMap;
  schoolSettings: SchoolSettings;
  classTeachers?: Record<string, string>;
  dutyAssignments?: Record<string, string[]>;
  coverAssignments?: Record<string, string>; // `${YYYY-MM-DD}_${absentTeacher}_${period}` -> coverTeacher
  teacherStatuses?: Record<string, Record<string, string>>; // date -> teacher -> status
  customHolidays?: { date: string; name: string }[];
  settings?: PayrollSettings;
}): {
  days: CalendarDayMeta[];
  rows: TeacherMonthlyPayrollRow[];
  totals: {
    lesson: number;
    duty: number;
    cover: number;
    prep: number;
    guidance: number;
    grand: number;
  };
} {
  const {
    year,
    month,
    teachers,
    schedules,
    schoolSettings,
    classTeachers = {},
    dutyAssignments = {},
    coverAssignments = {},
    teacherStatuses = {},
    customHolidays = [],
    settings = DEFAULT_PAYROLL_SETTINGS,
  } = params;

  const days = getMonthCalendarDays(year, month, customHolidays);
  const yearMonth = `${year}-${String(month).padStart(2, '0')}`;
  const activePeriodsByWeekday: number[] = Array(7).fill(0);
  (schoolSettings?.weekDays || []).forEach((wd, idx) => {
    if (wd && wd.active) activePeriodsByWeekday[idx] = wd.periods || 0;
  });

  // Determine which teachers have a duty day (Mon..Fri)
  const teacherDutyDayMap: Record<string, Set<number>> = {};
  Object.entries(dutyAssignments || {}).forEach(([key, assignedList]) => {
    if (!Array.isArray(assignedList)) return;
    const dayIdx = WEEKDAY_FULL.findIndex((dn) => key.startsWith(`${dn}_`));
    if (dayIdx < 0) return;
    assignedList.forEach((t) => {
      if (!teacherDutyDayMap[t]) teacherDutyDayMap[t] = new Set();
      teacherDutyDayMap[t].add(dayIdx);
    });
  });

  // Teachers who are class guidance teachers (sınıf rehber öğretmeni)
  const guidanceTeachersSet = new Set(Object.values(classTeachers || {}).filter(Boolean));
  const classTeacherBaseSet = new Set(settings.classTeacherNames || []);

  // Index daily covers for this month
  const coverEarnedByDateTeacher: Record<string, number> = {};
  const absentSlotsByDateTeacher: Record<string, number> = {};
  const monthPrefix = `${yearMonth}-`;

  Object.entries(coverAssignments || {}).forEach(([slotKey, coverTeacher]) => {
    if (!slotKey.startsWith(monthPrefix)) return;
    const parts = slotKey.split('_');
    if (parts.length < 3) return;
    const dateKey = parts[0];
    const absentTeacher = parts.slice(1, parts.length - 1).join('_');
    absentSlotsByDateTeacher[`${dateKey}||${absentTeacher}`] =
      (absentSlotsByDateTeacher[`${dateKey}||${absentTeacher}`] || 0) + 1;
    if (coverTeacher && coverTeacher.trim()) {
      const ct = coverTeacher.trim();
      coverEarnedByDateTeacher[`${dateKey}||${ct}`] =
        (coverEarnedByDateTeacher[`${dateKey}||${ct}`] || 0) + 1;
    }
  });

  // Index manual leave records
  const leaveMap: Record<string, { type: 'rapor' | 'izin' | 'gorevli'; hoursDeducted?: number }> = {};
  (settings.customDeductions || []).forEach((rec) => {
    if (rec.date.startsWith(monthPrefix)) {
      leaveMap[`${rec.date}||${rec.teacher}`] = {
        type: rec.type,
        hoursDeducted: rec.hoursDeducted,
      };
    }
  });

  const rows: TeacherMonthlyPayrollRow[] = teachers.map((teacher) => {
    const grid = schedules?.[teacher];
    const weekdayHours: number[] = Array(7).fill(0);
    for (let d = 0; d < 7; d++) {
      const pCount = activePeriodsByWeekday[d] || 0;
      let count = 0;
      for (let p = 0; p < pCount; p++) {
        if (grid?.[d]?.[p]) count++;
      }
      weekdayHours[d] = count;
    }

    const weeklyScheduledHours = weekdayHours.reduce((a, b) => a + b, 0);
    const isClassTeacher = classTeacherBaseSet.has(teacher);
    const salaryBaseHours = isClassTeacher
      ? settings.defaultClassTeacherSalaryHours
      : settings.defaultBranchSalaryHours;

    // Group calendar days into ISO weeks (Mon..Sun) to accurately apply weekly salary base (15/18h)
    const dailyCells: TeacherMonthlyPayrollRow['dailyCells'] = [];
    let totalLessonEkDers = 0;
    let totalDutyEkDers = 0;
    let totalCoverEkDers = 0;
    let totalPrepEkDers = 0;
    let totalGuidanceEkDers = 0;

    // Track weekly running delivered hours to deduct weekly maaş karşılığı progressively
    let weekDeliveredSoFar = 0;
    let weekActualDelivered = 0;
    let weekHasWorkday = false;
    let weekDutyAwarded = false;

    const flushWeekBonuses = () => {
      if (!weekHasWorkday) return;
      if (settings.includePrepPlanning && weekActualDelivered >= 10) {
        totalPrepEkDers += Math.floor(weekActualDelivered / 10);
      }
      if (settings.includeGuidanceBonus && guidanceTeachersSet.has(teacher) && weekActualDelivered > 0) {
        totalGuidanceEkDers += 2;
      }
    };

    days.forEach((dayMeta, idx) => {
      // Reset weekly counters every Monday
      if (dayMeta.weekdayIdx === 0 && idx > 0) {
        flushWeekBonuses();
        weekDeliveredSoFar = 0;
        weekActualDelivered = 0;
        weekHasWorkday = false;
        weekDutyAwarded = false;
      }

      const overrideKey = `${yearMonth}_${teacher}_${dayMeta.day}`;
      const hasManualOverride =
        settings.manualCellOverrides && settings.manualCellOverrides[overrideKey] !== undefined;

      if (dayMeta.isWeekend) {
        dailyCells.push({
          day: dayMeta.day,
          dateKey: dayMeta.dateKey,
          ekDersHours: hasManualOverride ? settings.manualCellOverrides[overrideKey] : 0,
          lessonEkDers: 0,
          dutyHours: 0,
          coverHours: 0,
          tag: 'HT',
          isManualOverride: hasManualOverride,
        });
        if (hasManualOverride) {
          totalLessonEkDers += settings.manualCellOverrides[overrideKey];
        }
        return;
      }

      if (dayMeta.holidayName) {
        dailyCells.push({
          day: dayMeta.day,
          dateKey: dayMeta.dateKey,
          ekDersHours: hasManualOverride ? settings.manualCellOverrides[overrideKey] : 0,
          lessonEkDers: 0,
          dutyHours: 0,
          coverHours: 0,
          tag: 'T',
          isManualOverride: hasManualOverride,
        });
        if (hasManualOverride) {
          totalLessonEkDers += settings.manualCellOverrides[overrideKey];
        }
        return;
      }

      weekHasWorkday = true;
      const dateTeacherKey = `${dayMeta.dateKey}||${teacher}`;
      const statusRaw = teacherStatuses?.[dayMeta.dateKey]?.[teacher];
      const leaveRec = leaveMap[dateTeacherKey];
      const absentPeriods = absentSlotsByDateTeacher[dateTeacherKey] || 0;
      const isAbsentWholeDay =
        Boolean(statusRaw && statusRaw !== 'active' && statusRaw !== 'Mevcut') ||
        Boolean(leaveRec && !leaveRec.hoursDeducted);

      let tag: 'R' | 'İ' | 'G' | undefined;
      if (leaveRec?.type === 'rapor' || statusRaw === 'Raporlu') tag = 'R';
      else if (leaveRec?.type === 'izin' || statusRaw === 'İzinli') tag = 'İ';
      else if (leaveRec?.type === 'gorevli' || statusRaw === 'Görevli') tag = 'G';
      else if (absentPeriods > 0 && absentPeriods >= weekdayHours[dayMeta.weekdayIdx] && weekdayHours[dayMeta.weekdayIdx] > 0) {
        tag = 'İ';
      }

      const scheduledToday = weekdayHours[dayMeta.weekdayIdx] || 0;
      const deducted = isAbsentWholeDay
        ? scheduledToday
        : Math.min(scheduledToday, (leaveRec?.hoursDeducted || 0) + absentPeriods);
      const deliveredToday = Math.max(0, scheduledToday - deducted);

      // Progressive weekly salary base deduction: first `salaryBaseHours` in the week fill maaş karşılığı
      const prevDelivered = weekDeliveredSoFar;
      weekDeliveredSoFar += deliveredToday;
      weekActualDelivered += deliveredToday;

      const prevAboveBase = Math.max(0, prevDelivered - salaryBaseHours);
      const nowAboveBase = Math.max(0, weekDeliveredSoFar - salaryBaseHours);
      const lessonEkDers = Math.max(0, nowAboveBase - prevAboveBase);

      // Duty bonus (+3h on teacher's assigned duty day, once per week, if not absent)
      const hasDutyToday = teacherDutyDayMap[teacher]?.has(dayMeta.weekdayIdx);
      const dutyHours =
        hasDutyToday && !isAbsentWholeDay && !weekDutyAwarded ? settings.dutyWeeklyHours : 0;
      if (dutyHours > 0) weekDutyAwarded = true;

      // Daily cover ek ders (+1h per covered lesson)
      const coverHours = coverEarnedByDateTeacher[dateTeacherKey] || 0;

      const computedTotal = lessonEkDers + dutyHours + coverHours;
      const finalTotal = hasManualOverride ? settings.manualCellOverrides[overrideKey] : computedTotal;

      if (hasManualOverride) {
        totalLessonEkDers += finalTotal;
      } else {
        totalLessonEkDers += lessonEkDers;
        totalDutyEkDers += dutyHours;
        totalCoverEkDers += coverHours;
      }

      dailyCells.push({
        day: dayMeta.day,
        dateKey: dayMeta.dateKey,
        ekDersHours: finalTotal,
        lessonEkDers,
        dutyHours,
        coverHours,
        tag,
        isManualOverride: hasManualOverride,
      });
    });

    // Flush final partial week bonuses
    flushWeekBonuses();

    const grandTotalEkDers =
      totalLessonEkDers +
      totalDutyEkDers +
      totalCoverEkDers +
      totalPrepEkDers +
      totalGuidanceEkDers;

    return {
      teacher,
      isClassTeacher,
      salaryBaseHours,
      weeklyScheduledHours,
      dailyCells,
      totalLessonEkDers,
      totalDutyEkDers,
      totalCoverEkDers,
      totalPrepEkDers,
      totalGuidanceEkDers,
      grandTotalEkDers,
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      lesson: acc.lesson + r.totalLessonEkDers,
      duty: acc.duty + r.totalDutyEkDers,
      cover: acc.cover + r.totalCoverEkDers,
      prep: acc.prep + r.totalPrepEkDers,
      guidance: acc.guidance + r.totalGuidanceEkDers,
      grand: acc.grand + r.grandTotalEkDers,
    }),
    { lesson: 0, duty: 0, cover: 0, prep: 0, guidance: 0, grand: 0 }
  );

  return { days, rows, totals };
}

export function extractMonthlyCoverArchive(params: {
  year: number;
  month: number;
  coverAssignments: Record<string, string>;
  schedules: SchedulesMap;
  acknowledgements: Record<string, CoverAcknowledgement>;
}): MonthlyCoverArchiveItem[] {
  const { year, month, coverAssignments, schedules, acknowledgements } = params;
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  const list: MonthlyCoverArchiveItem[] = [];

  Object.entries(coverAssignments || {}).forEach(([slotKey, coverTeacher]) => {
    if (!slotKey.startsWith(prefix) || !coverTeacher?.trim()) return;
    const parts = slotKey.split('_');
    if (parts.length < 3) return;
    const date = parts[0];
    const period = Number(parts[parts.length - 1]);
    const absentTeacher = parts.slice(1, parts.length - 1).join('_');

    // Look up subject & class from absentTeacher's schedule on that weekday
    const dt = new Date(`${date}T12:00:00`);
    const jsDay = dt.getDay();
    const dIdx = jsDay === 0 ? 6 : jsDay - 1;
    const rawCell = schedules?.[absentTeacher]?.[dIdx]?.[period - 1];
    const parsed = parseCell(rawCell);

    list.push({
      slotKey,
      date,
      period,
      absentTeacher,
      coverTeacher: coverTeacher.trim(),
      className: parsed?.classes?.join(', ') || '—',
      subject: parsed?.subject || 'Ders',
      acknowledgedAt: acknowledgements?.[slotKey]?.acknowledgedAt,
    });
  });

  list.sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period);
  return list;
}

export async function exportKbsEkDersExcel(params: {
  schoolName: string;
  principalName: string;
  year: number;
  month: number;
  days: CalendarDayMeta[];
  rows: TeacherMonthlyPayrollRow[];
  totals: { lesson: number; duty: number; cover: number; prep: number; guidance: number; grand: number };
}): Promise<void> {
  const ExcelJS = await loadExcelJS();
  const { schoolName, principalName, year, month, days, rows, totals } = params;
  const monthLabel = `${TURKISH_MONTH_NAMES[month - 1]} ${year}`;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Kuantum Pro';
  wb.lastModifiedBy = schoolName || 'Kuantum Pro';

  const ws = wb.addWorksheet('KBS Ek Ders Puantajı', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 2, showGridLines: true }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '1:2',
    },
  });

  const totalCols = 2 + days.length + 6;
  ws.mergeCells(1, 1, 1, totalCols);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `${(schoolName || 'OKUL MÜDÜRLÜĞÜ').toLocaleUpperCase('tr-TR')} — ${monthLabel.toLocaleUpperCase('tr-TR')} AYLIK EK DERS PUANTAJ CETVELİ (KBS)`;
  titleCell.font = { name: 'Calibri', bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF' + CORPORATE_EXCEL_PALETTE.titleBg },
  };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 26;

  const headerValues = [
    'Sıra',
    'Öğretmen Adı Soyadı',
    ...days.map((d) => `${d.day}\n${d.weekdayShort}`),
    'Ders',
    'Nöbet',
    'Vekalet',
    'Hazırlık',
    'Rehb.',
    'TOPLAM',
  ];
  const headerRow = ws.addRow(headerValues);
  headerRow.font = { name: 'Calibri', bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
  headerRow.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF' + CORPORATE_EXCEL_PALETTE.headerBg },
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FF26356B' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  ws.getColumn(1).width = 5;
  ws.getColumn(2).width = 24;
  days.forEach((_, i) => {
    ws.getColumn(3 + i).width = 4.2;
  });
  for (let c = 3 + days.length; c <= totalCols; c++) {
    ws.getColumn(c).width = 8;
  }

  rows.forEach((row, idx) => {
    const vals: (string | number)[] = [
      idx + 1,
      row.teacher,
      ...row.dailyCells.map((dc) => {
        if (dc.tag === 'HT') return '';
        if (dc.tag === 'T') return 'T';
        if (dc.tag && dc.ekDersHours === 0) return dc.tag;
        return dc.ekDersHours > 0 ? dc.ekDersHours : '';
      }),
      row.totalLessonEkDers,
      row.totalDutyEkDers,
      row.totalCoverEkDers,
      row.totalPrepEkDers,
      row.totalGuidanceEkDers,
      row.grandTotalEkDers,
    ];
    const r = ws.addRow(vals);
    r.font = { size: 9 };
    r.eachCell((cell, colNumber) => {
      cell.alignment = {
        horizontal: colNumber === 2 ? 'left' : 'center',
        vertical: 'middle',
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      if (colNumber >= 3 && colNumber < 3 + days.length) {
        const dMeta = days[colNumber - 3];
        if (dMeta.isWeekend) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        } else if (dMeta.holidayName) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
        }
      }
      if (colNumber === totalCols) {
        cell.font = { bold: true, size: 9 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } };
      }
    });
  });

  // Footer totals row
  const totRow = ws.addRow([
    '',
    'GENEL TOPLAM',
    ...days.map(() => ''),
    totals.lesson,
    totals.duty,
    totals.cover,
    totals.prep,
    totals.guidance,
    totals.grand,
  ]);
  totRow.font = { bold: true, size: 9.5 };
  totRow.eachCell((cell, colNumber) => {
    cell.alignment = { horizontal: colNumber === 2 ? 'left' : 'center', vertical: 'middle' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  });

  // Signature block
  ws.addRow([]);
  const sigRow = ws.addRow(['', `Onaylayan: ${principalName || 'Okul Müdürü'} — Okul Müdürü`]);
  sigRow.font = { bold: true, size: 10 };

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(
    blob,
    `${(schoolName || 'Okul').replace(/\s+/g, '_')}_EkDers_Puantaj_${year}_${String(month).padStart(2, '0')}.xlsx`
  );
}

export function printOfficialPuantajReport(params: {
  schoolName: string;
  principalName: string;
  vicePrincipalName?: string;
  year: number;
  month: number;
  days: CalendarDayMeta[];
  rows: TeacherMonthlyPayrollRow[];
  totals: { lesson: number; duty: number; cover: number; prep: number; guidance: number; grand: number };
}): void {
  const { schoolName, principalName, vicePrincipalName, year, month, days, rows, totals } = params;
  const monthLabel = `${TURKISH_MONTH_NAMES[month - 1]} ${year}`;
  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const html = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<title>${esc(schoolName)} — ${esc(monthLabel)} Ek Ders Puantajı</title>
<style>
  @page { size: A4 landscape; margin: 8mm; }
  body { font-family: Arial, sans-serif; color: #0f172a; margin: 0; font-size: 9px; }
  h1 { text-align: center; font-size: 13px; margin: 0 0 2px; text-transform: uppercase; }
  .sub { text-align: center; font-size: 10px; color: #475569; margin-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 1px solid #94a3b8; padding: 2px 1px; text-align: center; font-variant-numeric: tabular-nums; }
  th { background: #1e293b; color: #fff; font-size: 8px; }
  td.name { text-align: left; padding: 2px 4px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .wknd { background: #f1f5f9; color: #94a3b8; }
  .holi { background: #fef3c7; color: #92400e; }
  .tot { background: #eef2ff; font-weight: 700; }
  .sigs { display: flex; justify-content: space-between; margin-top: 18px; padding: 0 36px; font-size: 10px; }
  .sig-box { text-align: center; }
</style>
</head>
<body>
  <h1>${esc(schoolName || 'OKUL MÜDÜRLÜĞÜ')}</h1>
  <div class="sub">${esc(monthLabel)} Aylık Ek Ders, Nöbet ve Vekalet Puantaj Çizelgesi</div>
  <table>
    <thead>
      <tr>
        <th style="width:22px">#</th>
        <th style="width:125px">Öğretmen</th>
        ${days.map((d) => `<th>${d.day}<br/>${d.weekdayShort[0]}</th>`).join('')}
        <th style="width:28px">Ders</th>
        <th style="width:28px">Nöb</th>
        <th style="width:28px">Vek</th>
        <th style="width:28px">Haz</th>
        <th style="width:28px">Reh</th>
        <th style="width:36px">TOP</th>
      </tr>
    </thead>
    <tbody>
      ${rows
        .map(
          (r, i) => `<tr>
        <td>${i + 1}</td>
        <td class="name">${esc(r.teacher)}</td>
        ${r.dailyCells
          .map((dc, di) => {
            const cls = days[di].isWeekend ? 'wknd' : days[di].holidayName ? 'holi' : '';
            const txt =
              dc.tag === 'HT'
                ? ''
                : dc.tag === 'T'
                  ? 'T'
                  : dc.tag && dc.ekDersHours === 0
                    ? dc.tag
                    : dc.ekDersHours > 0
                      ? String(dc.ekDersHours)
                      : '';
            return `<td class="${cls}">${txt}</td>`;
          })
          .join('')}
        <td>${r.totalLessonEkDers}</td>
        <td>${r.totalDutyEkDers}</td>
        <td>${r.totalCoverEkDers}</td>
        <td>${r.totalPrepEkDers}</td>
        <td>${r.totalGuidanceEkDers}</td>
        <td class="tot">${r.grandTotalEkDers}</td>
      </tr>`
        )
        .join('')}
      <tr class="tot">
        <td colspan="${2 + days.length}" style="text-align:right;padding-right:8px;">GENEL TOPLAM</td>
        <td>${totals.lesson}</td>
        <td>${totals.duty}</td>
        <td>${totals.cover}</td>
        <td>${totals.prep}</td>
        <td>${totals.guidance}</td>
        <td>${totals.grand}</td>
      </tr>
    </tbody>
  </table>
  <div class="sigs">
    <div class="sig-box"><strong>Düzenleyen</strong><br/><br/>${esc(vicePrincipalName || 'Müdür Yardımcısı')}</div>
    <div class="sig-box"><strong>Onaylayan</strong><br/><br/>${esc(principalName || 'Okul Müdürü')}<br/>Okul Müdürü</div>
  </div>
</body>
</html>`;

  printHtmlViaHiddenIframe(html);
}

export function printMonthlyCoverArchiveReport(params: {
  schoolName: string;
  principalName: string;
  year: number;
  month: number;
  items: MonthlyCoverArchiveItem[];
}): void {
  const { schoolName, principalName, year, month, items } = params;
  const monthLabel = `${TURKISH_MONTH_NAMES[month - 1]} ${year}`;
  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const html = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<title>${esc(schoolName)} — ${esc(monthLabel)} Vekalet Tebliğ Arşivi</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  body { font-family: Arial, sans-serif; color: #0f172a; margin: 0; font-size: 10px; }
  h1 { text-align: center; font-size: 14px; margin: 0 0 3px; text-transform: uppercase; }
  .sub { text-align: center; font-size: 11px; color: #475569; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #94a3b8; padding: 5px 6px; text-align: left; }
  th { background: #1e293b; color: #fff; font-size: 9.5px; }
  .center { text-align: center; }
  .ok { color: #15803d; font-weight: 700; }
  .wait { color: #b45309; }
  .sig { margin-top: 24px; text-align: right; font-size: 11px; }
</style>
</head>
<body>
  <h1>${esc(schoolName || 'OKUL MÜDÜRLÜĞÜ')}</h1>
  <div class="sub">${esc(monthLabel)} Aylık Ders Vekaleti ve Dijital Tebliğ Onay Arşivi (${items.length} ders saati)</div>
  <table>
    <thead>
      <tr>
        <th class="center" style="width:28px">#</th>
        <th>Tarih</th>
        <th class="center">Saat</th>
        <th>Devamsız Öğretmen</th>
        <th>Görevlendirilen Öğretmen</th>
        <th>Sınıf / Ders</th>
        <th>Tebliğ Onayı</th>
      </tr>
    </thead>
    <tbody>
      ${
        items.length === 0
          ? '<tr><td colspan="7" class="center">Bu ay için kayıtlı vekalet görevlendirmesi bulunmamaktadır.</td></tr>'
          : items
              .map((it, idx) => {
                const ackLabel = it.acknowledgedAt
                  ? `<span class="ok">Onaylandı (${new Date(it.acknowledgedAt).toLocaleString('tr-TR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })})</span>`
                  : '<span class="wait">İmza / Onay Bekliyor</span>';
                return `<tr>
          <td class="center">${idx + 1}</td>
          <td>${esc(it.date)}</td>
          <td class="center">${it.period}. Ders</td>
          <td>${esc(it.absentTeacher)}</td>
          <td><strong>${esc(it.coverTeacher)}</strong></td>
          <td>${esc(it.className)} — ${esc(it.subject)}</td>
          <td>${ackLabel}</td>
        </tr>`;
              })
              .join('')
      }
    </tbody>
  </table>
  <div class="sig"><strong>${esc(principalName || 'Okul Müdürü')}</strong><br/>Okul Müdürü</div>
</body>
</html>`;

  printHtmlViaHiddenIframe(html);
}
