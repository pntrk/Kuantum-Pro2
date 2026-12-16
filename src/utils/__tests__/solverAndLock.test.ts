import { describe, it, expect } from 'vitest';
import {
  setCardBlockLock,
  isCardBlockLocked,
  resolveContiguousBlockBounds,
  countLockedLessonBlocks,
  clearCardBlockLocks,
} from '../cardLockUtils';
import { solveQuantumTimetable } from '../quantumSolverEngine';
import type { CourseCard, SchoolSettings, SchedulesMap, ConstraintsMap } from '../../types/workerMessages';

function createEmptyGrid(days = 5, periods = 8): string[][] {
  return Array.from({ length: 7 }, (_, d) => (d < days ? Array(periods).fill('') : Array(periods).fill('')));
}

function makeSchoolSettings(days = 5, periods = 8): SchoolSettings {
  const names = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  return {
    weekDays: Array.from({ length: 7 }, (_, idx) => ({
      id: idx + 1,
      name: names[idx],
      active: idx < days,
      periods,
    })),
    lessonTimes: Array.from({ length: periods }, (_, idx) => ({
      start: `${String(8 + idx).padStart(2, '0')}:30`,
      end: `${String(9 + idx).padStart(2, '0')}:10`,
    })),
  };
}

function makeCellStr(card: {
  id: string;
  subject: string;
  teachers: string[];
  classes: string[];
  rooms?: string[];
  hours: number;
}): string {
  return JSON.stringify({
    id: card.id,
    subject: card.subject,
    teachers: card.teachers,
    classes: card.classes,
    rooms: card.rooms || [],
    hours: card.hours,
    span: card.hours,
  });
}

function parseCell(raw: string) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

describe('Atomik Ders Bloğu Kilitleme (cardLockUtils)', () => {
  it('öğretmen, sınıf ve dersliklerin tüm saatlerini tek blok olarak kilitler ve herhangi bir görünümden temizce açar', () => {
    const card = {
      id: 'c-1',
      subject: 'Matematik',
      teachers: ['Ali Yılmaz', 'Ayşe Kaya'],
      classes: ['9-A'],
      rooms: ['Lab-1'],
      hours: 2,
    };

    const lockedRes = setCardBlockLock({}, card, 1, 2, 2, 'Ali Yılmaz');
    expect(lockedRes.nowLocked).toBe(true);
    const locks = lockedRes.nextLockedCells;

    // Every entity across both hours (p=2, p=3) must be locked
    for (const ent of ['Ali Yılmaz', 'Ayşe Kaya', '9-A', 'Lab-1']) {
      expect(locks[`${ent}-1-2`]).toBe(true);
      expect(locks[`${ent}-1-3`]).toBe(true);
    }

    // Visible as locked from every view (teacher, class, room, subject)
    expect(isCardBlockLocked(locks, card, 1, 2, 2, 'Ali Yılmaz')).toBe(true);
    expect(isCardBlockLocked(locks, card, 1, 2, 2, '9-A')).toBe(true);
    expect(isCardBlockLocked(locks, card, 1, 2, 2, 'Lab-1')).toBe(true);
    expect(isCardBlockLocked(locks, card, 1, 2, 2, 'Matematik')).toBe(true);

    // Add a legacy underscore key and unlock from Room view — everything must clear cleanly
    const withLegacy = { ...locks, ['9-A_1_2']: true };
    const unlockedRes = setCardBlockLock(withLegacy, card, 1, 2, 2, 'Lab-1');
    expect(unlockedRes.nowLocked).toBe(false);
    expect(Object.keys(unlockedRes.nextLockedCells)).toHaveLength(0);
    expect(isCardBlockLocked(unlockedRes.nextLockedCells, card, 1, 2, 2, 'Ali Yılmaz')).toBe(false);
  });

  it('bitişik bloğun ortasına tıklandığında tam başlangıç ve saat uzunluğunu çözer', () => {
    const grid = createEmptyGrid(5, 8);
    const raw = makeCellStr({
      id: 'blk-3',
      subject: 'Fizik',
      teachers: ['Mehmet Demir'],
      classes: ['10-B'],
      rooms: ['Fizik Lab'],
      hours: 3,
    });
    grid[2][3] = raw;
    grid[2][4] = raw;
    grid[2][5] = raw;

    const bounds = resolveContiguousBlockBounds(grid, 2, 4, 8, 1);
    expect(bounds.startP).toBe(3);
    expect(bounds.blockSize).toBe(3);
    expect(bounds.cellStr).toBe(raw);
  });

  it('kilitli ders bloklarını öğretmen/sınıf/derslik tekrar sayımı olmadan doğru sayar', () => {
    const schedules: SchedulesMap = { T1: createEmptyGrid(5, 6), T2: createEmptyGrid(5, 6) };
    const classSchedules: SchedulesMap = { '9-A': createEmptyGrid(5, 6) };
    const roomSchedules: SchedulesMap = { R1: createEmptyGrid(5, 6) };

    const card1 = { id: 'k1', subject: 'Mat', teachers: ['T1'], classes: ['9-A'], rooms: ['R1'], hours: 2 };
    const card2 = { id: 'k2', subject: 'Edb', teachers: ['T2'], classes: ['9-A'], rooms: [], hours: 1 };
    const raw1 = makeCellStr(card1);
    const raw2 = makeCellStr(card2);

    schedules['T1'][0][0] = raw1;
    schedules['T1'][0][1] = raw1;
    classSchedules['9-A'][0][0] = raw1;
    classSchedules['9-A'][0][1] = raw1;
    roomSchedules['R1'][0][0] = raw1;
    roomSchedules['R1'][0][1] = raw1;

    schedules['T2'][0][2] = raw2;
    classSchedules['9-A'][0][2] = raw2;

    const { nextLockedCells } = setCardBlockLock({}, card1, 0, 0, 2, 'T1');
    expect(countLockedLessonBlocks(schedules, classSchedules, roomSchedules, nextLockedCells, parseCell)).toBe(1);

    const cleared = clearCardBlockLocks(nextLockedCells, card1, 0, 0, 2, 'T1');
    expect(countLockedLessonBlocks(schedules, classSchedules, roomSchedules, cleared, parseCell)).toBe(0);
  });
});

describe('Yüksek Verimli Dağıtım Motoru (quantumSolverEngine)', () => {
  it('kilitli ders bloklarını tüm tablolarda korur, üzerine yazmaz ve havuza kopyalamaz', async () => {
    const settings = makeSchoolSettings(5, 6);
    const teachers = ['T1', 'T2', 'T3'];
    const classes = ['9-A', '9-B'];
    const rooms = ['R1'];

    const schedules: SchedulesMap = {};
    const classSchedules: SchedulesMap = {};
    const roomSchedules: SchedulesMap = {};
    teachers.forEach((t) => (schedules[t] = createEmptyGrid(5, 6)));
    classes.forEach((c) => (classSchedules[c] = createEmptyGrid(5, 6)));
    rooms.forEach((r) => (roomSchedules[r] = createEmptyGrid(5, 6)));

    // Place a 2-hour locked block on Monday periods 1-2 (d=0, p=1..2)
    const lockedCard = {
      id: 'locked-mat',
      subject: 'Matematik',
      teachers: ['T1'],
      classes: ['9-A'],
      rooms: ['R1'],
      hours: 2,
    };
    const lockedStr = makeCellStr(lockedCard);
    schedules['T1'][0][1] = lockedStr;
    schedules['T1'][0][2] = lockedStr;
    classSchedules['9-A'][0][1] = lockedStr;
    classSchedules['9-A'][0][2] = lockedStr;
    roomSchedules['R1'][0][1] = lockedStr;
    roomSchedules['R1'][0][2] = lockedStr;

    // Even a partial lock key on only T1 at p=1 must protect the entire 2-hour block atomically
    const lockedCells: Record<string, boolean> = { 'T1-0-1': true };

    const unplacedCourses: CourseCard[] = [
      { id: 'u1', subject: 'Fizik', teachers: ['T1'], classes: ['9-B'], rooms: ['R1'], hours: 2 },
      { id: 'u2', subject: 'Kimya', teachers: ['T2'], classes: ['9-A'], rooms: ['R1'], hours: 2 },
      { id: 'u3', subject: 'Tarih', teachers: ['T3'], classes: ['9-A'], rooms: [], hours: 2 },
      { id: 'u4', subject: 'Edebiyat', teachers: ['T2'], classes: ['9-B'], rooms: [], hours: 2 },
      { id: 'u5', subject: 'Coğrafya', teachers: ['T3'], classes: ['9-B'], rooms: [], hours: 2 },
    ];

    const res = await solveQuantumTimetable({
      unplacedCourses,
      schedules,
      classSchedules,
      roomSchedules,
      constraints: { teachers: {}, classes: {}, rooms: {}, subjects: {} },
      lockedCells,
      schoolSettings: settings,
      workerIndex: 0,
      options: { maxIterations: 8000 },
    });

    expect(res.unplacedCourses).toHaveLength(0);
    // Locked card must NOT be duplicated into unplacedCourses
    expect(res.unplacedCourses.some((c) => c.id === 'locked-mat')).toBe(false);
    // Locked card must remain at exact slot (d=0, p=1..2) across all 3 grids
    expect(parseCell(res.schedules['T1'][0][1])?.id).toBe('locked-mat');
    expect(parseCell(res.schedules['T1'][0][2])?.id).toBe('locked-mat');
    expect(parseCell(res.classSchedules['9-A'][0][1])?.id).toBe('locked-mat');
    expect(parseCell(res.classSchedules['9-A'][0][2])?.id).toBe('locked-mat');
    expect(parseCell(res.roomSchedules['R1'][0][1])?.id).toBe('locked-mat');
    expect(parseCell(res.roomSchedules['R1'][0][2])?.id).toBe('locked-mat');
    expect(res.qualityMetrics?.lockedPreserved).toBe(1);
  });

  it('havuz boşken redistributeUnlockedOnly ile kilitlileri koruyup öğretmen boş pencerelerini azaltır', async () => {
    const settings = makeSchoolSettings(5, 7);
    const schedules: SchedulesMap = { T1: createEmptyGrid(5, 7), T2: createEmptyGrid(5, 7) };
    const classSchedules: SchedulesMap = { '10-A': createEmptyGrid(5, 7), '10-B': createEmptyGrid(5, 7) };
    const roomSchedules: SchedulesMap = {};

    // Locked lesson for T1 at Monday p=0..1
    const cLocked = { id: 'lock-1', subject: 'Matematik', teachers: ['T1'], classes: ['10-A'], rooms: [], hours: 2 };
    const sLocked = makeCellStr(cLocked);
    schedules['T1'][0][0] = sLocked;
    schedules['T1'][0][1] = sLocked;
    classSchedules['10-A'][0][0] = sLocked;
    classSchedules['10-A'][0][1] = sLocked;

    // Deliberately fragmented unlocked lesson for T1 at Monday p=5..6 (3-hour gap p=2,3,4!)
    const cGap = { id: 'open-1', subject: 'Geometri', teachers: ['T1'], classes: ['10-B'], rooms: [], hours: 2 };
    const sGap = makeCellStr(cGap);
    schedules['T1'][0][5] = sGap;
    schedules['T1'][0][6] = sGap;
    classSchedules['10-B'][0][5] = sGap;
    classSchedules['10-B'][0][6] = sGap;

    // Another unlocked lesson for T2
    const cOpen2 = { id: 'open-2', subject: 'Tarih', teachers: ['T2'], classes: ['10-A'], rooms: [], hours: 2 };
    const sOpen2 = makeCellStr(cOpen2);
    schedules['T2'][0][5] = sOpen2;
    schedules['T2'][0][6] = sOpen2;
    classSchedules['10-A'][0][5] = sOpen2;
    classSchedules['10-A'][0][6] = sOpen2;

    const { nextLockedCells } = setCardBlockLock({}, cLocked, 0, 0, 2, 'T1');

    const res = await solveQuantumTimetable({
      unplacedCourses: [],
      schedules,
      classSchedules,
      roomSchedules,
      constraints: { teachers: {}, classes: {}, rooms: {}, subjects: {} },
      lockedCells: nextLockedCells,
      schoolSettings: settings,
      workerIndex: 1,
      options: { maxIterations: 8000, redistributeUnlockedOnly: true },
    });

    expect(res.unplacedCourses).toHaveLength(0);
    // Locked block untouched
    expect(parseCell(res.schedules['T1'][0][0])?.id).toBe('lock-1');
    expect(parseCell(res.schedules['T1'][0][1])?.id).toBe('lock-1');
    // Teacher & class gaps eliminated (down to 0)
    expect(res.qualityMetrics?.teacherGaps).toBe(0);
    expect(res.qualityMetrics?.classGaps).toBe(0);
  });

  it('yoğun ve kısıtlı okul programını %100 yerleştirir ve sıfır öğretmen/sınıf/derslik/kısıt çakışması üretir', async () => {
    const settings = makeSchoolSettings(5, 6);
    const teachers = ['T1', 'T2', 'T3', 'T4', 'T5'];
    const classes = ['9-A', '9-B', '10-A', '10-B'];
    const rooms = ['Lab-1'];

    const schedules: SchedulesMap = {};
    const classSchedules: SchedulesMap = {};
    const roomSchedules: SchedulesMap = {};
    teachers.forEach((t) => (schedules[t] = createEmptyGrid(5, 6)));
    classes.forEach((c) => (classSchedules[c] = createEmptyGrid(5, 6)));
    rooms.forEach((r) => (roomSchedules[r] = createEmptyGrid(5, 6)));

    // Add realistic closed-hour constraints
    const constraints: ConstraintsMap = {
      teachers: {
        T1: ['4-0', '4-1', '4-2', '4-3', '4-4', '4-5'], // T1 off on Friday
        T2: ['0-0', '0-1'],
        T3: ['2-4', '2-5'],
      },
      classes: {
        '9-A': ['4-5'],
      },
      rooms: {
        'Lab-1': ['0-0'],
      },
      subjects: {},
    };

    const unplacedCourses: CourseCard[] = [];
    let cid = 1;
    const add = (subject: string, t: string, c: string, hours: number, r: string[] = []) => {
      unplacedCourses.push({ id: `card-${cid++}`, subject, teachers: [t], classes: [c], rooms: r, hours });
    };

    // 4 classes x 20 hours = 80 lesson hours across 5 teachers (very dense with Friday off for T1)
    for (const cls of classes) {
      add('Matematik', 'T1', cls, 2);
      add('Matematik', 'T1', cls, 2);
      add('Fizik', 'T2', cls, 2, ['Lab-1']);
      add('Kimya', 'T2', cls, 2);
      add('Edebiyat', 'T3', cls, 2);
      add('Edebiyat', 'T3', cls, 2);
      add('Tarih', 'T4', cls, 2);
      add('Coğrafya', 'T4', cls, 2);
      add('İngilizce', 'T5', cls, 2);
      add('Biyoloji', 'T5', cls, 2);
    }

    const res = await solveQuantumTimetable({
      unplacedCourses,
      schedules,
      classSchedules,
      roomSchedules,
      constraints,
      lockedCells: {},
      schoolSettings: settings,
      workerIndex: 0,
      options: { maxIterations: 25000 },
    });

    expect(res.unplacedCourses).toHaveLength(0);

    // Verify 0 constraint violations & exact total hours placed (80 hours in teacher & class grids)
    let teacherHoursCount = 0;
    for (const t of teachers) {
      const closed = new Set(constraints.teachers[t] || []);
      for (let d = 0; d < 5; d++) {
        for (let p = 0; p < 6; p++) {
          const raw = res.schedules[t][d][p];
          if (raw) {
            expect(closed.has(`${d}-${p}`)).toBe(false);
            const parsed = parseCell(raw);
            expect(parsed.teachers).toContain(t);
            // Cross-check class grid has the exact same card ID at (d, p)
            for (const c of parsed.classes) {
              expect(parseCell(res.classSchedules[c][d][p])?.id).toBe(parsed.id);
            }
            for (const r of parsed.rooms || []) {
              expect(parseCell(res.roomSchedules[r][d][p])?.id).toBe(parsed.id);
            }
            teacherHoursCount++;
          }
        }
      }
    }
    expect(teacherHoursCount).toBe(80);
  });
});
