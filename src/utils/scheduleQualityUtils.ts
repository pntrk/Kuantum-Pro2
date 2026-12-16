import {
  DEFAULT_SOFT_CONSTRAINT_PROFILE,
  SoftConstraintProfile,
} from '../types/saas';
import {
  ConstraintsMap,
  CourseCard,
  SchedulesMap,
  SchoolSettings,
} from '../types/workerMessages';

export interface FeasibilityIssue {
  id: string;
  severity: 'critical' | 'warning';
  entityType: 'teacher' | 'class' | 'room' | 'general';
  entityName: string;
  title: string;
  detail: string;
  suggestion: string;
}

export interface TeacherGapSummary {
  teacher: string;
  totalHours: number;
  activeDays: number;
  freeDays: number;
  gaps: number;
  maxDailyHours: number;
  overloadDays: number;
}

export interface ScheduleQualityReport {
  overallScore: number; // 0..100
  gradeLabel: 'Mükemmel' | 'İyi' | 'Geliştirilebilir' | 'Kritik';
  placementRate: number; // 0..100
  placedHours: number;
  unplacedHours: number;
  totalHours: number;
  totalTeacherGaps: number;
  avgTeacherGaps: number;
  teachersWithFreeDay: number;
  totalActiveTeachers: number;
  dailyOverloadCount: number;
  classGapCount: number;
  heavySubjectLateCount: number;
  subScores: {
    placement: number; // 0..100
    teacherGaps: number; // 0..100
    loadBalance: number; // 0..100
    classCompactness: number; // 0..100
    pedagogicalOrder: number; // 0..100
  };
  teacherSummaries: TeacherGapSummary[];
}

const HEAVY_SUBJECT_KEYWORDS = [
  'matematik',
  'mat',
  'türkçe',
  'edebiyat',
  'fen',
  'fizik',
  'kimya',
  'biyoloji',
  'geometri',
];

function isHeavySubject(subject: string): boolean {
  const lower = (subject || '').toLocaleLowerCase('tr-TR');
  return HEAVY_SUBJECT_KEYWORDS.some((kw) => lower.includes(kw));
}

function parseCell(raw: string): {
  id: string;
  teachers: string[];
  classes: string[];
  rooms: string[];
  subject: string;
  span: number;
} | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const p = JSON.parse(raw);
    return {
      id: p.id || '',
      teachers: Array.isArray(p.teachers) ? p.teachers : p.teacher ? [p.teacher] : [],
      classes: Array.isArray(p.classes) ? p.classes : p.cls ? [p.cls] : [],
      rooms: Array.isArray(p.rooms) ? p.rooms : [],
      subject: p.subject || '',
      span: p.span || p.hours || 1,
    };
  } catch {
    return null;
  }
}

function getActiveDaysList(schoolSettings: SchoolSettings): { dIdx: number; periods: number; name: string }[] {
  const days = schoolSettings?.weekDays || [];
  const active: { dIdx: number; periods: number; name: string }[] = [];
  days.forEach((d, idx) => {
    if (d && d.active && (d.periods || 0) > 0) {
      active.push({ dIdx: idx, periods: d.periods, name: d.name });
    }
  });
  return active;
}

function computeOpenSlotsAndMaxContiguous(
  activeDays: { dIdx: number; periods: number }[],
  closedKeys: string[] = []
): { openCount: number; maxContiguous: number } {
  const closedSet = new Set(closedKeys);
  let openCount = 0;
  let maxContiguous = 0;

  for (const day of activeDays) {
    let run = 0;
    for (let p = 0; p < day.periods; p++) {
      if (closedSet.has(`${day.dIdx}-${p}`)) {
        run = 0;
      } else {
        openCount++;
        run++;
        if (run > maxContiguous) maxContiguous = run;
      }
    }
  }
  return { openCount, maxContiguous };
}

/**
 * Pre-Flight Feasibility Auditor:
 * Detects impossible workloads, blocked contiguous windows, and locked collisions
 * BEFORE launching the multi-core solver.
 */
export function runPreFlightFeasibilityAudit(params: {
  teachers: string[];
  classes: string[];
  rooms: string[];
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  constraints: ConstraintsMap;
  lockedCells: Record<string, boolean>;
  schoolSettings: SchoolSettings;
}): FeasibilityIssue[] {
  const {
    teachers,
    classes,
    rooms,
    schedules,
    classSchedules,
    unplacedCourses,
    constraints,
    lockedCells,
    schoolSettings,
  } = params;

  const issues: FeasibilityIssue[] = [];
  const activeDays = getActiveDaysList(schoolSettings);

  if (activeDays.length === 0) {
    issues.push({
      id: 'no_active_days',
      severity: 'critical',
      entityType: 'general',
      entityName: 'Genel Ayarlar',
      title: 'Aktif ders günü tanımlı değil',
      detail: 'Okul ayarlarında hiçbir gün aktif görünmüyor.',
      suggestion: 'Genel Ayarlar sekmesinden en az bir aktif gün ve ders saati belirleyin.',
    });
    return issues;
  }

  // Tally total required hours and max single block per teacher / class / room
  const teacherHours: Record<string, number> = {};
  const teacherMaxBlock: Record<string, number> = {};
  const classHours: Record<string, number> = {};
  const classMaxBlock: Record<string, number> = {};
  const roomHours: Record<string, number> = {};

  const recordLoad = (
    tList: string[],
    cList: string[],
    rList: string[],
    hours: number,
    blockSpan: number
  ) => {
    tList.forEach((t) => {
      teacherHours[t] = (teacherHours[t] || 0) + hours;
      teacherMaxBlock[t] = Math.max(teacherMaxBlock[t] || 0, blockSpan);
    });
    cList.forEach((c) => {
      classHours[c] = (classHours[c] || 0) + hours;
      classMaxBlock[c] = Math.max(classMaxBlock[c] || 0, blockSpan);
    });
    rList.forEach((r) => {
      roomHours[r] = (roomHours[r] || 0) + hours;
    });
  };

  // Placed hours from schedules (teacher perspective)
  const seenPlacedSlots = new Set<string>();
  Object.entries(schedules || {}).forEach(([teacher, grid]) => {
    if (!Array.isArray(grid)) return;
    activeDays.forEach(({ dIdx, periods }) => {
      const row = grid[dIdx];
      if (!Array.isArray(row)) return;
      for (let p = 0; p < periods; p++) {
        const val = row[p];
        if (!val) continue;
        const card = parseCell(val);
        if (!card) continue;
        const slotSig = `${card.id}_${dIdx}_${p}`;
        if (seenPlacedSlots.has(slotSig)) continue;
        seenPlacedSlots.add(slotSig);
        const tList = card.teachers.length > 0 ? card.teachers : [teacher];
        recordLoad(tList, card.classes, card.rooms, 1, card.span || 1);
      }
    });
  });

  // Unplaced courses in pool
  (unplacedCourses || []).forEach((c) => {
    const hrs = c.hours || c.span || 1;
    recordLoad(c.teachers || [], c.classes || [], c.rooms || [], hrs, hrs);
  });

  // 1. Teacher capacity & contiguous block checks
  teachers.forEach((teacher) => {
    const req = teacherHours[teacher] || 0;
    if (req === 0) return;
    const closed = constraints?.teachers?.[teacher] || [];
    const { openCount, maxContiguous } = computeOpenSlotsAndMaxContiguous(activeDays, closed);

    if (req > openCount) {
      issues.push({
        id: `t_cap_${teacher}`,
        severity: 'critical',
        entityType: 'teacher',
        entityName: teacher,
        title: `${teacher}: Ders yükü açık saatlerden fazla`,
        detail: `Toplam ${req} saat ders yükü var ancak kısıtlardan sonra yalnızca ${openCount} açık saat kalıyor.`,
        suggestion: `${teacher} için kapalı saatlerden en az ${req - openCount} saati açın veya ders yükünü azaltın.`,
      });
    } else if (openCount - req <= 1 && req >= 20) {
      issues.push({
        id: `t_tight_${teacher}`,
        severity: 'warning',
        entityType: 'teacher',
        entityName: teacher,
        title: `${teacher}: Çok sıkı program (${req}/${openCount} saat)`,
        detail: `Öğretmenin neredeyse hiç boşluk payı yok; dağıtım sırasında kilitlenmeye neden olabilir.`,
        suggestion: 'Mümkünse 2–3 kapalı saati esneterek dağıtıcıya manevra alanı tanıyın.',
      });
    }

    const maxBlk = teacherMaxBlock[teacher] || 1;
    if (maxBlk > maxContiguous) {
      issues.push({
        id: `t_blk_${teacher}`,
        severity: 'critical',
        entityType: 'teacher',
        entityName: teacher,
        title: `${teacher}: ${maxBlk} saatlik blok sığacak kesintisiz aralık yok`,
        detail: `Kısıtlardan sonra tek seferde en fazla ${maxContiguous} kesintisiz açık ders saati bulunuyor.`,
        suggestion: 'Öğretmenin kapalı saatlerini en az bir günde kesintisiz blok sığacak şekilde açın.',
      });
    }
  });

  // 2. Class capacity checks
  classes.forEach((cls) => {
    const req = classHours[cls] || 0;
    if (req === 0) return;
    const closed = constraints?.classes?.[cls] || [];
    const { openCount, maxContiguous } = computeOpenSlotsAndMaxContiguous(activeDays, closed);

    if (req > openCount) {
      issues.push({
        id: `c_cap_${cls}`,
        severity: 'critical',
        entityType: 'class',
        entityName: cls,
        title: `${cls} şubesi: Ders saati kapasiteyi aşıyor`,
        detail: `Toplam ${req} saat ders atanmış fakat şubenin haftalık açık kapasitesi ${openCount} saat.`,
        suggestion: `${cls} şubesinin ders yükünü veya kapalı saatlerini düzeltin.`,
      });
    }

    const maxBlk = classMaxBlock[cls] || 1;
    if (maxBlk > maxContiguous) {
      issues.push({
        id: `c_blk_${cls}`,
        severity: 'critical',
        entityType: 'class',
        entityName: cls,
        title: `${cls}: ${maxBlk} saatlik blok için uygun aralık yok`,
        detail: `Şubenin kesintisiz en uzun açık aralığı ${maxContiguous} saat.`,
        suggestion: 'Şube kapalılık saatlerini kontrol edin.',
      });
    }
  });

  // 3. Room capacity checks
  rooms.forEach((room) => {
    const req = roomHours[room] || 0;
    if (req === 0) return;
    const closed = constraints?.rooms?.[room] || [];
    const { openCount } = computeOpenSlotsAndMaxContiguous(activeDays, closed);
    if (req > openCount) {
      issues.push({
        id: `r_cap_${room}`,
        severity: 'critical',
        entityType: 'room',
        entityName: room,
        title: `${room} dersliği kapasite aşımı`,
        detail: `${req} saat kullanım isteniyor ancak açık saat sayısı ${openCount}.`,
        suggestion: 'Bazı dersleri alternatif dersliğe veya genel sınıfa yönlendirin.',
      });
    }
  });

  // 4. Locked-cell vs constraint conflict check
  Object.entries(lockedCells || {}).forEach(([key, isLocked]) => {
    if (!isLocked) return;
    const parts = key.split('-');
    if (parts.length < 3) return;
    const pIdx = parts[parts.length - 1];
    const dIdx = parts[parts.length - 2];
    const entity = parts.slice(0, parts.length - 2).join('-');
    const slotKey = `${dIdx}-${pIdx}`;
    if (constraints?.teachers?.[entity]?.includes(slotKey)) {
      issues.push({
        id: `lock_conf_${key}`,
        severity: 'critical',
        entityType: 'teacher',
        entityName: entity,
        title: `${entity}: Kilitli ders kapalı saate denk geliyor`,
        detail: `Gün ${Number(dIdx) + 1}, ${Number(pIdx) + 1}. ders hem kilitli hem de kapalı işaretlenmiş.`,
        suggestion: 'Kilidi kaldırın veya ilgili saat kısıtını açın.',
      });
    }
  });

  // 5. Class schedule internal consistency sanity check
  classes.forEach((cls) => {
    const grid = classSchedules?.[cls];
    if (!Array.isArray(grid)) return;
    let totalOnGrid = 0;
    activeDays.forEach(({ dIdx, periods }) => {
      for (let p = 0; p < periods; p++) {
        if (grid[dIdx]?.[p]) totalOnGrid++;
      }
    });
    const closed = constraints?.classes?.[cls] || [];
    const { openCount } = computeOpenSlotsAndMaxContiguous(activeDays, closed);
    if (totalOnGrid > openCount) {
      issues.push({
        id: `c_grid_over_${cls}`,
        severity: 'warning',
        entityType: 'class',
        entityName: cls,
        title: `${cls}: Yerleşik dersler kapalı saatlere taşıyor`,
        detail: `Yerleşik ${totalOnGrid} saat, açık ${openCount} saatten fazla.`,
        suggestion: 'Kapalı saat kısıtlarını gözden geçirin.',
      });
    }
  });

  // Critical issues first
  issues.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'critical' ? -1 : 1));
  return issues;
}

/**
 * Deterministic 0–100 Schedule Quality Scorecard:
 * Evaluates placement completeness, teacher gaps (pencere), daily load balance & free days,
 * class zero-gap compactness, and heavy-subject morning placement.
 */
export function computeScheduleQualityReport(params: {
  teachers: string[];
  classes: string[];
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  schoolSettings: SchoolSettings;
  softProfile?: SoftConstraintProfile;
}): ScheduleQualityReport {
  const {
    teachers,
    classes,
    schedules,
    classSchedules,
    unplacedCourses,
    schoolSettings,
    softProfile = DEFAULT_SOFT_CONSTRAINT_PROFILE,
  } = params;

  const activeDays = getActiveDaysList(schoolSettings);
  const totalActiveDaysCount = Math.max(1, activeDays.length);

  // 1. Placement hours
  let placedHours = 0;
  let heavyTotal = 0;
  let heavySubjectLateCount = 0;

  const teacherSummaries: TeacherGapSummary[] = [];
  let totalTeacherGaps = 0;
  let teachersWithFreeDay = 0;
  let totalActiveTeachers = 0;
  let dailyOverloadCount = 0;

  const teacherSet = new Set([...(teachers || []), ...Object.keys(schedules || {})]);

  teacherSet.forEach((teacher) => {
    const grid = schedules?.[teacher];
    let tTotalHours = 0;
    let tActiveDays = 0;
    let tGaps = 0;
    let tMaxDaily = 0;
    let tOverloadDays = 0;

    if (Array.isArray(grid)) {
      activeDays.forEach(({ dIdx, periods }) => {
        const row = grid[dIdx];
        if (!Array.isArray(row)) return;
        let first = -1;
        let last = -1;
        let dayCount = 0;

        for (let p = 0; p < periods; p++) {
          const val = row[p];
          if (val && val.trim() !== '') {
            if (first === -1) first = p;
            last = p;
            dayCount++;
            placedHours++;

            const card = parseCell(val);
            if (card && isHeavySubject(card.subject)) {
              heavyTotal++;
              // Consider last period (or last 2 periods when >= 8 periods/day) late
              const lateThreshold = periods >= 8 ? periods - 2 : periods - 1;
              if (p >= lateThreshold) {
                heavySubjectLateCount++;
              }
            }
          }
        }

        if (dayCount > 0) {
          tActiveDays++;
          tTotalHours += dayCount;
          if (dayCount > tMaxDaily) tMaxDaily = dayCount;
          if (dayCount > softProfile.maxDailyTeacherHours) {
            tOverloadDays++;
            dailyOverloadCount++;
          }
          const span = last - first + 1;
          const dayGaps = Math.max(0, span - dayCount);
          tGaps += dayGaps;
        }
      });
    }

    if (tTotalHours > 0) {
      totalActiveTeachers++;
      const freeDays = Math.max(0, totalActiveDaysCount - tActiveDays);
      if (freeDays > 0) teachersWithFreeDay++;
      totalTeacherGaps += tGaps;

      teacherSummaries.push({
        teacher,
        totalHours: tTotalHours,
        activeDays: tActiveDays,
        freeDays,
        gaps: tGaps,
        maxDailyHours: tMaxDaily,
        overloadDays: tOverloadDays,
      });
    }
  });

  // Sort leaderboard by worst gaps first, then overload days
  teacherSummaries.sort((a, b) => b.gaps - a.gaps || b.overloadDays - a.overloadDays || b.totalHours - a.totalHours);

  // Unplaced hours
  const unplacedHours = (unplacedCourses || []).reduce((acc, c) => acc + (c.hours || c.span || 1), 0);
  const totalHours = placedHours + unplacedHours;
  const placementRate = totalHours > 0 ? Math.round((placedHours / totalHours) * 1000) / 10 : 100;

  // 2. Class internal gaps (delik)
  let classGapCount = 0;
  let activeClassDays = 0;
  const classSet = new Set([...(classes || []), ...Object.keys(classSchedules || {})]);
  classSet.forEach((cls) => {
    const grid = classSchedules?.[cls];
    if (!Array.isArray(grid)) return;
    activeDays.forEach(({ dIdx, periods }) => {
      const row = grid[dIdx];
      if (!Array.isArray(row)) return;
      let first = -1;
      let last = -1;
      let dayCount = 0;
      for (let p = 0; p < periods; p++) {
        if (row[p] && row[p].trim() !== '') {
          if (first === -1) first = p;
          last = p;
          dayCount++;
        }
      }
      if (dayCount > 0) {
        activeClassDays++;
        const holes = Math.max(0, last - first + 1 - dayCount);
        classGapCount += holes;
      }
    });
  });

  const avgTeacherGaps =
    totalActiveTeachers > 0 ? Math.round((totalTeacherGaps / totalActiveTeachers) * 100) / 100 : 0;

  // 3. Deterministic 0..100 sub-scores
  const placementScore = Math.round(placementRate);
  // 0 avg gaps => 100, 1 gap/teacher => 84, 3 gaps/teacher => 52, >=6 => 4
  const teacherGapsScore = Math.max(0, Math.min(100, Math.round(100 - avgTeacherGaps * 16)));
  // Load balance combines daily overload & free day ratio
  const overloadPenalty =
    totalActiveTeachers > 0 ? (dailyOverloadCount / totalActiveTeachers) * 28 : 0;
  const freeDayBonus =
    totalActiveTeachers > 0 && softProfile.preferFreeDay
      ? Math.min(15, (teachersWithFreeDay / totalActiveTeachers) * 15)
      : 10;
  const loadBalanceScore = Math.max(
    0,
    Math.min(100, Math.round(88 + freeDayBonus - overloadPenalty))
  );
  // Class compactness: every hole inside a class day heavily reduces score
  const classCompactnessScore =
    activeClassDays > 0
      ? Math.max(0, Math.min(100, Math.round(100 - (classGapCount / Math.max(1, classSet.size)) * 22)))
      : 100;
  // Pedagogical order: ratio of heavy subjects kept out of last periods
  const pedagogicalOrderScore =
    heavyTotal > 0
      ? Math.max(0, Math.min(100, Math.round(100 - (heavySubjectLateCount / heavyTotal) * 120)))
      : 100;

  // Weighted composite overall score (0..100)
  const overallScore =
    totalHours === 0
      ? 0
      : Math.max(
          0,
          Math.min(
            100,
            Math.round(
              placementScore * 0.35 +
                teacherGapsScore * 0.25 +
                classCompactnessScore * 0.18 +
                loadBalanceScore * 0.12 +
                pedagogicalOrderScore * 0.1
            )
          )
        );

  const gradeLabel: ScheduleQualityReport['gradeLabel'] =
    overallScore >= 88
      ? 'Mükemmel'
      : overallScore >= 72
        ? 'İyi'
        : overallScore >= 52
          ? 'Geliştirilebilir'
          : 'Kritik';

  return {
    overallScore,
    gradeLabel,
    placementRate,
    placedHours,
    unplacedHours,
    totalHours,
    totalTeacherGaps,
    avgTeacherGaps,
    teachersWithFreeDay,
    totalActiveTeachers,
    dailyOverloadCount,
    classGapCount,
    heavySubjectLateCount,
    subScores: {
      placement: placementScore,
      teacherGaps: teacherGapsScore,
      loadBalance: loadBalanceScore,
      classCompactness: classCompactnessScore,
      pedagogicalOrder: pedagogicalOrderScore,
    },
    teacherSummaries,
  };
}
