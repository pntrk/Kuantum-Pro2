import { describe, expect, it } from 'vitest';
import {
  computeScheduleQualityReport,
  runPreFlightFeasibilityAudit,
} from '../scheduleQualityUtils';
import {
  buildWorkspaceFromValidatedExcel,
  exportAscTimetablesXml,
  parseAscTimetablesXml,
  validateMappedExcelRows,
} from '../externalFormatUtils';
import { calculateMonthlyEkDers } from '../ekDersUtils';
import { generateSampleSchoolTemplate } from '../sampleSchoolTemplates';
import { DEFAULT_PAYROLL_SETTINGS } from '../../types/saas';

const BASE_SETTINGS = {
  weekDays: [
    { id: 1, name: 'Pazartesi', active: true, periods: 7 },
    { id: 2, name: 'Salı', active: true, periods: 7 },
    { id: 3, name: 'Çarşamba', active: true, periods: 7 },
    { id: 4, name: 'Perşembe', active: true, periods: 7 },
    { id: 5, name: 'Cuma', active: true, periods: 7 },
    { id: 6, name: 'Cumartesi', active: false, periods: 0 },
    { id: 7, name: 'Pazar', active: false, periods: 0 },
  ],
  lessonTimes: Array.from({ length: 15 }, (_, i) => ({
    start: `${String(8 + i).padStart(2, '0')}:30`,
    end: `${String(9 + i).padStart(2, '0')}:10`,
  })),
};

describe('Kuantum Pro SaaS Core Engines', () => {
  it('generates conflict-free sample school templates for İlkokul, Ortaokul, and Lise', () => {
    for (const type of ['ilkokul', 'ortaokul', 'lise'] as const) {
      const tpl = generateSampleSchoolTemplate(type);
      expect(tpl.teachers.length).toBeGreaterThanOrEqual(10);
      expect(tpl.classes.length).toBe(8);

      const report = computeScheduleQualityReport({
        teachers: tpl.teachers,
        classes: tpl.classes,
        schedules: tpl.schedules,
        classSchedules: tpl.classSchedules,
        unplacedCourses: tpl.unplacedCourses,
        schoolSettings: tpl.schoolSettings,
      });

      expect(report.placementRate).toBeGreaterThanOrEqual(95);
      expect(report.overallScore).toBeGreaterThanOrEqual(70);
    }
  });

  it('detects teacher overload and impossible contiguous blocks in Pre-Flight Feasibility Audit', () => {
    // Only 3 open slots for Ali (all other slots closed) while assigned 5 hours
    const closed: string[] = [];
    for (let d = 0; d < 5; d++) {
      for (let p = 0; p < 7; p++) {
        if (!(d === 0 && p < 3)) closed.push(`${d}-${p}`);
      }
    }

    const issues = runPreFlightFeasibilityAudit({
      teachers: ['Ali Kaya'],
      classes: ['5-A'],
      rooms: [],
      schedules: {},
      classSchedules: {},
      unplacedCourses: [
        {
          id: 'c1',
          teachers: ['Ali Kaya'],
          classes: ['5-A'],
          subject: 'Matematik',
          hours: 5,
          span: 5,
        },
      ],
      constraints: {
        teachers: { 'Ali Kaya': closed },
        classes: {},
        subjects: {},
        rooms: {},
      },
      lockedCells: {},
      schoolSettings: BASE_SETTINGS,
    });

    expect(issues.some((i) => i.severity === 'critical' && i.entityName === 'Ali Kaya')).toBe(true);
    expect(issues.some((i) => i.id.startsWith('t_blk_'))).toBe(true);
  });

  it('accurately counts teacher gaps (pencere) and class holes in Quality Scorecard', () => {
    const emptyGrid = () => Array.from({ length: 7 }, () => Array(15).fill(''));
    const tGrid = emptyGrid();
    const cGrid = emptyGrid();

    const cell1 = JSON.stringify({
      id: 'b1',
      teachers: ['Ayşe Demir'],
      classes: ['6-A'],
      subject: 'Türkçe',
      span: 1,
      hours: 1,
    });
    const cell2 = JSON.stringify({
      id: 'b2',
      teachers: ['Ayşe Demir'],
      classes: ['6-A'],
      subject: 'Matematik',
      span: 1,
      hours: 1,
    });

    // Period 0 and Period 3 occupied on Monday -> 2 internal gaps (periods 1 and 2)
    tGrid[0][0] = cell1;
    tGrid[0][3] = cell2;
    cGrid[0][0] = cell1;
    cGrid[0][3] = cell2;

    const quality = computeScheduleQualityReport({
      teachers: ['Ayşe Demir'],
      classes: ['6-A'],
      schedules: { 'Ayşe Demir': tGrid },
      classSchedules: { '6-A': cGrid },
      unplacedCourses: [],
      schoolSettings: BASE_SETTINGS,
    });

    expect(quality.totalTeacherGaps).toBe(2);
    expect(quality.classGapCount).toBe(2);
    expect(quality.teachersWithFreeDay).toBe(1);
    expect(quality.placementRate).toBe(100);
  });

  it('round-trips aSc Timetables XML with Turkish characters cleanly', () => {
    const tpl = generateSampleSchoolTemplate('ortaokul');
    const xml = exportAscTimetablesXml({
      teachers: tpl.teachers,
      classes: tpl.classes,
      subjects: tpl.subjects,
      rooms: tpl.rooms,
      shortNames: tpl.shortNames,
      schedules: tpl.schedules,
      unplacedCourses: tpl.unplacedCourses,
      schoolSettings: tpl.schoolSettings,
    });

    expect(xml).toContain('<timetable');
    expect(xml).toContain('Türkçe');
    expect(xml).toContain('Alptekin Baştürk');

    const parsed = parseAscTimetablesXml(xml);
    expect(parsed.teachers.length).toBe(tpl.teachers.length);
    expect(parsed.classes.length).toBe(tpl.classes.length);
    expect(parsed.stats.placedBlocks).toBeGreaterThan(20);
  });

  it('validates and builds workspace from Bilsa/e-Okul mapped Excel rows', () => {
    const rows = [
      ['Mehmet Yılmaz', '7-A', 'Matematik', '5', '2+2+1', ''],
      ['', '7-B', 'Fen Bilimleri', '4', '2+2', 'Fen Lab'], // invalid: missing teacher
    ];
    const validated = validateMappedExcelRows(rows, {
      teacherCol: 0,
      classCol: 1,
      subjectCol: 2,
      hoursCol: 3,
      blocksCol: 4,
      roomCol: 5,
      dayCol: -1,
      periodCol: -1,
    });

    expect(validated[0].error).toBeUndefined();
    expect(validated[1].error).toBeTruthy();

    const ws = buildWorkspaceFromValidatedExcel(validated);
    expect(ws.teachers).toEqual(['Mehmet Yılmaz']);
    expect(ws.unplacedCourses.map((c) => c.hours)).toEqual([2, 2, 1]);
  });

  it('calculates monthly MEB Ek Ders including weekly salary base, duty (+3h), covers (+1h), and holidays', () => {
    const grid = Array.from({ length: 7 }, () => Array(15).fill(''));
    const card = JSON.stringify({
      id: 'k1',
      teachers: ['Ahmet Yılmaz'],
      classes: ['8-A'],
      subject: 'Matematik',
      span: 1,
      hours: 1,
    });

    // 5 hours every weekday = 25 hours/week -> 10h lesson ek ders/week (above 15h salary base)
    for (let d = 0; d < 5; d++) {
      for (let p = 0; p < 5; p++) {
        grid[d][p] = card;
      }
    }

    // Use March 2026 (no fixed TR public holiday in March)
    const result = calculateMonthlyEkDers({
      year: 2026,
      month: 3,
      teachers: ['Ahmet Yılmaz'],
      schedules: { 'Ahmet Yılmaz': grid },
      schoolSettings: BASE_SETTINGS,
      dutyAssignments: { Pazartesi_Bahçe: ['Ahmet Yılmaz'] },
      coverAssignments: {
        '2026-03-04_Veli Demir_2': 'Ahmet Yılmaz',
        '2026-03-04_Veli Demir_3': 'Ahmet Yılmaz',
      },
      settings: {
        ...DEFAULT_PAYROLL_SETTINGS,
        includePrepPlanning: true,
        includeGuidanceBonus: false,
      },
    });

    const row = result.rows[0];
    expect(row.weeklyScheduledHours).toBe(25);
    expect(row.totalCoverEkDers).toBe(2);
    // March 2026 has 5 Mondays -> 5 * 3h = 15h duty ek ders
    expect(row.totalDutyEkDers).toBe(15);
    expect(row.totalLessonEkDers).toBeGreaterThan(30);
    expect(row.totalPrepEkDers).toBeGreaterThan(0);
    expect(row.grandTotalEkDers).toBe(
      row.totalLessonEkDers +
        row.totalDutyEkDers +
        row.totalCoverEkDers +
        row.totalPrepEkDers +
        row.totalGuidanceEkDers
    );
  });
});
