export type HealthSeverity = 'critical' | 'warning' | 'info';

export type HealthCategory =
  | 'schedule-conflict'
  | 'orphan-data'
  | 'lock-integrity'
  | 'hours-mismatch'
  | 'duty-integrity'
  | 'school-profile';

export interface DataHealthIssue {
  id: string;
  severity: HealthSeverity;
  category: HealthCategory;
  title: string;
  description: string;
  autoRepairable: boolean;
  affectedCount: number;
}

export interface DataHealthReport {
  scannedAt: string;
  healthScore: number; // 0-100
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  autoRepairableCount: number;
  issues: DataHealthIssue[];
  stats: {
    teacherCount: number;
    classCount: number;
    courseCount: number;
    placedSlotCount: number;
    lockedCount: number;
    dutyLocationCount: number;
    dutyAssignedCount: number;
  };
}

export interface AuditInput {
  teachers: any[];
  classes: any[];
  courses: any[];
  days: { id: number; name: string }[];
  periods: number[];
  placedCourses: any[];
  lockedCardIds?: string[];
  schoolInfo?: { name?: string; principal?: string; year?: string };
  dutyLocations?: string[];
  dutyAssignments?: Record<string, string[]>;
  exemptTeachers?: string[];
  principalName?: string;
}

export interface RepairResult {
  placedCourses: any[];
  lockedCardIds: string[];
  dutyAssignments: Record<string, string[]>;
  repairedItemsCount: number;
  actionsTaken: string[];
}

function getTeacherName(t: any): string {
  if (typeof t === 'string') return t.trim();
  return String(t?.name || '').trim();
}

function getClassName(c: any): string {
  if (typeof c === 'string') return c.trim();
  return String(c?.name || '').trim();
}

function extractTeachersFromPlaced(slot: any, course?: any): string[] {
  const fromSlot = Array.isArray(slot?.teachers)
    ? slot.teachers
    : slot?.teacher
      ? [slot.teacher]
      : [];
  const fromCourse = Array.isArray(course?.teachers)
    ? course.teachers
    : course?.teacher
      ? [course.teacher]
      : [];
  return [...new Set([...fromSlot, ...fromCourse].map((v) => String(v || '').trim()).filter(Boolean))];
}

function extractClassesFromPlaced(slot: any, course?: any): string[] {
  const fromSlot = Array.isArray(slot?.classes)
    ? slot.classes
    : slot?.className
      ? [slot.className]
      : slot?.cls
        ? [slot.cls]
        : [];
  const fromCourse = Array.isArray(course?.classes)
    ? course.classes
    : course?.className
      ? [course.className]
      : course?.cls
        ? [course.cls]
        : [];
  return [...new Set([...fromSlot, ...fromCourse].map((v) => String(v || '').trim()).filter(Boolean))];
}

/**
 * Pure deterministic school workspace health auditor.
 */
export function auditSchoolWorkspace(input: AuditInput): DataHealthReport {
  const issues: DataHealthIssue[] = [];
  const teacherNames = new Set((input.teachers || []).map(getTeacherName).filter(Boolean));
  const classNames = new Set((input.classes || []).map(getClassName).filter(Boolean));
  const courseMap = new Map<string, any>();
  (input.courses || []).forEach((c) => {
    if (c && c.id !== undefined && c.id !== null) {
      courseMap.set(String(c.id), c);
    }
  });

  const validDayCount = (input.days || []).length || 5;
  const validPeriodCount = (input.periods || []).length || 8;
  const placedCourses = Array.isArray(input.placedCourses) ? input.placedCourses : [];
  const lockedCardIds = Array.isArray(input.lockedCardIds) ? input.lockedCardIds : [];

  // 1. Orphan / out-of-bounds placements
  let orphanPlacementCount = 0;
  const teacherSlotMap = new Map<string, string[]>();
  const classSlotMap = new Map<string, string[]>();
  const roomSlotMap = new Map<string, string[]>();
  const placedHoursByCourse = new Map<string, number>();

  const validEntitySlotKeys = new Set<string>();

  placedCourses.forEach((slot) => {
    const courseId = slot?.courseId !== undefined ? String(slot.courseId) : '';
    const course = courseId ? courseMap.get(courseId) : undefined;
    const dIdx = typeof slot?.dayIdx === 'number' ? slot.dayIdx : slot?.day;
    const pIdx = typeof slot?.periodIdx === 'number' ? slot.periodIdx : slot?.period;
    const duration = Math.max(1, Number(slot?.duration || 1));

    const outOfBounds =
      typeof dIdx !== 'number' ||
      typeof pIdx !== 'number' ||
      dIdx < 0 ||
      dIdx >= validDayCount ||
      pIdx < 0 ||
      pIdx + duration > validPeriodCount;

    if ((courseId && !course) || outOfBounds) {
      orphanPlacementCount++;
      return;
    }

    if (courseId) {
      placedHoursByCourse.set(courseId, (placedHoursByCourse.get(courseId) || 0) + duration);
    }

    const slotTeachers = extractTeachersFromPlaced(slot, course);
    const slotClasses = extractClassesFromPlaced(slot, course);
    const slotRooms: string[] = Array.isArray(slot?.rooms)
      ? slot.rooms.map((r: any) => String(r || '').trim()).filter(Boolean)
      : [];
    const room = String(slot?.room || course?.room || '').trim();
    if (room && !slotRooms.includes(room)) slotRooms.push(room);
    const label = String(course?.subject || slot?.subject || courseId || 'Ders');

    for (let offset = 0; offset < duration; offset++) {
      const p = pIdx + offset;
      slotTeachers.forEach((tName) => {
        const key = `${tName}__${dIdx}__${p}`;
        const list = teacherSlotMap.get(key) || [];
        list.push(label);
        teacherSlotMap.set(key, list);
        validEntitySlotKeys.add(`${tName}-${dIdx}-${p}`);
        validEntitySlotKeys.add(`${tName}_${dIdx}_${p}`);
      });
      slotClasses.forEach((cName) => {
        const key = `${cName}__${dIdx}__${p}`;
        const list = classSlotMap.get(key) || [];
        list.push(label);
        classSlotMap.set(key, list);
        validEntitySlotKeys.add(`${cName}-${dIdx}-${p}`);
        validEntitySlotKeys.add(`${cName}_${dIdx}_${p}`);
      });
      slotRooms.forEach((rName) => {
        const key = `${rName}__${dIdx}__${p}`;
        const list = roomSlotMap.get(key) || [];
        list.push(label);
        roomSlotMap.set(key, list);
        validEntitySlotKeys.add(`${rName}-${dIdx}-${p}`);
        validEntitySlotKeys.add(`${rName}_${dIdx}_${p}`);
      });
    }
  });

  if (orphanPlacementCount > 0) {
    issues.push({
      id: 'orphan-placements',
      severity: 'critical',
      category: 'orphan-data',
      title: `${orphanPlacementCount} adet yetim veya sınır dışı ders yerleşimi`,
      description:
        'Silinmiş bir derse bağlı veya aktif gün/saat sınırları dışında kalan yerleşim kayıtları tespit edildi.',
      autoRepairable: true,
      affectedCount: orphanPlacementCount,
    });
  }

  // 2. Teacher collisions
  let teacherCollisionCount = 0;
  teacherSlotMap.forEach((list) => {
    if (list.length > 1) teacherCollisionCount++;
  });
  if (teacherCollisionCount > 0) {
    issues.push({
      id: 'teacher-collisions',
      severity: 'critical',
      category: 'schedule-conflict',
      title: `${teacherCollisionCount} adet öğretmen ders çakışması`,
      description:
        'Aynı öğretmen aynı gün ve ders saatinde birden fazla derste görünüyor. Dağıtım matrisinden düzeltilmelidir.',
      autoRepairable: false,
      affectedCount: teacherCollisionCount,
    });
  }

  // 3. Class collisions
  let classCollisionCount = 0;
  classSlotMap.forEach((list) => {
    if (list.length > 1) classCollisionCount++;
  });
  if (classCollisionCount > 0) {
    issues.push({
      id: 'class-collisions',
      severity: 'critical',
      category: 'schedule-conflict',
      title: `${classCollisionCount} adet şube ders çakışması`,
      description:
        'Aynı sınıf/şube aynı ders saatinde birden fazla derse atanmış görünüyor.',
      autoRepairable: false,
      affectedCount: classCollisionCount,
    });
  }

  // 4. Room collisions
  let roomCollisionCount = 0;
  roomSlotMap.forEach((list) => {
    if (list.length > 1) roomCollisionCount++;
  });
  if (roomCollisionCount > 0) {
    issues.push({
      id: 'room-collisions',
      severity: 'warning',
      category: 'schedule-conflict',
      title: `${roomCollisionCount} adet derslik/laboratuvar çakışması`,
      description:
        'Aynı ortak derslik aynı ders saatinde birden fazla sınıf tarafından kullanılıyor.',
      autoRepairable: false,
      affectedCount: roomCollisionCount,
    });
  }

  // 5. Stale locked card IDs
  const validPlacedIds = new Set(
    placedCourses
      .map((p) => String(p?.id || p?.cardId || ''))
      .filter(Boolean)
  );
  const validCourseIds = new Set(Array.from(courseMap.keys()));
  const staleLocks = lockedCardIds.filter((lockId) => {
    const id = String(lockId || '');
    if (!id) return true;
    if (validEntitySlotKeys.has(id)) return false;
    const baseCourseId = id.includes('::') ? id.split('::')[0] : id.split('_')[0];
    return (
      !validPlacedIds.has(id) &&
      !validCourseIds.has(id) &&
      !validCourseIds.has(baseCourseId)
    );
  });

  if (staleLocks.length > 0) {
    issues.push({
      id: 'stale-locks',
      severity: 'warning',
      category: 'lock-integrity',
      title: `${staleLocks.length} adet geçersiz kilit kaydı`,
      description:
        'Kaldırılmış veya artık eşleşmeyen ders kartlarına ait eski kilit anahtarları bulundu.',
      autoRepairable: true,
      affectedCount: staleLocks.length,
    });
  }

  // 6. Course hour mismatches (underplaced / overplaced)
  let underPlacedCourses = 0;
  let overPlacedCourses = 0;
  courseMap.forEach((course, courseId) => {
    const targetHours = Number(course?.weeklyHours ?? course?.hours ?? 0);
    if (targetHours <= 0) return;
    const placed = placedHoursByCourse.get(courseId) || 0;
    if (placed < targetHours) underPlacedCourses++;
    if (placed > targetHours) overPlacedCourses++;
  });

  if (overPlacedCourses > 0) {
    issues.push({
      id: 'overplaced-courses',
      severity: 'critical',
      category: 'hours-mismatch',
      title: `${overPlacedCourses} derste haftalık saat fazlası`,
      description:
        'Tanımlı haftalık saatinden daha fazla bloğa yerleştirilmiş ders kayıtları var.',
      autoRepairable: false,
      affectedCount: overPlacedCourses,
    });
  }

  if (underPlacedCourses > 0) {
    issues.push({
      id: 'underplaced-courses',
      severity: 'warning',
      category: 'hours-mismatch',
      title: `${underPlacedCourses} derste yerleştirilmemiş saat bulunuyor`,
      description:
        'Haftalık ders yükünün tamamı henüz matrise yerleşmemiş dersler mevcut.',
      autoRepairable: false,
      affectedCount: underPlacedCourses,
    });
  }

  // 7. Duty roster integrity
  const dutyLocations = Array.isArray(input.dutyLocations) ? input.dutyLocations : [];
  const dutyAssignments = input.dutyAssignments || {};
  const exemptSet = new Set((input.exemptTeachers || []).map((s) => s.trim().toLocaleLowerCase('tr-TR')));
  const principalLower = (input.principalName || input.schoolInfo?.principal || '')
    .trim()
    .toLocaleLowerCase('tr-TR');

  let dutyAssignedCount = 0;
  let dutyAnomalyCount = 0;
  const locationSet = new Set(dutyLocations);

  Object.entries(dutyAssignments).forEach(([key, teachersList]) => {
    if (!Array.isArray(teachersList)) return;
    const lastUnderscore = key.lastIndexOf('_');
    const locName = lastUnderscore > 0 ? key.slice(0, lastUnderscore) : key;
    if (dutyLocations.length > 0 && !locationSet.has(locName)) {
      if (teachersList.length > 0) dutyAnomalyCount += teachersList.length;
      return;
    }
    const seenInCell = new Set<string>();
    teachersList.forEach((rawName) => {
      const name = String(rawName || '').trim();
      if (!name) {
        dutyAnomalyCount++;
        return;
      }
      dutyAssignedCount++;
      const lower = name.toLocaleLowerCase('tr-TR');
      const isDuplicate = seenInCell.has(lower);
      seenInCell.add(lower);
      const isExemptOrPrincipal = exemptSet.has(lower) || (principalLower !== '' && lower === principalLower);
      const isUnknownTeacher = teacherNames.size > 0 && !teacherNames.has(name);
      if (isDuplicate || isExemptOrPrincipal || isUnknownTeacher) {
        dutyAnomalyCount++;
      }
    });
  });

  if (dutyAnomalyCount > 0) {
    issues.push({
      id: 'duty-anomalies',
      severity: 'warning',
      category: 'duty-integrity',
      title: `${dutyAnomalyCount} adet nöbet atama tutarsızlığı`,
      description:
        'Silinmiş nöbet yeri, mükerrer atama, nöbetten muaf personel, okul müdürü veya kadro dışı isim içeren nöbet kayıtları tespit edildi.',
      autoRepairable: true,
      affectedCount: dutyAnomalyCount,
    });
  }

  // 8. School profile completeness (impacts official PDF/Excel headers)
  const schoolName = (input.schoolInfo?.name || '').trim();
  const principal = (input.schoolInfo?.principal || input.principalName || '').trim();
  if (!schoolName || schoolName === 'Belirtilmedi' || !principal) {
    issues.push({
      id: 'school-profile-incomplete',
      severity: 'info',
      category: 'school-profile',
      title: 'Resmi çıktılar için kurum veya müdür bilgisi eksik',
      description:
        'PDF ve Excel nöbet/ders çizelgelerinin başlık ve imza bloklarında doğru görünmesi için Genel Ayarlar bölümünden okul adı ve müdür bilgisini tamamlayın.',
      autoRepairable: false,
      affectedCount: 1,
    });
  }

  // Score calculation
  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;
  const autoRepairableCount = issues.filter((i) => i.autoRepairable).length;

  const rawPenalty =
    criticalCount * 22 +
    warningCount * 8 +
    infoCount * 3;
  const healthScore = Math.max(0, Math.min(100, 100 - rawPenalty));

  return {
    scannedAt: new Date().toISOString(),
    healthScore,
    criticalCount,
    warningCount,
    infoCount,
    autoRepairableCount,
    issues,
    stats: {
      teacherCount: teacherNames.size,
      classCount: classNames.size,
      courseCount: courseMap.size,
      placedSlotCount: placedCourses.length,
      lockedCount: lockedCardIds.length,
      dutyLocationCount: dutyLocations.length,
      dutyAssignedCount,
    },
  };
}

/**
 * Safely repairs all auto-repairable anomalies (orphan placements, stale locks, duty anomalies).
 */
export function repairSchoolWorkspace(input: AuditInput): RepairResult {
  const teacherNames = new Set((input.teachers || []).map(getTeacherName).filter(Boolean));
  const courseMap = new Map<string, any>();
  (input.courses || []).forEach((c) => {
    if (c && c.id !== undefined && c.id !== null) {
      courseMap.set(String(c.id), c);
    }
  });

  const validDayCount = (input.days || []).length || 5;
  const validPeriodCount = (input.periods || []).length || 8;
  const actionsTaken: string[] = [];
  let repairedItemsCount = 0;

  // 1. Clean orphan / out-of-bounds placements
  const origPlaced = Array.isArray(input.placedCourses) ? input.placedCourses : [];
  const cleanedPlaced = origPlaced.filter((slot) => {
    const courseId = slot?.courseId !== undefined ? String(slot.courseId) : '';
    const dIdx = typeof slot?.dayIdx === 'number' ? slot.dayIdx : slot?.day;
    const pIdx = typeof slot?.periodIdx === 'number' ? slot.periodIdx : slot?.period;
    const duration = Math.max(1, Number(slot?.duration || 1));

    if (courseId && !courseMap.has(courseId)) return false;
    if (
      typeof dIdx !== 'number' ||
      typeof pIdx !== 'number' ||
      dIdx < 0 ||
      dIdx >= validDayCount ||
      pIdx < 0 ||
      pIdx + duration > validPeriodCount
    ) {
      return false;
    }
    return true;
  });

  const removedPlaced = origPlaced.length - cleanedPlaced.length;
  if (removedPlaced > 0) {
    repairedItemsCount += removedPlaced;
    actionsTaken.push(`${removedPlaced} adet yetim/sınır dışı yerleşim temizlendi.`);
  }

  // 2. Clean stale locks
  const origLocks = Array.isArray(input.lockedCardIds) ? input.lockedCardIds : [];
  const validPlacedIds = new Set(
    cleanedPlaced.map((p) => String(p?.id || p?.cardId || '')).filter(Boolean)
  );
  const validCourseIds = new Set(Array.from(courseMap.keys()));
  const validEntitySlotKeys = new Set<string>();
  cleanedPlaced.forEach((slot) => {
    const courseId = slot?.courseId !== undefined ? String(slot.courseId) : '';
    const course = courseId ? courseMap.get(courseId) : undefined;
    const dIdx = typeof slot?.dayIdx === 'number' ? slot.dayIdx : slot?.day;
    const pIdx = typeof slot?.periodIdx === 'number' ? slot.periodIdx : slot?.period;
    const duration = Math.max(1, Number(slot?.duration || 1));
    const slotTeachers = extractTeachersFromPlaced(slot, course);
    const slotClasses = extractClassesFromPlaced(slot, course);
    const slotRooms: string[] = Array.isArray(slot?.rooms)
      ? slot.rooms.map((r: any) => String(r || '').trim()).filter(Boolean)
      : [];
    const room = String(slot?.room || course?.room || '').trim();
    if (room && !slotRooms.includes(room)) slotRooms.push(room);

    for (let offset = 0; offset < duration; offset++) {
      const p = pIdx + offset;
      [...slotTeachers, ...slotClasses, ...slotRooms].forEach((ent) => {
        validEntitySlotKeys.add(`${ent}-${dIdx}-${p}`);
        validEntitySlotKeys.add(`${ent}_${dIdx}_${p}`);
      });
    }
  });

  const cleanedLocks = [...new Set(origLocks)].filter((lockId) => {
    const id = String(lockId || '');
    if (!id) return false;
    if (validEntitySlotKeys.has(id)) return true;
    const baseCourseId = id.includes('::') ? id.split('::')[0] : id.split('_')[0];
    return validPlacedIds.has(id) || validCourseIds.has(id) || validCourseIds.has(baseCourseId);
  });

  const removedLocks = origLocks.length - cleanedLocks.length;
  if (removedLocks > 0) {
    repairedItemsCount += removedLocks;
    actionsTaken.push(`${removedLocks} adet geçersiz kilit kaydı temizlendi.`);
  }

  // 3. Clean duty assignment anomalies
  const dutyLocations = Array.isArray(input.dutyLocations) ? input.dutyLocations : [];
  const locationSet = new Set(dutyLocations);
  const exemptSet = new Set((input.exemptTeachers || []).map((s) => s.trim().toLocaleLowerCase('tr-TR')));
  const principalLower = (input.principalName || input.schoolInfo?.principal || '')
    .trim()
    .toLocaleLowerCase('tr-TR');

  const cleanedDutyAssignments: Record<string, string[]> = {};
  let removedDutyEntries = 0;

  Object.entries(input.dutyAssignments || {}).forEach(([key, list]) => {
    if (!Array.isArray(list)) return;
    const lastUnderscore = key.lastIndexOf('_');
    const locName = lastUnderscore > 0 ? key.slice(0, lastUnderscore) : key;
    if (dutyLocations.length > 0 && !locationSet.has(locName)) {
      removedDutyEntries += list.length;
      return;
    }
    const seen = new Set<string>();
    const validList: string[] = [];
    list.forEach((raw) => {
      const name = String(raw || '').trim();
      const lower = name.toLocaleLowerCase('tr-TR');
      if (
        !name ||
        seen.has(lower) ||
        exemptSet.has(lower) ||
        (principalLower !== '' && lower === principalLower) ||
        (teacherNames.size > 0 && !teacherNames.has(name))
      ) {
        removedDutyEntries++;
        return;
      }
      seen.add(lower);
      validList.push(name);
    });
    cleanedDutyAssignments[key] = validList;
  });

  if (removedDutyEntries > 0) {
    repairedItemsCount += removedDutyEntries;
    actionsTaken.push(`${removedDutyEntries} adet geçersiz/mükerrer nöbet kaydı düzeltildi.`);
  }

  return {
    placedCourses: cleanedPlaced,
    lockedCardIds: cleanedLocks,
    dutyAssignments: cleanedDutyAssignments,
    repairedItemsCount,
    actionsTaken,
  };
}
