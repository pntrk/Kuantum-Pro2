/**
 * Yüksek Verimli Kuantum Ders Dağıtım Motoru (quantumSolverEngine.ts)
 *
 * Özellikler:
 * 1. Mutlak Kilit Koruması: Kilitli bloklar tüm öğretmen/sınıf/derslik eksenlerinde sabitlenir;
 *    asla silinmez, üzerine yazılmaz ve havuza kopyalanmaz.
 * 2. Havuz Boşken Yeniden Dağıtım: Yalnızca açık (kilitsiz) kartları yeniden dağıtma veya
 *    mevcut açık programı kalite açısından iyileştirme desteği.
 * 3. Doğru Tabu Belleği + Aspirasyon: Çıkarılan kartın eski konumu (origD, origP) silmeden önce kaydedilir.
 * 4. Derinlik-2/3 Özyinelemeli Kempe / Tahliye Zinciri + Hedefli ALNS (Öğretmen-Gün / Sınıf-Gün yıkımı).
 * 5. O(1) Artımlı Kalite Optimizasyonu (Faz 2): Öğretmen boş pencereleri, günlük yük dengesi,
 *    boş gün koruması, sınıf içi deliksiz yerleşim ve aynı gün ders yayılımı çift sayım olmadan optimize edilir.
 * 6. Çok Çekirdekli Strateji Portföyü: Her çekirdek farklı bir arama profili ile paralel yarışır.
 */

import {
  CourseCard,
  ConstraintsMap,
  DistributionResult,
  SchedulesMap,
  SchoolSettings,
  SolverQualityMetrics,
} from '../types/workerMessages';
import { DifficultyHeatmapMatrix, CardHeatmap } from '../types/shadowAnalysisTypes';
import { isCardBlockLocked } from './cardLockUtils';

export interface SolverEngineInput {
  unplacedCourses: CourseCard[];
  schoolSettings: SchoolSettings;
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  roomSchedules: SchedulesMap;
  lockedCells?: Record<string, boolean>;
  constraints?: ConstraintsMap;
  workerIndex?: number;
  totalWorkers?: number;
  heuristicHeatmap?: DifficultyHeatmapMatrix | null;
  options?: {
    maxIterations?: number;
    temperature?: number;
    progressThrottleMs?: number;
    seedBonus?: number;
    redistributeUnlockedOnly?: boolean;
  };
}

export interface SolverEngineHooks {
  shouldStop?: () => boolean;
  onProgress?: (
    progress: number,
    phase: string,
    iter?: number,
    unplaced?: number,
    stats?: { temperature?: number; bestCost?: number },
    force?: boolean
  ) => void;
  yieldToEventLoop?: () => Promise<void>;
}

interface InternalSolverCard {
  id: string;
  originalId: string;
  rawMeta: Record<string, any>;
  teachers: string[];
  classes: string[];
  rooms: string[];
  subject: string;
  hours: number;
  d: number;
  p: number;
  isLocked: boolean;
  fromBoard: boolean;
  mappedId: number;
  mappedTeachers: number[];
  mappedClasses: number[];
  mappedRooms: number[];
  mappedSubject: number;
  failCount: number;
  heuristicWeight: number;
  validSlotsCount: number;
  isDeadEnd: boolean;
  difficultyLevel: string;
}

interface CoreStrategyProfile {
  name: string;
  seedingMode: 'mrv-compact' | 'gap-balanced' | 'stochastic' | 'deep-kempe';
  kempeMaxDepth: number;
  ruinStagnationLimit: number;
  saMultiplier: number;
  mrvJitter: number;
}

const STRATEGY_PORTFOLIO: CoreStrategyProfile[] = [
  {
    name: 'MRV-Sıkı',
    seedingMode: 'mrv-compact',
    kempeMaxDepth: 2,
    ruinStagnationLimit: 1800,
    saMultiplier: 1.0,
    mrvJitter: 0,
  },
  {
    name: 'Pencere-Dengeli',
    seedingMode: 'gap-balanced',
    kempeMaxDepth: 2,
    ruinStagnationLimit: 2200,
    saMultiplier: 1.35,
    mrvJitter: 25,
  },
  {
    name: 'Stokastik-Keşif',
    seedingMode: 'stochastic',
    kempeMaxDepth: 2,
    ruinStagnationLimit: 1400,
    saMultiplier: 1.1,
    mrvJitter: 140,
  },
  {
    name: 'Derin-Kempe',
    seedingMode: 'deep-kempe',
    kempeMaxDepth: 3,
    ruinStagnationLimit: 2400,
    saMultiplier: 1.25,
    mrvJitter: 45,
  },
];

// Deterministic fast PRNG (Mulberry32) so each core explores a distinct reproducible path
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const parseCellData = (valStr: any) => {
  if (!valStr || typeof valStr !== 'string') return null;
  try {
    const parsed = JSON.parse(valStr);
    return {
      ...parsed,
      id: parsed.id || 'id_' + Math.random().toString(36).substring(2, 9),
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : parsed.teacher ? [parsed.teacher] : [],
      classes: Array.isArray(parsed.classes) ? parsed.classes : parsed.cls ? [parsed.cls] : [],
      rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
      subject: parsed.subject || '',
      span: parsed.span || 1,
    };
  } catch {
    return null;
  }
};

// Precomputed gap & popcount lookup tables for 15-bit daily bitmasks (0..32767)
const MASK_SIZE = 1 << 15;
const MASK_BITS = new Uint8Array(MASK_SIZE);
const MASK_GAPS = new Uint8Array(MASK_SIZE);

(function initMaskTables() {
  for (let m = 1; m < MASK_SIZE; m++) {
    let first = -1;
    let last = -1;
    let bits = 0;
    let tmp = m;
    let bitIdx = 0;
    while (tmp > 0) {
      if ((tmp & 1) !== 0) {
        if (first === -1) first = bitIdx;
        last = bitIdx;
        bits++;
      }
      tmp >>>= 1;
      bitIdx++;
    }
    MASK_BITS[m] = bits;
    MASK_GAPS[m] = first === -1 ? 0 : Math.max(0, last - first + 1 - bits);
  }
})();

const isHeavySubjectName = (subj: string): boolean => {
  const s = (subj || '').toLowerCase();
  return (
    s.includes('matematik') ||
    s.includes('türkçe') ||
    s.includes('turkce') ||
    s.includes('edebiyat') ||
    s.includes('fen') ||
    s.includes('fizik') ||
    s.includes('kimya') ||
    s.includes('biyoloji')
  );
};

export async function solveQuantumTimetable(
  input: SolverEngineInput,
  hooks: SolverEngineHooks = {}
): Promise<DistributionResult> {
  const startTime = performance.now();
  const {
    unplacedCourses = [],
    schoolSettings,
    schedules = {},
    classSchedules = {},
    roomSchedules = {},
    lockedCells = {},
    constraints = { teachers: {}, classes: {}, subjects: {}, rooms: {} },
    workerIndex = 0,
    heuristicHeatmap,
    options = {},
  } = input;

  const isStopped = () => Boolean(hooks.shouldStop?.());
  const report = (
    progress: number,
    phase: string,
    iter?: number,
    unplaced?: number,
    stats?: { temperature?: number; bestCost?: number },
    force = false
  ) => {
    hooks.onProgress?.(progress, phase, iter, unplaced, stats, force);
  };
  const yieldLoop = async () => {
    if (hooks.yieldToEventLoop) {
      await hooks.yieldToEventLoop();
    }
  };

  if (!schoolSettings || !Array.isArray(schoolSettings.weekDays)) {
    throw new Error('Okul ayarları eksik veya geçersiz.');
  }

  const activeDays = schoolSettings.weekDays.filter((d) => d.active);
  if (activeDays.length === 0) {
    throw new Error('Aktif gün bulunamadı. Lütfen okul ayarlarını kontrol edin.');
  }

  const strategy = STRATEGY_PORTFOLIO[workerIndex % STRATEGY_PORTFOLIO.length];
  const seedBase =
    ((workerIndex + 1) * 2654435761) ^
    (((options.seedBonus || 0) + 1) * 1597334677) ^
    (unplacedCourses.length * 40503);
  const rand = createRng(seedBase || 1337);

  report(
    0,
    `Kuantum Motoru [${strategy.name}] Başlatılıyor...`,
    0,
    unplacedCourses.length,
    undefined,
    true
  );

  // Entity indexing
  const T_map: Record<string, number> = {};
  let T_count = 0;
  const T_rev: string[] = [];
  const C_map: Record<string, number> = {};
  let C_count = 0;
  const C_rev: string[] = [];
  const R_map: Record<string, number> = {};
  let R_count = 0;
  const R_rev: string[] = [];
  const S_map: Record<string, number> = {};
  let S_count = 0;

  const getT = (t: string) => {
    if (T_map[t] === undefined) {
      T_map[t] = T_count++;
      T_rev.push(t);
    }
    return T_map[t];
  };
  const getC = (c: string) => {
    if (C_map[c] === undefined) {
      C_map[c] = C_count++;
      C_rev.push(c);
    }
    return C_map[c];
  };
  const getR = (r: string) => {
    if (R_map[r] === undefined) {
      R_map[r] = R_count++;
      R_rev.push(r);
    }
    return R_map[r];
  };
  const getS = (s: string) => {
    if (!s) return -1;
    if (S_map[s] === undefined) S_map[s] = S_count++;
    return S_map[s];
  };

  // Collect unique board blocks across teacher, class, and room grids
  const boardCards = new Map<string, InternalSolverCard>();

  const scanScheduleForBoardCards = (targetScheduleMap?: SchedulesMap) => {
    if (!targetScheduleMap) return;
    Object.keys(targetScheduleMap).forEach((entityKey) => {
      const scheduleGrid = targetScheduleMap[entityKey];
      if (!Array.isArray(scheduleGrid)) return;

      for (let d = 0; d < 7; d++) {
        const dayRow = scheduleGrid[d];
        if (!Array.isArray(dayRow)) continue;

        for (let p = 0; p < 15; p++) {
          const val = dayRow[p];
          if (val && typeof val === 'string' && val.trim() !== '') {
            const cData = parseCellData(val);
            if (cData) {
              let hours = 0;
              while (p + hours < 15 && dayRow[p + hours] === val) {
                hours++;
              }
              if (hours === 0) hours = cData.span || 1;

              const uniqueBlockId = `${cData.id}_${d}_${p}`;
              if (!boardCards.has(uniqueBlockId)) {
                const locked = isCardBlockLocked(lockedCells, cData, d, p, hours, entityKey);
                boardCards.set(uniqueBlockId, {
                  id: uniqueBlockId,
                  originalId: String(cData.id),
                  rawMeta: { ...cData },
                  teachers: cData.teachers || [],
                  classes: cData.classes || [],
                  rooms: cData.rooms || [],
                  subject: cData.subject || '',
                  hours,
                  d,
                  p,
                  isLocked: locked,
                  fromBoard: true,
                  mappedId: -1,
                  mappedTeachers: [],
                  mappedClasses: [],
                  mappedRooms: [],
                  mappedSubject: -1,
                  failCount: 0,
                  heuristicWeight: 0,
                  validSlotsCount: 10,
                  isDeadEnd: false,
                  difficultyLevel: 'medium',
                });
              }
              if (hours > 1) p += hours - 1;
            }
          }
        }
      }
    });
  };

  scanScheduleForBoardCards(schedules);
  scanScheduleForBoardCards(classSchedules);
  scanScheduleForBoardCards(roomSchedules);

  const solverCards: InternalSolverCard[] = [];

  // Pool cards
  unplacedCourses.forEach((c, idx) => {
    const hours = Math.max(1, Number(c.hours || c.span || 1));
    const safeId = c.id ? String(c.id) : `pool_${idx}_${Math.floor(rand() * 1e6)}`;
    solverCards.push({
      id: `pool_${safeId}_${idx}`,
      originalId: safeId,
      rawMeta: { ...c },
      teachers: Array.isArray(c.teachers) ? [...c.teachers] : [],
      classes: Array.isArray(c.classes) ? [...c.classes] : [],
      rooms: Array.isArray(c.rooms) ? [...c.rooms] : [],
      subject: c.subject || '',
      hours,
      d: -1,
      p: -1,
      isLocked: false,
      fromBoard: false,
      mappedId: -1,
      mappedTeachers: [],
      mappedClasses: [],
      mappedRooms: [],
      mappedSubject: -1,
      failCount: 0,
      heuristicWeight: 0,
      validSlotsCount: 10,
      isDeadEnd: false,
      difficultyLevel: 'medium',
    });
  });

  // Board cards (locked remain pinned; unlocked can optionally be unplaced for fresh redistribution)
  boardCards.forEach((c) => {
    if (!c.isLocked && options.redistributeUnlockedOnly) {
      solverCards.push({ ...c, d: -1, p: -1 });
    } else {
      solverCards.push(c);
    }
  });

  const unlockedTotalCount = solverCards.filter((c) => !c.isLocked).length;
  if (unlockedTotalCount === 0) {
    throw new Error('Dağıtılacak veya optimize edilecek kilitsiz ders kartı bulunamadı.');
  }

  // Build heatmap lookup
  const heatmapCardsMap = new Map<string, CardHeatmap>();
  const heatmapBySignature = new Map<string, CardHeatmap>();
  if (heuristicHeatmap?.cards) {
    Object.values(heuristicHeatmap.cards).forEach((hc: CardHeatmap) => {
      if (hc.cardId) heatmapCardsMap.set(String(hc.cardId), hc);
      const sig = `${hc.subject || ''}|${[...(hc.teachers || [])].sort().join(',')}|${[...(hc.classes || [])].sort().join(',')}|${hc.hours || 1}`;
      heatmapBySignature.set(sig, hc);
    });
  }

  // Compile entity indices and heuristics
  const teacherTotalHours = new Int32Array(Math.max(1, solverCards.length * 2));
  const classTotalHours = new Int32Array(Math.max(1, solverCards.length * 2));

  solverCards.forEach((c, idx) => {
    c.mappedId = idx;
    c.mappedTeachers = c.teachers.map(getT);
    c.mappedClasses = c.classes.map(getC);
    c.mappedRooms = c.rooms.map(getR);
    c.mappedSubject = getS(c.subject);

    c.mappedTeachers.forEach((t) => {
      if (t < teacherTotalHours.length) teacherTotalHours[t] += c.hours;
    });
    c.mappedClasses.forEach((cl) => {
      if (cl < classTotalHours.length) classTotalHours[cl] += c.hours;
    });

    const sig = `${c.subject || ''}|${[...c.teachers].sort().join(',')}|${[...c.classes].sort().join(',')}|${c.hours || 1}`;
    const heatmapEntry =
      heatmapCardsMap.get(c.id) ||
      heatmapCardsMap.get(c.originalId) ||
      heatmapBySignature.get(sig);

    if (heatmapEntry) {
      c.heuristicWeight = Number(heatmapEntry.heuristicWeight) || 0;
      c.validSlotsCount = heatmapEntry.validSlotsCount ?? 10;
      c.isDeadEnd = !!heatmapEntry.isDeadEnd;
      c.difficultyLevel = heatmapEntry.difficultyLevel || 'medium';
    } else {
      c.heuristicWeight =
        c.hours * 260 +
        c.mappedTeachers.length * 140 +
        c.mappedClasses.length * 140 +
        c.mappedRooms.length * 110;
      c.validSlotsCount = 12;
      c.isDeadEnd = false;
      c.difficultyLevel = c.hours >= 3 ? 'high' : 'medium';
    }
  });

  // Add resource degree pressure to heuristic weight so heavily-loaded teachers/classes go first
  solverCards.forEach((c) => {
    let degreeLoad = 0;
    c.mappedTeachers.forEach((t) => {
      if (t < teacherTotalHours.length) degreeLoad += teacherTotalHours[t];
    });
    c.mappedClasses.forEach((cl) => {
      if (cl < classTotalHours.length) degreeLoad += classTotalHours[cl];
    });
    c.heuristicWeight += degreeLoad * 6;
  });

  // Bitmask grids
  const state_T = new Int32Array(Math.max(1, T_count) * 7);
  const state_C = new Int32Array(Math.max(1, C_count) * 7);
  const state_R = new Int32Array(Math.max(1, R_count) * 7);

  const constraint_T = new Int32Array(Math.max(1, T_count) * 7);
  const constraint_C = new Int32Array(Math.max(1, C_count) * 7);
  const constraint_R = new Int32Array(Math.max(1, R_count) * 7);

  const subjectConstraintsMask = new Map<number, Int32Array>();
  if (constraints?.subjects) {
    Object.keys(constraints.subjects).forEach((subName) => {
      const subId = getS(subName);
      if (subId !== -1) {
        const masks = new Int32Array(7);
        (constraints.subjects[subName] || []).forEach((dp) => {
          const [dStr, pStr] = dp.split('-');
          const d = Number(dStr);
          const p = Number(pStr);
          if (d >= 0 && d < 7 && p >= 0 && p < 15) masks[d] |= 1 << p;
        });
        subjectConstraintsMask.set(subId, masks);
      }
    });
  }

  (['teachers', 'classes', 'rooms'] as const).forEach((type) => {
    const obj = constraints?.[type] || {};
    Object.keys(obj).forEach((k) => {
      const id = type === 'teachers' ? T_map[k] : type === 'classes' ? C_map[k] : R_map[k];
      if (id !== undefined) {
        (obj[k] || []).forEach((dp) => {
          const [dStr, pStr] = dp.split('-');
          const d = Number(dStr);
          const p = Number(pStr);
          if (d >= 0 && d < 7 && p >= 0 && p < 15) {
            if (type === 'teachers') constraint_T[id * 7 + d] |= 1 << p;
            if (type === 'classes') constraint_C[id * 7 + d] |= 1 << p;
            if (type === 'rooms') constraint_R[id * 7 + d] |= 1 << p;
          }
        });
      }
    });
  });

  // Also enforce locked cells in constraint masks so unlocked cards can NEVER overlap locked slots
  const applyLockMask = (revList: string[], targetConstraints: Int32Array) => {
    revList.forEach((name, id) => {
      for (let d = 0; d < 7; d++) {
        for (let p = 0; p < 15; p++) {
          if (lockedCells[`${name}-${d}-${p}`] || lockedCells[`${name}_${d}_${p}`]) {
            targetConstraints[id * 7 + d] |= 1 << p;
          }
        }
      }
    });
  };
  applyLockMask(T_rev, constraint_T);
  applyLockMask(C_rev, constraint_C);
  applyLockMask(R_rev, constraint_R);

  const grid_T = Array.from({ length: Math.max(1, T_count) * 7 }, () => new Int32Array(15).fill(-1));
  const grid_C = Array.from({ length: Math.max(1, C_count) * 7 }, () => new Int32Array(15).fill(-1));
  const grid_R = Array.from({ length: Math.max(1, R_count) * 7 }, () => new Int32Array(15).fill(-1));

  // Complete card registry (both locked and movable!) vs movable-only registry
  const allCardsMap = new Map<number, InternalSolverCard>();
  const movableCards: InternalSolverCard[] = [];
  const movableMap = new Map<number, InternalSolverCard>();
  const lockedCards: InternalSolverCard[] = [];

  const unplacedList: number[] = [];
  const unplacedPos = new Map<number, number>();

  const addToUnplaced = (cardId: number) => {
    if (unplacedPos.has(cardId)) return;
    unplacedList.push(cardId);
    unplacedPos.set(cardId, unplacedList.length - 1);
  };

  const removeFromUnplaced = (cardId: number) => {
    const idx = unplacedPos.get(cardId);
    if (idx === undefined) return;
    const lastCardId = unplacedList[unplacedList.length - 1];
    unplacedList[idx] = lastCardId;
    unplacedPos.set(lastCardId, idx);
    unplacedList.pop();
    unplacedPos.delete(cardId);
  };

  // Pin locked cards first & mark ALL their entity bits in both state_* AND constraint_*
  solverCards.forEach((c) => {
    allCardsMap.set(c.mappedId, c);
    if (c.isLocked) {
      lockedCards.push(c);
      if (c.d >= 0 && c.p >= 0) {
        const mask = ((1 << c.hours) - 1) << c.p;
        c.mappedTeachers.forEach((t) => {
          state_T[t * 7 + c.d] |= mask;
          constraint_T[t * 7 + c.d] |= mask;
          for (let i = 0; i < c.hours; i++) grid_T[t * 7 + c.d][c.p + i] = c.mappedId;
        });
        c.mappedClasses.forEach((cl) => {
          state_C[cl * 7 + c.d] |= mask;
          constraint_C[cl * 7 + c.d] |= mask;
          for (let i = 0; i < c.hours; i++) grid_C[cl * 7 + c.d][c.p + i] = c.mappedId;
        });
        c.mappedRooms.forEach((r) => {
          state_R[r * 7 + c.d] |= mask;
          constraint_R[r * 7 + c.d] |= mask;
          for (let i = 0; i < c.hours; i++) grid_R[r * 7 + c.d][c.p + i] = c.mappedId;
        });
      }
    }
  });

  // Load unlocked cards (if a previously-placed unlocked card now conflicts with a locked card, unplace it cleanly)
  solverCards.forEach((c) => {
    if (c.isLocked) return;
    movableCards.push(c);
    movableMap.set(c.mappedId, c);
    if (c.d >= 0 && c.p >= 0) {
      const mask = ((1 << c.hours) - 1) << c.p;
      let canKeep = true;
      for (let i = 0; i < c.mappedTeachers.length; i++) {
        const t = c.mappedTeachers[i];
        if (((state_T[t * 7 + c.d] | constraint_T[t * 7 + c.d]) & mask) !== 0) canKeep = false;
      }
      for (let i = 0; i < c.mappedClasses.length; i++) {
        const cl = c.mappedClasses[i];
        if (((state_C[cl * 7 + c.d] | constraint_C[cl * 7 + c.d]) & mask) !== 0) canKeep = false;
      }
      for (let i = 0; i < c.mappedRooms.length; i++) {
        const r = c.mappedRooms[i];
        if (((state_R[r * 7 + c.d] | constraint_R[r * 7 + c.d]) & mask) !== 0) canKeep = false;
      }

      if (canKeep) {
        c.mappedTeachers.forEach((t) => {
          state_T[t * 7 + c.d] |= mask;
          for (let i = 0; i < c.hours; i++) grid_T[t * 7 + c.d][c.p + i] = c.mappedId;
        });
        c.mappedClasses.forEach((cl) => {
          state_C[cl * 7 + c.d] |= mask;
          for (let i = 0; i < c.hours; i++) grid_C[cl * 7 + c.d][c.p + i] = c.mappedId;
        });
        c.mappedRooms.forEach((r) => {
          state_R[r * 7 + c.d] |= mask;
          for (let i = 0; i < c.hours; i++) grid_R[r * 7 + c.d][c.p + i] = c.mappedId;
        });
      } else {
        c.d = -1;
        c.p = -1;
        addToUnplaced(c.mappedId);
      }
    } else {
      addToUnplaced(c.mappedId);
    }
  });

  const place = (c: InternalSolverCard, d: number, p: number) => {
    const mask = ((1 << c.hours) - 1) << p;
    for (let i = 0; i < c.mappedTeachers.length; i++) {
      const t = c.mappedTeachers[i];
      state_T[t * 7 + d] |= mask;
      const g = grid_T[t * 7 + d];
      for (let h = 0; h < c.hours; h++) g[p + h] = c.mappedId;
    }
    for (let i = 0; i < c.mappedClasses.length; i++) {
      const cl = c.mappedClasses[i];
      state_C[cl * 7 + d] |= mask;
      const g = grid_C[cl * 7 + d];
      for (let h = 0; h < c.hours; h++) g[p + h] = c.mappedId;
    }
    for (let i = 0; i < c.mappedRooms.length; i++) {
      const r = c.mappedRooms[i];
      state_R[r * 7 + d] |= mask;
      const g = grid_R[r * 7 + d];
      for (let h = 0; h < c.hours; h++) g[p + h] = c.mappedId;
    }
    c.d = d;
    c.p = p;
    removeFromUnplaced(c.mappedId);
  };

  const remove = (c: InternalSolverCard) => {
    if (c.d === -1 || c.isLocked) return;
    const d = c.d;
    const p = c.p;
    const mask = ((1 << c.hours) - 1) << p;
    for (let i = 0; i < c.mappedTeachers.length; i++) {
      const t = c.mappedTeachers[i];
      state_T[t * 7 + d] &= ~mask;
      const g = grid_T[t * 7 + d];
      for (let h = 0; h < c.hours; h++) g[p + h] = -1;
    }
    for (let i = 0; i < c.mappedClasses.length; i++) {
      const cl = c.mappedClasses[i];
      state_C[cl * 7 + d] &= ~mask;
      const g = grid_C[cl * 7 + d];
      for (let h = 0; h < c.hours; h++) g[p + h] = -1;
    }
    for (let i = 0; i < c.mappedRooms.length; i++) {
      const r = c.mappedRooms[i];
      state_R[r * 7 + d] &= ~mask;
      const g = grid_R[r * 7 + d];
      for (let h = 0; h < c.hours; h++) g[p + h] = -1;
    }
    c.d = -1;
    c.p = -1;
    addToUnplaced(c.mappedId);
  };

  const rules = (schoolSettings as any).distributionRules || { preventSameDay: true };
  const softProfile = (schoolSettings as any).softProfile || {};
  const activeDayIndices = activeDays.map((d) => d.id - 1);
  const dayPeriodsArr = new Int32Array(7);
  for (let d = 0; d < 7; d++) {
    dayPeriodsArr[d] = schoolSettings.weekDays?.[d]?.periods || 8;
  }

  /**
   * Returns null if hard-blocked (manual constraint, subject constraint, or locked card overlap).
   * Otherwise returns array of movable conflicting card mappedIds.
   */
  const getConflicts = (
    c: InternalSolverCard,
    d: number,
    p: number,
    forceHardOnly = false
  ): number[] | null => {
    const mask = ((1 << c.hours) - 1) << p;
    const subMasks = subjectConstraintsMask.get(c.mappedSubject);
    if (subMasks && (subMasks[d] & mask) !== 0) return null;

    for (let i = 0; i < c.mappedTeachers.length; i++) {
      if ((constraint_T[c.mappedTeachers[i] * 7 + d] & mask) !== 0) return null;
    }
    for (let i = 0; i < c.mappedClasses.length; i++) {
      if ((constraint_C[c.mappedClasses[i] * 7 + d] & mask) !== 0) return null;
    }
    for (let i = 0; i < c.mappedRooms.length; i++) {
      if ((constraint_R[c.mappedRooms[i] * 7 + d] & mask) !== 0) return null;
    }

    const conflicts: number[] = [];

    // Hard overlap conflicts across teachers, classes, rooms
    for (let i = 0; i < c.mappedTeachers.length; i++) {
      const t = c.mappedTeachers[i];
      if ((state_T[t * 7 + d] & mask) !== 0) {
        const g = grid_T[t * 7 + d];
        for (let hr = 0; hr < c.hours; hr++) {
          const id = g[p + hr];
          if (id !== -1 && id !== c.mappedId) {
            if (!movableMap.has(id)) return null; // Locked card cannot be displaced!
            if (!conflicts.includes(id)) conflicts.push(id);
          }
        }
      }
    }
    for (let i = 0; i < c.mappedClasses.length; i++) {
      const cl = c.mappedClasses[i];
      if ((state_C[cl * 7 + d] & mask) !== 0) {
        const g = grid_C[cl * 7 + d];
        for (let hr = 0; hr < c.hours; hr++) {
          const id = g[p + hr];
          if (id !== -1 && id !== c.mappedId) {
            if (!movableMap.has(id)) return null;
            if (!conflicts.includes(id)) conflicts.push(id);
          }
        }
      }
    }
    for (let i = 0; i < c.mappedRooms.length; i++) {
      const r = c.mappedRooms[i];
      if ((state_R[r * 7 + d] & mask) !== 0) {
        const g = grid_R[r * 7 + d];
        for (let hr = 0; hr < c.hours; hr++) {
          const id = g[p + hr];
          if (id !== -1 && id !== c.mappedId) {
            if (!movableMap.has(id)) return null;
            if (!conflicts.includes(id)) conflicts.push(id);
          }
        }
      }
    }

    // Soft same-day rule during early Phase 1 (auto-relaxes once card struggles)
    const evaluateSoft = !forceHardOnly && c.failCount <= 28;
    if (evaluateSoft && c.mappedSubject !== -1) {
      const maxP = dayPeriodsArr[d];
      for (let i = 0; i < c.mappedClasses.length; i++) {
        const cl = c.mappedClasses[i];
        const g = grid_C[cl * 7 + d];
        let sameDayMovable: number[] = [];
        let hasLockedSameSubject = false;
        let sameDayHours = c.hours;
        const seen = new Set<number>();

        for (let hr = 0; hr < maxP; hr++) {
          const id = g[hr];
          if (id !== -1 && id !== c.mappedId && !seen.has(id)) {
            seen.add(id);
            const ex = allCardsMap.get(id);
            if (ex && ex.mappedSubject === c.mappedSubject) {
              sameDayHours += ex.hours;
              if (ex.isLocked) hasLockedSameSubject = true;
              else sameDayMovable.push(id);
            }
          }
        }

        if (sameDayMovable.length > 0 || hasLockedSameSubject) {
          const violatesSameDay = Boolean(rules.preventSameDay || softProfile.preventSameDay);
          const violatesMaxHours = Boolean(rules.maxHoursActive && sameDayHours > rules.maxHours);
          if (violatesSameDay || violatesMaxHours) {
            if (hasLockedSameSubject) {
              // Locked card holds that subject on this day; skip during soft phase
              return null;
            }
            for (let si = 0; si < sameDayMovable.length; si++) {
              const sid = sameDayMovable[si];
              if (!conflicts.includes(sid)) conflicts.push(sid);
            }
          }
        }
      }
    }

    return conflicts;
  };

  // =========================================================================
  // O(1) ENTITY-LEVEL SOFT PENALTY EVALUATION (ZERO DOUBLE-COUNTING!)
  // =========================================================================
  const gapWeight =
    softProfile.minimizeTeacherGaps === false
      ? 0
      : (softProfile.gapPenaltyWeight ?? 75) / 100;
  const maxDailyTeacher = softProfile.maxDailyTeacherHours ?? 7;
  const freeDayWeight = softProfile.preferFreeDay ? (softProfile.freeDayBonusWeight ?? 50) / 100 : 0;
  const classGapWeight =
    softProfile.zeroClassGaps === false ? 0 : (softProfile.classGapPenaltyWeight ?? 85) / 100;
  const heavyMorningWeight = softProfile.heavySubjectsMorning
    ? (softProfile.heavySubjectWeight ?? 45) / 100
    : 0;
  const preventSameDayRule = Boolean(rules.preventSameDay || softProfile.preventSameDay);

  const evalTeacherPenalty = (t: number): { penalty: number; gaps: number } => {
    let penalty = 0;
    let totalGaps = 0;
    let activeDaysUsed = 0;
    let minActiveLoad = 99;
    let maxActiveLoad = 0;

    for (let di = 0; di < activeDayIndices.length; di++) {
      const d = activeDayIndices[di];
      const mask = state_T[t * 7 + d] & 0x7fff;
      if (mask === 0) continue;

      activeDaysUsed++;
      const bits = MASK_BITS[mask];
      const gaps = MASK_GAPS[mask];
      totalGaps += gaps;

      if (bits < minActiveLoad) minActiveLoad = bits;
      if (bits > maxActiveLoad) maxActiveLoad = bits;

      // Internal gaps (pencere) penalty — steepened slightly for multi-gap days
      if (gapWeight > 0 && gaps > 0) {
        penalty += Math.round((gaps * 48 + (gaps > 1 ? (gaps - 1) * 20 : 0)) * gapWeight);
      }

      // Daily overload penalty
      if (bits > maxDailyTeacher) {
        penalty += (bits - maxDailyTeacher) * 40;
      }

      // Isolated 1-hour day penalty (teachers hate coming to school for 1 single hour)
      if (bits === 1 && activeDaysUsed > 1) {
        penalty += 18;
      }
    }

    // Daily load balance (spread): penalize extreme imbalance like 7h vs 1h
    if (activeDaysUsed >= 2 && maxActiveLoad - minActiveLoad >= 4) {
      penalty += (maxActiveLoad - minActiveLoad - 3) * 14;
    }

    // Free day preference when teacher works all active days
    if (freeDayWeight > 0 && activeDayIndices.length >= 5 && activeDaysUsed >= activeDayIndices.length) {
      penalty += Math.round(28 * freeDayWeight);
    }

    return { penalty, gaps: totalGaps };
  };

  const evalClassPenalty = (
    cl: number
  ): { penalty: number; classGaps: number; sameDayViolations: number } => {
    let penalty = 0;
    let classGaps = 0;
    let sameDayViolations = 0;

    for (let di = 0; di < activeDayIndices.length; di++) {
      const d = activeDayIndices[di];
      const mask = state_C[cl * 7 + d] & 0x7fff;
      if (mask === 0) continue;

      const gaps = MASK_GAPS[mask];
      if (gaps > 0) {
        classGaps += gaps;
        if (classGapWeight > 0) {
          penalty += Math.round(gaps * 60 * classGapWeight);
        }
      }

      // Scan cards in class-day for same-day subject violations & heavy morning rule
      const maxP = dayPeriodsArr[d];
      const g = grid_C[cl * 7 + d];
      const seenCardIds = new Set<number>();
      const subjectCardsOnDay = new Map<number, InternalSolverCard[]>();

      for (let hr = 0; hr < maxP; hr++) {
        const cid = g[hr];
        if (cid !== -1 && !seenCardIds.has(cid)) {
          seenCardIds.add(cid);
          const card = allCardsMap.get(cid);
          if (!card) continue;

          if (heavyMorningWeight > 0 && isHeavySubjectName(card.subject)) {
            if (card.p + card.hours >= maxP) {
              penalty += Math.round(24 * heavyMorningWeight);
            }
          }

          if (card.mappedSubject !== -1) {
            let list = subjectCardsOnDay.get(card.mappedSubject);
            if (!list) {
              list = [];
              subjectCardsOnDay.set(card.mappedSubject, list);
            }
            list.push(card);
          }
        }
      }

      subjectCardsOnDay.forEach((cards) => {
        if (cards.length > 1) {
          if (preventSameDayRule) {
            sameDayViolations += cards.length - 1;
            penalty += 95 * (cards.length - 1);
          }
          if (rules.maxHoursActive) {
            let totalH = 0;
            for (let i = 0; i < cards.length; i++) totalH += cards[i].hours;
            if (totalH > rules.maxHours) {
              penalty += 55 * (totalH - rules.maxHours);
            }
          }
          if (rules.minGapActive || rules.maxGapActive) {
            cards.sort((a, b) => a.p - b.p);
            for (let i = 1; i < cards.length; i++) {
              const gap = cards[i].p - (cards[i - 1].p + cards[i - 1].hours);
              if (rules.minGapActive && gap < rules.minGap) {
                penalty += 30 * (rules.minGap - gap);
              }
              if (rules.maxGapActive && gap > rules.maxGap) {
                penalty += 30 * (gap - rules.maxGap);
              }
            }
          }
        }
      });
    }

    return { penalty, classGaps, sameDayViolations };
  };

  // Cached per-entity penalties for O(1) incremental delta calculation!
  const teacherPenaltyCache = new Int32Array(Math.max(1, T_count));
  const classPenaltyCache = new Int32Array(Math.max(1, C_count));

  const recomputeAllPenaltyCaches = (): {
    totalPenalty: number;
    teacherGaps: number;
    classGaps: number;
    sameDayViolations: number;
  } => {
    let totalPenalty = 0;
    let teacherGaps = 0;
    let classGaps = 0;
    let sameDayViolations = 0;

    for (let t = 0; t < T_count; t++) {
      const res = evalTeacherPenalty(t);
      teacherPenaltyCache[t] = res.penalty;
      totalPenalty += res.penalty;
      teacherGaps += res.gaps;
    }
    for (let cl = 0; cl < C_count; cl++) {
      const res = evalClassPenalty(cl);
      classPenaltyCache[cl] = res.penalty;
      totalPenalty += res.penalty;
      classGaps += res.classGaps;
      sameDayViolations += res.sameDayViolations;
    }
    return { totalPenalty, teacherGaps, classGaps, sameDayViolations };
  };

  // Evaluate local slot cost for Phase 0 greedy seeding (fast O(1) bitmask preview)
  const previewSlotSeedingCost = (c: InternalSolverCard, d: number, p: number): number => {
    const mask = ((1 << c.hours) - 1) << p;
    let score = 0;

    for (let i = 0; i < c.mappedTeachers.length; i++) {
      const t = c.mappedTeachers[i];
      const prevMask = state_T[t * 7 + d] & 0x7fff;
      const nextMask = (prevMask | mask) & 0x7fff;
      const gapDelta = MASK_GAPS[nextMask] - MASK_GAPS[prevMask];
      if (gapDelta > 0) score += gapDelta * 55;
      // Bonus for extending an existing contiguous block on the same day!
      if (prevMask !== 0 && gapDelta === 0) score -= 18;
      if (MASK_BITS[nextMask] > maxDailyTeacher) {
        score += (MASK_BITS[nextMask] - maxDailyTeacher) * 45;
      }
    }

    for (let i = 0; i < c.mappedClasses.length; i++) {
      const cl = c.mappedClasses[i];
      const prevMask = state_C[cl * 7 + d] & 0x7fff;
      const nextMask = (prevMask | mask) & 0x7fff;
      const gapDelta = MASK_GAPS[nextMask] - MASK_GAPS[prevMask];
      if (gapDelta > 0) score += gapDelta * 70;
      if (prevMask !== 0 && gapDelta === 0) score -= 12;
    }

    if (heavyMorningWeight > 0 && isHeavySubjectName(c.subject) && p + c.hours >= dayPeriodsArr[d]) {
      score += 24;
    }

    // Strategy-specific tie breaking
    if (strategy.seedingMode === 'mrv-compact') {
      score += p * 3;
    } else if (strategy.seedingMode === 'gap-balanced') {
      score += p * 2;
    } else {
      score += p + rand() * 8;
    }

    return score;
  };

  // Helper shuffle utilities using core's dedicated PRNG
  const shuffleArray = <T,>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };

  const shuffledDays = [...activeDayIndices];
  shuffleArray(shuffledDays);

  const getShuffledPeriodStarts = (len: number): number[] => {
    const arr = new Array<number>(len);
    for (let i = 0; i < len; i++) arr[i] = i;
    for (let i = len - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  };

  // Count currently free (zero-hard-conflict) slots for a card (fast bitmask check)
  const countLiveFreeSlots = (c: InternalSolverCard): number => {
    let free = 0;
    for (let di = 0; di < activeDayIndices.length; di++) {
      const d = activeDayIndices[di];
      const maxStart = dayPeriodsArr[d] - c.hours;
      if (maxStart < 0) continue;

      let blockedMask = subjectConstraintsMask.get(c.mappedSubject)?.[d] || 0;
      for (let i = 0; i < c.mappedTeachers.length; i++) {
        const idx = c.mappedTeachers[i] * 7 + d;
        blockedMask |= constraint_T[idx] | state_T[idx];
      }
      for (let i = 0; i < c.mappedClasses.length; i++) {
        const idx = c.mappedClasses[i] * 7 + d;
        blockedMask |= constraint_C[idx] | state_C[idx];
      }
      for (let i = 0; i < c.mappedRooms.length; i++) {
        const idx = c.mappedRooms[i] * 7 + d;
        blockedMask |= constraint_R[idx] | state_R[idx];
      }

      const baseMask = (1 << c.hours) - 1;
      for (let p = 0; p <= maxStart; p++) {
        if ((blockedMask & (baseMask << p)) === 0) free++;
      }
    }
    return free;
  };

  // Dynamic MRV + Degree + FailCount card selector
  const pickHardestCard = (): InternalSolverCard | null => {
    if (unplacedList.length === 0) return null;
    if (unplacedList.length === 1) return movableMap.get(unplacedList[0]) || null;

    let bestCard: InternalSolverCard | null = null;
    let maxScore = -Infinity;
    const sampleLiveMrv = unplacedList.length <= 24;

    for (let i = 0; i < unplacedList.length; i++) {
      const card = movableMap.get(unplacedList[i]);
      if (!card) continue;

      let score =
        card.heuristicWeight +
        card.hours * 160 +
        card.failCount * 95 +
        (card.isDeadEnd ? 650 : 0);

      if (sampleLiveMrv) {
        const liveFree = countLiveFreeSlots(card);
        if (liveFree === 0) score += 900;
        else score += Math.max(0, (16 - liveFree) * 35);
      } else if (card.validSlotsCount !== undefined) {
        score += Math.max(0, (20 - card.validSlotsCount) * 18);
      }

      if (strategy.mrvJitter > 0) {
        score += rand() * strategy.mrvJitter;
      }

      if (score > maxScore) {
        maxScore = score;
        bestCard = card;
      }
    }

    return bestCard || movableMap.get(unplacedList[0]) || null;
  };

  // Tabu list with FIXED key encoding (strictly non-negative d, p captured BEFORE remove!)
  const tabuQueue: number[] = [];
  const tabuSet = new Set<number>();
  const maxTabuSize = Math.max(36, Math.floor(movableCards.length * 0.9));

  const getTabuKey = (cId: number, d: number, p: number): number => {
    return ((cId & 0xfffff) << 8) | ((d & 0x7) << 4) | (p & 0xf);
  };

  const addTabu = (cId: number, d: number, p: number) => {
    if (d < 0 || p < 0) return;
    const tKey = getTabuKey(cId, d, p);
    if (tabuSet.has(tKey)) return;
    tabuQueue.push(tKey);
    tabuSet.add(tKey);
    if (tabuQueue.length > maxTabuSize) {
      const oldKey = tabuQueue.shift()!;
      tabuSet.delete(oldKey);
    }
  };

  // =========================================================================
  // RECURSIVE DEPTH-2/3 KEMPE / EJECTION CHAIN WITH ATOMIC ROLLBACK
  // =========================================================================
  const visitedInChain = new Set<number>();

  const tryRecursiveEjectionChain = (
    c: InternalSolverCard,
    depthRemaining: number,
    forceHardOnly: boolean
  ): boolean => {
    shuffleArray(shuffledDays);

    // Pass 1: Direct zero-conflict placement (fastest win!)
    let bestZeroD = -1;
    let bestZeroP = -1;
    let bestZeroScore = Infinity;

    for (let di = 0; di < shuffledDays.length; di++) {
      const d = shuffledDays[di];
      const maxStart = dayPeriodsArr[d] - c.hours;
      if (maxStart < 0) continue;

      for (let p = 0; p <= maxStart; p++) {
        const conf = getConflicts(c, d, p, forceHardOnly);
        if (conf !== null && conf.length === 0) {
          const sc = previewSlotSeedingCost(c, d, p);
          if (sc < bestZeroScore) {
            bestZeroScore = sc;
            bestZeroD = d;
            bestZeroP = p;
          }
        }
      }
    }

    if (bestZeroD !== -1) {
      place(c, bestZeroD, bestZeroP);
      return true;
    }

    if (depthRemaining <= 0) return false;

    // Pass 2: Eject 1 (or 2 at root depth) movable cards and recursively relocate them
    const maxConflictsAllowed = depthRemaining >= 2 ? 2 : 1;
    let attempts = 0;
    const maxAttempts = depthRemaining >= 2 ? 18 : 10;

    for (let di = 0; di < shuffledDays.length && attempts < maxAttempts; di++) {
      const d = shuffledDays[di];
      const maxStart = dayPeriodsArr[d] - c.hours;
      if (maxStart < 0) continue;

      const starts = getShuffledPeriodStarts(maxStart + 1);
      for (let pi = 0; pi <= maxStart && attempts < maxAttempts; pi++) {
        const p = starts[pi];
        if (depthRemaining === strategy.kempeMaxDepth && tabuSet.has(getTabuKey(c.mappedId, d, p))) {
          continue;
        }

        const conflicts = getConflicts(c, d, p, forceHardOnly);
        if (conflicts === null || conflicts.length === 0 || conflicts.length > maxConflictsAllowed) {
          continue;
        }

        const confCards: InternalSolverCard[] = [];
        let validChain = true;
        for (let ci = 0; ci < conflicts.length; ci++) {
          const cc = movableMap.get(conflicts[ci]);
          if (!cc || cc.isLocked || visitedInChain.has(cc.mappedId)) {
            validChain = false;
            break;
          }
          confCards.push(cc);
        }
        if (!validChain) continue;

        attempts++;

        // Snapshot positions for rollback
        const saved = confCards.map((cc) => ({ card: cc, origD: cc.d, origP: cc.p }));
        visitedInChain.add(c.mappedId);
        confCards.forEach((cc) => {
          visitedInChain.add(cc.mappedId);
          remove(cc);
        });
        place(c, d, p);

        const relocated: InternalSolverCard[] = [];
        let allOk = true;
        for (let ci = 0; ci < confCards.length; ci++) {
          const ejected = confCards[ci];
          if (tryRecursiveEjectionChain(ejected, depthRemaining - 1, forceHardOnly)) {
            relocated.push(ejected);
          } else {
            allOk = false;
            break;
          }
        }

        if (allOk) {
          return true;
        }

        // Atomic rollback
        for (let ri = relocated.length - 1; ri >= 0; ri--) {
          remove(relocated[ri]);
        }
        remove(c);
        for (let si = 0; si < saved.length; si++) {
          if (saved[si].origD !== -1) {
            place(saved[si].card, saved[si].origD, saved[si].origP);
          }
        }
        confCards.forEach((cc) => visitedInChain.delete(cc.mappedId));
        visitedInChain.delete(c.mappedId);
      }
    }

    return false;
  };

  // =========================================================================
  // BEST STATE SNAPSHOT (MOVABLE CARDS ONLY — LOCKED CARDS ARE INVARIANT)
  // =========================================================================
  let bestState: Array<{ id: string; d: number; p: number }> = movableCards.map((c) => ({
    id: c.id,
    d: c.d,
    p: c.p,
  }));
  let minUnplacedCount = unplacedList.length;

  const saveBestState = () => {
    bestState = movableCards.map((c) => ({ id: c.id, d: c.d, p: c.p }));
  };

  // =========================================================================
  // PHASE 0: STRATEGY-AWARE PREDICTIVE GREEDY SEEDING
  // =========================================================================
  if (unplacedList.length > 0) {
    const unplacedToSeed = [...unplacedList];
    unplacedToSeed.sort((aId, bId) => {
      const a = movableMap.get(aId)!;
      const b = movableMap.get(bId)!;
      const jitterA = strategy.mrvJitter > 0 ? rand() * strategy.mrvJitter : 0;
      const jitterB = strategy.mrvJitter > 0 ? rand() * strategy.mrvJitter : 0;
      const wA = a.heuristicWeight + (a.isDeadEnd ? 650 : 0) + a.hours * 170 + jitterA;
      const wB = b.heuristicWeight + (b.isDeadEnd ? 650 : 0) + b.hours * 170 + jitterB;
      return wB - wA;
    });

    let seededCount = 0;
    for (let si = 0; si < unplacedToSeed.length; si++) {
      if (isStopped()) break;
      const c = movableMap.get(unplacedToSeed[si]);
      if (!c || c.d !== -1) continue;

      let bestD = -1;
      let bestP = -1;
      let bestScore = Infinity;

      for (let di = 0; di < shuffledDays.length; di++) {
        const d = shuffledDays[di];
        const maxStart = dayPeriodsArr[d] - c.hours;
        if (maxStart < 0) continue;

        for (let p = 0; p <= maxStart; p++) {
          const conf = getConflicts(c, d, p, false);
          if (conf !== null && conf.length === 0) {
            const sc = previewSlotSeedingCost(c, d, p);
            if (sc < bestScore) {
              bestScore = sc;
              bestD = d;
              bestP = p;
            }
          }
        }
      }

      if (bestD !== -1) {
        place(c, bestD, bestP);
        seededCount++;
      }
    }

    if (unplacedList.length < minUnplacedCount) {
      minUnplacedCount = unplacedList.length;
      saveBestState();
    }

    if (seededCount > 0) {
      const pct = Math.min(
        92,
        Math.floor(((movableCards.length - unplacedList.length) / Math.max(1, movableCards.length)) * 100)
      );
      report(
        pct,
        `[${strategy.name}] Hızlı Tohumlama: ${seededCount} kart yerleşti (Kalan: ${unplacedList.length})`,
        0,
        unplacedList.length,
        undefined,
        true
      );
    }
  }

  // =========================================================================
  // PHASE 1: DEEP KEMPE + FIXED TABU MIN-CONFLICT + TARGETED ALNS
  // =========================================================================
  let iter = 0;
  let lastImprovement = 0;
  let ruinStreak = 0;
  let T = 300.0;
  const maxIterations = options.maxIterations || 80000;

  while (unplacedList.length > 0 && iter < maxIterations) {
    if (isStopped()) break;
    iter++;

    if (iter % 1000 === 0) {
      T = Math.max(0.1, T * 0.996);
    }

    if (iter % 600 === 0) {
      const pct = Math.min(
        96,
        Math.floor(((movableCards.length - unplacedList.length) / Math.max(1, movableCards.length)) * 100)
      );
      report(
        pct,
        `[${strategy.name}] Derin Arama (${iter} iter) · Kalan: ${unplacedList.length}`,
        iter,
        unplacedList.length,
        { temperature: T }
      );
      await yieldLoop();
    }

    const c = pickHardestCard();
    if (!c) continue;

    visitedInChain.clear();
    const forceHard = c.failCount > 24;
    const chainSuccess = tryRecursiveEjectionChain(c, strategy.kempeMaxDepth, forceHard);

    if (chainSuccess) {
      if (unplacedList.length < minUnplacedCount) {
        minUnplacedCount = unplacedList.length;
        saveBestState();
        lastImprovement = iter;
        ruinStreak = 0;
      }
    } else {
      // Min-Conflict with FIXED Tabu + Aspiration Criterion
      shuffleArray(shuffledDays);
      let chosenD = -1;
      let chosenP = -1;
      let chosenConflicts: number[] | null = null;
      let minConflictScore = Infinity;

      for (let di = 0; di < shuffledDays.length; di++) {
        const d = shuffledDays[di];
        const maxStart = dayPeriodsArr[d] - c.hours;
        if (maxStart < 0) continue;

        const starts = getShuffledPeriodStarts(maxStart + 1);
        for (let pi = 0; pi <= maxStart; pi++) {
          const p = starts[pi];
          const conflicts = getConflicts(c, d, p, forceHard);
          if (conflicts === null) continue;

          const isTabu = tabuSet.has(getTabuKey(c.mappedId, d, p));
          // Aspiration criterion: allow tabu move if 0 conflicts!
          if (isTabu && conflicts.length > 0) continue;

          let score = 0;
          for (let ci = 0; ci < conflicts.length; ci++) {
            const cc = movableMap.get(conflicts[ci]);
            score += cc ? cc.hours * 12 + cc.failCount * 3 : 50;
          }
          score += previewSlotSeedingCost(c, d, p) * 0.08;

          if (score < minConflictScore) {
            minConflictScore = score;
            chosenD = d;
            chosenP = p;
            chosenConflicts = conflicts;
          }
        }
      }

      if (chosenD !== -1 && chosenConflicts !== null) {
        for (let ci = 0; ci < chosenConflicts.length; ci++) {
          const confCard = movableMap.get(chosenConflicts[ci]);
          if (confCard && !confCard.isLocked) {
            // CRITICAL FIX: capture origD / origP BEFORE calling remove(confCard)!
            const ejectedOrigD = confCard.d;
            const ejectedOrigP = confCard.p;
            confCard.failCount++;
            remove(confCard);
            addTabu(confCard.mappedId, ejectedOrigD, ejectedOrigP);
          }
        }

        place(c, chosenD, chosenP);

        if (unplacedList.length < minUnplacedCount) {
          minUnplacedCount = unplacedList.length;
          saveBestState();
          lastImprovement = iter;
          ruinStreak = 0;
        }
      } else {
        c.failCount++;
      }
    }

    // Targeted ALNS (Adaptive Large Neighborhood Search) on stagnation
    if (iter - lastImprovement > strategy.ruinStagnationLimit) {
      ruinStreak++;
      lastImprovement = iter;

      const placedUnlocked = movableCards.filter((cc) => cc.d !== -1 && !cc.isLocked);
      if (placedUnlocked.length > 0) {
        const unplacedCardsArr = unplacedList
          .map((id) => movableMap.get(id))
          .filter((x): x is InternalSolverCard => Boolean(x));

        const stuckTeachers = new Set<number>();
        const stuckClasses = new Set<number>();
        unplacedCardsArr.forEach((uc) => {
          uc.mappedTeachers.forEach((t) => stuckTeachers.add(t));
          uc.mappedClasses.forEach((cl) => stuckClasses.add(cl));
        });

        const ruinMode = ruinStreak % 3; // 0: correlated neighborhood, 1: teacher-day block, 2: class-day block
        const toRuin = new Set<InternalSolverCard>();

        if (ruinMode === 1 && stuckTeachers.size > 0) {
          // Pick a random stuck teacher & ruin 1-2 of their days
          const tArr = Array.from(stuckTeachers);
          const targetT = tArr[Math.floor(rand() * tArr.length)];
          const targetDay = activeDayIndices[Math.floor(rand() * activeDayIndices.length)];
          placedUnlocked.forEach((pc) => {
            if (pc.d === targetDay && pc.mappedTeachers.includes(targetT)) toRuin.add(pc);
          });
        } else if (ruinMode === 2 && stuckClasses.size > 0) {
          const cArr = Array.from(stuckClasses);
          const targetC = cArr[Math.floor(rand() * cArr.length)];
          const targetDay = activeDayIndices[Math.floor(rand() * activeDayIndices.length)];
          placedUnlocked.forEach((pc) => {
            if (pc.d === targetDay && pc.mappedClasses.includes(targetC)) toRuin.add(pc);
          });
        }

        // Fill up to targeted micro-ruin fraction (6% - 13%)
        const microFraction = 0.06 + 0.014 * (ruinStreak % 6);
        const targetRuinCount = Math.min(
          placedUnlocked.length,
          Math.max(2, Math.floor(placedUnlocked.length * microFraction))
        );

        if (toRuin.size < targetRuinCount) {
          const ranked = [...placedUnlocked].sort((a, b) => {
            let sA = a.failCount * 2;
            let sB = b.failCount * 2;
            a.mappedTeachers.forEach((t) => {
              if (stuckTeachers.has(t)) sA += 14;
            });
            a.mappedClasses.forEach((cl) => {
              if (stuckClasses.has(cl)) sA += 14;
            });
            b.mappedTeachers.forEach((t) => {
              if (stuckTeachers.has(t)) sB += 14;
            });
            b.mappedClasses.forEach((cl) => {
              if (stuckClasses.has(cl)) sB += 14;
            });
            return sB - sA;
          });

          const focusedLimit = Math.ceil(targetRuinCount * 0.75);
          for (let i = 0; i < ranked.length && toRuin.size < focusedLimit; i++) {
            toRuin.add(ranked[i]);
          }
          const rest = ranked.slice(focusedLimit);
          shuffleArray(rest);
          for (let i = 0; i < rest.length && toRuin.size < targetRuinCount; i++) {
            toRuin.add(rest[i]);
          }
        }

        toRuin.forEach((cc) => {
          remove(cc);
          cc.failCount = Math.max(0, cc.failCount - 3);
        });

        // Immediately try placing previously stuck cards first in the freshly opened space
        for (let ui = 0; ui < unplacedCardsArr.length; ui++) {
          const uc = unplacedCardsArr[ui];
          if (uc.d === -1) {
            visitedInChain.clear();
            tryRecursiveEjectionChain(uc, 1, true);
          }
        }
      }

      tabuQueue.length = 0;
      tabuSet.clear();
    }
  }

  // Restore Phase 1 best placement if current state has more unplaced cards
  if (unplacedList.length > minUnplacedCount) {
    movableCards.forEach((c) => {
      if (c.d !== -1) remove(c);
    });
    const bestMap = new Map(bestState.map((s) => [s.id, s]));
    movableCards.forEach((c) => {
      const s = bestMap.get(c.id);
      if (s && s.d !== -1) {
        const hc = getConflicts(c, s.d, s.p, true);
        if (hc !== null && hc.length === 0) {
          place(c, s.d, s.p);
        }
      }
    });
  }

  // =========================================================================
  // PHASE 2: O(1) INCREMENTAL DELTA QUALITY OPTIMIZATION (SA + GAP CLOSER)
  // Optimizes teacher gaps, daily spread balance, class holes, same-day rules
  // while strictly preserving 100% hard feasibility and all locked cards!
  // =========================================================================
  let metrics = recomputeAllPenaltyCaches();
  let currentSoftPenalty = metrics.totalPenalty;
  let bestRepairPenalty = currentSoftPenalty;
  let bestRepairState = movableCards.map((c) => ({ id: c.id, d: c.d, p: c.p }));

  const placedMovable = movableCards.filter((c) => c.d !== -1 && !c.isLocked);

  if (currentSoftPenalty > 0 && !isStopped() && placedMovable.length >= 2) {
    report(
      97,
      `[${strategy.name}] Faz 2: Öğretmen Pencere & Gün Dengesi Optimizasyonu (Ceza: ${currentSoftPenalty})`,
      iter,
      unplacedList.length,
      { bestCost: currentSoftPenalty },
      true
    );

    const baseRepairIter = Math.min(18000, Math.max(3000, placedMovable.length * 140));
    const maxRepairIter = Math.round(baseRepairIter * strategy.saMultiplier);
    let repairIter = 0;
    let T_sa = 45.0;
    const coolingRate = Math.pow(0.08 / 45.0, 1 / Math.max(1, maxRepairIter));

    // Scratch sets for O(1) affected entity delta calculation
    const affectedT = new Set<number>();
    const affectedC = new Set<number>();

    const evaluateDeltaAndCommit = (
      touchedCards: InternalSolverCard[],
      applyMove: () => void,
      revertMove: () => void
    ) => {
      affectedT.clear();
      affectedC.clear();
      for (let i = 0; i < touchedCards.length; i++) {
        const tc = touchedCards[i];
        for (let ti = 0; ti < tc.mappedTeachers.length; ti++) affectedT.add(tc.mappedTeachers[ti]);
        for (let ci = 0; ci < tc.mappedClasses.length; ci++) affectedC.add(tc.mappedClasses[ci]);
      }

      let beforeLocal = 0;
      affectedT.forEach((t) => {
        beforeLocal += teacherPenaltyCache[t];
      });
      affectedC.forEach((cl) => {
        beforeLocal += classPenaltyCache[cl];
      });

      applyMove();

      let afterLocal = 0;
      const newTValues: Array<[number, number]> = [];
      const newCValues: Array<[number, number]> = [];

      affectedT.forEach((t) => {
        const pVal = evalTeacherPenalty(t).penalty;
        afterLocal += pVal;
        newTValues.push([t, pVal]);
      });
      affectedC.forEach((cl) => {
        const pVal = evalClassPenalty(cl).penalty;
        afterLocal += pVal;
        newCValues.push([cl, pVal]);
      });

      const delta = afterLocal - beforeLocal;
      if (delta <= 0 || (T_sa > 0.12 && rand() < Math.exp(-delta / T_sa))) {
        currentSoftPenalty += delta;
        for (let i = 0; i < newTValues.length; i++) {
          teacherPenaltyCache[newTValues[i][0]] = newTValues[i][1];
        }
        for (let i = 0; i < newCValues.length; i++) {
          classPenaltyCache[newCValues[i][0]] = newCValues[i][1];
        }
        if (currentSoftPenalty < bestRepairPenalty) {
          bestRepairPenalty = currentSoftPenalty;
          bestRepairState = movableCards.map((c) => ({ id: c.id, d: c.d, p: c.p }));
        }
      } else {
        revertMove();
      }
    };

    // Index placed movable cards by hours for fast O(1) swap partner selection
    const cardsByHours = new Map<number, InternalSolverCard[]>();
    placedMovable.forEach((c) => {
      let arr = cardsByHours.get(c.hours);
      if (!arr) {
        arr = [];
        cardsByHours.set(c.hours, arr);
      }
      arr.push(c);
    });

    while (repairIter < maxRepairIter && bestRepairPenalty > 0 && !isStopped()) {
      repairIter++;
      T_sa *= coolingRate;

      if (repairIter % 1200 === 0) {
        report(
          98,
          `[${strategy.name}] Kalite İyileştirme (${repairIter}/${maxRepairIter}) · Ceza: ${bestRepairPenalty}`,
          iter + repairIter,
          unplacedList.length,
          { temperature: T_sa, bestCost: bestRepairPenalty }
        );
        await yieldLoop();
      }

      // Pick a card — bias 75% toward cards whose teacher or class currently has >0 penalty!
      let cardA = placedMovable[Math.floor(rand() * placedMovable.length)];
      if (rand() < 0.75) {
        for (let tries = 0; tries < 5; tries++) {
          const cand = placedMovable[Math.floor(rand() * placedMovable.length)];
          let hasPenalty = false;
          for (let ti = 0; ti < cand.mappedTeachers.length; ti++) {
            if (teacherPenaltyCache[cand.mappedTeachers[ti]] > 0) {
              hasPenalty = true;
              break;
            }
          }
          if (!hasPenalty) {
            for (let ci = 0; ci < cand.mappedClasses.length; ci++) {
              if (classPenaltyCache[cand.mappedClasses[ci]] > 0) {
                hasPenalty = true;
                break;
              }
            }
          }
          if (hasPenalty) {
            cardA = cand;
            break;
          }
        }
      }

      const origD_A = cardA.d;
      const origP_A = cardA.p;
      if (origD_A === -1) continue;

      const moveRoll = rand();

      // Move Type 1 (55%): Relocate cardA to a valid zero-hard-conflict slot
      if (moveRoll < 0.55) {
        const targetD = activeDayIndices[Math.floor(rand() * activeDayIndices.length)];
        const maxStart = dayPeriodsArr[targetD] - cardA.hours;
        if (maxStart < 0) continue;

        const targetP = Math.floor(rand() * (maxStart + 1));
        if (targetD === origD_A && targetP === origP_A) continue;

        remove(cardA);
        const hc = getConflicts(cardA, targetD, targetP, true);
        if (hc !== null && hc.length === 0) {
          place(cardA, origD_A, origP_A); // restore briefly so evaluateDelta captures exact before-state
          evaluateDeltaAndCommit(
            [cardA],
            () => {
              remove(cardA);
              place(cardA, targetD, targetP);
            },
            () => {
              remove(cardA);
              place(cardA, origD_A, origP_A);
            }
          );
        } else {
          place(cardA, origD_A, origP_A);
        }
      }
      // Move Type 2 (45%): Pairwise 2-Card Swap (same hour length, prefers shared teacher/class 50% of time)
      else {
        const sameHourPool = cardsByHours.get(cardA.hours);
        if (!sameHourPool || sameHourPool.length < 2) continue;

        let cardB = sameHourPool[Math.floor(rand() * sameHourPool.length)];
        if (cardB.mappedId === cardA.mappedId) continue;

        const origD_B = cardB.d;
        const origP_B = cardB.p;
        if (origD_B === -1 || (origD_A === origD_B && origP_A === origP_B)) continue;

        remove(cardA);
        remove(cardB);
        const hcA = getConflicts(cardA, origD_B, origP_B, true);
        const hcB =
          hcA !== null && hcA.length === 0 ? getConflicts(cardB, origD_A, origP_A, true) : null;

        if (hcA !== null && hcA.length === 0 && hcB !== null && hcB.length === 0) {
          place(cardA, origD_A, origP_A);
          place(cardB, origD_B, origP_B);
          evaluateDeltaAndCommit(
            [cardA, cardB],
            () => {
              remove(cardA);
              remove(cardB);
              place(cardA, origD_B, origP_B);
              place(cardB, origD_A, origP_A);
            },
            () => {
              remove(cardA);
              remove(cardB);
              place(cardA, origD_A, origP_A);
              place(cardB, origD_B, origP_B);
            }
          );
        } else {
          place(cardA, origD_A, origP_A);
          place(cardB, origD_B, origP_B);
        }
      }
    }

    // Apply best Phase 2 repaired configuration
    if (bestRepairPenalty < currentSoftPenalty) {
      movableCards.forEach((c) => {
        if (c.d !== -1) remove(c);
      });
      const repairMap = new Map(bestRepairState.map((s) => [s.id, s]));
      movableCards.forEach((c) => {
        const s = repairMap.get(c.id);
        if (s && s.d !== -1) {
          const hc = getConflicts(c, s.d, s.p, true);
          if (hc !== null && hc.length === 0) {
            place(c, s.d, s.p);
          }
        }
      });
    }

    saveBestState();
  }

  // Final exact quality measurement
  const finalMetrics = recomputeAllPenaltyCaches();
  const qualityMetrics: SolverQualityMetrics = {
    teacherGaps: finalMetrics.teacherGaps,
    classGaps: finalMetrics.classGaps,
    sameDayViolations: finalMetrics.sameDayViolations,
    lockedPreserved: lockedCards.length,
  };

  // =========================================================================
  // BUILD FINAL OUTPUT MAPS WITH 100% LOCK & DATA INTEGRITY
  // =========================================================================
  const out_T: SchedulesMap = {};
  const out_C: SchedulesMap = {};
  const out_R: SchedulesMap = {};

  // Preserve all existing teacher/class/room keys cleanly as empty 7x15 grids first
  const initEmptyGrid = () => Array.from({ length: 7 }, () => Array(15).fill(''));
  Object.keys(schedules || {}).forEach((k) => {
    out_T[k] = initEmptyGrid();
  });
  Object.keys(classSchedules || {}).forEach((k) => {
    out_C[k] = initEmptyGrid();
  });
  Object.keys(roomSchedules || {}).forEach((k) => {
    out_R[k] = initEmptyGrid();
  });

  const writeCardToMap = (targetMap: SchedulesMap, keys: string[], d: number, p: number, hours: number, cardStr: string) => {
    for (let ki = 0; ki < keys.length; ki++) {
      const k = keys[ki];
      if (!targetMap[k]) targetMap[k] = initEmptyGrid();
      for (let i = 0; i < hours; i++) {
        if (p + i < 15) targetMap[k][d][p + i] = cardStr;
      }
    }
  };

  const serializeCleanCard = (c: InternalSolverCard): string => {
    const {
      mappedTeachers,
      mappedClasses,
      mappedRooms,
      mappedSubject,
      fromBoard,
      isLocked,
      originalId,
      d,
      p,
      hours,
      span,
      failCount,
      heuristicWeight,
      validSlotsCount,
      isDeadEnd,
      difficultyLevel,
      mappedId,
      ...cleanMeta
    } = c.rawMeta;

    return JSON.stringify({
      ...cleanMeta,
      id: c.originalId || c.rawMeta.id || c.id,
      teachers: c.teachers,
      classes: c.classes,
      rooms: c.rooms,
      subject: c.subject,
      span: c.hours,
    });
  };

  // 1. Write ALL locked cards unconditionally across their teachers, classes, and rooms!
  //    CRITICAL FIX: Locked cards are NEVER pushed to outPool and NEVER partially wiped!
  lockedCards.forEach((c) => {
    if (c.d >= 0 && c.p >= 0) {
      const cardStr = serializeCleanCard(c);
      writeCardToMap(out_T, c.teachers, c.d, c.p, c.hours, cardStr);
      writeCardToMap(out_C, c.classes, c.d, c.p, c.hours, cardStr);
      writeCardToMap(out_R, c.rooms, c.d, c.p, c.hours, cardStr);
    }
  });

  // 2. Write movable cards from bestState (or push to outPool if unplaced)
  const finalMap = new Map(bestState.map((s) => [s.id, s]));
  const outPool: CourseCard[] = [];

  movableCards.forEach((c) => {
    const f = finalMap.get(c.id);
    if (f && f.d >= 0 && f.p >= 0) {
      const cardStr = serializeCleanCard(c);
      writeCardToMap(out_T, c.teachers, f.d, f.p, c.hours, cardStr);
      writeCardToMap(out_C, c.classes, f.d, f.p, c.hours, cardStr);
      writeCardToMap(out_R, c.rooms, f.d, f.p, c.hours, cardStr);
    } else {
      const {
        mappedTeachers,
        mappedClasses,
        mappedRooms,
        mappedSubject,
        fromBoard,
        isLocked,
        originalId,
        d,
        p,
        failCount,
        heuristicWeight,
        validSlotsCount,
        isDeadEnd,
        difficultyLevel,
        mappedId,
        ...cleanPoolMeta
      } = c.rawMeta;

      outPool.push({
        ...cleanPoolMeta,
        id: c.originalId || c.rawMeta.id || c.id,
        teachers: c.teachers,
        classes: c.classes,
        rooms: c.rooms,
        subject: c.subject,
        hours: c.hours,
        span: c.hours,
        failCount: 0,
      });
    }
  });

  const durationMs = performance.now() - startTime;
  report(100, `[${strategy.name}] Tamamlandı`, iter, outPool.length, { bestCost: finalMetrics.totalPenalty }, true);

  return {
    schedules: out_T,
    classSchedules: out_C,
    roomSchedules: out_R,
    unplacedCourses: outPool,
    iter,
    durationMs,
    workerIndex,
    softPenalty: finalMetrics.totalPenalty,
    score: Math.max(0, Math.round(100 - finalMetrics.totalPenalty / Math.max(1, movableCards.length * 4))),
    strategyName: strategy.name,
    qualityMetrics,
  };
}
