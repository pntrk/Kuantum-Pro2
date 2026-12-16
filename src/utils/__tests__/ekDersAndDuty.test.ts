import { describe, expect, it } from 'vitest';
import {
  calculateMonthlyEkDers,
  extractMonthlyCoverArchive,
  getMonthCalendarDays,
} from '../ekDersUtils';
import {
  extractLessonClassAndSubject,
  getAcademicWeekIndex,
  getAdminForDutyDate,
  getShiftedTeachersForDay,
  getShiftedTeachersForLocation,
  isOfficialHoliday,
} from '../dutyRotationUtils';
import {
  commitBatchesAndLocksForDate,
  hasAnyAssignedCoverForDate,
  reconcileBatchesForDate,
} from '../dutyCoverBatchUtils';
import { DEFAULT_PAYROLL_SETTINGS } from '../../types/saas';

const FIVE_DAY_SETTINGS = {
  weekDays: [
    { id: 1, name: 'Pazartesi', active: true, periods: 8 },
    { id: 2, name: 'Salı', active: true, periods: 8 },
    { id: 3, name: 'Çarşamba', active: true, periods: 8 },
    { id: 4, name: 'Perşembe', active: true, periods: 8 },
    { id: 5, name: 'Cuma', active: true, periods: 8 },
    { id: 6, name: 'Cumartesi', active: false, periods: 0 },
    { id: 7, name: 'Pazar', active: false, periods: 0 },
  ],
  lessonTimes: Array.from({ length: 15 }, (_, i) => ({
    start: `${String(8 + i).padStart(2, '0')}:30`,
    end: `${String(9 + i).padStart(2, '0')}:10`,
  })),
};

function makeWeeklyGrid(hoursPerWeekday: number[], subject = 'Matematik', cls = '8-A', teacher = 'Ali Yılmaz'): string[][] {
  const grid = Array.from({ length: 7 }, () => Array(15).fill(''));
  const card = JSON.stringify({
    id: `c_${teacher}_${subject}`,
    teachers: [teacher],
    classes: [cls],
    subject,
    span: 1,
    hours: 1,
  });
  hoursPerWeekday.forEach((count, dIdx) => {
    for (let p = 0; p < count; p++) {
      grid[dIdx][p] = card;
    }
  });
  return grid;
}

describe('MEB Ek Ders & Puantaj Engine', () => {
  it('marks fixed national holidays and custom holidays on the calendar correctly', () => {
    const april2026 = getMonthCalendarDays(2026, 4, [
      { date: '2026-04-10', name: 'Ara Tatil' },
    ]);
    expect(april2026).toHaveLength(30);

    const nisan23 = april2026.find((d) => d.dateKey === '2026-04-23');
    expect(nisan23?.holidayName).toContain('23 Nisan');
    expect(nisan23?.isWeekend).toBe(false);

    const custom = april2026.find((d) => d.dateKey === '2026-04-10');
    expect(custom?.holidayName).toBe('Ara Tatil');

    const saturday = april2026.find((d) => d.dateKey === '2026-04-04');
    expect(saturday?.isWeekend).toBe(true);
  });

  it('distinguishes sınıf öğretmeni (18h base) vs branş öğretmeni (15h base), guidance bonus, leave deductions, and manual overrides', () => {
    // 6 hours each Mon-Fri = 30h/week
    const sinifGrid = makeWeeklyGrid([6, 6, 6, 6, 6], 'Sınıf Dersleri', '3-A', 'Zeynep Kaya');
    const bransGrid = makeWeeklyGrid([6, 6, 6, 6, 6], 'Türkçe', '6-A', 'Murat Demir');

    // Use March 2026: Week 1 is Mon 2026-03-02 .. Fri 2026-03-06 (full 5-day week)
    const res = calculateMonthlyEkDers({
      year: 2026,
      month: 3,
      teachers: ['Zeynep Kaya', 'Murat Demir'],
      schedules: {
        'Zeynep Kaya': sinifGrid,
        'Murat Demir': bransGrid,
      },
      schoolSettings: FIVE_DAY_SETTINGS,
      classTeachers: { '6-A': 'Murat Demir' },
      dutyAssignments: {
        Pazartesi_Bahçe: ['Zeynep Kaya'],
        Salı_ZeminKat: ['Murat Demir'],
      },
      teacherStatuses: {
        '2026-03-02': { 'Zeynep Kaya': 'Raporlu' }, // Absent on her duty Monday -> loses both lesson & duty on Mar 2
      },
      settings: {
        ...DEFAULT_PAYROLL_SETTINGS,
        classTeacherNames: ['Zeynep Kaya'],
        includePrepPlanning: true,
        includeGuidanceBonus: true,
        customDeductions: [
          {
            id: 'ded1',
            date: '2026-03-04',
            teacher: 'Murat Demir',
            type: 'izin',
            hoursDeducted: 2,
          },
        ],
        manualCellOverrides: {
          '2026-03_Murat Demir_7': 4, // Weekend manual override (+4h)
        },
      },
    });

    const sinifRow = res.rows.find((r) => r.teacher === 'Zeynep Kaya')!;
    const bransRow = res.rows.find((r) => r.teacher === 'Murat Demir')!;

    expect(sinifRow.isClassTeacher).toBe(true);
    expect(sinifRow.salaryBaseHours).toBe(18);
    expect(bransRow.isClassTeacher).toBe(false);
    expect(bransRow.salaryBaseHours).toBe(15);

    // On 2026-03-02 Zeynep is Raporlu: tag='R', duty=0, lessonEkDers=0
    const mar2 = sinifRow.dailyCells.find((c) => c.dateKey === '2026-03-02')!;
    expect(mar2.tag).toBe('R');
    expect(mar2.dutyHours).toBe(0);
    expect(mar2.ekDersHours).toBe(0);

    // March 2026 has 5 Mondays; absent on 1 Monday -> 4 * 3 = 12h duty
    expect(sinifRow.totalDutyEkDers).toBe(12);
    // Murat Demir has 5 Tuesdays (3, 10, 17, 24, 31) -> 5 * 3 = 15h duty
    expect(bransRow.totalDutyEkDers).toBe(15);
    // Murat is class guidance teacher for 6-A across 5 active weeks in March -> 5 * 2 = 10h
    expect(bransRow.totalGuidanceEkDers).toBe(10);
    expect(sinifRow.totalGuidanceEkDers).toBe(0);

    // Manual override on weekend Saturday March 7
    const mar7 = bransRow.dailyCells.find((c) => c.dateKey === '2026-03-07')!;
    expect(mar7.tag).toBe('HT');
    expect(mar7.isManualOverride).toBe(true);
    expect(mar7.ekDersHours).toBe(4);

    // Totals match sum of rows
    expect(res.totals.grand).toBe(sinifRow.grandTotalEkDers + bransRow.grandTotalEkDers);
  });

  it('extracts monthly cover archive with resolved subject, class, and teacher acknowledgement', () => {
    const absentGrid = makeWeeklyGrid([0, 4, 0, 0, 0], 'Fen Bilimleri', '7-B', 'Selin Arslan');
    const archive = extractMonthlyCoverArchive({
      year: 2026,
      month: 3,
      schedules: { 'Selin Arslan': absentGrid },
      coverAssignments: {
        '2026-03-03_Selin Arslan_2': 'Kemal Öz', // Tuesday period 2
        '2026-03-03_Selin Arslan_1': 'Caner Ak', // Tuesday period 1
        '2026-04-01_Selin Arslan_1': 'Ignored Other Month',
      },
      acknowledgements: {
        '2026-03-03_Selin Arslan_2': {
          slotKey: '2026-03-03_Selin Arslan_2',
          date: '2026-03-03',
          absentTeacher: 'Selin Arslan',
          coverTeacher: 'Kemal Öz',
          period: 2,
          subject: 'Fen Bilimleri',
          className: '7-B',
          acknowledgedAt: '2026-03-03T08:45:00.000Z',
        },
      },
    });

    expect(archive).toHaveLength(2);
    expect(archive[0].period).toBe(1);
    expect(archive[0].coverTeacher).toBe('Caner Ak');
    expect(archive[0].subject).toBe('Fen Bilimleri');
    expect(archive[0].className).toBe('7-B');
    expect(archive[0].acknowledgedAt).toBeUndefined();

    expect(archive[1].period).toBe(2);
    expect(archive[1].acknowledgedAt).toBe('2026-03-03T08:45:00.000Z');
  });
});

describe('Duty Rotation & Holiday Utilities', () => {
  it('handles official, MEB variable, custom user, and user-excluded holidays accurately', () => {
    expect(isOfficialHoliday('2026-10-29')).toBe(true); // Republic Day
    expect(isOfficialHoliday('2026-01-22')).toBe(true); // MEB winter break
    expect(isOfficialHoliday('2026-03-11')).toBe(false); // Normal Wednesday
    expect(isOfficialHoliday('2026-03-11', ['2026-03-11'])).toBe(true); // Custom holiday
    expect(isOfficialHoliday('2026-10-29', [], ['2026-10-29'])).toBe(false); // Explicitly excluded
  });

  it('computes continuous academic week index across school year', () => {
    expect(getAcademicWeekIndex('2025-09-01', '2025-09-01')).toBe(0);
    expect(getAcademicWeekIndex('2025-09-08', '2025-09-01')).toBe(1);
    expect(getAcademicWeekIndex('2025-09-12', '2025-09-01')).toBe(1); // Friday same week
    expect(getAcademicWeekIndex('2025-09-22', '2025-09-01')).toBe(3);
  });

  it('rotates teachers only across active duty locations, keeps empty locations empty, and filters out the principal', () => {
    const dutyLocations = ['Bahçe', 'Zemin Kat', '1. Kat', '2. Kat'];
    const dutyAssignments: Record<string, string[]> = {
      Bahçe_1: ['Öğr A', 'Okul Müdürü'],
      'Zemin Kat_1': [], // Intentionally blank — must remain empty every week
      '1. Kat_1': ['Öğr B'],
      '2. Kat_1': ['Öğr C'],
    };
    const isPrincipal = (name: string) => name === 'Okul Müdürü';

    const week0 = getShiftedTeachersForDay({
      dutyLocations,
      dutyAssignments,
      weekDayId: 1,
      weekIndex: 0,
      rotateTeachers: true,
      isPrincipal,
    });
    expect(week0).toEqual([['Öğr A'], [], ['Öğr B'], ['Öğr C']]);

    const week1 = getShiftedTeachersForDay({
      dutyLocations,
      dutyAssignments,
      weekDayId: 1,
      weekIndex: 1,
      rotateTeachers: true,
      isPrincipal,
    });
    expect(week1).toEqual([['Öğr C'], [], ['Öğr A'], ['Öğr B']]);

    const loc1KatWeek2 = getShiftedTeachersForLocation({
      targetLocation: '1. Kat',
      dutyLocations,
      dutyAssignments,
      weekDayId: 1,
      weekIndex: 2,
      rotateTeachers: true,
      isPrincipal,
    });
    expect(loc1KatWeek2).toEqual(['Öğr C']);
  });

  it('resolves duty vice-principal for static and rotating schedules while excluding holidays and principal', () => {
    const adminSchedule = { 1: 'Md. Yrd. Ali', 2: 'Md. Yrd. Ayşe', 3: 'Okul Müdürü' };
    const isPrincipal = (n: string) => n === 'Okul Müdürü';

    // Holiday returns null
    expect(
      getAdminForDutyDate({
        date: new Date(2026, 3, 23),
        weekDayId: 4,
        adminSchedule,
        isHoliday: true,
      })
    ).toBeNull();

    // Static mode preserves configured schedule and rejects principal with fallback
    expect(
      getAdminForDutyDate({
        date: new Date(2026, 2, 2),
        weekDayId: 1,
        adminSchedule,
        rotateAdmins: false,
        isPrincipal,
      })
    ).toBe('Md. Yrd. Ali');

    expect(
      getAdminForDutyDate({
        date: new Date(2026, 2, 4),
        weekDayId: 3,
        adminSchedule,
        eligibleDutyAdmins: ['Md. Yrd. Ali', 'Md. Yrd. Ayşe'],
        rotateAdmins: false,
        isPrincipal,
      })
    ).toBe('Md. Yrd. Ali');

    // Rotation mode cycles cleanly across weeks
    const monWeek0 = getAdminForDutyDate({
      date: new Date(2025, 8, 1),
      weekDayId: 1,
      adminSchedule: { 1: 'Md. Yrd. Ali', 2: 'Md. Yrd. Ayşe' },
      rotateAdmins: true,
      academicYearStartDate: '2025-09-01',
    });
    const monWeek1 = getAdminForDutyDate({
      date: new Date(2025, 8, 8),
      weekDayId: 1,
      adminSchedule: { 1: 'Md. Yrd. Ali', 2: 'Md. Yrd. Ayşe' },
      rotateAdmins: true,
      academicYearStartDate: '2025-09-01',
    });
    expect(monWeek0).toBe('Md. Yrd. Ali');
    expect(monWeek1).toBe('Md. Yrd. Ayşe');
  });

  it('extracts lesson class and subject from JSON, elective items, delimiters, and classSchedules fallback', () => {
    expect(
      extractLessonClassAndSubject(JSON.stringify({ classes: ['8-A', '8-B'], subject: 'İngilizce' }))
    ).toEqual({ classes: '8-A, 8-B', subject: 'İngilizce', lessonInfo: '8-A, 8-B İngilizce' });

    expect(
      extractLessonClassAndSubject(
        JSON.stringify({ items: [{ cls: '5-A' }, { className: '5-B' }], subject: 'Seçmeli Bilişim' })
      )
    ).toEqual({ classes: '5-A, 5-B', subject: 'Seçmeli Bilişim', lessonInfo: '5-A, 5-B Seçmeli Bilişim' });

    expect(extractLessonClassAndSubject('6-C::Sosyal Bilgiler')).toEqual({
      classes: '6-C',
      subject: 'Sosyal Bilgiler',
      lessonInfo: '6-C Sosyal Bilgiler',
    });

    const classSchedules = {
      '7-D': [
        [JSON.stringify({ teachers: ['Hakan Şen'], subject: 'Müzik' })],
      ],
    };
    expect(
      extractLessonClassAndSubject(JSON.stringify({ subject: '' }), 'Hakan Şen', 0, 0, classSchedules)
    ).toEqual({ classes: '7-D', subject: 'Müzik', lessonInfo: '7-D Müzik' });
  });
});

describe('Daily Cover Batch Distribution & Locking', () => {
  it('creates initial batch, commits/locks covers, and opens a fresh Ek Dağıtım batch for late absentees', () => {
    const date = '2026-03-10';
    const initialCovers = {
      '2026-03-10_Ali Kaya_1': 'Mehmet Demir',
      '2026-03-10_Ali Kaya_2': 'Ayşe Çelik',
    };

    expect(hasAnyAssignedCoverForDate(date, initialCovers)).toBe(true);
    expect(hasAnyAssignedCoverForDate('2026-03-11', initialCovers)).toBe(false);

    // Commit Batch 1
    const committed = commitBatchesAndLocksForDate({
      date,
      absentTeachers: ['Ali Kaya'],
      existingBatches: [],
      coverAssignments: initialCovers,
      lockedCoverKeys: {},
    });

    expect(committed.newlyLockedCount).toBe(2);
    expect(committed.nextLockedKeys['2026-03-10_Ali Kaya_1']).toBe(true);
    expect(committed.nextBatches).toHaveLength(1);
    expect(committed.nextBatches[0].locked).toBe(true);
    expect(committed.nextBatches[0].label).toBe('1. Dağıtım');

    // Late absentee arrives -> must create unlocked "2. Ek Dağıtım" while keeping Batch 1 sealed
    const reconciled = reconcileBatchesForDate({
      date,
      absentTeachers: ['Ali Kaya', 'Fatma Yıldız'],
      existingBatches: committed.nextBatches,
      coverAssignments: initialCovers,
      lockedCoverKeys: committed.nextLockedKeys,
    });

    expect(reconciled).toHaveLength(2);
    expect(reconciled[0].locked).toBe(true);
    expect(reconciled[0].teachers).toEqual(['Ali Kaya']);
    expect(reconciled[1].locked).toBe(false);
    expect(reconciled[1].label).toBe('2. Ek Dağıtım');
    expect(reconciled[1].teachers).toEqual(['Fatma Yıldız']);
  });
});
