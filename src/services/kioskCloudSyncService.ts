import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  KioskAnnouncementItem,
  KioskBroadcastPayload,
  KioskCoverRow,
} from '../utils/kioskShareUtils';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const kioskAuth = getAuth(app);
export const kioskDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export const KIOSK_CLOUD_EVENT = 'kuantum_kiosk_cloud_cfg_updated';
const KIOSK_BOARDS_COLLECTION = 'kiosk_boards';
const BOARD_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: kioskAuth.currentUser?.uid,
      email: kioskAuth.currentUser?.email,
      emailVerified: kioskAuth.currentUser?.emailVerified,
      isAnonymous: kioskAuth.currentUser?.isAnonymous,
      tenantId: kioskAuth.currentUser?.tenantId,
      providerInfo:
        kioskAuth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testKioskFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(kioskDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testKioskFirestoreConnection();
}

export interface KioskCloudSyncConfig {
  enabled: boolean;
  boardId: string;
  ownerUid?: string;
  lastSyncedAt?: number;
  lastFingerprint?: string;
}

interface FirestoreDutyGroup {
  location: string;
  teachers: string[];
}

interface FirestoreKioskBoardDoc {
  v: 1;
  boardId: string;
  ownerUid: string;
  isPublished: boolean;
  ts: number;
  schoolName: string;
  academicYear: string;
  dateIso: string;
  weekDayId: number;
  isHoliday: boolean;
  isWeekend: boolean;
  todayAdmin: string;
  todayAdminRole: string;
  locations: string[];
  dutyGroups: FirestoreDutyGroup[];
  dutyTeacherCount: number;
  totalTeachers: number;
  absentStatusMap: Record<string, string>;
  coverRows: KioskCoverRow[];
  announcements: KioskAnnouncementItem[];
  activeDays: Array<{ id: number; name: string; periods: number }>;
  periods: number[];
  periodTimes: Record<string, { start: string; end: string }>;
  radarTeachers: string[];
  radarClasses: string[];
  radarSlots: Record<string, string>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

function getConfigStorageKey(schoolId: string): string {
  return `kuantum_kiosk_cloud_cfg_${schoolId || 'sch_default'}`;
}

export function generateStableBoardId(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let suffix = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(8);
    crypto.getRandomValues(arr);
    for (let i = 0; i < arr.length; i++) {
      suffix += alphabet[arr[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 8; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `knt_${suffix}`;
}

export function loadKioskCloudSyncConfig(schoolId: string): KioskCloudSyncConfig {
  if (typeof localStorage === 'undefined') {
    return { enabled: false, boardId: generateStableBoardId() };
  }
  try {
    const raw = localStorage.getItem(getConfigStorageKey(schoolId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KioskCloudSyncConfig>;
      const boardId =
        typeof parsed.boardId === 'string' && BOARD_ID_REGEX.test(parsed.boardId)
          ? parsed.boardId
          : generateStableBoardId();
      return {
        enabled: Boolean(parsed.enabled),
        boardId,
        ownerUid: typeof parsed.ownerUid === 'string' ? parsed.ownerUid : undefined,
        lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : undefined,
        lastFingerprint:
          typeof parsed.lastFingerprint === 'string' ? parsed.lastFingerprint : undefined,
      };
    }
  } catch {
    // ignore storage errors
  }
  const fresh: KioskCloudSyncConfig = {
    enabled: false,
    boardId: generateStableBoardId(),
  };
  saveKioskCloudSyncConfig(schoolId, fresh);
  return fresh;
}

export function saveKioskCloudSyncConfig(
  schoolId: string,
  config: KioskCloudSyncConfig
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getConfigStorageKey(schoolId), JSON.stringify(config));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(KIOSK_CLOUD_EVENT, { detail: { schoolId, config } }));
    }
  } catch {
    // ignore quota errors
  }
}

export function subscribeKioskAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(kioskAuth, cb);
}

export async function signInForKioskCloudSync(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(kioskAuth, provider);
  return cred.user;
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function sanitizeBoardPayloadForFirestore(
  payload: KioskBroadcastPayload,
  boardId: string,
  ownerUid: string
): Omit<FirestoreKioskBoardDoc, 'createdAt' | 'updatedAt'> {
  const cleanLocations = (payload.locations || [])
    .slice(0, 50)
    .map((loc) => clampStr(loc, 120, 'Bölge'))
    .filter(Boolean);

  const dutyGroups: FirestoreDutyGroup[] = cleanLocations.map((loc, idx) => ({
    location: loc,
    teachers: Array.isArray(payload.shifted?.[idx])
      ? payload.shifted[idx]
          .slice(0, 30)
          .map((t) => clampStr(t, 120))
          .filter(Boolean)
      : [],
  }));

  const absentEntries = Object.entries(payload.absentStatusMap || {}).slice(0, 300);
  const absentStatusMap: Record<string, string> = {};
  absentEntries.forEach(([k, v]) => {
    const key = clampStr(k, 120);
    const val = clampStr(v, 80);
    if (key && val) absentStatusMap[key] = val;
  });

  const coverRows: KioskCoverRow[] = (payload.coverRows || []).slice(0, 300).map((row) => ({
    period: Math.max(1, Math.min(16, Math.round(Number(row.period) || 1))),
    absentTeacher: clampStr(row.absentTeacher, 120),
    status: clampStr(row.status, 80),
    lessonInfo: clampStr(row.lessonInfo, 160),
    coverTeacher: clampStr(row.coverTeacher, 120),
  }));

  const announcements: KioskAnnouncementItem[] = (payload.announcements || [])
    .slice(0, 20)
    .map((a) => ({
      id: clampStr(a.id, 80, `ann_${Date.now()}`),
      title: clampStr(a.title, 180, 'Duyuru'),
      body: clampStr(a.body, 1000),
      priority: a.priority === 'urgent' ? 'urgent' : 'normal',
      author: clampStr(a.author, 120, 'Okul Yönetimi'),
      createdAt: clampStr(a.createdAt, 60),
    }));

  const activeDays = (payload.activeDays || []).slice(0, 7).map((d) => ({
    id: Math.max(1, Math.min(7, Math.round(Number(d.id) || 1))),
    name: clampStr(d.name, 40, 'Gün'),
    periods: Math.max(1, Math.min(16, Math.round(Number(d.periods) || 8))),
  }));

  const periods = (payload.periods || [])
    .slice(0, 16)
    .map((p) => Math.max(1, Math.min(16, Math.round(Number(p) || 1))));

  const periodTimes: Record<string, { start: string; end: string }> = {};
  Object.entries(payload.periodTimes || {})
    .slice(0, 16)
    .forEach(([k, v]) => {
      const pKey = clampStr(String(k), 10);
      if (pKey && v && typeof v.start === 'string' && typeof v.end === 'string') {
        periodTimes[pKey] = {
          start: clampStr(v.start, 16),
          end: clampStr(v.end, 16),
        };
      }
    });

  const radarTeachers = (payload.radar?.teachers || [])
    .slice(0, 300)
    .map((t) => clampStr(t, 120))
    .filter(Boolean);
  const radarClasses = (payload.radar?.classes || [])
    .slice(0, 150)
    .map((c) => clampStr(c, 80))
    .filter(Boolean);

  let radarSlots: Record<string, string> = {};
  if (payload.radar?.classSlots && radarClasses.length > 0) {
    let slotCount = 0;
    for (let cIdx = 0; cIdx < radarClasses.length && slotCount < 8000; cIdx++) {
      const days = payload.radar.classSlots[cIdx] || [];
      for (let dIdx = 0; dIdx < Math.min(days.length, 7) && slotCount < 8000; dIdx++) {
        const periodsArr = days[dIdx] || [];
        for (let pIdx = 0; pIdx < Math.min(periodsArr.length, 16) && slotCount < 8000; pIdx++) {
          const cell = periodsArr[pIdx];
          if (cell) {
            radarSlots[`${cIdx}_${dIdx}_${pIdx}`] = clampStr(cell, 240);
            slotCount++;
          }
        }
      }
    }
  }

  const dateIso = /^\d{4}-\d{2}-\d{2}$/.test(payload.dateIso || '')
    ? payload.dateIso
    : new Date().toISOString().slice(0, 10);

  const docObj: Omit<FirestoreKioskBoardDoc, 'createdAt' | 'updatedAt'> = {
    v: 1,
    boardId: BOARD_ID_REGEX.test(boardId) ? boardId : generateStableBoardId(),
    ownerUid: clampStr(ownerUid, 128),
    isPublished: true,
    ts: Math.max(1, Math.round(Number(payload.ts) || Date.now())),
    schoolName: clampStr(payload.schoolName, 200, 'Okul Çalışma Alanı') || 'Okul Çalışma Alanı',
    academicYear: clampStr(payload.academicYear, 40),
    dateIso,
    weekDayId: Math.max(1, Math.min(7, Math.round(Number(payload.weekDayId) || 1))),
    isHoliday: Boolean(payload.isHoliday),
    isWeekend: Boolean(payload.isWeekend),
    todayAdmin: clampStr(payload.todayAdmin || '', 120),
    todayAdminRole: clampStr(payload.todayAdminRole || '', 80),
    locations: cleanLocations,
    dutyGroups,
    dutyTeacherCount: Math.max(0, Math.min(500, Math.round(Number(payload.dutyTeacherCount) || 0))),
    totalTeachers: Math.max(0, Math.min(500, Math.round(Number(payload.totalTeachers) || 0))),
    absentStatusMap,
    coverRows,
    announcements,
    activeDays,
    periods,
    periodTimes,
    radarTeachers,
    radarClasses,
    radarSlots,
  };

  // Guard 1 MiB Firestore document limit safely (< 850 KB serialized)
  try {
    if (JSON.stringify(docObj).length > 850000) {
      radarSlots = {};
      docObj.radarSlots = {};
    }
  } catch {
    docObj.radarSlots = {};
  }

  return docObj;
}

export function fromFirestoreBoardDoc(raw: FirestoreKioskBoardDoc): KioskBroadcastPayload {
  const activeDays = Array.isArray(raw.activeDays) ? raw.activeDays : [];
  const periods = Array.isArray(raw.periods) ? raw.periods : [];
  const locations = Array.isArray(raw.locations) ? raw.locations : [];
  const dutyGroups = Array.isArray(raw.dutyGroups) ? raw.dutyGroups : [];
  const shifted: string[][] = locations.map((_, idx) =>
    Array.isArray(dutyGroups[idx]?.teachers) ? dutyGroups[idx].teachers : []
  );

  const periodTimes: Record<number, { start: string; end: string }> = {};
  Object.entries(raw.periodTimes || {}).forEach(([k, v]) => {
    const num = Number(k);
    if (!Number.isNaN(num) && v) {
      periodTimes[num] = v;
    }
  });

  const radarTeachers = Array.isArray(raw.radarTeachers) ? raw.radarTeachers : [];
  const radarClasses = Array.isArray(raw.radarClasses) ? raw.radarClasses : [];
  const radarSlotsMap = raw.radarSlots || {};

  let radar: KioskBroadcastPayload['radar'];
  if (radarClasses.length > 0 && Object.keys(radarSlotsMap).length > 0) {
    const daysCount = Math.max(1, activeDays.length || 5);
    const periodsCount = Math.max(1, periods.length || 8);
    const classSlots: string[][][] = radarClasses.map((_, cIdx) => {
      const daysArr: string[][] = [];
      for (let dIdx = 0; dIdx < daysCount; dIdx++) {
        const pArr: string[] = [];
        for (let pIdx = 0; pIdx < periodsCount; pIdx++) {
          pArr.push(radarSlotsMap[`${cIdx}_${dIdx}_${pIdx}`] || '');
        }
        daysArr.push(pArr);
      }
      return daysArr;
    });
    radar = {
      teachers: radarTeachers,
      classes: radarClasses,
      classSlots,
    };
  }

  return {
    v: 1,
    ts: Number(raw.ts) || Date.now(),
    schoolName: raw.schoolName || 'Okul Dijital Panosu',
    academicYear: raw.academicYear || undefined,
    dateIso: raw.dateIso || new Date().toISOString().slice(0, 10),
    weekDayId: Number(raw.weekDayId) || 1,
    isHoliday: Boolean(raw.isHoliday),
    isWeekend: Boolean(raw.isWeekend),
    todayAdmin: raw.todayAdmin ? raw.todayAdmin : null,
    todayAdminRole: raw.todayAdminRole || undefined,
    locations,
    shifted,
    dutyTeacherCount: Number(raw.dutyTeacherCount) || 0,
    totalTeachers: Number(raw.totalTeachers) || 0,
    absentStatusMap: raw.absentStatusMap || {},
    coverRows: Array.isArray(raw.coverRows) ? raw.coverRows : [],
    announcements: Array.isArray(raw.announcements) ? raw.announcements : [],
    activeDays,
    periods,
    periodTimes,
    radar,
  };
}

export function computeKioskSyncFingerprint(payload: KioskBroadcastPayload): string {
  const { ts: _ignoredTs, ...stablePart } = payload;
  void _ignoredTs;
  const json = JSON.stringify(stablePart);
  let hash = 2166136261;
  for (let i = 0; i < json.length; i++) {
    hash ^= json.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${json.length}:${(hash >>> 0).toString(36)}`;
}

const knownExistingBoardDocs = new Set<string>();

export async function publishKioskBoardToCloud(params: {
  schoolId: string;
  boardId: string;
  payload: KioskBroadcastPayload;
  force?: boolean;
}): Promise<{ synced: boolean; skipped?: boolean; syncedAt?: number }> {
  const user = kioskAuth.currentUser;
  if (!user || !user.uid) {
    throw new Error('Canlı yayın için Google hesabıyla oturum açmanız gerekiyor.');
  }
  if (!user.emailVerified) {
    throw new Error('Google hesabınızın e-posta adresi doğrulanmış olmalıdır.');
  }

  const fingerprint = computeKioskSyncFingerprint(params.payload);
  const cfg = loadKioskCloudSyncConfig(params.schoolId);
  if (!params.force && cfg.lastFingerprint === fingerprint && cfg.boardId === params.boardId) {
    return { synced: false, skipped: true, syncedAt: cfg.lastSyncedAt };
  }

  const cleanDoc = sanitizeBoardPayloadForFirestore(params.payload, params.boardId, user.uid);
  const docPath = `${KIOSK_BOARDS_COLLECTION}/${cleanDoc.boardId}`;
  const docRef = doc(kioskDb, KIOSK_BOARDS_COLLECTION, cleanDoc.boardId);

  let existsInDb = knownExistingBoardDocs.has(cleanDoc.boardId);
  if (!existsInDb) {
    try {
      const snap = await getDoc(docRef);
      existsInDb = snap.exists();
      if (existsInDb) knownExistingBoardDocs.add(cleanDoc.boardId);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }
  }

  if (existsInDb) {
    const {
      v: _v,
      boardId: _bId,
      ownerUid: _oUid,
      ...mutableFields
    } = cleanDoc;
    void _v;
    void _bId;
    void _oUid;
    try {
      await updateDoc(docRef, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  } else {
    try {
      await setDoc(docRef, {
        ...cleanDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      knownExistingBoardDocs.add(cleanDoc.boardId);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }

  const syncedAt = Date.now();
  saveKioskCloudSyncConfig(params.schoolId, {
    enabled: true,
    boardId: cleanDoc.boardId,
    ownerUid: user.uid,
    lastSyncedAt: syncedAt,
    lastFingerprint: fingerprint,
  });

  return { synced: true, syncedAt };
}

export function subscribeToCloudKioskBoard(
  boardId: string,
  callbacks: {
    onData: (payload: KioskBroadcastPayload) => void;
    onNotFound: () => void;
    onError: (friendlyMessage: string) => void;
  }
): () => void {
  if (!BOARD_ID_REGEX.test(boardId)) {
    callbacks.onError('Geçersiz pano kimliği.');
    return () => {};
  }
  const docPath = `${KIOSK_BOARDS_COLLECTION}/${boardId}`;
  const docRef = doc(kioskDb, KIOSK_BOARDS_COLLECTION, boardId);

  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        callbacks.onNotFound();
        return;
      }
      const raw = snap.data() as FirestoreKioskBoardDoc;
      if (!raw || raw.v !== 1 || !raw.schoolName) {
        callbacks.onError('Buluttaki pano verisi okunamadı.');
        return;
      }
      callbacks.onData(fromFirestoreBoardDoc(raw));
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.GET, docPath);
      console.error('Firestore Error: ', JSON.stringify(info));
      callbacks.onError(
        'Canlı pano bağlantısı kurulamadı. İdare bilgisayarından canlı yayının başlatıldığından emin olun.'
      );
    }
  );
}
