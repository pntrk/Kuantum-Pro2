import { describe, expect, it } from 'vitest';
import { computeLiveSchoolSnapshot } from '../liveSchoolRadarUtils';

describe('liveSchoolRadarUtils — period cover alignment & busy teachers', () => {
  const teachers = ['ALİ KAYA', 'VELİ DEMİR', 'AYŞE YILMAZ'];
  const classes = ['5A', '5B'];

  const cell5A = JSON.stringify({ subject: 'Matematik', teachers: ['ALİ KAYA'], classes: ['5A'], rooms: [] });
  const cell5B = JSON.stringify({ subject: 'Fen', teachers: ['ALİ KAYA'], classes: ['5B'], rooms: [] });

  const schedules = {
    'ALİ KAYA': [[cell5A, cell5B]],
    'VELİ DEMİR': [['', '']],
    'AYŞE YILMAZ': [['', '']],
  };

  const classSchedules = {
    '5A': [[cell5A, '']],
    '5B': [['', cell5B]],
  };

  it('matches 0-based DutyManager cover keys to the exact period without +1 shift', () => {
    const dateKey = '2026-12-18';
    const overrides = {
      teacherStatuses: { [`${dateKey}_ALİ KAYA`]: 'raporlu' },
      coverAssignments: {
        // 0 = 1. Ders (5A), 1 = 2. Ders (5B)
        [`${dateKey}_ALİ KAYA_0`]: 'VELİ DEMİR',
        [`${dateKey}_ALİ KAYA_1`]: 'AYŞE YILMAZ (İdareci)',
      },
      dutyTeachersMap: new Map([['VELİ DEMİR', '1. Kat']]),
      dutyDateKey: dateKey,
    };

    // 1. Ders (periodIndex = 0) -> MUST show VELİ DEMİR, NOT AYŞE YILMAZ
    const snapP1 = computeLiveSchoolSnapshot({
      teachers,
      classes,
      schedules,
      classSchedules,
      dayIndex: 0,
      dayId: 5,
      periodIndex: 0,
      dateKey,
      overrides,
    });

    expect(snapP1.activeClasses).toHaveLength(1);
    expect(snapP1.activeClasses[0].className).toBe('5A');
    expect(snapP1.activeClasses[0].coverTeacher).toBe('VELİ DEMİR');
    // VELİ DEMİR is covering in 1. Ders -> NOT in freeTeachers; AYŞE YILMAZ IS free in 1. Ders
    expect(snapP1.freeTeachers.map((t) => t.teacherName)).toContain('AYŞE YILMAZ');
    expect(snapP1.freeTeachers.map((t) => t.teacherName)).not.toContain('VELİ DEMİR');

    // 2. Ders (periodIndex = 1) -> MUST show AYŞE YILMAZ (İdareci), and strip suffix when marking busy
    const snapP2 = computeLiveSchoolSnapshot({
      teachers,
      classes,
      schedules,
      classSchedules,
      dayIndex: 0,
      dayId: 5,
      periodIndex: 1,
      dateKey,
      overrides,
    });

    expect(snapP2.activeClasses).toHaveLength(1);
    expect(snapP2.activeClasses[0].className).toBe('5B');
    expect(snapP2.activeClasses[0].coverTeacher).toBe('AYŞE YILMAZ (İdareci)');
    expect(snapP2.freeTeachers.map((t) => t.teacherName)).toContain('VELİ DEMİR');
    expect(snapP2.freeTeachers.map((t) => t.teacherName)).not.toContain('AYŞE YILMAZ');
  });

  it('does not leak today duty badges or covers onto previewed other weekdays', () => {
    const overrides = {
      teacherStatuses: { '2026-12-18_ALİ KAYA': 'raporlu' },
      coverAssignments: { '2026-12-18_ALİ KAYA_0': 'VELİ DEMİR' },
      dutyTeachersMap: new Map([['VELİ DEMİR', 'Bahçe']]),
      dutyDateKey: '2026-12-18',
    };

    const mondaySnap = computeLiveSchoolSnapshot({
      teachers,
      classes,
      schedules,
      classSchedules,
      dayIndex: 0,
      dayId: 1,
      periodIndex: 0,
      dateKey: '2026-12-14',
      overrides,
    });

    expect(mondaySnap.activeClasses[0].isAbsent).toBe(false);
    expect(mondaySnap.activeClasses[0].coverTeacher).toBeUndefined();
    const veli = mondaySnap.freeTeachers.find((t) => t.teacherName === 'VELİ DEMİR');
    expect(veli?.isOnDutyToday).toBe(false);
  });
});
