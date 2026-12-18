import { CourseCard, SchedulesMap, SchoolSettings } from '../types/workerMessages';

export interface SmartSlotCandidate {
  dayIndex: number;
  dayName: string;
  periodIndex: number; // 0-based start period
  blockSize: number;
  score: number;
  tags: string[];
}

function isEntityBlocked(
  constraints: Record<string, Record<string, string[]>> | undefined,
  bucket: 'teachers' | 'classes',
  entityName: string,
  dayIndex: number,
  periodIndex: number
): boolean {
  const arr = constraints?.[bucket]?.[entityName];
  if (!arr || arr.length === 0) return false;
  return arr.includes(`${dayIndex}-${periodIndex}`) || arr.includes(`${dayIndex}_${periodIndex}`);
}

export function findSmartSlotsForLesson(params: {
  teachers: string[];
  classes: string[];
  subject: string;
  blockSize: number;
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  constraints?: Record<string, Record<string, string[]>>;
  schoolSettings: SchoolSettings;
  excludeSlot?: { dayIndex: number; periodIndex: number };
  limit?: number;
}): SmartSlotCandidate[] {
  const {
    teachers,
    classes,
    subject,
    blockSize,
    schedules,
    classSchedules,
    constraints,
    schoolSettings,
    excludeSlot,
    limit = 5,
  } = params;

  const activeDays = schoolSettings?.weekDays?.filter((d) => d.active) || [];
  const allDays = schoolSettings?.weekDays || [];
  const candidates: SmartSlotCandidate[] = [];
  const normSubj = (subject || '').toLocaleLowerCase('tr-TR').trim();
  const isCoreMorning =
    normSubj.includes('mat') ||
    normSubj.includes('türk') ||
    normSubj.includes('fen') ||
    normSubj.includes('fizik') ||
    normSubj.includes('kimya');

  activeDays.forEach((dayObj) => {
    const absDayIdx = allDays.findIndex((d) => d.id === dayObj.id);
    const dIdx = absDayIdx >= 0 ? absDayIdx : dayObj.id - 1;
    const maxP = dayObj.periods || 8;

    for (let pIdx = 0; pIdx <= maxP - blockSize; pIdx++) {
      if (excludeSlot && excludeSlot.dayIndex === dIdx && excludeSlot.periodIndex === pIdx) {
        continue;
      }

      let valid = true;
      for (let offset = 0; offset < blockSize; offset++) {
        const curP = pIdx + offset;
        for (const t of teachers) {
          if (!t || t === 'ATANMAMIŞ') continue;
          const tCell = schedules?.[t]?.[dIdx]?.[curP];
          if (tCell && tCell.trim()) {
            valid = false;
            break;
          }
          if (isEntityBlocked(constraints, 'teachers', t, dIdx, curP)) {
            valid = false;
            break;
          }
        }
        if (!valid) break;

        for (const c of classes) {
          if (!c) continue;
          const cCell = classSchedules?.[c]?.[dIdx]?.[curP];
          if (cCell && cCell.trim()) {
            valid = false;
            break;
          }
          if (isEntityBlocked(constraints, 'classes', c, dIdx, curP)) {
            valid = false;
            break;
          }
        }
        if (!valid) break;
      }

      if (!valid) continue;

      let score = 50;
      const tags: string[] = [];

      // Check teacher adjacency (zero gap / compact day)
      const primaryTeacher = teachers[0];
      if (primaryTeacher && schedules?.[primaryTeacher]?.[dIdx]) {
        const dayRow = schedules[primaryTeacher][dIdx];
        const filledCount = dayRow.filter((v) => v && v.trim()).length;
        const hasPrev = pIdx > 0 && Boolean(dayRow[pIdx - 1]?.trim());
        const hasNext = pIdx + blockSize < maxP && Boolean(dayRow[pIdx + blockSize]?.trim());

        if (hasPrev || hasNext) {
          score += 32;
          tags.push('Boşluksuz');
        } else if (filledCount === 0) {
          score += 8;
        } else {
          score -= 14;
        }

        if (filledCount + blockSize <= 5) {
          score += 14;
          tags.push('Dengeli Yük');
        } else if (filledCount + blockSize >= 7) {
          score -= 12;
        }
      }

      // Check if class already has same subject on this day
      const primaryClass = classes[0];
      if (primaryClass && classSchedules?.[primaryClass]?.[dIdx] && normSubj) {
        const hasSameToday = classSchedules[primaryClass][dIdx].some(
          (cell) => cell && cell.toLocaleLowerCase('tr-TR').includes(normSubj)
        );
        if (!hasSameToday) {
          score += 16;
          tags.push('Ayrı Gün');
        } else {
          score -= 18;
        }
      }

      if (isCoreMorning && pIdx <= 2) {
        score += 10;
        tags.push('Sabah Saati');
      }

      if (tags.length === 0) tags.push('Çakışmasız');

      candidates.push({
        dayIndex: dIdx,
        dayName: dayObj.name,
        periodIndex: pIdx,
        blockSize,
        score,
        tags: tags.slice(0, 2),
      });
    }
  });

  candidates.sort((a, b) => b.score - a.score || a.dayIndex - b.dayIndex || a.periodIndex - b.periodIndex);
  return candidates.slice(0, limit);
}

export function findCompatiblePoolCardsForSlot(params: {
  entityMode: 'teachers' | 'classes';
  rowEntity: string;
  dayIndex: number;
  periodIndex: number;
  unplacedCourses: CourseCard[];
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  constraints?: Record<string, Record<string, string[]>>;
  maxPeriodsInDay: number;
  limit?: number;
}): CourseCard[] {
  const {
    entityMode,
    rowEntity,
    dayIndex,
    periodIndex,
    unplacedCourses,
    schedules,
    classSchedules,
    constraints,
    maxPeriodsInDay,
    limit = 6,
  } = params;

  const matches: CourseCard[] = [];

  for (const card of unplacedCourses) {
    const tList = card.teachers || [];
    const cList = card.classes || [];

    if (entityMode === 'teachers' && !tList.includes(rowEntity)) continue;
    if (entityMode === 'classes' && !cList.includes(rowEntity)) continue;

    const bSize = Math.max(1, card.hours || 1);
    if (periodIndex + bSize > maxPeriodsInDay) continue;

    let ok = true;
    for (let o = 0; o < bSize; o++) {
      const p = periodIndex + o;
      for (const t of tList) {
        if (schedules?.[t]?.[dayIndex]?.[p]?.trim() || isEntityBlocked(constraints, 'teachers', t, dayIndex, p)) {
          ok = false;
          break;
        }
      }
      if (!ok) break;
      for (const c of cList) {
        if (classSchedules?.[c]?.[dayIndex]?.[p]?.trim() || isEntityBlocked(constraints, 'classes', c, dayIndex, p)) {
          ok = false;
          break;
        }
      }
      if (!ok) break;
    }

    if (ok) {
      matches.push(card);
      if (matches.length >= limit) break;
    }
  }

  return matches;
}
