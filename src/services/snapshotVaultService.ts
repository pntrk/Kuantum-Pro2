import LZString from 'lz-string';
import {
  captureCurrentDutyStorage,
  DUTY_STORAGE_KEYS,
  getActiveSchoolId,
  saveSchoolDutyStorageSnapshot,
  saveSchoolWorkspaceSnapshot,
} from './tenantService';

export type SnapshotTrigger =
  | 'manual'
  | 'auto-solver'
  | 'auto-import'
  | 'auto-repair'
  | 'auto-reset'
  | 'pre-restore';

export interface SnapshotSummaryMetrics {
  teacherCount: number;
  classCount: number;
  courseCount: number;
  placedSlotCount: number;
  lockedCount: number;
  dutyAssignedCount: number;
}

export interface VaultSnapshotRecord {
  id: string;
  schoolId: string;
  label: string;
  trigger: SnapshotTrigger;
  createdAt: string;
  compressedPayload: string;
  compressedBytes: number;
  metrics: SnapshotSummaryMetrics;
}

export interface SnapshotPayload {
  workspace: any;
  dutyStorage: Record<string, string>;
  capturedAt: string;
}

const VAULT_KEY_PREFIX = 'kuantum_snapshot_vault_v1_';
const MAX_SNAPSHOTS_PER_SCHOOL = 12;

export function getVaultStorageKey(schoolId: string): string {
  return `${VAULT_KEY_PREFIX}${schoolId || 'sch_default'}`;
}

export function computeWorkspaceMetrics(
  workspace: any,
  dutyStorage: Record<string, string> = {}
): SnapshotSummaryMetrics {
  const teacherCount = Array.isArray(workspace?.teachers) ? workspace.teachers.length : 0;
  const classCount = Array.isArray(workspace?.classes) ? workspace.classes.length : 0;
  const courseCount = Array.isArray(workspace?.courses) ? workspace.courses.length : 0;

  let placedSlotCount = 0;
  if (Array.isArray(workspace?.placedCourses)) {
    placedSlotCount = workspace.placedCourses.length;
  } else if (workspace?.classSchedules && typeof workspace.classSchedules === 'object') {
    Object.values(workspace.classSchedules).forEach((grid: any) => {
      if (!Array.isArray(grid)) return;
      grid.forEach((dayRow: any) => {
        if (!Array.isArray(dayRow)) return;
        dayRow.forEach((cell: any) => {
          if (cell) placedSlotCount++;
        });
      });
    });
  } else if (workspace?.schedules && typeof workspace.schedules === 'object') {
    Object.values(workspace.schedules).forEach((grid: any) => {
      if (!Array.isArray(grid)) return;
      grid.forEach((dayRow: any) => {
        if (!Array.isArray(dayRow)) return;
        dayRow.forEach((cell: any) => {
          if (cell) placedSlotCount++;
        });
      });
    });
  }

  let lockedCount = 0;
  if (Array.isArray(workspace?.lockedCardIds)) {
    lockedCount = workspace.lockedCardIds.length;
  } else if (workspace?.lockedCells && typeof workspace.lockedCells === 'object') {
    lockedCount = Object.values(workspace.lockedCells).filter(Boolean).length;
  } else if (workspace?.lockedCards && typeof workspace.lockedCards === 'object') {
    lockedCount = Object.values(workspace.lockedCards).filter(Boolean).length;
  }

  let dutyAssignedCount = 0;
  try {
    const rawAssignments = dutyStorage['ataturk_duty_assignments'];
    if (rawAssignments) {
      const parsed = JSON.parse(rawAssignments);
      if (parsed && typeof parsed === 'object') {
        Object.values(parsed).forEach((arr: any) => {
          if (Array.isArray(arr)) dutyAssignedCount += arr.length;
        });
      }
    }
  } catch {
    // ignore malformed duty json
  }

  return {
    teacherCount,
    classCount,
    courseCount,
    placedSlotCount,
    lockedCount,
    dutyAssignedCount,
  };
}

export function listSnapshots(schoolId: string): VaultSnapshotRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getVaultStorageKey(schoolId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VaultSnapshotRecord =>
        Boolean(item && typeof item.id === 'string' && typeof item.compressedPayload === 'string')
    );
  } catch {
    return [];
  }
}

function persistVaultList(schoolId: string, records: VaultSnapshotRecord[]): VaultSnapshotRecord[] {
  if (typeof localStorage === 'undefined') return records;
  const key = getVaultStorageKey(schoolId);
  let candidate = records.slice(0, MAX_SNAPSHOTS_PER_SCHOOL);

  while (candidate.length > 0) {
    try {
      localStorage.setItem(key, JSON.stringify(candidate));
      return candidate;
    } catch {
      // Evict oldest automatic snapshot first; if only manuals remain, drop oldest manual
      const oldestAutoIdx = [...candidate]
        .reverse()
        .findIndex((r) => r.trigger !== 'manual');
      if (oldestAutoIdx >= 0) {
        const realIdx = candidate.length - 1 - oldestAutoIdx;
        candidate = candidate.filter((_, idx) => idx !== realIdx);
      } else {
        candidate = candidate.slice(0, candidate.length - 1);
      }
    }
  }

  try {
    localStorage.setItem(key, JSON.stringify([]));
  } catch {
    // storage completely full
  }
  return [];
}

export function createSnapshot(params: {
  schoolId: string;
  label: string;
  trigger: SnapshotTrigger;
  workspace: any;
  dutyStorage?: Record<string, string>;
}): VaultSnapshotRecord | null {
  if (!params.workspace) return null;
  const dutyStorage = params.dutyStorage ?? captureCurrentDutyStorage();
  const payload: SnapshotPayload = {
    workspace: params.workspace,
    dutyStorage,
    capturedAt: new Date().toISOString(),
  };

  let compressedPayload = '';
  try {
    compressedPayload = LZString.compressToUTF16(JSON.stringify(payload));
  } catch {
    return null;
  }

  const record: VaultSnapshotRecord = {
    id: `snap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    schoolId: params.schoolId || 'sch_default',
    label: params.label.trim() || 'Anlık Yedek',
    trigger: params.trigger,
    createdAt: payload.capturedAt,
    compressedPayload,
    compressedBytes: compressedPayload.length * 2,
    metrics: computeWorkspaceMetrics(params.workspace, dutyStorage),
  };

  const existing = listSnapshots(record.schoolId);
  const next = [record, ...existing].slice(0, MAX_SNAPSHOTS_PER_SCHOOL);
  const persisted = persistVaultList(record.schoolId, next);
  return persisted.find((item) => item.id === record.id) || record;
}

export function decodeSnapshotPayload(record: VaultSnapshotRecord): SnapshotPayload | null {
  try {
    const json = LZString.decompressFromUTF16(record.compressedPayload);
    if (!json) return null;
    const parsed = JSON.parse(json) as SnapshotPayload;
    if (!parsed || typeof parsed !== 'object' || !parsed.workspace) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function deleteSnapshot(schoolId: string, snapshotId: string): VaultSnapshotRecord[] {
  const existing = listSnapshots(schoolId);
  const next = existing.filter((s) => s.id !== snapshotId);
  return persistVaultList(schoolId, next);
}

export function getVaultStorageUsage(schoolId: string): {
  snapshotCount: number;
  vaultBytes: number;
  totalLocalStorageBytes: number;
  estimatedQuotaBytes: number;
  usagePercent: number;
} {
  const snaps = listSnapshots(schoolId);
  const vaultBytes = snaps.reduce((sum, s) => sum + (s.compressedBytes || 0), 0);
  let totalLocalStorageBytes = 0;
  if (typeof localStorage !== 'undefined') {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        const v = localStorage.getItem(k) || '';
        totalLocalStorageBytes += (k.length + v.length) * 2;
      }
    } catch {
      // ignore
    }
  }
  const estimatedQuotaBytes = 5 * 1024 * 1024; // 5 MB conservative browser floor
  const usagePercent = Math.min(100, Math.round((totalLocalStorageBytes / estimatedQuotaBytes) * 100));
  return {
    snapshotCount: snaps.length,
    vaultBytes,
    totalLocalStorageBytes,
    estimatedQuotaBytes,
    usagePercent,
  };
}

/**
 * Restores the most recent valid snapshot directly into localStorage (used by ErrorBoundary recovery).
 */
export function restoreLatestHealthySnapshotToStorage(schoolId?: string): {
  restored: boolean;
  label?: string;
} {
  if (typeof localStorage === 'undefined') return { restored: false };
  const targetSchoolId = schoolId || getActiveSchoolId();
  const snaps = listSnapshots(targetSchoolId);
  for (const snap of snaps) {
    const decoded = decodeSnapshotPayload(snap);
    if (!decoded) continue;
    try {
      saveSchoolWorkspaceSnapshot(targetSchoolId, decoded.workspace);
      localStorage.setItem('kuantum_pro_local_workspace_state', JSON.stringify(decoded.workspace));
      DUTY_STORAGE_KEYS.forEach((k) => localStorage.removeItem(k));
      Object.entries(decoded.dutyStorage || {}).forEach(([k, v]) => {
        try {
          localStorage.setItem(k, v);
        } catch {
          // ignore
        }
      });
      saveSchoolDutyStorageSnapshot(targetSchoolId, decoded.dutyStorage || {});
      return { restored: true, label: snap.label };
    } catch {
      continue;
    }
  }
  return { restored: false };
}

/**
 * Exports all active local workspace + duty data as a downloadable emergency JSON file.
 */
export function downloadEmergencyRecoveryBackup(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
  try {
    const schoolId = getActiveSchoolId();
    const rawWorkspace =
      localStorage.getItem(`kuantum_ws_${schoolId}`) ||
      localStorage.getItem('kuantum_pro_local_workspace_state');
    const workspace = rawWorkspace ? JSON.parse(rawWorkspace) : null;
    const dutyStorage = captureCurrentDutyStorage();
    const bundle = {
      type: 'kuantum_emergency_backup_v1',
      exportedAt: new Date().toISOString(),
      schoolId,
      workspace,
      dutyStorage,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KuantumPro_Acil_Yedek_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
