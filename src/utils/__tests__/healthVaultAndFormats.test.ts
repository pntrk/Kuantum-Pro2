import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AuditInput,
  auditSchoolWorkspace,
  repairSchoolWorkspace,
} from '../dataHealthAuditor';
import {
  computeWorkspaceMetrics,
  createSnapshot,
  decodeSnapshotPayload,
  deleteSnapshot,
  getVaultStorageUsage,
  listSnapshots,
  restoreLatestHealthySnapshotToStorage,
} from '../../services/snapshotVaultService';
import {
  computeScheduleQualityReport,
  runPreFlightFeasibilityAudit,
} from '../scheduleQualityUtils';

// Lightweight in-memory localStorage shim for Node Vitest environment
function installMockLocalStorage(quotaBytesLimit?: number) {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      const strVal = String(value);
      if (quotaBytesLimit !== undefined) {
        let projected = (key.length + strVal.length) * 2;
        store.forEach((v, k) => {
          if (k !== key) projected += (k.length + v.length) * 2;
        });
        if (projected > quotaBytesLimit) {
          throw new Error('QuotaExceededError');
        }
      }
      store.set(key, strVal);
    },
  };
  vi.stubGlobal('localStorage', mockStorage);
  return store;
}

describe('Data Health Auditor & Safe Auto-Repair', () => {
  const DAYS = [
    { id: 1, name: 'Pazartesi' },
    { id: 2, name: 'Salı' },
    { id: 3, name: 'Çarşamba' },
    { id: 4, name: 'Perşembe' },
    { id: 5, name: 'Cuma' },
  ];
  const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

  it('returns 100 health score on a clean workspace with valid entity-day-period locks', () => {
    const cleanInput: AuditInput = {
      teachers: ['Ali Kaya', 'Ayşe Demir'],
      classes: ['5-A', '5-B'],
      courses: [
        { id: 'c1', subject: 'Matematik', teachers: ['Ali Kaya'], classes: ['5-A'], weeklyHours: 2 },
        { id: 'c2', subject: 'Türkçe', teachers: ['Ayşe Demir'], classes: ['5-B'], weeklyHours: 1 },
      ],
      days: DAYS,
      periods: PERIODS,
      placedCourses: [
        { id: 'c1::0_0', courseId: 'c1', dayIdx: 0, periodIdx: 0, duration: 2, teachers: ['Ali Kaya'], classes: ['5-A'], rooms: ['Mat Lab'] },
        { id: 'c2::0_0', courseId: 'c2', dayIdx: 0, periodIdx: 0, duration: 1, teachers: ['Ayşe Demir'], classes: ['5-B'] },
      ],
      // Real canonical & legacy lock formats produced by cardLockUtils
      lockedCardIds: ['Ali Kaya-0-0', '5-A-0-1', 'Mat Lab-0-0', 'Ayşe Demir_0_0'],
      schoolInfo: { name: 'Cumhuriyet Ortaokulu', principal: 'Hasan Öztürk', year: '2025-2026' },
      dutyLocations: ['Bahçe', '1. Kat'],
      dutyAssignments: {
        Bahçe_1: ['Ali Kaya'],
        '1. Kat_2': ['Ayşe Demir'],
      },
      exemptTeachers: [],
      principalName: 'Hasan Öztürk',
    };

    const report = auditSchoolWorkspace(cleanInput);
    expect(report.healthScore).toBe(100);
    expect(report.issues).toHaveLength(0);
    expect(report.stats.dutyAssignedCount).toBe(2);
    expect(report.stats.lockedCount).toBe(4);
  });

  it('detects collisions, orphan placements, stale locks, hour mismatches, duty anomalies, and repairs all auto-repairable issues safely', () => {
    const brokenInput: AuditInput = {
      teachers: ['Ali Kaya', 'Ayşe Demir', 'Muaf Öğretmen'],
      classes: ['6-A', '6-B'],
      courses: [
        { id: 'c1', subject: 'Matematik', teachers: ['Ali Kaya'], classes: ['6-A'], weeklyHours: 1 },
        { id: 'c2', subject: 'Fen', teachers: ['Ali Kaya'], classes: ['6-B'], weeklyHours: 2 },
      ],
      days: DAYS,
      periods: PERIODS,
      placedCourses: [
        // Valid slot
        { id: 'c1::0_0', courseId: 'c1', dayIdx: 0, periodIdx: 0, duration: 1, teachers: ['Ali Kaya'], classes: ['6-A'], room: 'Fen Lab' },
        // Collides with Ali Kaya & Fen Lab at day 0 period 0
        { id: 'c2::0_0', courseId: 'c2', dayIdx: 0, periodIdx: 0, duration: 1, teachers: ['Ali Kaya'], classes: ['6-B'], room: 'Fen Lab' },
        // Orphan course ID
        { id: 'ghost::1_0', courseId: 'deleted_course', dayIdx: 1, periodIdx: 0, duration: 1, teachers: ['Ayşe Demir'], classes: ['6-A'] },
        // Out-of-bounds period
        { id: 'c1::0_9', courseId: 'c1', dayIdx: 0, periodIdx: 9, duration: 1, teachers: ['Ali Kaya'], classes: ['6-A'] },
      ],
      lockedCardIds: ['Ali Kaya-0-0', 'Silinen Öğretmen-3-4', 'ghost_lock_99'],
      schoolInfo: { name: 'Belirtilmedi', principal: '' },
      dutyLocations: ['Bahçe'],
      dutyAssignments: {
        Bahçe_1: ['Ali Kaya', 'Ali Kaya', 'Muaf Öğretmen', 'Okul Müdürü', 'Kadro Dışı'],
        SilinmisKat_2: ['Ayşe Demir'],
      },
      exemptTeachers: ['Muaf Öğretmen'],
      principalName: 'Okul Müdürü',
    };

    const report = auditSchoolWorkspace(brokenInput);
    const ids = report.issues.map((i) => i.id);

    expect(ids).toContain('orphan-placements');
    expect(ids).toContain('teacher-collisions');
    expect(ids).toContain('room-collisions');
    expect(ids).toContain('stale-locks');
    expect(ids).toContain('underplaced-courses');
    expect(ids).toContain('duty-anomalies');
    expect(ids).toContain('school-profile-incomplete');
    expect(report.healthScore).toBeLessThan(50);

    const repaired = repairSchoolWorkspace(brokenInput);
    expect(repaired.placedCourses).toHaveLength(2); // Removed orphan + out-of-bounds
    expect(repaired.lockedCardIds).toEqual(['Ali Kaya-0-0']); // Preserved valid entity lock, purged stale locks
    expect(repaired.dutyAssignments).toEqual({ Bahçe_1: ['Ali Kaya'] }); // Deduplicated & purged invalid duty rows
    expect(repaired.repairedItemsCount).toBeGreaterThanOrEqual(8);

    // Re-audit after repair confirms all auto-repairable categories are 0
    const postReport = auditSchoolWorkspace({
      ...brokenInput,
      placedCourses: repaired.placedCourses,
      lockedCardIds: repaired.lockedCardIds,
      dutyAssignments: repaired.dutyAssignments,
    });
    expect(postReport.autoRepairableCount).toBe(0);
    expect(postReport.healthScore).toBeGreaterThan(report.healthScore);
  });
});

describe('Snapshot Backup Vault Service (LZ Compression & Recovery)', () => {
  beforeEach(() => {
    installMockLocalStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('compresses, lists, decodes, computes metrics, deletes, and restores the latest healthy snapshot', () => {
    const workspace = {
      teachers: ['Ali Kaya', 'Ayşe Demir'],
      classes: ['8-A'],
      courses: [{ id: 'c1', subject: 'Matematik' }],
      schedules: {
        'Ali Kaya': [['{"id":"c1","subject":"Matematik"}', '']],
      },
      lockedCells: {
        'Ali Kaya-0-0': true,
        '8-A-0-0': true,
      },
    };
    const dutyStorage = {
      ataturk_duty_assignments: JSON.stringify({ Bahçe_1: ['Ali Kaya', 'Ayşe Demir'] }),
    };

    const metrics = computeWorkspaceMetrics(workspace, dutyStorage);
    expect(metrics.teacherCount).toBe(2);
    expect(metrics.classCount).toBe(1);
    expect(metrics.placedSlotCount).toBe(1);
    expect(metrics.lockedCount).toBe(2);
    expect(metrics.dutyAssignedCount).toBe(2);

    const snap = createSnapshot({
      schoolId: 'sch_test',
      label: 'Dağıtım Öncesi Kontrol',
      trigger: 'auto-solver',
      workspace,
      dutyStorage,
    });

    expect(snap).not.toBeNull();
    expect(listSnapshots('sch_test')).toHaveLength(1);

    const decoded = decodeSnapshotPayload(snap!);
    expect(decoded?.workspace.teachers).toEqual(['Ali Kaya', 'Ayşe Demir']);
    expect(decoded?.dutyStorage.ataturk_duty_assignments).toBe(dutyStorage.ataturk_duty_assignments);

    const usage = getVaultStorageUsage('sch_test');
    expect(usage.snapshotCount).toBe(1);
    expect(usage.vaultBytes).toBeGreaterThan(0);

    // Emergency restore writes workspace and duty keys into active localStorage
    const restored = restoreLatestHealthySnapshotToStorage('sch_test');
    expect(restored.restored).toBe(true);
    expect(restored.label).toBe('Dağıtım Öncesi Kontrol');
    expect(localStorage.getItem('ataturk_duty_assignments')).toBe(dutyStorage.ataturk_duty_assignments);

    // Delete snapshot cleans vault
    const remaining = deleteSnapshot('sch_test', snap!.id);
    expect(remaining).toHaveLength(0);
  });

  it('caps snapshots per school at 12 records and keeps newest snapshots at the top', () => {
    for (let i = 1; i <= 15; i++) {
      createSnapshot({
        schoolId: 'sch_cap',
        label: `Yedek #${i}`,
        trigger: i % 3 === 0 ? 'manual' : 'auto-solver',
        workspace: { teachers: [`Öğr ${i}`], classes: ['5-A'] },
        dutyStorage: {},
      });
    }
    const list = listSnapshots('sch_cap');
    expect(list).toHaveLength(12);
    expect(list[0].label).toBe('Yedek #15');
  });
});

describe('Schedule Quality & Feasibility Edge Cases', () => {
  const SETTINGS = {
    weekDays: [
      { id: 1, name: 'Pazartesi', active: true, periods: 8 },
      { id: 2, name: 'Salı', active: true, periods: 8 },
      { id: 3, name: 'Çarşamba', active: false, periods: 0 },
      { id: 4, name: 'Perşembe', active: false, periods: 0 },
      { id: 5, name: 'Cuma', active: false, periods: 0 },
      { id: 6, name: 'Cumartesi', active: false, periods: 0 },
      { id: 7, name: 'Pazar', active: false, periods: 0 },
    ],
    lessonTimes: Array.from({ length: 15 }, (_, i) => ({
      start: `${String(8 + i).padStart(2, '0')}:30`,
      end: `${String(9 + i).padStart(2, '0')}:10`,
    })),
  };

  it('flags locked-cell vs teacher closed-hour conflict and room overload in Pre-Flight Audit', () => {
    const issues = runPreFlightFeasibilityAudit({
      teachers: ['Can Yılmaz'],
      classes: ['8-A'],
      rooms: ['Bilişim Lab'],
      schedules: {},
      classSchedules: {},
      unplacedCourses: [
        {
          id: 'r1',
          teachers: ['Can Yılmaz'],
          classes: ['8-A'],
          rooms: ['Bilişim Lab'],
          subject: 'Bilişim',
          hours: 18, // 2 active days * 8 periods = 16 open slots -> exceeds room capacity
          span: 2,
        },
      ],
      constraints: {
        teachers: { 'Can Yılmaz': ['0-2'] },
        classes: {},
        subjects: {},
        rooms: {},
      },
      lockedCells: {
        'Can Yılmaz-0-2': true, // Locked directly on a closed slot
      },
      schoolSettings: SETTINGS,
    });

    expect(issues.some((i) => i.id.startsWith('lock_conf_'))).toBe(true);
    expect(issues.some((i) => i.id.startsWith('r_cap_'))).toBe(true);
  });

  it('penalizes heavy subjects placed in late afternoon periods in pedagogical order score', () => {
    const tGrid = Array.from({ length: 7 }, () => Array(15).fill(''));
    const cGrid = Array.from({ length: 7 }, () => Array(15).fill(''));
    const mathCell = JSON.stringify({
      id: 'm1',
      teachers: ['Elif Ak'],
      classes: ['7-A'],
      subject: 'Matematik',
      span: 1,
      hours: 1,
    });
    // Place Matematik in periods 6 and 7 (last 2 periods of an 8-period day)
    tGrid[0][6] = mathCell;
    tGrid[0][7] = mathCell;
    cGrid[0][6] = mathCell;
    cGrid[0][7] = mathCell;

    const quality = computeScheduleQualityReport({
      teachers: ['Elif Ak'],
      classes: ['7-A'],
      schedules: { 'Elif Ak': tGrid },
      classSchedules: { '7-A': cGrid },
      unplacedCourses: [],
      schoolSettings: SETTINGS,
    });

    expect(quality.heavySubjectLateCount).toBe(2);
    expect(quality.subScores.pedagogicalOrder).toBe(0);
  });
});
