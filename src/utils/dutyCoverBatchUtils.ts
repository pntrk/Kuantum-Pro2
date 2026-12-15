export interface CoverDistributionBatch {
  id: string;
  order: number;
  label: string;
  locked: boolean;
  lockedAt?: string;
  teachers: string[];
}

export function getBatchLabel(order: number): string {
  return order <= 1 ? '1. Dağıtım' : `${order}. Ek Dağıtım`;
}

export function createBatchId(order: number): string {
  return `batch_${order}_${Date.now().toString(36)}`;
}

export function hasAnyAssignedCoverForDate(
  date: string,
  coverAssignments: Record<string, string>
): boolean {
  if (!date) return false;
  const prefix = `${date}_`;
  return Object.entries(coverAssignments).some(
    ([k, v]) => k.startsWith(prefix) && Boolean(v && v.trim())
  );
}

/**
 * Reconciles absent teachers for a date into ordered distribution batches.
 * - Preserves existing locked batches and their teacher memberships.
 * - Newly added absent teachers join the trailing unlocked batch if one exists;
 *   if all existing batches are locked, a fresh unlocked "Ek Dağıtım" batch is created.
 * - Removes teachers who are no longer absent and re-indexes labels cleanly.
 */
export function reconcileBatchesForDate(params: {
  date: string;
  absentTeachers: string[];
  existingBatches?: CoverDistributionBatch[];
  coverAssignments: Record<string, string>;
  lockedCoverKeys: Record<string, boolean>;
}): CoverDistributionBatch[] {
  const { date, absentTeachers, existingBatches = [], coverAssignments, lockedCoverKeys } = params;
  if (!date || absentTeachers.length === 0) return [];

  const absentSet = new Set(absentTeachers);
  const seenTeachers = new Set<string>();
  const cleanedBatches: CoverDistributionBatch[] = [];

  existingBatches.forEach((batch) => {
    const validTeachers = (batch.teachers || []).filter((t) => {
      if (!absentSet.has(t) || seenTeachers.has(t)) return false;
      seenTeachers.add(t);
      return true;
    });
    if (validTeachers.length > 0) {
      cleanedBatches.push({
        ...batch,
        teachers: validTeachers
      });
    }
  });

  const newTeachers = absentTeachers.filter((t) => !seenTeachers.has(t));

  if (newTeachers.length > 0) {
    if (cleanedBatches.length === 0) {
      // Handle legacy or partial pre-locked teachers gracefully
      const lockedTeachers: string[] = [];
      const unlockedTeachers: string[] = [];

      newTeachers.forEach((t) => {
        const prefix = `${date}_${t}_`;
        const hasLockedSlot = Object.keys(lockedCoverKeys).some(
          (k) => k.startsWith(prefix) && Boolean(lockedCoverKeys[k]) && Boolean(coverAssignments[k])
        );
        if (hasLockedSlot) {
          lockedTeachers.push(t);
        } else {
          unlockedTeachers.push(t);
        }
      });

      if (lockedTeachers.length > 0) {
        cleanedBatches.push({
          id: 'batch_1',
          order: 1,
          label: getBatchLabel(1),
          locked: true,
          teachers: lockedTeachers
        });
      }
      if (unlockedTeachers.length > 0) {
        const nextOrder = cleanedBatches.length + 1;
        cleanedBatches.push({
          id: nextOrder === 1 ? 'batch_1' : createBatchId(nextOrder),
          order: nextOrder,
          label: getBatchLabel(nextOrder),
          locked: false,
          teachers: unlockedTeachers
        });
      }
    } else {
      const lastBatch = cleanedBatches[cleanedBatches.length - 1];
      if (!lastBatch.locked) {
        lastBatch.teachers = [...lastBatch.teachers, ...newTeachers];
      } else {
        const nextOrder = cleanedBatches.length + 1;
        cleanedBatches.push({
          id: createBatchId(nextOrder),
          order: nextOrder,
          label: getBatchLabel(nextOrder),
          locked: false,
          teachers: newTeachers
        });
      }
    }
  }

  return cleanedBatches.map((b, idx) => ({
    ...b,
    order: idx + 1,
    label: getBatchLabel(idx + 1)
  }));
}

/**
 * Locks all assigned cover slots for a date and seals batches that have absent teachers.
 */
export function commitBatchesAndLocksForDate(params: {
  date: string;
  absentTeachers: string[];
  existingBatches?: CoverDistributionBatch[];
  coverAssignments: Record<string, string>;
  lockedCoverKeys: Record<string, boolean>;
}): {
  nextLockedKeys: Record<string, boolean>;
  nextBatches: CoverDistributionBatch[];
  newlyLockedCount: number;
} {
  const { date, absentTeachers, existingBatches = [], coverAssignments, lockedCoverKeys } = params;
  const nextLockedKeys = { ...lockedCoverKeys };
  const prefix = `${date}_`;
  let newlyLockedCount = 0;

  Object.entries(coverAssignments).forEach(([k, val]) => {
    if (k.startsWith(prefix) && val && val.trim()) {
      if (!nextLockedKeys[k]) {
        newlyLockedCount++;
      }
      nextLockedKeys[k] = true;
    }
  });

  const reconciled = reconcileBatchesForDate({
    date,
    absentTeachers,
    existingBatches,
    coverAssignments,
    lockedCoverKeys: nextLockedKeys
  });

  const nowIso = new Date().toISOString();
  const nextBatches = reconciled.map((batch) => {
    const batchHasAssignedCover = batch.teachers.some((t) => {
      const tPrefix = `${date}_${t}_`;
      return Object.entries(coverAssignments).some(
        ([k, v]) => k.startsWith(tPrefix) && Boolean(v && v.trim())
      );
    });
    if (batchHasAssignedCover || batch.locked) {
      return {
        ...batch,
        locked: true,
        lockedAt: batch.lockedAt || nowIso
      };
    }
    return batch;
  });

  return {
    nextLockedKeys,
    nextBatches,
    newlyLockedCount
  };
}
