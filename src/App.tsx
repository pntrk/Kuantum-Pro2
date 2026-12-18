import React, { Suspense, lazy, useState, useRef, useEffect, useMemo } from 'react';
import lodash from 'lodash';
const { debounce } = lodash;
import EditableText from './components/EditableText';
const DutyManager = lazy(() => import('./components/DutyManager'));
import { DeepPredictiveAnalysisModal } from './components/DeepPredictiveAnalysisModal';
import { QuantumTelemetryModal } from './components/QuantumTelemetryModal';
import { DistributionControlStrip } from './components/DistributionControlStrip';
import { ConflictInspectorModal } from './components/ConflictInspectorModal';
import { SpotlightPaletteModal } from './components/SpotlightPaletteModal';
import { SplitCompareModal } from './components/SplitCompareModal';
const ExportReportingModal = lazy(() =>
  import('./components/ExportReportingModal').then((m) => ({ default: m.ExportReportingModal }))
);
import { QuantumWorkerBridge } from './services/quantumWorkerBridge';
import { globalErrorHandler } from './services/globalErrorHandler';
import { backgroundTaskManager } from './services/backgroundTaskManager';
import { TaskType } from './types/taskManagerTypes';
import { CoreProgressState, WorkerRecoveryInfo } from './types/workerMessages';
import { ShadowAnalysisResult, DifficultyHeatmapMatrix, DeadEndWarning } from './types/shadowAnalysisTypes';
import { motion, AnimatePresence } from 'motion/react';
import { Play,  
  Check, HelpCircle, ArrowRight, ArrowDown, ClipboardCheck, Users, Calendar, AlertTriangle, Printer, FileSpreadsheet,
  Search, Save, Wand2, Lock, Unlock, FileText, FolderOpen, FilePlus,
  Book, Settings2, Settings, Clock, AlertCircle, LayoutGrid, Eraser, Presentation, Upload, CheckCircle2, 
  Plus, Trash2, Edit2, X, ArrowRightLeft, ArrowLeftRight, LayoutList, Ban, ChevronDown, ListFilter, Activity, Info, Download, Layers, MapPin, ImageIcon, ZoomIn, ZoomOut,
  Cpu, Brain, Paintbrush, Flame, ShieldAlert, Sparkles, TrendingUp, Gauge, Eye, EyeOff, Grid, Cloud, GripVertical, Maximize2, Minimize2, HardDrive, RefreshCw, Undo2, Redo2, RotateCcw,
  Award, Building2, Crown, GitCompare, Smartphone, LayoutDashboard } from 'lucide-react';
import { User } from 'firebase/auth';
import { GoogleDriveSyncModal } from './components/GoogleDriveSyncModal';
import { initDriveAuth, uploadDriveBackupFile, findDriveBackupFile, downloadDriveBackupFile, getStoredAccessToken, ensureValidAccessToken, isTokenValid, clearStoredAccessToken } from './services/googleDriveService';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { MobileTimelineView } from './components/MobileTimelineView';
import { MobileQuickActionSheet, MobileQuickActionTarget } from './components/MobileQuickActionSheet';
import { SwapSimulationModal } from './components/SwapSimulationModal';
import { EntityScheduleModal } from './components/EntityScheduleModal';
import { CourseCardEditorModal, CreatePoolCardOptions } from './components/CourseCardEditorModal';
import { SchoolSettingsStudio } from './components/SchoolSettingsStudio';
import { MebCurriculumWizardModal } from './components/MebCurriculumWizardModal';
import { MatrixContextMenu, MatrixContextMenuState } from './components/MatrixContextMenu';
import { MatrixPersonalizationPopover } from './components/MatrixPersonalizationPopover';
import { useAppPreferences } from './hooks/useAppPreferences';
import { findCompatiblePoolCardsForSlot, findSmartSlotsForLesson, SmartSlotCandidate } from './utils/smartSlotFinder';
import { DUTY_SYNC_EVENT, getBellSchedule } from './utils/liveSchoolRadarUtils';
import { buildKioskBroadcastPayload } from './utils/kioskShareUtils';
import {
  KIOSK_CLOUD_EVENT,
  loadKioskCloudSyncConfig,
  publishKioskBoardToCloud,
  saveKioskCloudSyncConfig,
  subscribeKioskAuth,
} from './services/kioskCloudSyncService';
import { processUploadedLogoFile, resolveSchoolLogoUrl, SchoolInfoData } from './utils/schoolLogoUtils';
import { getSubjectCardClasses, getSubjectColorSpec } from './utils/subjectColors';
import {
  isCardBlockLocked,
  setCardBlockLock,
  resolveContiguousBlockBounds,
  countLockedLessonBlocks,
} from './utils/cardLockUtils';
import {
  CoverAcknowledgement,
  LicensePlan,
  PayrollSettings,
  ScheduleScenario,
  SchoolAnnouncement,
  SchoolProfile,
  SoftConstraintProfile,
  USER_ROLE_LABELS,
  UserRole,
} from './types/saas';
import {
  acknowledgeCoverAssignment,
  addAnnouncement,
  captureCurrentDutyStorage,
  createDefaultLicense,
  createSchoolProfile,
  deleteAnnouncement,
  deleteSchoolProfile,
  ensureTenantRegistry,
  getActivePortalTeacher,
  getActiveUserRole,
  loadAnnouncements,
  loadCoverAcknowledgements,
  loadPayrollSettings,
  loadScenarios,
  loadSchoolWorkspaceSnapshot,
  loadSoftConstraintProfile,
  markAnnouncementRead,
  markOnboardingCompleted,
  restoreSchoolDutyStorageSnapshot,
  SAAS_LIVE_EVENTS,
  savePayrollSettings,
  saveScenarios,
  saveSchoolDutyStorageSnapshot,
  saveSchoolWorkspaceSnapshot,
  saveSoftConstraintProfile,
  setActivePortalTeacher,
  setActiveSchoolId,
  setActiveUserRole,
  upsertSchoolProfile,
} from './services/tenantService';
import { generateSampleSchoolTemplate } from './utils/sampleSchoolTemplates';
import { computeScheduleQualityReport } from './utils/scheduleQualityUtils';
import { ParsedExternalWorkspace } from './utils/externalFormatUtils';
import { SchoolOnboardingWizardModal } from './components/SchoolOnboardingWizardModal';
import { SchoolWorkspaceModal } from './components/SchoolWorkspaceModal';
import { QualityAndScenariosModal } from './components/QualityAndScenariosModal';
const DataImportHubModal = lazy(() =>
  import('./components/DataImportHubModal').then((m) => ({ default: m.DataImportHubModal }))
);
const EkDersPuantajModal = lazy(() =>
  import('./components/EkDersPuantajModal').then((m) => ({ default: m.EkDersPuantajModal }))
);
const TeacherMobilePortal = lazy(() =>
  import('./components/TeacherMobilePortal').then((m) => ({ default: m.TeacherMobilePortal }))
);
const SystemHealthAndVaultModal = lazy(() =>
  import('./components/SystemHealthAndVaultModal').then((m) => ({
    default: m.SystemHealthAndVaultModal,
  }))
);
const StaffroomKioskModal = lazy(() =>
  import('./components/StaffroomKioskModal').then((m) => ({ default: m.StaffroomKioskModal }))
);
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { AppShell, MainTabKey } from './components/AppShell';
import { createSnapshot, SnapshotPayload } from './services/snapshotVaultService';
import { AuditInput, RepairResult } from './utils/dataHealthAuditor';
import { DUTY_STORAGE_KEYS } from './services/tenantService';

export const normalizeTeacherName = (name: string, teachersList: string[] = [], shortNames: Record<string, string> = {}): string => {
  if (!name) return '';
  const trimmed = name.trim();
  if (teachersList.includes(trimmed)) return trimmed;
  
  for (const [fullName, shortName] of Object.entries(shortNames)) {
    if (shortName.toLocaleUpperCase('tr-TR') === trimmed.toLocaleUpperCase('tr-TR')) {
      return fullName;
    }
  }
  
  const upper = trimmed.toLocaleUpperCase('tr-TR');
  const found = teachersList.find(t => t.toLocaleUpperCase('tr-TR') === upper);
  if (found) return found;

  return trimmed;
};

export const normalizeSubjectName = (name: string, subjectsList: string[] = [], shortNames: Record<string, string> = {}): string => {
  if (!name) return '';
  const trimmed = name.trim();
  if (subjectsList.includes(trimmed)) return trimmed;

  for (const [fullName, shortName] of Object.entries(shortNames)) {
    if (shortName.toLocaleUpperCase('tr-TR') === trimmed.toLocaleUpperCase('tr-TR')) {
      return fullName;
    }
  }

  const upper = trimmed.toLocaleUpperCase('tr-TR');
  const found = subjectsList.find(s => s.toLocaleUpperCase('tr-TR') === upper);
  if (found) return found;

  return trimmed;
};

const generateId = () => Math.random().toString(36).substr(2, 9);

const DEFAULT_SETTINGS = {
  weekDays: [
    { id: 1, name: 'Pazartesi', active: true, periods: 9 },
    { id: 2, name: 'Salı', active: true, periods: 9 },
    { id: 3, name: 'Çarşamba', active: true, periods: 9 },
    { id: 4, name: 'Perşembe', active: true, periods: 9 },
    { id: 5, name: 'Cuma', active: true, periods: 9 },
    { id: 6, name: 'Cumartesi', active: false, periods: 4 },
    { id: 7, name: 'Pazar', active: false, periods: 0 }
  ],
  lessonTimes: Array.from({length: 15}).map((_, i) => ({
    start: `${String(8 + Math.floor(i * 0.8)).padStart(2, '0')}:${String((30 + (i * 50)) % 60).padStart(2, '0')}`,
    end: `${String(9 + Math.floor(i * 0.8)).padStart(2, '0')}:${String((10 + (i * 50)) % 60).padStart(2, '0')}`
  }))
};

const getColorForSubject = (subjectName: string, isElective?: boolean) => {
  return getSubjectCardClasses(subjectName, isElective);
};

const parseCellData = (valStr) => {
    if (!valStr || typeof valStr !== 'string') return null;
    try {
        const parsed = JSON.parse(valStr);
        const resolvedSpan = parsed.span || parsed.hours || 1;
        return {
            id: parsed.id || generateId(),
            teachers: Array.isArray(parsed.teachers) ? parsed.teachers : (parsed.teacher ? [parsed.teacher] : []),
            classes: Array.isArray(parsed.classes) ? parsed.classes : (parsed.cls ? [parsed.cls] : []),
            rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
            subject: parsed.subject || "",
            span: resolvedSpan,
            hours: parsed.hours || resolvedSpan,
            items: parsed.items || undefined,
            isElectiveGroup: Boolean(parsed.isElectiveGroup)
        };
    } catch (e) {
        const parts = valStr.split('::');
        const entity1 = parts[0] || '';
        const subj = parts[1] || '';
        return {
            id: generateId(),
            teachers: [entity1], 
            classes: [entity1], 
            rooms: [],
            subject: subj,
            span: 1,
            hours: 1,
            items: undefined,
            isElectiveGroup: false
        };
    }
};

const LOCAL_STORAGE_WORKSPACE_KEY = 'kuantum_pro_local_workspace_state';

export const isWorkspaceDataEmpty = (data: any): boolean => {
  if (!data) return true;
  const hasTeachers = Array.isArray(data.teachers) && data.teachers.length > 0;
  const hasClasses = Array.isArray(data.classes) && data.classes.length > 0;
  const hasSubjects = Array.isArray(data.subjects) && data.subjects.length > 0;
  const hasRooms = Array.isArray(data.rooms) && data.rooms.length > 0;
  const hasUnplaced = Array.isArray(data.unplacedCourses) && data.unplacedCourses.length > 0;
  const hasSchedules = data.schedules && Object.keys(data.schedules).length > 0 && 
    Object.values(data.schedules).some((ts: any) => Array.isArray(ts) && ts.some((row: any) => Array.isArray(row) && row.some((c: any) => Boolean(c && c !== ''))));
  const hasDutyAssignments = data.dutyData && data.dutyData.assignments && Object.keys(data.dutyData.assignments).length > 0;
  const hasSchoolInfo = Boolean(
    data.schoolInfo && (
      (data.schoolInfo.name && data.schoolInfo.name !== 'Belirtilmedi' && data.schoolInfo.name.trim() !== '') ||
      Boolean(data.schoolInfo.principal?.trim()) ||
      Boolean(data.schoolInfo.vicePrincipal?.trim()) ||
      Boolean(data.schoolInfo.logo?.trim())
    )
  );
  const hasSchoolSettings = Boolean(
    data.schoolSettings && (
      (Array.isArray(data.schoolSettings.weekDays) && data.schoolSettings.weekDays.some((d: any) => d && (d.periods !== 9 || !d.active || d.id >= 6))) ||
      JSON.stringify(data.schoolSettings) !== JSON.stringify(DEFAULT_SETTINGS)
    )
  );
  const hasConstraints = Boolean(
    data.constraints && Object.values(data.constraints).some((obj: any) => obj && Object.keys(obj).length > 0)
  );

  return !hasTeachers && !hasClasses && !hasSubjects && !hasRooms && !hasUnplaced && !hasSchedules && !hasDutyAssignments && !hasSchoolInfo && !hasSchoolSettings && !hasConstraints;
};

const rebuildClassAndRoomSchedules = (
  teacherSchedules: Record<string, string[][]>, 
  classesList: string[], 
  roomsList: string[]
) => {
  const newClassSchedules: Record<string, string[][]> = {};
  (classesList || []).forEach(c => {
    newClassSchedules[c] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
  });

  const newRoomSchedules: Record<string, string[][]> = {};
  (roomsList || []).forEach(r => {
    newRoomSchedules[r] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
  });

  if (teacherSchedules) {
    Object.entries(teacherSchedules).forEach(([teacher, days]) => {
      if (!Array.isArray(days)) return;
      days.forEach((day, dIdx) => {
        if (!Array.isArray(day)) return;
        day.forEach((cellVal, pIdx) => {
          if (cellVal && cellVal !== '') {
            const cData = parseCellData(cellVal);
            if (cData) {
              cData.classes?.forEach((c: string) => {
                if (!newClassSchedules[c]) {
                  newClassSchedules[c] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
                }
                if (newClassSchedules[c][dIdx]) {
                  const existingVal = newClassSchedules[c][dIdx][pIdx];
                  if (existingVal && existingVal !== '') {
                    const existingCard = parseCellData(existingVal);
                    if (existingCard && existingCard.id !== cData.id) {
                      const existingItems = existingCard.items || [existingCard];
                      const combinedCard = JSON.stringify({
                        id: `elective-${existingCard.id}-${cData.id}`,
                        teachers: Array.from(new Set([...(existingCard.teachers || []), ...(cData.teachers || [teacher])])),
                        classes: Array.from(new Set([...(existingCard.classes || []), ...(cData.classes || [c])])),
                        rooms: Array.from(new Set([...(existingCard.rooms || []), ...(cData.rooms || [])])),
                        subject: Array.from(new Set([existingCard.subject, cData.subject].filter(Boolean))).join(' / '),
                        span: Math.min(existingCard.span || 1, cData.span || 1),
                        hours: Math.min(existingCard.hours || 1, cData.hours || 1),
                        isElectiveGroup: true,
                        items: [...existingItems, cData]
                      });
                      newClassSchedules[c][dIdx][pIdx] = combinedCard;
                    }
                  } else {
                    newClassSchedules[c][dIdx][pIdx] = cellVal;
                  }
                }
              });
              cData.rooms?.forEach((r: string) => {
                if (!newRoomSchedules[r]) {
                  newRoomSchedules[r] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
                }
                if (newRoomSchedules[r][dIdx]) {
                  newRoomSchedules[r][dIdx][pIdx] = cellVal;
                }
              });
            }
          }
        });
      });
    });
  }

  return { newClassSchedules, newRoomSchedules };
};

export const syncSchedulesBiDirectionally = (
  rawSchedules: Record<string, any[][]>,
  rawClassSchedules: Record<string, any[][]>,
  teachersList: string[],
  classesList: string[],
  subjectsList: string[],
  shortNames: Record<string, string>
) => {
  const newSchedules: Record<string, any[][]> = {};
  (teachersList || []).forEach(t => {
    newSchedules[t] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
  });

  const newClassSchedules: Record<string, any[][]> = {};
  (classesList || []).forEach(c => {
    newClassSchedules[c] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
  });

  // 1. Öğretmen programlarını tara, isimleri normalize et ve sınıflara yansıt
  Object.entries(rawSchedules || {}).forEach(([teacherKey, sched]) => {
    const fullTeacher = normalizeTeacherName(teacherKey, teachersList, shortNames);
    if (!newSchedules[fullTeacher]) {
      newSchedules[fullTeacher] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
    }
    if (Array.isArray(sched)) {
      sched.forEach((daySched, dIdx) => {
        if (!Array.isArray(daySched)) return;
        daySched.forEach((cellVal, pIdx) => {
          if (cellVal && cellVal !== '') {
            const cData = parseCellData(cellVal);
            if (cData) {
              const normTeachers = (cData.teachers || []).map((t: string) => normalizeTeacherName(t, teachersList, shortNames));
              const effectiveTeachers = normTeachers.length > 0 ? normTeachers : [fullTeacher];
              const normSubject = normalizeSubjectName(cData.subject || '', subjectsList, shortNames);
              const updatedCard = JSON.stringify({
                ...cData,
                teachers: effectiveTeachers,
                subject: normSubject
              });
              
              effectiveTeachers.forEach((t: string) => {
                if (!newSchedules[t]) newSchedules[t] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
                if (newSchedules[t][dIdx]) newSchedules[t][dIdx][pIdx] = updatedCard;
              });

              (cData.classes || []).forEach((cName: string) => {
                if (newClassSchedules[cName] && newClassSchedules[cName][dIdx]) {
                  const existingVal = newClassSchedules[cName][dIdx][pIdx];
                  if (existingVal && existingVal !== '') {
                    const existingCard = parseCellData(existingVal);
                    if (existingCard && existingCard.id !== cData.id) {
                      const existingItems = existingCard.items || [existingCard];
                      const combinedCard = JSON.stringify({
                        id: `elective-${existingCard.id}-${cData.id}`,
                        teachers: Array.from(new Set([...(existingCard.teachers || []), ...effectiveTeachers])),
                        classes: Array.from(new Set([...(existingCard.classes || []), ...(cData.classes || [cName])])),
                        rooms: Array.from(new Set([...(existingCard.rooms || []), ...(cData.rooms || [])])),
                        subject: Array.from(new Set([existingCard.subject, normSubject].filter(Boolean))).join(' / '),
                        span: Math.min(existingCard.span || 1, cData.span || 1),
                        hours: Math.min(existingCard.hours || 1, cData.hours || 1),
                        isElectiveGroup: true,
                        items: [...existingItems, { ...cData, teachers: effectiveTeachers, subject: normSubject }]
                      });
                      newClassSchedules[cName][dIdx][pIdx] = combinedCard;
                    }
                  } else {
                    newClassSchedules[cName][dIdx][pIdx] = updatedCard;
                  }
                }
              });
            }
          }
        });
      });
    }
  });

  // 2. Sınıf programlarını tara (Sınıflara kısa isimle atanmış öğretmen ve dersleri tam isimle öğretmen ve ders matrislerine aktar)
  Object.entries(rawClassSchedules || {}).forEach(([cName, sched]) => {
    if (!newClassSchedules[cName]) {
      newClassSchedules[cName] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
    }
    if (Array.isArray(sched)) {
      sched.forEach((daySched, dIdx) => {
        if (!Array.isArray(daySched)) return;
        daySched.forEach((cellVal, pIdx) => {
          if (cellVal && cellVal !== '') {
            const cData = parseCellData(cellVal);
            if (cData) {
              if (cData.items && Array.isArray(cData.items)) {
                cData.items.forEach((itemCard: any) => {
                  const normT = (itemCard.teachers || []).map((t: string) => normalizeTeacherName(t, teachersList, shortNames));
                  const normSubj = normalizeSubjectName(itemCard.subject || '', subjectsList, shortNames);
                  const itemJson = JSON.stringify({
                    ...itemCard,
                    teachers: normT,
                    classes: itemCard.classes || [cName],
                    subject: normSubj
                  });
                  normT.forEach((tName: string) => {
                    if (!newSchedules[tName]) newSchedules[tName] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
                    if (newSchedules[tName][dIdx] && !newSchedules[tName][dIdx][pIdx]) {
                      newSchedules[tName][dIdx][pIdx] = itemJson;
                    }
                  });
                });
              } else {
                const normTeachers = (cData.teachers || []).map((t: string) => normalizeTeacherName(t, teachersList, shortNames));
                const effectiveTeachers = normTeachers.length > 0 ? normTeachers : (cData.teachers || []);
                const normSubject = normalizeSubjectName(cData.subject || '', subjectsList, shortNames);
                const effectiveClasses = (cData.classes && cData.classes.length > 0) ? cData.classes : [cName];
                const updatedCard = JSON.stringify({
                  ...cData,
                  teachers: effectiveTeachers,
                  classes: effectiveClasses,
                  subject: normSubject
                });
                if (newClassSchedules[cName] && newClassSchedules[cName][dIdx] && !newClassSchedules[cName][dIdx][pIdx]) {
                  newClassSchedules[cName][dIdx][pIdx] = updatedCard;
                }

                // İlgili öğretmenlerin programına tam isimle yaz (sadece henüz kart yerleşmemişse)
                effectiveTeachers.forEach((tName: string) => {
                  if (!newSchedules[tName]) newSchedules[tName] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
                  if (newSchedules[tName][dIdx] && !newSchedules[tName][dIdx][pIdx]) {
                    newSchedules[tName][dIdx][pIdx] = updatedCard;
                  }
                });
              }
            }
          }
        });
      });
    }
  });

  return { newSchedules, newClassSchedules };
};

const getInitialLocalWorkspace = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_WORKSPACE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && !isWorkspaceDataEmpty(parsed)) {
      return parsed;
    }
  } catch (e) {
    console.warn('Initial local workspace read warning:', e);
  }
  return null;
};

function App() {
  const initialWs = useMemo(() => getInitialLocalWorkspace(), []);

  const [mainTab, setMainTab] = useState(typeof window !== 'undefined' && window.innerWidth < 768 ? 'preview' : 'matrix');
  const [poolMenuOpen, setPoolMenuOpen] = useState(false);
  const [lockMenuOpen, setLockMenuOpen] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const toolbarMenusRef = useRef<HTMLDivElement>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  // ---- Commercial SaaS Multi-Tenant, Quality, Scenarios, Payroll & Portal State ----
  const initialRegistry = useMemo(() => ensureTenantRegistry(), []);
  const [schools, setSchools] = useState<SchoolProfile[]>(initialRegistry.schools);
  const [activeSchoolId, setActiveSchoolIdState] = useState<string>(initialRegistry.activeSchoolId);
  const [activeRole, setActiveRoleState] = useState<UserRole>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('portal') === 'teacher') return 'teacher';
    }
    return getActiveUserRole();
  });
  const [activePortalTeacher, setActivePortalTeacherState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tParam = params.get('teacher');
      if (tParam) return tParam;
    }
    return getActivePortalTeacher();
  });
  const [softProfile, setSoftProfile] = useState<SoftConstraintProfile>(() =>
    loadSoftConstraintProfile(initialRegistry.activeSchoolId)
  );
  const [scenarios, setScenarios] = useState<ScheduleScenario[]>(() =>
    loadScenarios(initialRegistry.activeSchoolId)
  );
  const [coverAcknowledgements, setCoverAcknowledgements] = useState<Record<string, CoverAcknowledgement>>(() =>
    loadCoverAcknowledgements(initialRegistry.activeSchoolId)
  );
  const [announcements, setAnnouncements] = useState<SchoolAnnouncement[]>(() =>
    loadAnnouncements(initialRegistry.activeSchoolId)
  );
  const [payrollSettings, setPayrollSettings] = useState<PayrollSettings>(() =>
    loadPayrollSettings(initialRegistry.activeSchoolId)
  );
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);
  const [qualityModalState, setQualityModalState] = useState<{
    open: boolean;
    tab: 'quality' | 'constraints' | 'scenarios';
  }>({ open: false, tab: 'quality' });
  const [isImportHubOpen, setIsImportHubOpen] = useState(false);
  const [isEkDersOpen, setIsEkDersOpen] = useState(false);
  const [healthVaultModalState, setHealthVaultModalState] = useState<{
    open: boolean;
    tab: 'health' | 'vault';
  }>({ open: false, tab: 'health' });
  const [isKioskBoardOpen, setIsKioskBoardOpen] = useState(false);

  const activeSchoolProfile = useMemo<SchoolProfile>(
    () => schools.find((s) => s.id === activeSchoolId) || schools[0],
    [schools, activeSchoolId]
  );

  useEffect(() => {
    if (!viewMenuOpen && !displayMenuOpen && !actionsMenuOpen) return;
    const handleOutsideClick = (ev: MouseEvent) => {
      if (toolbarMenusRef.current && !toolbarMenusRef.current.contains(ev.target as Node)) {
        setViewMenuOpen(false);
        setDisplayMenuOpen(false);
        setActionsMenuOpen(false);
      }
    };
    const handleEscape = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setViewMenuOpen(false);
        setDisplayMenuOpen(false);
        setActionsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [viewMenuOpen, displayMenuOpen, actionsMenuOpen]);
  const [isTimetableExpanded, setIsTimetableExpanded] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const toggleFocusMode = () => {
    setFocusMode((prev) => {
      const next = !prev;
      setIsTimetableExpanded(next);
      return next;
    });
  };
  useEffect(() => {
    if (!focusMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFocusMode(false);
        setIsTimetableExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusMode]);
  const [schoolSettings, setSchoolSettings] = useState(initialWs?.schoolSettings || DEFAULT_SETTINGS);
  const [workspaceKey, setWorkspaceKey] = useState(0);
  
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfoData>(initialWs?.schoolInfo || { name: 'Belirtilmedi', year: '2025-2026', principal: '', vicePrincipal: '', logo: '' });
  const [teachers, setTeachers] = useState<string[]>(initialWs?.teachers || []);
  const [classes, setClasses] = useState<string[]>(initialWs?.classes || []);
  const [subjects, setSubjects] = useState<string[]>(initialWs?.subjects || []);
  const [rooms, setRooms] = useState<string[]>(initialWs?.rooms || []); 
  const [shortNames, setShortNames] = useState<Record<string, string>>(initialWs?.shortNames || {}); 
  const [classTeachers, setClassTeachers] = useState<Record<string, string>>(initialWs?.classTeachers || {}); 
  
  const [schedules, setSchedules] = useState<Record<string, string[][]>>(initialWs?.schedules || {}); 
  const [classSchedules, setClassSchedules] = useState<Record<string, string[][]>>(() => {
    if (initialWs?.classSchedules && Object.keys(initialWs.classSchedules).length > 0) {
      return initialWs.classSchedules;
    }
    if (initialWs?.schedules && initialWs?.classes) {
      return rebuildClassAndRoomSchedules(initialWs.schedules, initialWs.classes, initialWs.rooms || []).newClassSchedules;
    }
    return {};
  }); 
  const [roomSchedules, setRoomSchedules] = useState<Record<string, string[][]>>(() => {
    if (initialWs?.roomSchedules && Object.keys(initialWs.roomSchedules).length > 0) {
      return initialWs.roomSchedules;
    }
    if (initialWs?.schedules && initialWs?.rooms) {
      return rebuildClassAndRoomSchedules(initialWs.schedules, initialWs.classes || [], initialWs.rooms).newRoomSchedules;
    }
    return {};
  }); 

  const subjectSchedules = useMemo(() => {
    const result: Record<string, any[][][]> = {};
    subjects.forEach(sub => {
      result[sub] = Array.from({length: 7}).map(() => Array(15).fill(null));
    });
    
    const seenCards = new Set<string>();
    
    const collectFromMatrix = (matrix: Record<string, any[][]>) => {
      if (!matrix) return;
      Object.entries(matrix).forEach(([_entity, entitySched]) => {
        if (!Array.isArray(entitySched)) return;
        entitySched.forEach((daySched, dIdx) => {
          if (!Array.isArray(daySched)) return;
          daySched.forEach((cellVal, pIdx) => {
            if (cellVal && cellVal !== '') {
              const cData = parseCellData(cellVal);
              if (cData && cData.subject) {
                // Kısa veya uzun ismi resmi tam derse normalize et
                const normSub = normalizeSubjectName(cData.subject, subjects, shortNames);
                if (result[normSub]) {
                  const cardKey = `${cData.id || ''}-${normSub}-${dIdx}-${pIdx}`;
                  if (!seenCards.has(cardKey)) {
                    seenCards.add(cardKey);
                    if (!result[normSub][dIdx][pIdx]) {
                      result[normSub][dIdx][pIdx] = [];
                    }
                    const normTeachers = (cData.teachers || []).map((t: string) => normalizeTeacherName(t, teachers, shortNames));
                    result[normSub][dIdx][pIdx].push({
                      ...cData,
                      subject: normSub,
                      teachers: normTeachers
                    });
                  }
                }
              }
            }
          });
        });
      });
    };

    // Hem öğretmen hem sınıf programlarını tara
    collectFromMatrix(schedules);
    collectFromMatrix(classSchedules);
    
    const finalResult: Record<string, string[][]> = {};
    subjects.forEach(sub => {
      finalResult[sub] = Array.from({length: 7}).map(() => Array(15).fill(''));
      for (let d = 0; d < 7; d++) {
        for (let p = 0; p < 15; p++) {
          const cards = result[sub]?.[d]?.[p];
          if (cards && cards.length > 0) {
            if (cards.length === 1) {
              finalResult[sub][d][p] = JSON.stringify(cards[0]);
            } else {
              const mergedTeachers: string[] = [];
              const mergedClasses: string[] = [];
              const mergedRooms: string[] = [];
              cards.forEach((c: any) => {
                c.teachers?.forEach((t: string) => { if (!mergedTeachers.includes(t)) mergedTeachers.push(t); });
                c.classes?.forEach((cl: string) => { if (!mergedClasses.includes(cl)) mergedClasses.push(cl); });
                c.rooms?.forEach((r: string) => { if (!mergedRooms.includes(r)) mergedRooms.push(r); });
              });
              
              finalResult[sub][d][p] = JSON.stringify({
                id: `merged-${sub}-${d}-${p}`,
                teachers: mergedTeachers,
                classes: mergedClasses,
                rooms: mergedRooms,
                subject: sub,
                span: 1,
                isMerged: true
              });
            }
          }
        }
      }
    });
    
    return finalResult;
  }, [schedules, classSchedules, subjects, teachers, shortNames]);

  const [lockedCells, setLockedCells] = useState(initialWs?.lockedCells || {}); 
  const [unplacedCourses, _setUnplacedCourses] = useState(initialWs?.unplacedCourses || []);
  const setUnplacedCourses = (action) => {
      _setUnplacedCourses(prev => {
          const nextState = typeof action === 'function' ? action(prev) : action;
          const seen = new Set();
          return nextState.filter(card => {
              if (!card || !card.id) return true; // Keep cards without id just in case
              if (seen.has(card.id)) return false;
              seen.add(card.id);
              return true;
          });
      });
  }; 
  const [constraints, setConstraints] = useState(initialWs?.constraints || { teachers: {}, classes: {}, subjects: {}, rooms: {} });
  const draggedItemRef = useRef<any>(null);

  // Safe Set-based calculation for total workload (Table + Pool) to prevent duplicate counting
  const calculateSafeTotalWorkload = (entityType: string, entityName: string) => {
      const processedIds = new Set<string>();
      let totalHours = 0;

      unplacedCourses.forEach(card => {
          if (!card || !card.id) return;
          let matches = false;
          if (entityType === 'teacher') {
            matches = (card.teachers || []).some((t: string) => normalizeTeacherName(t, teachers, shortNames) === normalizeTeacherName(entityName, teachers, shortNames));
          } else if (entityType === 'class') {
            matches = (card.classes || []).some((c: string) => c === entityName || c?.trim() === entityName?.trim());
          } else if (entityType === 'room') {
            matches = (card.rooms || []).includes(entityName);
          } else if (entityType === 'subject') {
            matches = normalizeSubjectName(card.subject || '', subjects, shortNames) === normalizeSubjectName(entityName, subjects, shortNames);
          }

          if (matches && !processedIds.has(card.id)) {
              processedIds.add(card.id);
              totalHours += parseInt(card.hours || 1, 10);
          }
      });

      const activeDays = schoolSettings.weekDays.filter(d => d.active);

      if (entityType === 'teacher') {
          const tSched = schedules[entityName] || (shortNames[entityName] && schedules[shortNames[entityName]]) || Object.entries(schedules).find(([k]) => normalizeTeacherName(k, teachers, shortNames) === normalizeTeacherName(entityName, teachers, shortNames))?.[1];
          if (tSched) {
              activeDays.forEach(day => {
                  const absDIdx = day.id - 1;
                  for (let pIdx = 0; pIdx < day.periods; pIdx++) {
                      const val = tSched[absDIdx]?.[pIdx];
                      if (val && val !== '') {
                          const cData = parseCellData(val);
                          if (cData && !processedIds.has(cData.id)) {
                              processedIds.add(cData.id);
                              let span = parseInt(cData.span || (cData as any).hours || 1, 10);
                              if (span <= 1) {
                                  let s = 1;
                                  while (pIdx + s < day.periods) {
                                      const nextVal = tSched[absDIdx]?.[pIdx + s];
                                      if (!nextVal) break;
                                      const nextCData = parseCellData(nextVal);
                                      if (nextCData && nextCData.id === cData.id) {
                                          s++;
                                      } else {
                                          break;
                                      }
                                  }
                                  span = s;
                              }
                              totalHours += span;
                              pIdx += span - 1;
                          }
                      }
                  }
              });
          }
      } else if (entityType === 'class') {
          const cSched = classSchedules[entityName] || Object.entries(classSchedules).find(([k]) => k?.trim() === entityName?.trim())?.[1];
          if (cSched) {
              activeDays.forEach(day => {
                  const absDIdx = day.id - 1;
                  for (let pIdx = 0; pIdx < day.periods; pIdx++) {
                      const val = cSched[absDIdx]?.[pIdx];
                      if (val && val !== '') {
                          const cData = parseCellData(val);
                          if (cData && !processedIds.has(cData.id)) {
                              processedIds.add(cData.id);
                              let span = parseInt(cData.span || (cData as any).hours || 1, 10);
                              if (span <= 1) {
                                  let s = 1;
                                  while (pIdx + s < day.periods) {
                                      const nextVal = cSched[absDIdx]?.[pIdx + s];
                                      if (!nextVal) break;
                                      const nextCData = parseCellData(nextVal);
                                      if (nextCData && nextCData.id === cData.id) {
                                          s++;
                                      } else {
                                          break;
                                      }
                                  }
                                  span = s;
                              }
                              totalHours += span;
                              pIdx += span - 1;
                          }
                      }
                  }
              });
          }
      } else if (entityType === 'room') {
          const rSched = roomSchedules[entityName];
          if (rSched) {
              activeDays.forEach(day => {
                  const absDIdx = day.id - 1;
                  for (let pIdx = 0; pIdx < day.periods; pIdx++) {
                      const val = rSched[absDIdx]?.[pIdx];
                      if (val && val !== '') {
                          const cData = parseCellData(val);
                          if (cData && !processedIds.has(cData.id)) {
                              processedIds.add(cData.id);
                              let span = parseInt(cData.span || (cData as any).hours || 1, 10);
                              if (span <= 1) {
                                  let s = 1;
                                  while (pIdx + s < day.periods) {
                                      const nextVal = rSched[absDIdx]?.[pIdx + s];
                                      if (!nextVal) break;
                                      const nextCData = parseCellData(nextVal);
                                      if (nextCData && nextCData.id === cData.id) {
                                          s++;
                                      } else {
                                          break;
                                      }
                                  }
                                  span = s;
                              }
                              totalHours += span;
                              pIdx += span - 1;
                          }
                      }
                  }
              });
          }
      } else if (entityType === 'subject') {
          Object.values(schedules).forEach(tSched => {
              activeDays.forEach(day => {
                  const absDIdx = day.id - 1;
                  for (let pIdx = 0; pIdx < day.periods; pIdx++) {
                      const val = tSched[absDIdx]?.[pIdx];
                      if (val && val !== '') {
                          const cData = parseCellData(val);
                          if (cData && normalizeSubjectName(cData.subject || '', subjects, shortNames) === normalizeSubjectName(entityName, subjects, shortNames) && !processedIds.has(cData.id)) {
                              processedIds.add(cData.id);
                              let span = parseInt(cData.span || (cData as any).hours || 1, 10);
                              if (span <= 1) {
                                  let s = 1;
                                  while (pIdx + s < day.periods) {
                                      const nextVal = tSched[absDIdx]?.[pIdx + s];
                                      if (!nextVal) break;
                                      const nextCData = parseCellData(nextVal);
                                      if (nextCData && nextCData.id === cData.id) {
                                          s++;
                                      } else {
                                          break;
                                      }
                                  }
                                  span = s;
                              }
                              totalHours += span;
                              pIdx += span - 1;
                          }
                      }
                  }
              });
          });
      }

      return totalHours;
  };





  // Global drag cleanup listener
  useEffect(() => {
    const clearIndicators = () => {
      draggedItemRef.current = null;
      document.querySelectorAll('.droppable-valid, .droppable-invalid').forEach(el => {
        el.classList.remove('droppable-valid', 'droppable-invalid');
      });
    };
    window.addEventListener('dragend', clearIndicators);
    window.addEventListener('drop', clearIndicators);
    return () => {
      window.removeEventListener('dragend', clearIndicators);
      window.removeEventListener('drop', clearIndicators);
    };
  }, []);

  // Keep teachers, classes, subjects, rooms in sync with all cards in schedules and unplacedCourses
  useEffect(() => {
    let changed = false;
    const currentTeachers = [...teachers];
    const currentClasses = [...classes];
    const currentSubjects = [...subjects];
    const currentRooms = [...rooms];

    const foundTeachers = new Set(currentTeachers);
    const foundClasses = new Set(currentClasses);
    const foundSubjects = new Set(currentSubjects);
    const foundRooms = new Set(currentRooms);

    // Scan unplacedCourses
    unplacedCourses.forEach(c => {
      if (c.subject && !foundSubjects.has(c.subject)) {
        foundSubjects.add(c.subject);
        changed = true;
      }
      c.teachers?.forEach(t => {
        if (t && !foundTeachers.has(t)) {
          foundTeachers.add(t);
          changed = true;
        }
      });
      c.classes?.forEach(cl => {
        if (cl && !foundClasses.has(cl)) {
          foundClasses.add(cl);
          changed = true;
        }
      });
      c.rooms?.forEach(r => {
        if (r && !foundRooms.has(r)) {
          foundRooms.add(r);
          changed = true;
        }
      });
    });

    // Scan schedules (placed cards)
    Object.values(schedules).forEach(teacherSched => {
      if (!Array.isArray(teacherSched)) return;
      teacherSched.forEach(daySched => {
        if (!Array.isArray(daySched)) return;
        daySched.forEach(cellVal => {
          if (cellVal && cellVal !== '') {
            const cData = parseCellData(cellVal);
            if (cData) {
              if (cData.subject && !foundSubjects.has(cData.subject)) {
                foundSubjects.add(cData.subject);
                changed = true;
              }
              cData.teachers?.forEach(t => {
                if (t && !foundTeachers.has(t)) {
                  foundTeachers.add(t);
                  changed = true;
                }
              });
              cData.classes?.forEach(cl => {
                if (cl && !foundClasses.has(cl)) {
                  foundClasses.add(cl);
                  changed = true;
                }
              });
              cData.rooms?.forEach(r => {
                if (r && !foundRooms.has(r)) {
                  foundRooms.add(r);
                  changed = true;
                }
              });
            }
          }
        });
      });
    });

    if (changed) {
      setSubjects(Array.from(foundSubjects).sort((a, b) => a.localeCompare(b, 'tr')));
      setTeachers(Array.from(foundTeachers).sort((a, b) => a.localeCompare(b, 'tr')));
      setClasses(Array.from(foundClasses).sort((a, b) => a.localeCompare(b, 'tr')));
      setRooms(Array.from(foundRooms).sort((a, b) => a.localeCompare(b, 'tr')));
    }
  }, [schedules, unplacedCourses, teachers, classes, subjects, rooms]);


  
  const [toast, setToast] = useState(null);
  const [previewType, setPreviewType] = useState('teacher'); 
  const [mobileSelectedDay, setMobileSelectedDay] = useState(0);
  const [mobileSelectedForSwap, setMobileSelectedForSwap] = useState<any>(null);
  const [mobileMatrixTab, setMobileMatrixTab] = useState<'timeline' | 'preview' | 'interactive' | 'pool'>('timeline');
  const [mobileQuickActionTarget, setMobileQuickActionTarget] = useState<MobileQuickActionTarget | null>(null);
  const [mobileMovingCard, setMobileMovingCard] = useState<MobileQuickActionTarget | null>(null);
  const [poolDragOver, setPoolDragOver] = useState(false);
  const [activeDragging, setActiveDragging] = useState<{ source: string; subject: string; hours: number; cardData?: any; sourceEntity?: string; dIdx?: number; pIdx?: number } | null>(null);
  const matrixScrollRef = useRef<HTMLDivElement | null>(null);
  const matrixDragGhostRef = useRef<HTMLDivElement | null>(null);
  const matrixPointerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const matrixPointerDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    dragObj: any;
    lastHitKey: string | null;
    overPool: boolean;
  } | null>(null);
  const matrixSuppressClickUntilRef = useRef<number>(0);
  const latestMatrixDragDepsRef = useRef<any>({});
  const [hoveredDropTarget, setHoveredDropTarget] = useState<{
    rowKey: string;
    dIdx: number;
    pIdx: number;
    blockSize: number;
    evaluation: { status: 'valid' | 'swap' | 'invalid'; isSwap: boolean; reason?: string; isPerfectSwap?: boolean };
    targetCardData?: any;
  } | null>(null);
  const [swapSimulationModal, setSwapSimulationModal] = useState<{
    isOpen: boolean;
    cardA: any;
    slotA: { entity: string; dIdx: number; pIdx: number; hours: number };
    cardB: any;
    slotB: { entity: string; dIdx: number; pIdx: number; hours: number };
    entityType?: 'teacher' | 'class' | 'room' | 'subject';
  } | null>(null);
  const [manualHistory, setManualHistory] = useState<Array<{
    schedules: Record<string, string[][]>;
    classSchedules: Record<string, string[][]>;
    roomSchedules: Record<string, string[][]>;
    unplacedCourses: any[];
    lockedCells: Record<string, boolean>;
    label: string;
  }>>([]);
  const [redoHistory, setRedoHistory] = useState<Array<{
    schedules: Record<string, string[][]>;
    classSchedules: Record<string, string[][]>;
    roomSchedules: Record<string, string[][]>;
    unplacedCourses: any[];
    lockedCells: Record<string, boolean>;
    label: string;
  }>>([]);
  const [tableZoom, setTableZoom] = useState(100);
  const [timetableSearchQuery, setTimetableSearchQuery] = useState('');
  const [timetableDensity, setTimetableDensity] = useState<'compact' | 'normal' | 'spacious'>(() => {
    try {
      const saved = localStorage.getItem('kuantum_matrix_density_v1');
      if (saved === 'compact' || saved === 'normal' || saved === 'spacious') return saved;
    } catch {
      // ignore
    }
    return 'normal';
  });
  useEffect(() => {
    try {
      localStorage.setItem('kuantum_matrix_density_v1', timetableDensity);
    } catch {
      // ignore
    }
  }, [timetableDensity]);
  const [hoveredCardSubject, setHoveredCardSubject] = useState<string | null>(null);
  const [showMiniMatrix, setShowMiniMatrix] = useState<boolean>(true);
  const [deepLearningActive, setDeepLearningActive] = useState(false);
  const [deepLearningStats, setDeepLearningStats] = useState({ learnedPaths: 0, bottlenecks: 0 });
  const [shadowAnalysis, setShadowAnalysis] = useState<ShadowAnalysisResult | null>(null);
  const [difficultyHeatmap, setDifficultyHeatmap] = useState<DifficultyHeatmapMatrix | null>(null);
  const [deadEndWarnings, setDeadEndWarnings] = useState<DeadEndWarning[]>([]);
  const [isDeepModalOpen, setIsDeepModalOpen] = useState(false);
  const [isRunningDeepAnalysis, setIsRunningDeepAnalysis] = useState(false);
  const shadowWorkerRef = useRef<Worker | null>(null);
  const currentShadowJobIdRef = useRef<number>(0);
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  
  const [settingTab, setSettingTab] = useState('info');
  const [settingMenuMobileOpen, setSettingMenuMobileOpen] = useState(false);
  const [teacherSelectModal, setTeacherSelectModal] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [newItemName, setNewItemName] = useState("");
  const [constraintModal, setConstraintModal] = useState(null);


  const [constraintTargets, setConstraintTargets] = useState([]);
  const [showConstraintTargets, setShowConstraintTargets] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [conflictReport, setConflictReport] = useState(null);
  const [paintState, setPaintState] = useState({ isPainting: false, targetClosed: false }); 
  const [confirmDialog, setConfirmDialog] = useState(null);
  
  const [distributeState, setDistributeState] = useState({ isRunning: false, progress: 0, phase: '', activeCoresCount: 4, recoveryCount: 0 });
  const [selectedCoreCount, setSelectedCoreCount] = useState<number>(navigator.hardwareConcurrency || 4);
  const [coreStates, setCoreStates] = useState<Array<CoreProgressState>>([]);
  const [initialDistributeUnplacedCount, setInitialDistributeUnplacedCount] = useState<number>(0);
  const [inspectingCard, setInspectingCard] = useState<any>(null);

  // Spotlight, Split View & Quick Constraint Brush
  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
  const [isSplitCompareOpen, setIsSplitCompareOpen] = useState(false);
  const [splitCompareInitialA, setSplitCompareInitialA] = useState<{ type: 'teacher' | 'class' | 'room'; name: string } | null>(null);
  const [splitCompareInitialB, setSplitCompareInitialB] = useState<{ type: 'teacher' | 'class' | 'room'; name: string } | null>(null);
  const { matrixPrefs } = useAppPreferences();
  const [mebWizardOpen, setMebWizardOpen] = useState(false);
  const [matrixContextMenu, setMatrixContextMenu] = useState<MatrixContextMenuState | null>(null);
  const [highlightedSmartSlots, setHighlightedSmartSlots] = useState<{
    rowKey: string;
    sourceDIdx: number;
    sourcePIdx: number;
    blockSize: number;
    targetValue: string;
    slots: SmartSlotCandidate[];
  } | null>(null);
  const [highlightedEntity, setHighlightedEntity] = useState<string | null>(null);
  const [mobileSelectedEntity, setMobileSelectedEntity] = useState<string>('');

  const paintStateRef = useRef({ isPainting: false, targetClosed: false });

  
  // Heatmap Overlay & Filter States (Shadow Heatmap UI)
  const [heatmapOverlayActive, setHeatmapOverlayActive] = useState(false);
  const [heatmapOverlayMode, setHeatmapOverlayMode] = useState<'combined' | 'school_load' | 'unplaced_contention'>('combined');
  const [heatmapOverlayOpacity, setHeatmapOverlayOpacity] = useState(65);
  const [highlightedHeatmapPeriod, setHighlightedHeatmapPeriod] = useState<{ dayId: number; pIdx: number } | null>(null);

  // Pool Filter & Search States (Bottleneck Warning Badges)
  const [poolRiskFilter, setPoolRiskFilter] = useState<'all' | 'dead_end' | 'critical_bottleneck' | 'optimal'>('all');
  const [poolSortMode, setPoolSortMode] = useState<'risk' | 'hours' | 'teacher' | 'subject'>('risk');
  const [poolSearchQuery, setPoolSearchQuery] = useState('');

  const [poolForm, setPoolForm] = useState({ teachers: [], classes: [], rooms: [], subject: '', format: '2', editingId: null });
  const [modalPoolForm, setModalPoolForm] = useState({ teachers: [], classes: [], rooms: [], subject: "", format: "2", editingId: null });
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const programInputRef = useRef<HTMLInputElement | null>(null);
  const generalSettingsInputRef = useRef<HTMLInputElement | null>(null);
  const [lastGeneralSettingsSaved, setLastGeneralSettingsSaved] = useState<string | null>(null);
  
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [driveUser, setDriveUser] = useState<User | null>(() => {
    try {
      const cached = localStorage.getItem('kuantum_google_drive_user_cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [driveToken, setDriveToken] = useState<string | null>(() => {
    return isTokenValid() ? getStoredAccessToken(true) : null;
  });
  const [isBooting, setIsBooting] = useState<boolean>(true);
  const [bootProgress, setBootProgress] = useState<number>(8);
  const [bootStatusText, setBootStatusText] = useState<string>('Çalışma alanı hazırlanıyor...');
  const [isReconnectingDrive, setIsReconnectingDrive] = useState<boolean>(false);

  const showToast = (message, type = 'success') => {
    setToast({ message: String(message), type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const unsubscribe = initDriveAuth((user, token) => {
      setDriveUser(user);
      setDriveToken(token);
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (schoolInfo?.principal !== undefined) {
      try {
        localStorage.setItem('ataturk_principal_name', schoolInfo.principal);
      } catch (e) {}
    }
  }, [schoolInfo?.principal]);

  const getFullBackupData = () => {
    let dutyData: any = undefined;
    try {
      const dutyBackupRaw = localStorage.getItem('ataturk_duty_backup_json');
      const dutyLockedAssignments = localStorage.getItem('ataturk_duty_locked_assignments');
      if (dutyBackupRaw) {
        dutyData = JSON.parse(dutyBackupRaw);
        if (dutyLockedAssignments) {
          try {
            dutyData.lockedAssignments = JSON.parse(dutyLockedAssignments);
          } catch (e) {}
        }
        try {
          const liveStatuses = localStorage.getItem('ataturk_teacher_statuses');
          if (liveStatuses) dutyData.teacherStatuses = JSON.parse(liveStatuses);
          const liveCovers = localStorage.getItem('ataturk_cover_assignments');
          if (liveCovers) dutyData.coverAssignments = JSON.parse(liveCovers);
          const liveCoverLocks = localStorage.getItem('ataturk_cover_locked_keys');
          if (liveCoverLocks) dutyData.lockedCoverKeys = JSON.parse(liveCoverLocks);
          const liveCoverBatches = localStorage.getItem('ataturk_cover_batches');
          if (liveCoverBatches) dutyData.coverBatchesByDate = JSON.parse(liveCoverBatches);
        } catch (e) {}
        const academicStart = localStorage.getItem('ataturk_duty_academic_start_date');
        const rotateTeach = localStorage.getItem('ataturk_duty_rotate_teachers');
        const altAdmins = localStorage.getItem('ataturk_duty_alternate_admins');

        if (!dutyData.academicYearStartDate && academicStart) {
          dutyData.academicYearStartDate = academicStart;
        }
        if (dutyData.rotateTeachers === undefined && rotateTeach !== null) {
          dutyData.rotateTeachers = rotateTeach === 'true';
        }
        if (dutyData.alternateAdmins === undefined && altAdmins !== null) {
          dutyData.alternateAdmins = altAdmins === 'true';
        }
        if (!dutyData.printSettings) {
          dutyData.printSettings = {};
        }
        if (!dutyData.printSettings.academicYearStartDate && academicStart) {
          dutyData.printSettings.academicYearStartDate = academicStart;
        }
        if (dutyData.printSettings.rotateTeachers === undefined && rotateTeach !== null) {
          dutyData.printSettings.rotateTeachers = rotateTeach === 'true';
        }
        if (dutyData.printSettings.alternateAdmins === undefined && altAdmins !== null) {
          dutyData.printSettings.alternateAdmins = altAdmins === 'true';
        }
      } else {
        const dutyLocations = localStorage.getItem('ataturk_duty_locations');
        const dutyAssignments = localStorage.getItem('ataturk_duty_assignments');
        const exemptTeachers = localStorage.getItem('ataturk_exempt_teachers');
        const dutyAdmins = localStorage.getItem('ataturk_duty_admins');
        const adminSchedule = localStorage.getItem('ataturk_admin_schedule');
        const adminRoles = localStorage.getItem('ataturk_admin_roles');
        const generalRules = localStorage.getItem('ataturk_general_rules');
        const attentionRules = localStorage.getItem('ataturk_attention_rules');
        const principalName = localStorage.getItem('ataturk_principal_name');
        const principalTitle = localStorage.getItem('ataturk_principal_title');
        const teacherStatuses = localStorage.getItem('ataturk_teacher_statuses');
        const coverAssignments = localStorage.getItem('ataturk_cover_assignments');
        const lockedCoverKeys = localStorage.getItem('ataturk_cover_locked_keys');
        const coverBatchesByDate = localStorage.getItem('ataturk_cover_batches');
        const userHolidays = localStorage.getItem('ataturk_duty_user_holidays');
        const printStart = localStorage.getItem('ataturk_duty_print_start');
        const printEnd = localStorage.getItem('ataturk_duty_print_end');
        const academicStart = localStorage.getItem('ataturk_duty_academic_start_date');
        const rotateTeach = localStorage.getItem('ataturk_duty_rotate_teachers');
        const altAdmins = localStorage.getItem('ataturk_duty_alternate_admins');
        const showWeekendsVal = localStorage.getItem('ataturk_duty_show_weekends');
        const markHoliVal = localStorage.getItem('ataturk_duty_mark_holidays');
        const fontSizeVal = localStorage.getItem('ataturk_duty_print_fontsize');
        const orientationVal = localStorage.getItem('ataturk_duty_print_orientation');
        const pageSizeVal = localStorage.getItem('ataturk_duty_print_pagesize');
        const marginVal = localStorage.getItem('ataturk_duty_print_margin');
        const rowsPerPageVal = localStorage.getItem('ataturk_duty_print_rows_per_page');

        if (dutyLocations || dutyAssignments || dutyLockedAssignments) {
          dutyData = {
            locations: dutyLocations ? JSON.parse(dutyLocations) : undefined,
            assignments: dutyAssignments ? JSON.parse(dutyAssignments) : undefined,
            lockedAssignments: dutyLockedAssignments ? JSON.parse(dutyLockedAssignments) : undefined,
            exemptTeachers: exemptTeachers ? JSON.parse(exemptTeachers) : undefined,
            admins: dutyAdmins ? JSON.parse(dutyAdmins) : undefined,
            adminSchedule: adminSchedule ? JSON.parse(adminSchedule) : undefined,
            adminRoles: adminRoles ? JSON.parse(adminRoles) : undefined,
            generalRules,
            attentionRules,
            userHolidays: userHolidays ? JSON.parse(userHolidays) : undefined,
            principal: { name: principalName, title: principalTitle },
            teacherStatuses: teacherStatuses ? JSON.parse(teacherStatuses) : undefined,
            coverAssignments: coverAssignments ? JSON.parse(coverAssignments) : undefined,
            lockedCoverKeys: lockedCoverKeys ? JSON.parse(lockedCoverKeys) : undefined,
            coverBatchesByDate: coverBatchesByDate ? JSON.parse(coverBatchesByDate) : undefined,
            printSettings: {
              printStartDate: printStart || undefined,
              printEndDate: printEnd || undefined,
              academicYearStartDate: academicStart || undefined,
              rotateTeachers: rotateTeach !== null ? rotateTeach === 'true' : true,
              alternateAdmins: altAdmins !== null ? altAdmins === 'true' : false,
              showWeekends: showWeekendsVal !== null ? showWeekendsVal === 'true' : true,
              markHolidays: markHoliVal !== null ? markHoliVal === 'true' : true,
              printFontSize: fontSizeVal || undefined,
              printOrientation: orientationVal || undefined,
              printPageSize: pageSizeVal || undefined,
              printMargin: marginVal || undefined,
              printRowsPerPage: rowsPerPageVal ? Number(rowsPerPageVal) : undefined
            }
          };
        }
      }
    } catch (e) {
      console.error('Duty backup data pack error:', e);
    }

    const effectivePrincipalName = schoolInfo?.principal || (dutyData?.principal?.name) || (typeof localStorage !== 'undefined' ? localStorage.getItem('ataturk_principal_name') : '') || '';
    const safeSchoolInfo = {
      name: schoolInfo?.name || 'Belirtilmedi',
      year: schoolInfo?.year || '2025-2026',
      principal: effectivePrincipalName,
      vicePrincipal: schoolInfo?.vicePrincipal || '',
      logo: schoolInfo?.logo || ''
    };

    if (dutyData) {
      if (!dutyData.principal) {
        dutyData.principal = { name: effectivePrincipalName, title: (typeof localStorage !== 'undefined' ? localStorage.getItem('ataturk_principal_title') : null) || 'Okul Müdürü' };
      } else if (!dutyData.principal.name && effectivePrincipalName) {
        dutyData.principal.name = effectivePrincipalName;
      }
    }

    return { 
      version: '2.0',
      exportedAt: new Date().toISOString(),
      schoolSettings, 
      schoolInfo: safeSchoolInfo, 
      teachers, 
      classes, 
      subjects, 
      rooms, 
      shortNames,
      classTeachers,
      schedules, 
      classSchedules, 
      roomSchedules, 
      lockedCells, 
      unplacedCourses, 
      constraints,
      dutyData,
      kioskCloudBoardId: loadKioskCloudSyncConfig(activeSchoolId)?.boardId || ''
    };
  };

  const applyFullBackupData = (rawParsedData: any, silent: boolean = false) => {
    let parsedData = rawParsedData;
    if (typeof parsedData === 'string') {
      try {
        parsedData = JSON.parse(parsedData);
      } catch (e) {
        console.error('applyFullBackupData JSON parse error:', e);
        if (!silent) showToast("Yedek dosyası verisi okunamadı.", "error");
        return;
      }
    }

    if (!parsedData || typeof parsedData !== 'object') {
      if (!silent) showToast("Geçersiz veya boş yedek dosyası içeriği.", "error");
      return;
    }

    // Unwrap if wrapped in data or appData
    if (parsedData.data && typeof parsedData.data === 'object' && (parsedData.data.teachers || parsedData.data.schedules || parsedData.data.schoolSettings || parsedData.data.schoolInfo)) {
      parsedData = parsedData.data;
    } else if (parsedData.appData && typeof parsedData.appData === 'object' && (parsedData.appData.teachers || parsedData.appData.schedules || parsedData.appData.schoolSettings || parsedData.appData.schoolInfo)) {
      parsedData = parsedData.appData;
    }

    const hasTeachers = Array.isArray(parsedData.teachers) && parsedData.teachers.length > 0;
    const hasClasses = Array.isArray(parsedData.classes) && parsedData.classes.length > 0;
    const hasSubjects = Array.isArray(parsedData.subjects) && parsedData.subjects.length > 0;
    const hasRooms = Array.isArray(parsedData.rooms) && parsedData.rooms.length > 0;
    const hasSchedules = parsedData.schedules && Object.keys(parsedData.schedules).length > 0;
    const hasUnplaced = Array.isArray(parsedData.unplacedCourses) && parsedData.unplacedCourses.length > 0;
    const hasDuty = Boolean(parsedData.dutyData);
    const hasSchoolSettings = Boolean(parsedData.schoolSettings);
    const hasSchoolInfo = Boolean(parsedData.schoolInfo && typeof parsedData.schoolInfo === 'object');
    const hasConstraints = Boolean(parsedData.constraints && typeof parsedData.constraints === 'object' && Object.keys(parsedData.constraints).length > 0);

    const isGeneralOnly = parsedData.backupType === 'general_settings' || (!hasSchedules && (hasSchoolSettings || hasSchoolInfo || hasTeachers || hasClasses || hasSubjects || hasRooms));

    if (hasTeachers || hasClasses || hasSubjects || hasRooms || hasSchedules || hasUnplaced || hasSchoolSettings || hasSchoolInfo || hasConstraints || hasDuty) {
      if (parsedData.schoolSettings) {
        setSchoolSettings({
          ...DEFAULT_SETTINGS,
          ...parsedData.schoolSettings,
          weekDays: parsedData.schoolSettings.weekDays || DEFAULT_SETTINGS.weekDays,
          lessonTimes: parsedData.schoolSettings.lessonTimes || DEFAULT_SETTINGS.lessonTimes
        });
      }

      if (parsedData.schoolInfo) {
        const loadedInfo = {
          name: parsedData.schoolInfo.name || 'Belirtilmedi',
          year: parsedData.schoolInfo.year || '2025-2026',
          principal: parsedData.schoolInfo.principal || parsedData.dutyData?.principal?.name || '',
          vicePrincipal: parsedData.schoolInfo.vicePrincipal || '',
          logo: parsedData.schoolInfo.logo || ''
        };
        setSchoolInfo(loadedInfo);
        if (loadedInfo.principal) {
          localStorage.setItem('ataturk_principal_name', loadedInfo.principal);
        }
      } else if (parsedData.dutyData?.principal?.name) {
        setSchoolInfo(prev => ({ ...prev, principal: parsedData.dutyData.principal.name }));
        localStorage.setItem('ataturk_principal_name', parsedData.dutyData.principal.name);
      }
      
      const loadedTeachers = parsedData.teachers || [];
      const loadedClasses = parsedData.classes || [];
      const loadedSubjects = parsedData.subjects || [];
      const loadedRooms = parsedData.rooms || [];
      const loadedSchedules = parsedData.schedules || {};
      
      if (Array.isArray(parsedData.teachers)) {
        setTeachers(loadedTeachers);
        if (isGeneralOnly) {
          setSchedules(prev => {
            const next = { ...prev };
            loadedTeachers.forEach((t: string) => {
              if (!next[t]) next[t] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
            });
            return next;
          });
        }
      }
      if (Array.isArray(parsedData.classes)) {
        setClasses(loadedClasses);
        if (isGeneralOnly) {
          setClassSchedules(prev => {
            const next = { ...prev };
            loadedClasses.forEach((c: string) => {
              if (!next[c]) next[c] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
            });
            return next;
          });
        }
      }
      if (Array.isArray(parsedData.subjects)) {
        setSubjects(loadedSubjects);
      }
      if (Array.isArray(parsedData.rooms)) {
        setRooms(loadedRooms);
        if (isGeneralOnly) {
          setRoomSchedules(prev => {
            const next = { ...prev };
            loadedRooms.forEach((r: string) => {
              if (!next[r]) next[r] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
            });
            return next;
          });
        }
      }
      if (parsedData.classTeachers && typeof parsedData.classTeachers === 'object') {
        setClassTeachers(parsedData.classTeachers);
      }
      if (parsedData.shortNames && typeof parsedData.shortNames === 'object') {
        setShortNames(parsedData.shortNames);
      }

      let loadedClassSchedules = parsedData.classSchedules;
      let loadedRoomSchedules = parsedData.roomSchedules;

      if (!isGeneralOnly && hasSchedules) {
        setSchedules(loadedSchedules);

        const hasValidClassCards = loadedClassSchedules && Object.values(loadedClassSchedules).some((grid: any) => 
          Array.isArray(grid) && grid.some((r: any) => Array.isArray(r) && r.some((c: any) => Boolean(c && c !== '')))
        );

        if (!hasValidClassCards && hasSchedules) {
          const rebuilt = rebuildClassAndRoomSchedules(loadedSchedules, loadedClasses, loadedRooms);
          loadedClassSchedules = rebuilt.newClassSchedules;
          loadedRoomSchedules = rebuilt.newRoomSchedules;
        }

        setClassSchedules(loadedClassSchedules || {});
        setRoomSchedules(loadedRoomSchedules || {});
      }

      if (parsedData.lockedCells && typeof parsedData.lockedCells === 'object') {
        setLockedCells(parsedData.lockedCells);
      }
      
      let migratedUnplaced = unplacedCourses;
      if (Array.isArray(parsedData.unplacedCourses)) {
        const rawUnplaced = parsedData.unplacedCourses;
        migratedUnplaced = rawUnplaced.map((c: any) => ({
          id: c.id || generateId(),
          teachers: Array.isArray(c.teachers) ? c.teachers : (c.teacher ? [c.teacher] : []),
          classes: Array.isArray(c.classes) ? c.classes : (c.cls ? [c.cls] : []),
          rooms: Array.isArray(c.rooms) ? c.rooms : [],
          subject: c.subject || '',
          hours: c.hours || 1,
          failCount: c.failCount || 0
        }));
        setUnplacedCourses(migratedUnplaced);
      }

      if (parsedData.constraints && typeof parsedData.constraints === 'object') {
        setConstraints(parsedData.constraints);
      }

      // Save locally immediately to guarantee state survival across reloads and tab closures
      try {
        localStorage.setItem(LOCAL_STORAGE_WORKSPACE_KEY, JSON.stringify({
          schoolSettings: parsedData.schoolSettings || schoolSettings || DEFAULT_SETTINGS,
          schoolInfo: parsedData.schoolInfo || schoolInfo,
          teachers: parsedData.teachers || teachers,
          classes: parsedData.classes || classes,
          subjects: parsedData.subjects || subjects,
          rooms: parsedData.rooms || rooms,
          shortNames: parsedData.shortNames || shortNames,
          classTeachers: parsedData.classTeachers || classTeachers,
          schedules: !isGeneralOnly && hasSchedules ? loadedSchedules : schedules,
          classSchedules: !isGeneralOnly && hasSchedules ? (loadedClassSchedules || classSchedules) : classSchedules,
          roomSchedules: !isGeneralOnly && hasSchedules ? (loadedRoomSchedules || roomSchedules) : roomSchedules,
          lockedCells: parsedData.lockedCells || lockedCells,
          unplacedCourses: Array.isArray(parsedData.unplacedCourses) ? migratedUnplaced : unplacedCourses,
          constraints: parsedData.constraints || constraints
        }));
      } catch (e) {
        console.warn('Local workspace save warning:', e);
      }

      // Retrieve any currently locked duty assignments in the browser to preserve them across imports
      let currentLocked: Record<string, string[]> = {};
      try {
        const rawLocked = localStorage.getItem('ataturk_duty_locked_assignments');
        if (rawLocked) currentLocked = JSON.parse(rawLocked);
      } catch (e) {}

      if (parsedData.dutyData) {
        const dd = parsedData.dutyData;
        const incomingLocked = dd.lockedAssignments || dd.lockedDutyAssignments || {};
        const mergedLocked = { ...currentLocked, ...incomingLocked };

        let assignmentsToSave = dd.assignments || dd.dutyAssignments;
        if (assignmentsToSave && Object.keys(mergedLocked).length > 0) {
          const nextAssignments = { ...assignmentsToSave };
          Object.entries(mergedLocked).forEach(([slotKey, lockedList]) => {
            if (Array.isArray(lockedList) && lockedList.length > 0) {
              nextAssignments[slotKey] = Array.from(new Set([...(nextAssignments[slotKey] || []), ...lockedList]));
            }
          });
          assignmentsToSave = nextAssignments;
        } else if (!assignmentsToSave && Object.keys(mergedLocked).length > 0) {
          try {
            const rawCurr = localStorage.getItem('ataturk_duty_assignments');
            const currAssignments = rawCurr ? JSON.parse(rawCurr) : {};
            assignmentsToSave = { ...currAssignments, ...mergedLocked };
          } catch (e) {
            assignmentsToSave = { ...mergedLocked };
          }
        }

        if (dd.locations || dd.dutyLocations) {
          localStorage.setItem('ataturk_duty_locations', JSON.stringify(dd.locations || dd.dutyLocations));
        }
        if (assignmentsToSave) {
          localStorage.setItem('ataturk_duty_assignments', JSON.stringify(assignmentsToSave));
        }
        if (Object.keys(mergedLocked).length > 0) {
          localStorage.setItem('ataturk_duty_locked_assignments', JSON.stringify(mergedLocked));
        }
        if (dd.exemptTeachers) {
          localStorage.setItem('ataturk_exempt_teachers', JSON.stringify(dd.exemptTeachers));
        }
        if (dd.admins || dd.dutyAdmins) {
          localStorage.setItem('ataturk_duty_admins', JSON.stringify(dd.admins || dd.dutyAdmins));
        }
        if (dd.adminSchedule) {
          localStorage.setItem('ataturk_admin_schedule', JSON.stringify(dd.adminSchedule));
        }
        if (dd.adminRoles) {
          localStorage.setItem('ataturk_admin_roles', JSON.stringify(dd.adminRoles));
        }
        if (dd.generalRules) {
          localStorage.setItem('ataturk_general_rules', dd.generalRules);
        }
        if (dd.attentionRules) {
          localStorage.setItem('ataturk_attention_rules', dd.attentionRules);
        }
        if (dd.principal?.name || dd.principalName) {
          localStorage.setItem('ataturk_principal_name', dd.principal?.name || dd.principalName);
        }
        if (dd.principal?.title || dd.principalTitle) {
          localStorage.setItem('ataturk_principal_title', dd.principal?.title || dd.principalTitle);
        }
        if (dd.teacherStatuses) {
          localStorage.setItem('ataturk_teacher_statuses', JSON.stringify(dd.teacherStatuses));
        }
        if (dd.coverAssignments) {
          localStorage.setItem('ataturk_cover_assignments', JSON.stringify(dd.coverAssignments));
        }
        if (dd.lockedCoverKeys) {
          localStorage.setItem('ataturk_cover_locked_keys', JSON.stringify(dd.lockedCoverKeys));
        }
        if (dd.coverBatchesByDate) {
          localStorage.setItem('ataturk_cover_batches', JSON.stringify(dd.coverBatchesByDate));
        }
        if (dd.userHolidays && Array.isArray(dd.userHolidays)) {
          localStorage.setItem('ataturk_duty_user_holidays', JSON.stringify(dd.userHolidays));
        }
        const academicStart = dd.academicYearStartDate || dd.printSettings?.academicYearStartDate;
        if (academicStart) {
          localStorage.setItem('ataturk_duty_academic_start_date', academicStart);
        }
        const rotTeachersVal = dd.rotateTeachers !== undefined ? dd.rotateTeachers : dd.printSettings?.rotateTeachers;
        if (rotTeachersVal !== undefined) {
          localStorage.setItem('ataturk_duty_rotate_teachers', String(rotTeachersVal));
        }
        const altAdminsVal = dd.alternateAdmins !== undefined ? dd.alternateAdmins : dd.printSettings?.alternateAdmins;
        if (altAdminsVal !== undefined) {
          localStorage.setItem('ataturk_duty_alternate_admins', String(altAdminsVal));
        }
        if (dd.printSettings) {
          if (dd.printSettings.printStartDate) localStorage.setItem('ataturk_duty_print_start', dd.printSettings.printStartDate);
          if (dd.printSettings.printEndDate) localStorage.setItem('ataturk_duty_print_end', dd.printSettings.printEndDate);
          if (dd.printSettings.academicYearStartDate) localStorage.setItem('ataturk_duty_academic_start_date', dd.printSettings.academicYearStartDate);
          if (dd.printSettings.rotateTeachers !== undefined) localStorage.setItem('ataturk_duty_rotate_teachers', String(dd.printSettings.rotateTeachers));
          if (dd.printSettings.alternateAdmins !== undefined) localStorage.setItem('ataturk_duty_alternate_admins', String(dd.printSettings.alternateAdmins));
          if (dd.printSettings.showWeekends !== undefined) localStorage.setItem('ataturk_duty_show_weekends', String(dd.printSettings.showWeekends));
          if (dd.printSettings.markHolidays !== undefined) localStorage.setItem('ataturk_duty_mark_holidays', String(dd.printSettings.markHolidays));
          if (dd.printSettings.printFontSize) localStorage.setItem('ataturk_duty_print_fontsize', dd.printSettings.printFontSize);
          if (dd.printSettings.printOrientation) localStorage.setItem('ataturk_duty_print_orientation', dd.printSettings.printOrientation);
          if (dd.printSettings.printPageSize) localStorage.setItem('ataturk_duty_print_pagesize', dd.printSettings.printPageSize);
          if (dd.printSettings.printMargin) localStorage.setItem('ataturk_duty_print_margin', dd.printSettings.printMargin);
          if (dd.printSettings.printRowsPerPage !== undefined) localStorage.setItem('ataturk_duty_print_rows_per_page', String(dd.printSettings.printRowsPerPage));
        }
        if (assignmentsToSave) dd.assignments = assignmentsToSave;
        if (Object.keys(mergedLocked).length > 0) dd.lockedAssignments = mergedLocked;
        localStorage.setItem('ataturk_duty_backup_json', JSON.stringify(dd, null, 2));
        window.dispatchEvent(new CustomEvent('ataturk_duty_saved', { detail: dd }));
      } else {
        // If imported JSON file has no dutyData, ensure existing locked assignments are preserved
        if (Object.keys(currentLocked).length > 0) {
          try {
            const rawCurr = localStorage.getItem('ataturk_duty_assignments');
            const currAssignments = rawCurr ? JSON.parse(rawCurr) : {};
            const nextAssignments = { ...currAssignments };
            Object.entries(currentLocked).forEach(([slotKey, lockedList]) => {
              if (Array.isArray(lockedList) && lockedList.length > 0) {
                nextAssignments[slotKey] = Array.from(new Set([...(nextAssignments[slotKey] || []), ...lockedList]));
              }
            });
            localStorage.setItem('ataturk_duty_assignments', JSON.stringify(nextAssignments));
            localStorage.setItem('ataturk_duty_locked_assignments', JSON.stringify(currentLocked));
          } catch (e) {}
        }
      }

      if (typeof parsedData.kioskCloudBoardId === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(parsedData.kioskCloudBoardId)) {
        const currCfg = loadKioskCloudSyncConfig(activeSchoolId);
        if (currCfg.boardId !== parsedData.kioskCloudBoardId) {
          saveKioskCloudSyncConfig(activeSchoolId, {
            ...currCfg,
            boardId: parsedData.kioskCloudBoardId,
          });
        }
      }

      window.dispatchEvent(new CustomEvent(DUTY_SYNC_EVENT));
      setWorkspaceKey(prev => prev + 1);
    } else if (!silent) {
      showToast("Yedek dosyası formatı geçersiz veya boş.", "error");
    }
  };

  // Debounced auto-save to browser local storage
  const saveWorkspaceToLocalStorage = useMemo(() => {
    return debounce((data: any) => {
      try {
        if (!isWorkspaceDataEmpty(data)) {
          localStorage.setItem(LOCAL_STORAGE_WORKSPACE_KEY, JSON.stringify(data));
        }
      } catch (e) {
        console.warn('Workspace localStorage save warning:', e);
      }
    }, 800);
  }, []);

  useEffect(() => {
    const currentWorkspace = {
      schoolSettings,
      schoolInfo,
      teachers,
      classes,
      subjects,
      rooms,
      shortNames,
      classTeachers,
      schedules,
      classSchedules,
      roomSchedules,
      lockedCells,
      unplacedCourses,
      constraints
    };
    if (!isWorkspaceDataEmpty(currentWorkspace)) {
      saveWorkspaceToLocalStorage(currentWorkspace);
      saveSchoolWorkspaceSnapshot(activeSchoolId, currentWorkspace);
    }
  }, [activeSchoolId, schedules, classSchedules, roomSchedules, teachers, classes, subjects, rooms, shortNames, classTeachers, unplacedCourses, schoolSettings, schoolInfo, constraints, lockedCells]);

  // Keep activeSchoolProfile name/principal/year synchronized when schoolInfo changes
  useEffect(() => {
    if (!activeSchoolProfile || !schoolInfo?.name || schoolInfo.name === 'Belirtilmedi') return;
    if (
      activeSchoolProfile.name !== schoolInfo.name ||
      activeSchoolProfile.principal !== (schoolInfo.principal || '') ||
      activeSchoolProfile.year !== (schoolInfo.year || '2025-2026')
    ) {
      const nextList = upsertSchoolProfile({
        ...activeSchoolProfile,
        name: schoolInfo.name,
        principal: schoolInfo.principal || '',
        vicePrincipal: schoolInfo.vicePrincipal || '',
        year: schoolInfo.year || '2025-2026',
        logo: schoolInfo.logo || '',
      });
      setSchools(nextList);
    }
  }, [schoolInfo?.name, schoolInfo?.principal, schoolInfo?.vicePrincipal, schoolInfo?.year, schoolInfo?.logo]);

  // Listen for live cover ack / announcement events across views
  useEffect(() => {
    const onAck = () => setCoverAcknowledgements(loadCoverAcknowledgements(activeSchoolId));
    const onAnn = () => setAnnouncements(loadAnnouncements(activeSchoolId));
    window.addEventListener(SAAS_LIVE_EVENTS.COVER_ACK_UPDATED, onAck);
    window.addEventListener(SAAS_LIVE_EVENTS.ANNOUNCEMENTS_UPDATED, onAnn);
    return () => {
      window.removeEventListener(SAAS_LIVE_EVENTS.COVER_ACK_UPDATED, onAck);
      window.removeEventListener(SAAS_LIVE_EVENTS.ANNOUNCEMENTS_UPDATED, onAnn);
    };
  }, [activeSchoolId]);

  // Background automatic live cloud board publisher (updates staffroom PC in real time)
  const [kioskCloudTick, setKioskCloudTick] = useState(0);
  const [kioskCloudAuthReadyUid, setKioskCloudAuthReadyUid] = useState<string>('');

  useEffect(() => {
    const unsub = subscribeKioskAuth((u) => {
      setKioskCloudAuthReadyUid(u && u.emailVerified ? u.uid : '');
    });
    const bump = () => setKioskCloudTick((t) => t + 1);
    window.addEventListener(DUTY_SYNC_EVENT, bump);
    window.addEventListener(SAAS_LIVE_EVENTS.ANNOUNCEMENTS_UPDATED, bump);
    window.addEventListener(SAAS_LIVE_EVENTS.COVER_ACK_UPDATED, bump);
    window.addEventListener(KIOSK_CLOUD_EVENT, bump);
    return () => {
      unsub();
      window.removeEventListener(DUTY_SYNC_EVENT, bump);
      window.removeEventListener(SAAS_LIVE_EVENTS.ANNOUNCEMENTS_UPDATED, bump);
      window.removeEventListener(SAAS_LIVE_EVENTS.COVER_ACK_UPDATED, bump);
      window.removeEventListener(KIOSK_CLOUD_EVENT, bump);
    };
  }, []);

  useEffect(() => {
    if (!kioskCloudAuthReadyUid) return;
    const cfg = loadKioskCloudSyncConfig(activeSchoolId);
    if (!cfg.enabled || !cfg.boardId) return;

    const timer = window.setTimeout(() => {
      const activeWd = (schoolSettings?.weekDays || []).filter((d: any) => d.active);
      const maxP = Math.max(8, ...activeWd.map((d: any) => Number(d?.periods || 0)));
      const periodsArr = Array.from({ length: maxP }, (_, i) => i + 1);
      const periodTimesMap: Record<number, { start: string; end: string }> = {};
      const rawTimes = (schoolSettings as any)?.lessonTimes;
      if (Array.isArray(rawTimes)) {
        rawTimes.forEach((item: any, idx: number) => {
          if (item?.start && item?.end) {
            periodTimesMap[idx + 1] = { start: item.start, end: item.end };
          }
        });
      }
      const payload = buildKioskBroadcastPayload({
        schoolId: activeSchoolId,
        schoolName: activeSchoolProfile?.name || schoolInfo?.name || 'Okul Çalışma Alanı',
        academicYear: schoolInfo?.year || activeSchoolProfile?.year || '',
        totalTeachers: teachers.length,
        teachers,
        classes,
        schoolSettings,
        activeDays: activeWd,
        periods: periodsArr,
        periodTimes: periodTimesMap,
        teacherSchedules: schedules,
        classSchedules,
        includeRadar: true,
      });
      publishKioskBoardToCloud({
        schoolId: activeSchoolId,
        boardId: cfg.boardId,
        payload,
      }).catch((err) => {
        console.warn('Canlı pano otomatik bulut eşitleme hatası:', err);
      });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [
    kioskCloudAuthReadyUid,
    kioskCloudTick,
    activeSchoolId,
    activeSchoolProfile?.name,
    activeSchoolProfile?.year,
    schoolInfo?.name,
    schoolInfo?.year,
    teachers,
    classes,
    schoolSettings,
    schedules,
    classSchedules,
    announcements,
    coverAcknowledgements,
  ]);

  const liveQualitySummary = useMemo(
    () =>
      computeScheduleQualityReport({
        teachers,
        classes,
        schedules,
        classSchedules,
        unplacedCourses,
        schoolSettings,
        softProfile,
      }),
    [teachers, classes, schedules, classSchedules, unplacedCourses, schoolSettings, softProfile]
  );

  const resetCurrentWorkspaceToBlank = (targetSchool: SchoolProfile, periodsPerDay = 7, activeDaysCount = 5) => {
    const weekDays = DEFAULT_SETTINGS.weekDays.map((d, idx) => ({
      ...d,
      active: idx < activeDaysCount,
      periods: idx < activeDaysCount ? periodsPerDay : 0,
    }));
    const nextSettings = { ...DEFAULT_SETTINGS, weekDays };
    const nextInfo: SchoolInfoData = {
      name: targetSchool.name,
      year: targetSchool.year,
      principal: targetSchool.principal,
      vicePrincipal: targetSchool.vicePrincipal,
      logo: targetSchool.logo,
    };
    setSchoolSettings(nextSettings);
    setSchoolInfo(nextInfo);
    setTeachers([]);
    setClasses([]);
    setSubjects([]);
    setRooms([]);
    setShortNames({});
    setClassTeachers({});
    setSchedules({});
    setClassSchedules({});
    setRoomSchedules({});
    setLockedCells({});
    setUnplacedCourses([]);
    setConstraints({ teachers: {}, classes: {}, subjects: {}, rooms: {} });
    setWorkspaceKey((prev) => prev + 1);
  };

  const handleSwitchSchool = (targetSchoolId: string) => {
    if (targetSchoolId === activeSchoolId) return;
    // Save current school's workspace & duty state before switching
    saveSchoolWorkspaceSnapshot(activeSchoolId, getFullBackupData());
    saveSchoolDutyStorageSnapshot(activeSchoolId, captureCurrentDutyStorage());

    const targetProfile = schools.find((s) => s.id === targetSchoolId);
    if (!targetProfile) return;

    setActiveSchoolId(targetSchoolId);
    setActiveSchoolIdState(targetSchoolId);
    restoreSchoolDutyStorageSnapshot(targetSchoolId);

    const targetWs = loadSchoolWorkspaceSnapshot(targetSchoolId);
    if (targetWs && !isWorkspaceDataEmpty(targetWs)) {
      applyFullBackupData(targetWs, true);
    } else {
      resetCurrentWorkspaceToBlank(targetProfile);
    }

    setSoftProfile(loadSoftConstraintProfile(targetSchoolId));
    setScenarios(loadScenarios(targetSchoolId));
    setCoverAcknowledgements(loadCoverAcknowledgements(targetSchoolId));
    setAnnouncements(loadAnnouncements(targetSchoolId));
    setPayrollSettings(loadPayrollSettings(targetSchoolId));
    setWorkspaceKey((prev) => prev + 1);
    showToast(`${targetProfile.name} çalışma alanına geçildi.`, 'success');
  };

  const handleWizardComplete = (result: {
    profile: {
      name: string;
      mebCode: string;
      city: string;
      district: string;
      type: any;
      year: string;
      principal: string;
      vicePrincipal: string;
      logo: string;
      plan: LicensePlan;
    };
    periodsPerDay: number;
    activeDaysCount: number;
    startMode: 'sample_ilkokul' | 'sample_ortaokul' | 'sample_lise' | 'import_hub' | 'blank';
  }) => {
    // Persist current school first
    saveSchoolWorkspaceSnapshot(activeSchoolId, getFullBackupData());
    saveSchoolDutyStorageSnapshot(activeSchoolId, captureCurrentDutyStorage());

    const newSchool = createSchoolProfile(result.profile);
    const updatedSchools = upsertSchoolProfile(newSchool);
    setSchools(updatedSchools);
    setActiveSchoolId(newSchool.id);
    setActiveSchoolIdState(newSchool.id);
    markOnboardingCompleted();

    restoreSchoolDutyStorageSnapshot(newSchool.id);
    setSoftProfile(loadSoftConstraintProfile(newSchool.id));
    setScenarios([]);
    setCoverAcknowledgements({});
    setAnnouncements([]);
    setPayrollSettings(loadPayrollSettings(newSchool.id));

    if (result.startMode.startsWith('sample_')) {
      const tplType = result.startMode.replace('sample_', '') as 'ilkokul' | 'ortaokul' | 'lise';
      const tpl = generateSampleSchoolTemplate(tplType);
      const mergedSchoolInfo = {
        ...tpl.schoolInfo,
        name: result.profile.name || tpl.schoolInfo.name,
        principal: result.profile.principal || tpl.schoolInfo.principal,
        vicePrincipal: result.profile.vicePrincipal || tpl.schoolInfo.vicePrincipal,
        year: result.profile.year || tpl.schoolInfo.year,
        logo: result.profile.logo || tpl.schoolInfo.logo,
      };
      const payload = { ...tpl, schoolInfo: mergedSchoolInfo };
      applyFullBackupData(payload, true);
      saveSchoolWorkspaceSnapshot(newSchool.id, payload);
      saveSchoolDutyStorageSnapshot(newSchool.id, captureCurrentDutyStorage());
      setMainTab('overview');
      showToast(`${mergedSchoolInfo.name} örnek verilerle hazırlandı!`, 'success');
    } else {
      resetCurrentWorkspaceToBlank(newSchool, result.periodsPerDay, result.activeDaysCount);
      setMainTab('overview');
      if (result.startMode === 'import_hub') {
        setIsImportHubOpen(true);
      }
      showToast(`${newSchool.name} çalışma alanı oluşturuldu.`, 'success');
    }
  };

  const handleDeleteSchool = (schoolId: string) => {
    const { schools: nextList, nextActiveId } = deleteSchoolProfile(schoolId);
    setSchools(nextList);
    if (nextActiveId !== activeSchoolId) {
      setActiveSchoolIdState(nextActiveId);
      restoreSchoolDutyStorageSnapshot(nextActiveId);
      const nextWs = loadSchoolWorkspaceSnapshot(nextActiveId);
      const nextProfile = nextList.find((s) => s.id === nextActiveId);
      if (nextWs && !isWorkspaceDataEmpty(nextWs)) {
        applyFullBackupData(nextWs, true);
      } else if (nextProfile) {
        resetCurrentWorkspaceToBlank(nextProfile);
      }
      setSoftProfile(loadSoftConstraintProfile(nextActiveId));
      setScenarios(loadScenarios(nextActiveId));
      setCoverAcknowledgements(loadCoverAcknowledgements(nextActiveId));
      setAnnouncements(loadAnnouncements(nextActiveId));
      setPayrollSettings(loadPayrollSettings(nextActiveId));
    }
    showToast('Okul çalışma alanı silindi.', 'info');
  };

  const handleUpdateLicense = (schoolId: string, plan: LicensePlan) => {
    const target = schools.find((s) => s.id === schoolId);
    if (!target) return;
    const nextList = upsertSchoolProfile({
      ...target,
      license: createDefaultLicense(plan),
    });
    setSchools(nextList);
    showToast('Okul lisans planı güncellendi.', 'success');
  };

  const handleChangeRole = (role: UserRole) => {
    setActiveUserRole(role);
    setActiveRoleState(role);
    if (role === 'teacher' && !activePortalTeacher && teachers.length > 0) {
      setActivePortalTeacher(teachers[0]);
      setActivePortalTeacherState(teachers[0]);
    }
    showToast(`Aktif görünüm: ${USER_ROLE_LABELS[role].label}`, 'info');
  };

  const handleUpdateSoftProfile = (profile: SoftConstraintProfile) => {
    setSoftProfile(profile);
    saveSoftConstraintProfile(activeSchoolId, profile);
  };

  const handleSaveScenario = (name: string, description: string) => {
    const q = computeScheduleQualityReport({
      teachers,
      classes,
      schedules,
      classSchedules,
      unplacedCourses,
      schoolSettings,
      softProfile,
    });
    const newScenario: ScheduleScenario = {
      id: `scn_${Date.now().toString(36)}`,
      name,
      description,
      createdAt: new Date().toISOString(),
      published: scenarios.length === 0,
      qualityScore: q.overallScore,
      placementRate: q.placementRate,
      avgTeacherGaps: q.avgTeacherGaps,
      totalTeacherGaps: q.totalTeacherGaps,
      freeDayTeachers: q.teachersWithFreeDay,
      classGapCount: q.classGapCount,
      softProfile: { ...softProfile },
      snapshot: {
        schedules: JSON.parse(JSON.stringify(schedules)),
        classSchedules: JSON.parse(JSON.stringify(classSchedules)),
        roomSchedules: JSON.parse(JSON.stringify(roomSchedules)),
        unplacedCourses: JSON.parse(JSON.stringify(unplacedCourses)),
        lockedCells: { ...lockedCells },
        schoolSettings: JSON.parse(JSON.stringify(schoolSettings)),
      },
    };
    const next = [...scenarios, newScenario].slice(0, 3);
    setScenarios(next);
    saveScenarios(activeSchoolId, next);
    showToast(`"${name}" senaryosu kaydedildi (${q.overallScore}/100).`, 'success');
  };

  const handlePublishScenario = (scenarioId: string) => {
    const target = scenarios.find((s) => s.id === scenarioId);
    if (!target) return;
    setSchedules(JSON.parse(JSON.stringify(target.snapshot.schedules)));
    setClassSchedules(JSON.parse(JSON.stringify(target.snapshot.classSchedules)));
    setRoomSchedules(JSON.parse(JSON.stringify(target.snapshot.roomSchedules)));
    setUnplacedCourses(JSON.parse(JSON.stringify(target.snapshot.unplacedCourses)));
    setLockedCells({ ...target.snapshot.lockedCells });
    if (target.snapshot.schoolSettings) {
      setSchoolSettings(JSON.parse(JSON.stringify(target.snapshot.schoolSettings)));
    }
    const next = scenarios.map((s) => ({ ...s, published: s.id === scenarioId }));
    setScenarios(next);
    saveScenarios(activeSchoolId, next);
    setWorkspaceKey((prev) => prev + 1);
    showToast(`"${target.name}" aktif program olarak yayınlandı.`, 'success');
  };

  const handleDeleteScenario = (scenarioId: string) => {
    const next = scenarios.filter((s) => s.id !== scenarioId);
    setScenarios(next);
    saveScenarios(activeSchoolId, next);
    showToast('Senaryo silindi.', 'info');
  };

  const handleApplyImportedWorkspace = (data: ParsedExternalWorkspace, mode: 'replace' | 'merge') => {
    try {
      createSnapshot({
        schoolId: activeSchoolId,
        label: mode === 'replace' ? 'Veri İçe Aktarım Öncesi (Değiştir)' : 'Veri İçe Aktarım Öncesi (Birleştir)',
        trigger: 'auto-import',
        workspace: getFullBackupData(),
      });
    } catch {
      // ignore snapshot failure
    }
    if (mode === 'replace') {
      setTeachers(data.teachers);
      setClasses(data.classes);
      setSubjects(data.subjects);
      setRooms(data.rooms);
      setShortNames((prev) => ({ ...prev, ...data.shortNames }));
      setSchedules(data.schedules);
      setClassSchedules(data.classSchedules);
      setRoomSchedules(data.roomSchedules);
      setUnplacedCourses(data.unplacedCourses);
      setLockedCells({});
    } else {
      setTeachers((prev) => Array.from(new Set([...prev, ...data.teachers])));
      setClasses((prev) => Array.from(new Set([...prev, ...data.classes])));
      setSubjects((prev) => Array.from(new Set([...prev, ...data.subjects])));
      setRooms((prev) => Array.from(new Set([...prev, ...data.rooms])));
      setShortNames((prev) => ({ ...prev, ...data.shortNames }));
      setUnplacedCourses((prev) => [...prev, ...data.unplacedCourses]);
    }
    setWorkspaceKey((prev) => prev + 1);
    setMainTab('matrix');
  };

  const handleAcknowledgeCover = (payload: Omit<CoverAcknowledgement, 'acknowledgedAt'>) => {
    const next = acknowledgeCoverAssignment(activeSchoolId, payload);
    setCoverAcknowledgements(next);
    showToast('Vekalet tebliğ onayınız kaydedildi.', 'success');
  };

  const handlePublishAnnouncement = (item: Omit<SchoolAnnouncement, 'id' | 'createdAt' | 'readBy'>) => {
    const next = addAnnouncement(activeSchoolId, item);
    setAnnouncements(next);
    showToast('Okul duyurusu öğretmen portalına yayınlandı.', 'success');
  };

  const handleMarkAnnouncementRead = (announcementId: string, teacherName: string) => {
    const next = markAnnouncementRead(activeSchoolId, announcementId, teacherName);
    setAnnouncements(next);
  };

  const handleDeleteAnnouncement = (announcementId: string) => {
    const next = deleteAnnouncement(activeSchoolId, announcementId);
    setAnnouncements(next);
    showToast('Duyuru silindi.', 'info');
  };

  const handleUpdatePayrollSettings = (next: PayrollSettings) => {
    setPayrollSettings(next);
    savePayrollSettings(activeSchoolId, next);
  };

  // Silent Startup Sequence with Percentage Progress Bar (Zero Popups)
  useEffect(() => {
    let isCancelled = false;
    const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

    const runStartupSequence = async () => {
      try {
        if (isCancelled) return;
        setBootProgress(18);
        setBootStatusText('Yerel çalışma alanı ve oturum kontrol ediliyor...');
        await wait(110);

        const validToken = isTokenValid() ? getStoredAccessToken(true) : null;

        if (validToken) {
          if (isCancelled) return;
          setDriveToken(validToken);
          setBootProgress(44);
          setBootStatusText('Google Drive bağlantısı kuruluyor...');

          try {
            const syncTask = (async () => {
              const backupFile = await findDriveBackupFile(validToken);
              if (backupFile?.id && !isCancelled) {
                setBootProgress(74);
                setBootStatusText('Buluttaki güncel yedek verileri yükleniyor...');
                const cloudData = await downloadDriveBackupFile(validToken, backupFile.id);
                if (cloudData && !isWorkspaceDataEmpty(cloudData) && !isCancelled) {
                  setBootProgress(92);
                  setBootStatusText('Ders ve nöbet tabloları eşitleniyor...');
                  applyFullBackupData(cloudData, true);
                  const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
                  localStorage.setItem('kuantum_drive_last_sync', nowStr);
                }
              }
            })();

            const timeoutTask = new Promise((_, reject) =>
              setTimeout(() => reject(new Error('STARTUP_SYNC_TIMEOUT')), 4500)
            );

            await Promise.race([syncTask, timeoutTask]);
          } catch (syncErr: any) {
            if (syncErr?.status === 401 || syncErr?.isTokenExpired) {
              clearStoredAccessToken();
              if (!isCancelled) setDriveToken(null);
            }
          }
        } else {
          clearStoredAccessToken();
          if (!isCancelled) setDriveToken(null);
          if (isCancelled) return;
          setBootProgress(48);
          setBootStatusText('Yerel çalışma alanı verileri yükleniyor...');
          await wait(130);
          if (isCancelled) return;
          setBootProgress(82);
          setBootStatusText('Ders ve nöbet tabloları hazırlanıyor...');
          await wait(130);
        }

        if (isCancelled) return;
        setBootProgress(100);
        setBootStatusText('Hazır');
        await wait(160);
        if (!isCancelled) {
          setIsBooting(false);
        }
      } catch (e) {
        if (!isCancelled) {
          setBootProgress(100);
          setIsBooting(false);
        }
      }
    };

    runStartupSequence();
    return () => {
      isCancelled = true;
    };
  }, []);

  const handleQuickDriveReconnect = async (e?: React.MouseEvent | React.PointerEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (isReconnectingDrive) return;
    setIsReconnectingDrive(true);
    try {
      const token = await ensureValidAccessToken(true);
      if (token) {
        setDriveToken(token);
        showToast('Google Drive bağlantısı yenilendi, güncel yedek kontrol ediliyor...');
        try {
          const backupFile = await findDriveBackupFile(token);
          if (backupFile?.id) {
            const cloudData = await downloadDriveBackupFile(token, backupFile.id);
            if (cloudData && !isWorkspaceDataEmpty(cloudData)) {
              applyFullBackupData(cloudData, true);
              const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
              localStorage.setItem('kuantum_drive_last_sync', nowStr);
              showToast('Google Drive üzerindeki güncel yedek başarıyla yüklendi.');
            }
          }
        } catch (syncErr) {
          console.warn('Yeniden bağlanma sonrası yedek kontrol uyarısı:', syncErr);
        }
      }
    } catch (err) {
      console.warn('Drive yeniden bağlanma hatası:', err);
    } finally {
      setIsReconnectingDrive(false);
    }
  };

  const autoSyncToDrive = useMemo(() => {
    return debounce(async (token: string, data: any) => {
      try {
        if (isWorkspaceDataEmpty(data)) {
          console.log('Otomatik Drive eşitleme atlandı: Çalışma alanı boş, mevcut bulut yedeği korundu.');
          return;
        }
        const activeToken = await ensureValidAccessToken(false);
        if (!activeToken) return;
        const file = await findDriveBackupFile(activeToken);
        await uploadDriveBackupFile(activeToken, data, file?.id);
        const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        localStorage.setItem('kuantum_drive_last_sync', nowStr);
      } catch (err) {
        console.warn('Otomatik Drive senkronizasyonu hatası:', err);
      }
    }, 5000);
  }, []);

  useEffect(() => {
    if (isBooting) return;
    const activeToken = isTokenValid() ? (driveToken || getStoredAccessToken(true)) : null;
    if (driveUser && activeToken && localStorage.getItem('kuantum_drive_autosync') === 'true') {
      const fullData = getFullBackupData();
      if (!isWorkspaceDataEmpty(fullData)) {
        autoSyncToDrive(activeToken, fullData);
      }
    }
  }, [schedules, unplacedCourses, teachers, classes, schoolSettings, driveUser, driveToken, isBooting]);

  // Global Shortcut Listener (Ctrl+K for Spotlight, Esc for Brush)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSpotlightOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectEntityFromSpotlight = (type: 'teacher' | 'class' | 'room' | 'subject', name: string) => {
    // 1. Switch to distribution engine (matrix) view
    setMainTab('matrix');

    // 2. Set active preview type and highlights
    setPreviewType(type);
    setHighlightedEntity(name);
    setMobileSelectedEntity(name);

    // 3. Open the weekly schedule modal for the selected entity
    setConstraintTargets([]);
    setShowConstraintTargets(false);
    setConstraintModal({ type: type === 'subject' ? 'subjects' : type, name });
    setModalPoolForm({
      editingBlock: null,
      teachers: type === 'teacher' ? [name] : [],
      classes: type === 'class' ? [name] : [],
      rooms: type === 'room' ? [name] : [],
      subject: type === 'subject' ? name : '',
      format: '2',
      editingId: null
    });

    // 4. Scroll table row into center view
    setTimeout(() => {
      const el = document.getElementById(`row-${type}-${name}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 150);
    setTimeout(() => {
      setHighlightedEntity(null);
    }, 4000);
  };

  
  // Continuous Predictive Analysis Shadow Worker Initialization
  useEffect(() => {
    try {
      const worker = new Worker(
        new URL('./workers/shadowAnalysisWorker.ts', import.meta.url),
        { type: 'module' }
      );

      worker.onmessage = (event: MessageEvent) => {
        const data = event.data;
        if (!data) return;
        if (data.type === 'SHADOW_DEAD_END_WARNING') {
          if (data.warnings && data.warnings.length > 0) {
            setDeadEndWarnings(data.warnings);
          }
        } else if (data.type === 'SHADOW_ANALYSIS_RESULT') {
          setShadowAnalysis(data.result);
          if (data.result?.heatmap) {
            setDifficultyHeatmap(data.result.heatmap);
          }
          if (data.result?.deadEndWarnings) {
            setDeadEndWarnings(data.result.deadEndWarnings);
          }
          setIsRunningDeepAnalysis(false);
          if (data.result?.bottlenecks) {
            setDeepLearningStats(prev => ({
              ...prev,
              bottlenecks: data.result.bottlenecks.length,
              learnedPaths: prev.learnedPaths + 1
            }));
          }
        } else if (data.type === 'SHADOW_ANALYSIS_ABORTED') {
          // Aborted silently when state changed rapidly
        } else if (data.type === 'SHADOW_ANALYSIS_ERROR') {
          setIsRunningDeepAnalysis(false);
        }
      };

      worker.onerror = (err) => {
        console.warn('[ShadowAnalysisWorker Error]', err);
        setIsRunningDeepAnalysis(false);
      };

      shadowWorkerRef.current = worker;

      return () => {
        worker.postMessage({ type: 'ABORT' });
        worker.terminate();
        shadowWorkerRef.current = null;
      };
    } catch (e) {
      console.error('Failed to initialize shadow analysis worker:', e);
    }
  }, []);

  // Debounced Shadow Dispatcher (1500ms debounce during user idle time)
  const debouncedShadowAnalyze = useMemo(() => {
    return debounce((payload: any) => {
      if (!shadowWorkerRef.current) return;
      const jobId = `shadow_${Date.now()}_${++currentShadowJobIdRef.current}`;
      shadowWorkerRef.current.postMessage({
        type: 'ANALYZE_SHADOW',
        jobId,
        payload
      });
    }, 1500);
  }, []);

  // Trigger continuous predictive analysis whenever constraints, locked cells, or schedules change
  useEffect(() => {
    debouncedShadowAnalyze({
      constraints,
      lockedCells,
      schoolSettings,
      schedules,
      classSchedules,
      roomSchedules,
      unplacedCourses,
      teachers,
      classes,
      subjects,
      rooms,
      isDeepRun: false
    });
  }, [
    constraints,
    lockedCells,
    schoolSettings,
    unplacedCourses,
    schedules,
    classSchedules,
    roomSchedules,
    teachers,
    classes,
    subjects,
    rooms,
    debouncedShadowAnalyze
  ]);

  // Force On-Demand Deep Analysis (e.g. when button is clicked)
  const handleForceDeepRun = () => {
    if (!shadowWorkerRef.current) return;
    setIsRunningDeepAnalysis(true);
    const jobId = `deep_force_${Date.now()}_${++currentShadowJobIdRef.current}`;
    shadowWorkerRef.current.postMessage({
      type: 'FORCE_DEEP_RUN',
      jobId,
      payload: {
        constraints,
        lockedCells,
        schoolSettings,
        schedules,
        classSchedules,
        roomSchedules,
        unplacedCourses,
        teachers,
        classes,
        subjects,
        rooms,
        isDeepRun: true
      }
    });
  };

  // Sort pool cards based on shadow worker difficulty ranking
  const handleApplyPredictiveSort = () => {
    if (!shadowAnalysis || !shadowAnalysis.recommendedPlacementOrder?.length || unplacedCourses.length === 0) {
      return showToast("Henüz sıralanacak kestirimsel kart analizi bulunamadı.", "info");
    }
    const priorityMap = new Map<string, number>();
    shadowAnalysis.recommendedPlacementOrder.forEach(item => {
      priorityMap.set(item.id, item.difficultyRank);
    });

    const sorted = [...unplacedCourses].sort((a, b) => {
      const rankA = priorityMap.get(a.id) ?? 9999;
      const rankB = priorityMap.get(b.id) ?? 9999;
      return rankA - rankB;
    });

    setUnplacedCourses(sorted);
    showToast("Ders havuzu kestirimsel zorluk sırasına göre dizildi.", "success");
  };

  useEffect(() => {
    if (!deepLearningActive || unplacedCourses.length === 0 || distributeState.isRunning) return;
    if (shadowAnalysis && shadowAnalysis.recommendedPlacementOrder?.length > 0) {
      const priorityMap = new Map<string, number>();
      shadowAnalysis.recommendedPlacementOrder.forEach(item => {
        priorityMap.set(item.id, item.difficultyRank);
      });
      const sorted = [...unplacedCourses].sort((a, b) => {
        const rankA = priorityMap.get(a.id) ?? 9999;
        const rankB = priorityMap.get(b.id) ?? 9999;
        return rankA - rankB;
      });
      const isDifferent = sorted.some((c, i) => c.id !== unplacedCourses[i].id);
      if (isDifferent) {
        setUnplacedCourses(sorted);
        setDeepLearningStats(prev => ({
          ...prev,
          learnedPaths: prev.learnedPaths + 1,
          bottlenecks: shadowAnalysis.bottlenecks.length
        }));
      }
    }
  }, [deepLearningActive, shadowAnalysis, unplacedCourses, distributeState.isRunning]);

  // Heatmap Overlay Helper
  const getSlotHeatmapData = (absDIdx: number, pIdx: number) => {
    const activeHeatmap = difficultyHeatmap || shadowAnalysis?.heatmap || null;
    const slotKey = `${absDIdx}-${pIdx}`;
    const slotLoad = activeHeatmap?.schoolSlotLoads?.[slotKey];
    const contention = activeHeatmap?.gridContentionMap?.[slotKey];

    let busyTeachers = 0;
    let closedTeachers = 0;
    teachers.forEach(t => {
      if (schedules[t]?.[absDIdx]?.[pIdx]) busyTeachers++;
      if (constraints.teachers?.[t]?.includes(slotKey)) closedTeachers++;
    });

    let busyClasses = 0;
    classes.forEach(c => {
      if (classSchedules[c]?.[absDIdx]?.[pIdx]) busyClasses++;
    });

    const totalTeachers = Math.max(1, teachers.length);
    const totalClasses = Math.max(1, classes.length);

    const schoolLoadPct = slotLoad?.loadPercentage ?? Math.min(100, Math.round(((busyTeachers + busyClasses) / (totalTeachers + totalClasses)) * 100));
    const contendersCount = contention?.totalContenders ?? slotLoad?.contendersCount ?? 0;
    const contentionPct = contention?.loadPressure ?? slotLoad?.contentionPercentage ?? 0;
    const combinedIntensity = slotLoad?.combinedIntensity ?? Math.min(100, Math.round(schoolLoadPct * 0.6 + contentionPct * 0.4));

    let activeIntensity = combinedIntensity;
    if (heatmapOverlayMode === 'school_load') {
      activeIntensity = schoolLoadPct;
    } else if (heatmapOverlayMode === 'unplaced_contention') {
      activeIntensity = contentionPct;
    }

    return {
      slotKey,
      schoolLoadPct,
      contendersCount,
      contentionPct,
      combinedIntensity,
      activeIntensity,
      busyTeachers,
      totalTeachers,
      busyClasses,
      totalClasses,
      closedTeachers
    };
  };

  const getHeatmapColor = (intensity: number, opacityPct: number = 65) => {
    const alpha = (opacityPct / 100);
    if (intensity <= 20) {
      return {
        bg: `rgba(34, 197, 94, ${alpha * 0.28})`,
        border: 'rgba(34, 197, 94, 0.4)',
        glow: '',
        text: 'text-emerald-800',
        badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        label: 'Sakin (%0-20)'
      };
    } else if (intensity <= 45) {
      return {
        bg: `rgba(59, 130, 246, ${alpha * 0.32})`,
        border: 'rgba(59, 130, 246, 0.4)',
        glow: '',
        text: 'text-blue-800',
        badgeBg: 'bg-blue-100 text-blue-800 border-blue-300',
        label: 'Normal (%21-45)'
      };
    } else if (intensity <= 70) {
      return {
        bg: `rgba(234, 179, 8, ${alpha * 0.42})`,
        border: 'rgba(234, 179, 8, 0.6)',
        glow: '',
        text: 'text-amber-900',
        badgeBg: 'bg-amber-100 text-amber-900 border-amber-300',
        label: 'Orta Yoğunluk (%46-70)'
      };
    } else if (intensity <= 85) {
      return {
        bg: `rgba(249, 115, 22, ${alpha * 0.55})`,
        border: 'rgba(249, 115, 22, 0.75)',
        glow: 'shadow-[inset_0_0_8px_rgba(249,115,22,0.35)]',
        text: 'text-orange-950',
        badgeBg: 'bg-orange-100 text-orange-900 border-orange-400 font-black',
        label: 'Yüksek Yoğunluk (%71-85)'
      };
    } else {
      return {
        bg: `rgba(239, 68, 68, ${alpha * 0.7})`,
        border: 'rgba(239, 68, 68, 0.9)',
        glow: 'shadow-[inset_0_0_12px_rgba(239,68,68,0.5)] ring-1 ring-red-400',
        text: 'text-red-950',
        badgeBg: 'bg-[#B91C1C] text-white border-[#991B1B] font-bold',
        label: 'Tepe / Aşırı Yük (%86-100)'
      };
    }
  };

  // Card Bottleneck & Dead-End Diagnostics
  const getCardBottleneckStatus = (card: any) => {
    const activeHeatmap = difficultyHeatmap || shadowAnalysis?.heatmap || null;
    const cardHeatmap = activeHeatmap?.cards?.[card.id];

    const isDeadEnd = activeHeatmap?.deadEnds?.some(w => w.cardId === card.id) ||
                      shadowAnalysis?.deadEndWarnings?.some(w => w.cardId === card.id) ||
                      cardHeatmap?.isDeadEnd ||
                      cardHeatmap?.validSlotsCount === 0;

    if (isDeadEnd) {
      const reason = cardHeatmap?.deadEndReason || 
        `${card.teachers?.join(', ') || 'İlgili öğretmen'} ve ${card.classes?.join(', ') || 'sınıf'} için tahtada yerleşebilecek hiçbir boş saat kalmadı (%100 Tıkanma).`;
      return {
        category: 'dead_end' as const,
        riskScore: 100,
        validSlotsCount: 0,
        badgeLabel: '%100 Tıkanma (0 Slot)',
        badgeClass: 'bg-[#B91C1C] text-white ring-1 ring-[#FCA5A5]',
        cardBorderClass: 'border-[#B91C1C] ring-1 ring-[#B91C1C]/40 bg-[#FEF2F2]',
        reason,
        details: cardHeatmap?.riskDetails || 'Öğretmen kapalı saatleri veya kilitli dersler sebebiyle bu kart için uygun yer kalmamıştır.',
        suggestedAction: cardHeatmap?.suggestedAction || 'Kısıtlamaları açın veya çakışan dersleri inceleyin.'
      };
    }

    const validSlots = cardHeatmap?.validSlotsCount ?? 99;
    const heuristicWeight = cardHeatmap?.heuristicWeight ?? 0;
    const competingCount = cardHeatmap?.competingCards?.length ?? 0;

    if (validSlots <= 2 || heuristicWeight > 380) {
      return {
        category: 'critical_bottleneck' as const,
        riskScore: Math.min(95, Math.max(80, 100 - validSlots * 6)),
        validSlotsCount: validSlots,
        badgeLabel: `Kritik Darboğaz (${validSlots} Slot)`,
        badgeClass: 'bg-amber-500 text-white ring-1 ring-amber-300 shadow-xs font-black',
        cardBorderClass: 'border-amber-400 ring-1 ring-amber-300/80 bg-amber-50/40',
        reason: `Haftada sadece ${validSlots} uygun zaman dilimi kaldı. ${competingCount > 0 ? `${competingCount} rakip kart ile çakışıyor.` : ''}`,
        details: cardHeatmap?.riskDetails || 'Bu kart için çok dar bir yerleşim aralığı mevcut.',
        suggestedAction: 'Dağıtımda öncelik verin veya alternatif saatleri açık tutun.'
      };
    }

    if (validSlots <= 6 || competingCount >= 3) {
      return {
        category: 'high_contention' as const,
        riskScore: 60,
        validSlotsCount: validSlots,
        badgeLabel: `Yüksek Çekişme (${validSlots} Slot)`,
        badgeClass: 'bg-orange-100 text-orange-900 border border-orange-300 font-bold',
        cardBorderClass: 'border-orange-300 bg-orange-50/20',
        reason: `${competingCount} kart ile aynı zaman dilimlerini talep ediyor.`,
        details: `${validSlots} adet geçerli slot mevcut.`,
        suggestedAction: 'Öncelikli yerleşim'
      };
    }

    return {
      category: 'optimal' as const,
      riskScore: 15,
      validSlotsCount: validSlots,
      badgeLabel: `Geniş Alan (${validSlots === 99 ? 'Esnek' : `${validSlots} Slot`})`,
      badgeClass: 'bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold',
      cardBorderClass: '',
      reason: 'Yeterli boş zaman dilimi mevcut.',
      details: `${validSlots === 99 ? 'Geniş' : validSlots} adet uygun zaman aralığı var.`,
      suggestedAction: 'Normal dağıtım'
    };
  };

  const poolAnalysisStats = useMemo(() => {
    let deadEndCount = 0;
    let criticalCount = 0;
    let contentionCount = 0;
    let optimalCount = 0;

    unplacedCourses.forEach(c => {
      const status = getCardBottleneckStatus(c);
      if (status.category === 'dead_end') deadEndCount++;
      else if (status.category === 'critical_bottleneck') criticalCount++;
      else if (status.category === 'high_contention') contentionCount++;
      else optimalCount++;
    });

    return { deadEndCount, criticalCount, contentionCount, optimalCount, total: unplacedCourses.length };
  }, [unplacedCourses, difficultyHeatmap, shadowAnalysis]);

  const filteredAndSortedPoolCards = useMemo(() => {
    let list = [...unplacedCourses];

    // Search query filter
    if (poolSearchQuery.trim()) {
      const q = poolSearchQuery.toLowerCase().trim();
      list = list.filter(c => 
        (c.subject || '').toLowerCase().includes(q) ||
        (c.teachers || []).some(t => t.toLowerCase().includes(q)) ||
        (c.classes || []).some(cls => cls.toLowerCase().includes(q)) ||
        (c.rooms || []).some(r => r.toLowerCase().includes(q))
      );
    }

    // Risk Filter
    if (poolRiskFilter === 'dead_end') {
      list = list.filter(c => getCardBottleneckStatus(c).category === 'dead_end');
    } else if (poolRiskFilter === 'critical_bottleneck') {
      list = list.filter(c => {
        const cat = getCardBottleneckStatus(c).category;
        return cat === 'critical_bottleneck' || cat === 'high_contention';
      });
    } else if (poolRiskFilter === 'optimal') {
      list = list.filter(c => getCardBottleneckStatus(c).category === 'optimal');
    }

    // Sorting
    list.sort((a, b) => {
      if (poolSortMode === 'risk') {
        const scoreA = getCardBottleneckStatus(a).riskScore;
        const scoreB = getCardBottleneckStatus(b).riskScore;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (b.hours || 1) - (a.hours || 1);
      } else if (poolSortMode === 'hours') {
        return (b.hours || 1) - (a.hours || 1);
      } else if (poolSortMode === 'teacher') {
        const tA = (a.teachers?.[0] || '').toLowerCase();
        const tB = (b.teachers?.[0] || '').toLowerCase();
        return tA.localeCompare(tB);
      } else if (poolSortMode === 'subject') {
        const sA = (a.subject || '').toLowerCase();
        const sB = (b.subject || '').toLowerCase();
        return sA.localeCompare(sB);
      }
      return 0;
    });

    return list;
  }, [unplacedCourses, poolSearchQuery, poolRiskFilter, poolSortMode, difficultyHeatmap, shadowAnalysis]);

  const getSingleType = (pluralType) => {
    if (pluralType === 'teachers') return 'teacher';
    if (pluralType === 'classes') return 'class';
    if (pluralType === 'subjects') return 'subject';
    if (pluralType === 'rooms') return 'room';
    return pluralType;
  };

  const exportBackup = () => {
    const dataToBackup = getFullBackupData();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataToBackup, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `DersProgrami_Yedek_${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    showToast("Tüm sistem ve nöbet asistanı verileri JSON formatında yedeklendi.");
  };

  const importBackup = (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const raw = evt.target?.result as string;
        const parsedData = JSON.parse(raw);
        applyFullBackupData(parsedData);
        showToast("Yedek dosyası ve nöbet planı başarıyla yüklendi!", "success");
      } catch (error) { 
        console.error("Yedek okuma hatası:", error);
        showToast("Geçersiz yedek dosyası formatı veya okuma hatası.", "error"); 
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const exportXMLData = () => {
    const getTId = name => "T" + teachers.indexOf(name);
    const getCId = name => "C" + classes.indexOf(name);
    const getSId = name => "S" + subjects.indexOf(name);
    const getRId = name => "R" + rooms.indexOf(name);

    let xml = `<?xml version="1.0" encoding="windows-1254"?>\n<DersProgrami>\n`;
    xml += `  <GenelBilgiler>\n    <DersSuresi Sabitmi="E" Sure="40"/>\n  </GenelBilgiler>\n`;
    xml += `  <EkBilgiler><EkBilgi EkBilgiTur="1" Deger="${schoolInfo.name}"/><EkBilgi EkBilgiTur="5" Deger="${schoolInfo.year}"/></EkBilgiler>\n<Gunler>\n`;
    
    schoolSettings.weekDays.forEach((day, dIdx) => {
        if(day.active) {
            xml += `  <Gun id="${dIdx+1}" Adi="${day.name}" SaatSayisi="${day.periods}">\n`;
            for(let pIdx=0; pIdx<day.periods; pIdx++) {
                xml += `    <Saat id="${dIdx*100 + pIdx}" Baslangic="${schoolSettings.lessonTimes?.[pIdx]?.start || ""}" Bitis="${schoolSettings.lessonTimes[pIdx].end}"/>\n`;
            }
            xml += `  </Gun>\n`;
        }
    });
    xml += `</Gunler>\n<Dersler>\n` + subjects.map(s => `  <Ders id="${getSId(s)}" Adi="${s}" KisaAdi="${shortNames[s] || s}"/>`).join('\n') + `\n</Dersler>\n`;
    xml += `<Ogretmenler>\n` + teachers.map(t => `  <Ogretmen id="${getTId(t)}" Adi="${t}" KisaAdi="${shortNames[t] || t}"/>`).join('\n') + `\n</Ogretmenler>\n`;
    xml += `<Siniflar>\n` + classes.map(c => `  <Sinif id="${getCId(c)}" Adi="${c}" KisaAdi="${shortNames[c] || c}"/>`).join('\n') + `\n</Siniflar>\n`;
    xml += `<Derslikler>\n` + rooms.map(r => `  <Derslik id="${getRId(r)}" Adi="${r}" KisaAdi="${shortNames[r] || r}"/>`).join('\n') + `\n</Derslikler>\n`;
    xml += `<TanimliDersler>\n`;

    let lessonIdCounter = 1;
    const cardsMap: Record<string, any> = {}; 

    Object.keys(schedules).forEach(t => {
        for(let d=0; d<7; d++) {
            for(let p=0; p<15; p++) {
                const valStr = schedules[t]?.[d]?.[p];
                if (valStr && valStr !== '') {
                    const cData = parseCellData(valStr);
                    if (cData) {
                        if (!cardsMap[cData.id]) cardsMap[cData.id] = { data: cData, slots: [] };
                        if (cData.teachers[0] === t) {
                            const hours = cData.span || cData.span || 1;
                            for (let i = 0; i < hours; i++) {
                                cardsMap[cData.id].slots.push({ d, p: p + i });
                            }
                            p += hours - 1;
                        }
                    }
                }
            }
        }
    });

    Object.values(cardsMap).forEach(item => {
        const cData = item.data;
        const slots = item.slots.sort((a,b) => a.d === b.d ? a.p - b.p : a.d - b.d);
        
        const tIds = cData.teachers.map(getTId).join(',');
        const cIds = cData.classes.map(getCId).join(',');
        const rIds = cData.rooms?.map(getRId).join(',') || '';
        const sId = getSId(cData.subject);

        xml += `  <TanimliDers id="${lessonIdCounter++}" Ogretmenler="${tIds}" Siniflar="${cIds}" Ders="${sId}">\n`;
        
        let currentBlock = [];
        slots.forEach((slot) => {
            if (currentBlock.length === 0) { currentBlock.push(slot); }
            else {
                const last = currentBlock[currentBlock.length-1];
                if (last.d === slot.d && slot.p === last.p + 1) { currentBlock.push(slot); }
                else {
                    const yerlesim = currentBlock.map(x => x.d*100 + x.p).join(',');
                    xml += `    <Kart Yerlesim="${yerlesim}" Saat="${currentBlock.length}" Derslikler="${rIds}"/>\n`;
                    currentBlock = [slot];
                }
            }
        });
        if (currentBlock.length > 0) {
            const yerlesim = currentBlock.map(x => x.d*100 + x.p).join(',');
            xml += `    <Kart Yerlesim="${yerlesim}" Saat="${currentBlock.length}" Derslikler="${rIds}"/>\n`;
        }
        xml += `  </TanimliDers>\n`;
    });

    unplacedCourses.forEach(uc => {
        const tIds = uc.teachers.map(getTId).join(',');
        const cIds = uc.classes.map(getCId).join(',');
        const rIds = uc.rooms?.map(getRId).join(',') || '';
        const sId = getSId(uc.subject);

        xml += `  <TanimliDers id="${lessonIdCounter++}" Ogretmenler="${tIds}" Siniflar="${cIds}" Ders="${sId}">\n`;
        xml += `    <Kart Yerlesim="" Saat="${uc.hours}" Derslikler="${rIds}"/>\n  </TanimliDers>\n`;
    });
    xml += `</TanimliDersler>\n`;

    // Export Constraints if any exist
    const hasAnyConstraints = Object.values(constraints.teachers || {}).some((arr: any) => arr && arr.length > 0) ||
                             Object.values(constraints.classes || {}).some((arr: any) => arr && arr.length > 0) ||
                             Object.values(constraints.rooms || {}).some((arr: any) => arr && arr.length > 0) ||
                             Object.values(constraints.subjects || {}).some((arr: any) => arr && arr.length > 0);

    if (hasAnyConstraints) {
      xml += `<Kisitlar>\n`;
      Object.entries(constraints.teachers || {}).forEach(([t, slots]) => {
        const slotArr = slots as string[];
        if (slotArr && slotArr.length > 0) {
          const saatIds = slotArr.map(k => {
            const [d, p] = k.split('-').map(Number);
            return d * 100 + p;
          }).join(',');
          xml += `  <Kisit Ogretmen="${getTId(t)}" Saatler="${saatIds}"/>\n`;
        }
      });
      Object.entries(constraints.classes || {}).forEach(([c, slots]) => {
        const slotArr = slots as string[];
        if (slotArr && slotArr.length > 0) {
          const saatIds = slotArr.map(k => {
            const [d, p] = k.split('-').map(Number);
            return d * 100 + p;
          }).join(',');
          xml += `  <Kisit Sinif="${getCId(c)}" Saatler="${saatIds}"/>\n`;
        }
      });
      Object.entries(constraints.rooms || {}).forEach(([r, slots]) => {
        const slotArr = slots as string[];
        if (slotArr && slotArr.length > 0) {
          const saatIds = slotArr.map(k => {
            const [d, p] = k.split('-').map(Number);
            return d * 100 + p;
          }).join(',');
          xml += `  <Kisit Derslik="${getRId(r)}" Saatler="${saatIds}"/>\n`;
        }
      });
      Object.entries(constraints.subjects || {}).forEach(([s, slots]) => {
        const slotArr = slots as string[];
        if (slotArr && slotArr.length > 0) {
          const saatIds = slotArr.map(k => {
            const [d, p] = k.split('-').map(Number);
            return d * 100 + p;
          }).join(',');
          xml += `  <Kisit Ders="${getSId(s)}" Saatler="${saatIds}"/>\n`;
        }
      });
      xml += `</Kisitlar>\n`;
    }

    xml += `</DersProgrami>`;

    const blob = new Blob(['\uFEFF' + xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${schoolInfo.name}_Program_Pro.xml`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Program XML formatında başarıyla dışa aktarıldı.");
  };

  
  
  
  
    const parseXMLData = (xmlText: string) => {
      try {
        let xmlString = xmlText;
        // Fix potential encoding/BOM issues
        if (xmlString.charCodeAt(0) === 0xFEFF) {
            xmlString = xmlString.slice(1);
        }
        
        // Fix incomplete TanimliDersler nodes
        xmlString = xmlString.replace(/<TanimliDers[^>]*...[^>]*\/?>/gi, "");
        xmlString = xmlString.replace(/<[^>]+(?:\.\.\.|\.\.)[^>]*>/gi, "");
        
        if (xmlString.includes("<TanimliDersler>") && !xmlString.includes("</TanimliDersler>")) {
            xmlString = xmlString.replace("<EkBilgiTurleri>", "</TanimliDersler>\n<EkBilgiTurleri>");
        }

      const parser = new DOMParser();
      let xmlDoc = parser.parseFromString(xmlText, "text/xml");
      if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
        // Gelişmiş XML Kurtarma: Kesilmiş veya bozuk satırları temizle, eksik kapatma etiketlerini tamamla
        let recovered = xmlText.replace(/<TanimliDers[^>]*\.\.\.[^>]*\/?>/gi, '');
        recovered = recovered.replace(/<[^>]+(?:\.\.\.|\.\.)[^>]*>/gi, '');
        if (!recovered.includes('</TanimliDersler>') && recovered.includes('<TanimliDersler>')) {
          recovered += '\n</TanimliDersler>';
        }
        if (!recovered.includes('</DersProgrami>') && recovered.includes('<DersProgrami>')) {
          recovered += '\n</DersProgrami>';
        }
        xmlDoc = parser.parseFromString(recovered, "text/xml");
        if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
          throw new Error("Geçersiz XML formatı.");
        }
      }

      const ekBilgiler = Array.from(xmlDoc.getElementsByTagName("EkBilgi"));
      let sName = schoolInfo.name;
      let sYear = schoolInfo.year;
      ekBilgiler.forEach(node => {
         if(node.getAttribute("EkBilgiTur") === "1") sName = node.getAttribute("Deger");
         if(node.getAttribute("EkBilgiTur") === "5") sYear = node.getAttribute("Deger");
      });
      setSchoolInfo(prev => ({...prev, name: sName || 'Okul Adı', year: sYear || '2024-2025'}));

      const saatMap = {};
      const newTimes = [...schoolSettings.lessonTimes];
      const newWeekDays = schoolSettings.weekDays.map((wd) => ({ ...wd }));
      
      Array.from(xmlDoc.getElementsByTagName("Gun")).forEach((gunNode, dIdx) => {
        const saatNodes = Array.from(gunNode.getElementsByTagName("Saat"));
        if (dIdx < newWeekDays.length && saatNodes.length > 0) {
          newWeekDays[dIdx].active = true;
          newWeekDays[dIdx].periods = Math.max(newWeekDays[dIdx].periods, saatNodes.length);
        }
        saatNodes.forEach((saatNode, pIdx) => {
          saatMap[saatNode.getAttribute("id") || ''] = { dIdx, pIdx };
          if (dIdx === 0 && saatNode.getAttribute("Baslangic")) {
             newTimes[pIdx] = { start: saatNode.getAttribute("Baslangic") || '', end: saatNode.getAttribute("Bitis") || '' };
          }
        });
      });
      setSchoolSettings({ ...schoolSettings, weekDays: newWeekDays, lessonTimes: newTimes });

      const newShortNames: Record<string, string> = {};
      const getEntityName = (n: Element) => {
        const longName = (n.getAttribute("Adi") || '').trim();
        const shortName = (n.getAttribute("KisaAdi") || '').trim();
        const fullName = (longName || shortName || '').toLocaleUpperCase('tr-TR');
        if (fullName && shortName) {
          newShortNames[fullName] = shortName.toLocaleUpperCase('tr-TR');
        }
        return fullName;
      };

      const tMap: Record<string, string> = {}; 
      Array.from(xmlDoc.getElementsByTagName("Ogretmen")).forEach(n => { 
        const id = n.getAttribute("id"); 
        if (id) tMap[id] = getEntityName(n); 
      });
      const cMap: Record<string, string> = {}; 
      Array.from(xmlDoc.getElementsByTagName("Sinif")).forEach(n => { 
        const id = n.getAttribute("id"); 
        if (id) cMap[id] = getEntityName(n); 
      });
      const sMap: Record<string, string> = {}; 
      Array.from(xmlDoc.getElementsByTagName("Ders")).forEach(n => { 
        const id = n.getAttribute("id"); 
        if (id) sMap[id] = getEntityName(n); 
      });
      const rMap: Record<string, string> = {}; 
      Array.from(xmlDoc.getElementsByTagName("Derslik")).forEach(n => { 
        const id = n.getAttribute("id"); 
        if (id) rMap[id] = getEntityName(n); 
      });
      setShortNames(newShortNames);

      const newSchedules: Record<string, any[][]> = {}; const newClassSchedules: Record<string, any[][]> = {}; const newRoomSchedules: Record<string, any[][]> = {}; const newUnplaced: any[] = [];
      Object.values(tMap).forEach(t => newSchedules[t] = Array.from({length: 7}).map(() => Array(15).fill('')));
      Object.values(cMap).forEach(c => newClassSchedules[c] = Array.from({length: 7}).map(() => Array(15).fill('')));
      Object.values(rMap).forEach(r => newRoomSchedules[r] = Array.from({length: 7}).map(() => Array(15).fill('')));

      let loadedCards = 0;
      const tanimliDersNodes = [
        ...Array.from(xmlDoc.getElementsByTagName("TanimliDers")),
        ...Array.from(xmlDoc.getElementsByTagName("DersTanim")),
        ...Array.from(xmlDoc.getElementsByTagName("TanimliDersler")),
        ...Array.from(xmlDoc.getElementsByTagName("DersDagitim"))
      ];

      tanimliDersNodes.forEach((dersNode, dIdx) => {
        const rawTeacherAttr = dersNode.getAttribute("Ogretmenler") || dersNode.getAttribute("Ogretmen") || dersNode.getAttribute("OgretmenID") || dersNode.getAttribute("OgretmenlerID") || "";
        const rawClassAttr = dersNode.getAttribute("Siniflar") || dersNode.getAttribute("Sinif") || dersNode.getAttribute("SinifID") || dersNode.getAttribute("SiniflarID") || "";
        const rawSubjectAttr = dersNode.getAttribute("Ders") || dersNode.getAttribute("DersId") || dersNode.getAttribute("DersID") || dersNode.getAttribute("DersAdi") || "";

        const teacherIds = rawTeacherAttr.split(/[,;\s+]+/).map(s => s.trim()).filter(Boolean);
        const classIds = rawClassAttr.split(/[,;\s+]+/).map(s => s.trim()).filter(Boolean);
        const sName = sMap[rawSubjectAttr] || rawSubjectAttr || '';
        
        const teacherNames = teacherIds.map(id => tMap[id] || id).filter(Boolean);
        const classNames = classIds.map(id => cMap[id] || id).filter(Boolean);

        if ((teacherNames.length === 0 && classNames.length === 0) || !sName) return;

        const defaultDersHours = parseInt(
          dersNode.getAttribute("HaftalikSaat") || 
          dersNode.getAttribute("Saat") || 
          dersNode.getAttribute("ToplamSaat") || 
          dersNode.getAttribute("Sure") || 
          dersNode.getAttribute("DersSaati") || "0", 
          10
        );
        const dagitimAttr = dersNode.getAttribute("Dagitim")?.trim() || dersNode.getAttribute("DagitimPlani")?.trim() || dersNode.getAttribute("Blok")?.trim() || "";
        const kartlar = [
          ...Array.from(dersNode.getElementsByTagName("Kart")),
          ...Array.from(dersNode.getElementsByTagName("DersKarti"))
        ];
        const dagitimBlocks = (dagitimAttr && dagitimAttr.includes('+'))
          ? dagitimAttr.split('+').map(s => parseInt(s.trim(), 10)).filter(h => !isNaN(h) && h > 0)
          : (dagitimAttr && !isNaN(parseInt(dagitimAttr, 10)) && parseInt(dagitimAttr, 10) > 0)
            ? [parseInt(dagitimAttr, 10)]
            : [];

        if (kartlar.length === 0) {
          let blockHoursList: number[] = [...dagitimBlocks];
          if (blockHoursList.length === 0) {
            let rem = defaultDersHours > 0 ? defaultDersHours : 2;
            while (rem > 0) {
              if (rem >= 2) {
                blockHoursList.push(2);
                rem -= 2;
              } else {
                blockHoursList.push(1);
                rem -= 1;
              }
            }
          }

          blockHoursList.forEach((bHours, bIdx) => {
            newUnplaced.push({
              id: `unplaced-${dIdx}-${bIdx}-${generateId()}`,
              teachers: teacherNames,
              classes: classNames,
              rooms: [],
              subject: sName,
              hours: bHours
            });
          });
          return;
        }

        let totalKartHours = 0;
        
        kartlar.forEach((kart, kIdx) => {
          const yerlesimAttr = kart.getAttribute("Yerlesim")?.trim() || kart.getAttribute("Yerlesimler")?.trim() || kart.getAttribute("Saatler")?.trim() || kart.getAttribute("Slot")?.trim() || "";
          const saatIds = yerlesimAttr ? yerlesimAttr.split(/[,;\s+]+/).map(s => s.trim()).filter(Boolean) : [];
          const roomIds = (kart.getAttribute("Derslikler") || kart.getAttribute("Derslik") || kart.getAttribute("Odalar") || "").split(/[,;\s+]+/).map(s => s.trim()).filter(Boolean);
          const roomNames = roomIds.map(id => rMap[id] || id).filter(Boolean);

          const saatAttr = parseInt(kart.getAttribute("Saat") || kart.getAttribute("Sure") || kart.getAttribute("SaatSayisi") || "0", 10);
          
          let nominalHours = 0;
          if (saatAttr > 0) {
            nominalHours = saatAttr;
          } else if (dagitimBlocks.length > kIdx && dagitimBlocks[kIdx] > 0) {
            nominalHours = dagitimBlocks[kIdx];
          } else if (saatIds.length > 0) {
            nominalHours = saatIds.length;
          } else if (dagitimBlocks.length === 1 && dagitimBlocks[0] > 0) {
            nominalHours = dagitimBlocks[0];
          } else {
            nominalHours = defaultDersHours > 0 ? (defaultDersHours >= 2 ? 2 : 1) : 1;
          }

          const hours = nominalHours > 0 ? nominalHours : 1;
          totalKartHours += hours;
          let placed = false;
          
          const cardId = generateId();
          const cardData = JSON.stringify({ 
            id: cardId, 
            teachers: teacherNames, 
            classes: classNames, 
            rooms: roomNames, 
            subject: sName, 
            span: hours, 
            hours: hours 
          });

          const placeInClassSchedule = (c: string, d: number, p: number) => {
            if (!newClassSchedules[c]) newClassSchedules[c] = Array.from({length: 7}).map(() => Array(15).fill(''));
            const existing = newClassSchedules[c][d][p];
            if (existing && existing !== '') {
              const existingData = parseCellData(existing);
              if (existingData && existingData.id !== cardId) {
                const existingItems = existingData.items || [existingData];
                const combinedCard = JSON.stringify({
                  id: `elective-${existingData.id}-${cardId}`,
                  teachers: Array.from(new Set([...(existingData.teachers || []), ...teacherNames])),
                  classes: Array.from(new Set([...(existingData.classes || []), ...classNames])),
                  rooms: Array.from(new Set([...(existingData.rooms || []), ...roomNames])),
                  subject: Array.from(new Set([existingData.subject, sName].filter(Boolean))).join(' / '),
                  span: Math.min(existingData.span || 1, hours),
                  hours: Math.min(existingData.hours || 1, hours),
                  isElectiveGroup: true,
                  items: [...existingItems, { id: cardId, teachers: teacherNames, classes: classNames, rooms: roomNames, subject: sName, hours }]
                });
                newClassSchedules[c][d][p] = combinedCard;
                return;
              }
            }
            newClassSchedules[c][d][p] = cardData;
          };

          if (saatIds.length > 0) {
            if (saatIds.length >= hours) {
              saatIds.slice(0, hours).forEach(saatId => {
                const pos = saatMap[saatId];
                if (pos && pos.dIdx < 7 && pos.pIdx < 15) {
                  teacherNames.forEach(t => { if(newSchedules[t]) newSchedules[t][pos.dIdx][pos.pIdx] = cardData; });
                  classNames.forEach(c => { placeInClassSchedule(c, pos.dIdx, pos.pIdx); });
                  roomNames.forEach(r => { if(newRoomSchedules[r]) newRoomSchedules[r][pos.dIdx][pos.pIdx] = cardData; });
                  placed = true;
                }
              });
            } else {
              const startPos = saatMap[saatIds[0]];
              if (startPos && startPos.dIdx < 7) {
                for (let h = 0; h < hours; h++) {
                  const pIdx = startPos.pIdx + h;
                  if (pIdx < 15) {
                    teacherNames.forEach(t => { if(newSchedules[t]) newSchedules[t][startPos.dIdx][pIdx] = cardData; });
                    classNames.forEach(c => { placeInClassSchedule(c, startPos.dIdx, pIdx); });
                    roomNames.forEach(r => { if(newRoomSchedules[r]) newRoomSchedules[r][startPos.dIdx][pIdx] = cardData; });
                    placed = true;
                  }
                }
              }
            }
            if (placed) loadedCards++;
          }
          
          if (!placed && hours > 0) {
            newUnplaced.push({ id: cardId, teachers: teacherNames, classes: classNames, rooms: roomNames, subject: sName, hours: hours });
          }
        });

        // Eğer XML'deki Kart'ların saat toplamı HaftalikSaat değerinden azsa, kalan saatleri havuza ekle
        if (defaultDersHours > totalKartHours) {
          let rem = defaultDersHours - totalKartHours;
          let unplacedBlockIdx = 0;
          while (rem > 0) {
            const bHours = (dagitimBlocks.length > kartlar.length + unplacedBlockIdx)
              ? dagitimBlocks[kartlar.length + unplacedBlockIdx]
              : (rem >= 2 ? 2 : 1);
            const actualBHours = Math.min(rem, bHours > 0 ? bHours : 1);
            newUnplaced.push({
              id: `unplaced-${dIdx}-rem-${unplacedBlockIdx++}-${generateId()}`,
              teachers: teacherNames,
              classes: classNames,
              rooms: [],
              subject: sName,
              hours: actualBHours
            });
            rem -= actualBHours;
          }
        }
      });

      // --- KISIT VE KOŞUL TESPİT MOTORU (Universal XML Constraint & Rule Engine) ---
      const newConstraints: {
        teachers: Record<string, string[]>;
        classes: Record<string, string[]>;
        subjects: Record<string, string[]>;
        rooms: Record<string, string[]>;
      } = { teachers: {}, classes: {}, subjects: {}, rooms: {} };

      const addConstraint = (type: 'teachers' | 'classes' | 'subjects' | 'rooms', name: string, slotKey: string) => {
        if (!name || !slotKey) return;
        if (!newConstraints[type][name]) newConstraints[type][name] = [];
        if (!newConstraints[type][name].includes(slotKey)) {
          newConstraints[type][name].push(slotKey);
        }
      };

      const addDayConstraint = (type: 'teachers' | 'classes' | 'subjects' | 'rooms', name: string, dIdx: number) => {
        if (!name || dIdx < 0 || dIdx >= newWeekDays.length) return;
        const periods = newWeekDays[dIdx]?.periods || 8;
        for (let p = 0; p < periods; p++) {
          addConstraint(type, name, `${dIdx}-${p}`);
        }
      };

      // 1. Explicit XML Nodes: Kisitlar, Kosullar, Kisit, Kosul, KapaliSaatler, IzinliSaatler, Kisitlama, Sartlar, Sart vb.
      const kisitNodes = [
        ...Array.from(xmlDoc.getElementsByTagName("Kisitlar")),
        ...Array.from(xmlDoc.getElementsByTagName("Kosullar")),
        ...Array.from(xmlDoc.getElementsByTagName("Kisit")),
        ...Array.from(xmlDoc.getElementsByTagName("Kosul")),
        ...Array.from(xmlDoc.getElementsByTagName("Kisitlama")),
        ...Array.from(xmlDoc.getElementsByTagName("Sartlar")),
        ...Array.from(xmlDoc.getElementsByTagName("Sart")),
        ...Array.from(xmlDoc.getElementsByTagName("OgretmenKisit")),
        ...Array.from(xmlDoc.getElementsByTagName("SinifKisit")),
        ...Array.from(xmlDoc.getElementsByTagName("DersKisit")),
        ...Array.from(xmlDoc.getElementsByTagName("DerslikKisit")),
        ...Array.from(xmlDoc.getElementsByTagName("KapaliSaatler")),
        ...Array.from(xmlDoc.getElementsByTagName("IzinliSaatler")),
        ...Array.from(xmlDoc.getElementsByTagName("KisitliGunler")),
        ...Array.from(xmlDoc.getElementsByTagName("IzinliGunler")),
        ...Array.from(xmlDoc.getElementsByTagName("ZamanKisitlamasi")),
        ...Array.from(xmlDoc.getElementsByTagName("ZamanKisit")),
        ...Array.from(xmlDoc.getElementsByTagName("Uygunluk")),
        ...Array.from(xmlDoc.getElementsByTagName("Tercih")),
        ...Array.from(xmlDoc.getElementsByTagName("Tercihler"))
      ];

      kisitNodes.forEach(node => {
        const ogretmenAttr = node.getAttribute("Ogretmen") || node.getAttribute("Ogretmenler") || node.getAttribute("OgretmenId");
        const sinifAttr = node.getAttribute("Sinif") || node.getAttribute("Siniflar") || node.getAttribute("SinifId");
        const derslikAttr = node.getAttribute("Derslik") || node.getAttribute("Derslikler") || node.getAttribute("DerslikId");
        const dersAttr = node.getAttribute("Ders") || node.getAttribute("Dersler") || node.getAttribute("DersId");

        const targetTeachers = ogretmenAttr ? ogretmenAttr.split(',').map(s => s.trim()).map(id => tMap[id] || id).filter(Boolean) : [];
        const targetClasses = sinifAttr ? sinifAttr.split(',').map(s => s.trim()).map(id => cMap[id] || id).filter(Boolean) : [];
        const targetRooms = derslikAttr ? derslikAttr.split(',').map(s => s.trim()).map(id => rMap[id] || id).filter(Boolean) : [];
        const targetSubjects = dersAttr ? dersAttr.split(',').map(s => s.trim()).map(id => sMap[id] || id).filter(Boolean) : [];

        const saatlerAttr = node.getAttribute("Saatler") || node.getAttribute("Saat") || node.getAttribute("SaatId") || node.getAttribute("Yerlesim");
        const gunAttr = node.getAttribute("Gun") || node.getAttribute("Gunler") || node.getAttribute("GunAdi") || node.getAttribute("GunId");

        if (saatlerAttr) {
          saatlerAttr.split(',').forEach(sId => {
            const rawId = sId.trim();
            const pos = saatMap[rawId];
            if (pos) {
              const key = `${pos.dIdx}-${pos.pIdx}`;
              targetTeachers.forEach(t => addConstraint('teachers', t, key));
              targetClasses.forEach(c => addConstraint('classes', c, key));
              targetRooms.forEach(r => addConstraint('rooms', r, key));
              targetSubjects.forEach(s => addConstraint('subjects', s, key));
            } else if (rawId.includes('-')) {
              targetTeachers.forEach(t => addConstraint('teachers', t, rawId));
              targetClasses.forEach(c => addConstraint('classes', c, rawId));
              targetRooms.forEach(r => addConstraint('rooms', r, rawId));
              targetSubjects.forEach(s => addConstraint('subjects', s, rawId));
            }
          });
        }

        if (gunAttr) {
          const gunStr = gunAttr.trim().toLocaleLowerCase('tr-TR');
          newWeekDays.forEach((wd, dIdx) => {
            if (wd.name.toLocaleLowerCase('tr-TR') === gunStr || String(dIdx + 1) === gunStr || String(wd.id) === gunStr) {
              targetTeachers.forEach(t => addDayConstraint('teachers', t, dIdx));
              targetClasses.forEach(c => addDayConstraint('classes', c, dIdx));
              targetRooms.forEach(r => addDayConstraint('rooms', r, dIdx));
              targetSubjects.forEach(s => addDayConstraint('subjects', s, dIdx));
            }
          });
        }
      });

      // 2. Explicit Attributes or Child Elements on Ogretmen, Sinif, Derslik, Ders
      const entityTypesConfig: Array<{ tag: string; type: 'teachers' | 'classes' | 'subjects' | 'rooms'; map: Record<string, string> }> = [
        { tag: "Ogretmen", type: "teachers", map: tMap },
        { tag: "Sinif", type: "classes", map: cMap },
        { tag: "Ders", type: "subjects", map: sMap },
        { tag: "Derslik", type: "rooms", map: rMap }
      ];

      entityTypesConfig.forEach(({ tag, type, map }) => {
        Array.from(xmlDoc.getElementsByTagName(tag)).forEach(n => {
          const id = n.getAttribute("id");
          const name = id ? map[id] : getEntityName(n);
          if (!name) return;

          const kisitAttr = n.getAttribute("Kisit") || n.getAttribute("Kosul") || n.getAttribute("Kapali") || n.getAttribute("KapaliSaatler") || n.getAttribute("KisitliGunler") || n.getAttribute("IzinliGunler") || n.getAttribute("Kisitlar") || n.getAttribute("KapaliIdler") || n.getAttribute("ZamanKisit") || n.getAttribute("ZamanKisitlamasi") || n.getAttribute("Sart") || n.getAttribute("Sartlar") || n.getAttribute("Uygunluk") || n.getAttribute("Tercih");
          if (kisitAttr) {
            kisitAttr.split(',').forEach(part => {
              const p = part.trim();
              if (saatMap[p]) {
                const pos = saatMap[p];
                addConstraint(type, name, `${pos.dIdx}-${pos.pIdx}`);
              } else if (p.includes('-')) {
                addConstraint(type, name, p);
              } else {
                newWeekDays.forEach((wd, dIdx) => {
                  if (wd.name.toLocaleLowerCase('tr-TR') === p.toLocaleLowerCase('tr-TR') || String(dIdx + 1) === p || String(wd.id) === p) {
                    addDayConstraint(type, name, dIdx);
                  }
                });
              }
            });
          }

          // Matris dizesi formatı (örn: KisitMatrisi="1111000...")
          const matrisAttr = n.getAttribute("KisitMatrisi") || n.getAttribute("ZamanMatrisi") || n.getAttribute("KisitDizisi");
          if (matrisAttr && matrisAttr.length >= newWeekDays.length * 5) {
            let mIdx = 0;
            for (let d = 0; d < newWeekDays.length; d++) {
              const wd = newWeekDays[d];
              const pCount = wd.periods || 8;
              for (let p = 0; p < pCount; p++) {
                if (mIdx < matrisAttr.length) {
                  const char = matrisAttr[mIdx];
                  // '0', 'H', 'h', '-', 'K', 'k' kısıtlı / kapalı anlamına gelir
                  if (char === '0' || char === 'H' || char === 'h' || char === '-' || char === 'K' || char === 'k') {
                    addConstraint(type, name, `${d}-${p}`);
                  }
                  mIdx++;
                }
              }
            }
          }

          Array.from(n.children).forEach(child => {
            const cName = child.tagName.toLocaleLowerCase('tr-TR');
            if (cName.includes('kapali') || cName.includes('kisit') || cName.includes('kosul') || cName.includes('izin')) {
              const sId = child.getAttribute("id") || child.getAttribute("Saat") || child.getAttribute("SaatId") || child.getAttribute("Yerlesim");
              if (sId) {
                sId.split(',').forEach(singleId => {
                  const s = singleId.trim();
                  if (saatMap[s]) {
                    const pos = saatMap[s];
                    addConstraint(type, name, `${pos.dIdx}-${pos.pIdx}`);
                  } else if (s.includes('-')) {
                    addConstraint(type, name, s);
                  }
                });
              }
              const gName = child.getAttribute("Gun") || child.getAttribute("Adi") || child.getAttribute("GunAdi") || child.getAttribute("GunId");
              if (gName) {
                newWeekDays.forEach((wd, dIdx) => {
                  if (wd.name.toLocaleLowerCase('tr-TR') === gName.toLocaleLowerCase('tr-TR') || String(dIdx + 1) === gName || String(wd.id) === gName) {
                    addDayConstraint(type, name, dIdx);
                  }
                });
              }
            }
          });
        });
      });

      // 3. Smart Schedule Constraint Detection (Dersler, Sınıflar, Öğretmenler ve Derslikler)
      // Okul genelinde normal gündüz ders saati sınırını (örn. 7 ders: 0-6 saatler) ve hafta sonu kullanımını tespit et
      const regularClassPeriods: number[] = [];
      let hasAnyWeekendLessons = false;

      Object.entries(newClassSchedules).forEach(([cName, matrix]) => {
        const nameUpper = cName.toLocaleUpperCase('tr-TR');
        const isExplicitKurs = nameUpper.includes("GRUP") || nameUpper.includes("DYK") || nameUpper.includes("KURS") || nameUpper.includes("KULÜP") || nameUpper.includes("ETKİNLİK");
        for (let d = 0; d < 7; d++) {
          for (let p = 0; p < 15; p++) {
            if (matrix[d]?.[p]) {
              if (d >= 5) hasAnyWeekendLessons = true;
              if (!isExplicitKurs && d < 5) {
                regularClassPeriods.push(p);
              }
            }
          }
        }
      });

      const normalDayCutoff = regularClassPeriods.length > 0 ? (Math.max(...regularClassPeriods) + 1) : 7;
      const hasWeekendSchool = newWeekDays.some((wd, dIdx) => dIdx >= 5 && wd.active) && hasAnyWeekendLessons;

      // A) DERS KISITLAMALARI (Örn: TÜRKÇE haftaiçi 8-9. saatler ve Cumartesi kapalı; DYK ise ilk 7 saat kapalı)
      const subjectSlots: Record<string, Set<string>> = {};
      Object.values(sMap).forEach(sName => {
        subjectSlots[sName] = new Set();
      });

      Object.values(newClassSchedules).forEach(matrix => {
        for (let d = 0; d < 7; d++) {
          for (let p = 0; p < 15; p++) {
            const rawCell = matrix[d]?.[p];
            if (rawCell) {
              try {
                const parsed = JSON.parse(rawCell);
                const sName = parsed.subject;
                if (sName && subjectSlots[sName]) {
                  subjectSlots[sName].add(`${d}-${p}`);
                }
              } catch (e) {}
            }
          }
        }
      });

      // Okuldaki genel Seçmeli Ders gününü/günlerini tespit et (Örn: Perşembe)
      const schoolElectiveDays = new Set<number>();
      Object.entries(subjectSlots).forEach(([sName, slots]) => {
        const nameUpper = sName.toLocaleUpperCase('tr-TR');
        if (nameUpper.includes("SEÇMELİ") || nameUpper.includes("SEÇ.") || nameUpper.startsWith("SEÇ ") || nameUpper.startsWith("SEÇM")) {
          slots.forEach(slotStr => {
            const [d] = slotStr.split('-').map(Number);
            schoolElectiveDays.add(d);
          });
        }
      });
      if (schoolElectiveDays.size === 0) {
        schoolElectiveDays.add(3); // Varsayılan: Perşembe
      }

      Object.entries(subjectSlots).forEach(([sName, slots]) => {
        const nameUpper = sName.toLocaleUpperCase('tr-TR');

        // Dersin haftalık programda işlendiği aktif günler
        const daysWithSubjectLessons = new Set<number>();
        slots.forEach(slotStr => {
          const [d] = slotStr.split('-').map(Number);
          daysWithSubjectLessons.add(d);
        });

        // Seçmeli Ders tespiti (SEÇMELİ SPOR VE FİZİKİ ETKİNLİKLER, SEÇMELİ OYUN VE OYUN ETKİNLİKLERİ vb.)
        const isSecmeliSubject = 
          nameUpper.includes("SEÇMELİ") || 
          nameUpper.includes("SEÇ.") || 
          nameUpper.startsWith("SEÇ ") || 
          nameUpper.startsWith("SEÇM");

        // Kurs / DYK / Etkinlik tespiti (Seçmeli dersler KESİNLİKLE kurs değildir)
        const isKursSubject = !isSecmeliSubject && (
          nameUpper.includes("DYK") || 
          (nameUpper.includes("ETKİNLİK") && !nameUpper.includes("SEÇ")) || 
          nameUpper.includes("KURS") || 
          nameUpper.includes("KULÜP") ||
          (slots.size > 0 && Array.from(slots).every(slotStr => {
            const [d, p] = slotStr.split('-').map(Number);
            return p >= normalDayCutoff || d >= 5;
          }))
        );

        if (isKursSubject) {
          // Kurs / Etkinlik dersleri (örn: YABANCI DİL ETKİNLİK, DYK):
          // Haftaiçi gündüz normal okul saatleri (ilk 7 ders, p=0..normalDayCutoff-1) kesinlikle kısıtlıdır
          for (let d = 0; d < Math.min(5, newWeekDays.length); d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            const limit = Math.min(normalDayCutoff, wd.periods || 8);
            for (let p = 0; p < limit; p++) {
              addConstraint('subjects', sName, `${d}-${p}`);
            }
          }

          // Eğer ders hafta sonu verilmiyorsa (örn: YABANCI DİL ETKİNLİK sadece haftaiçi 8-9. saatlerde ise) hafta sonu kısıtlıdır
          const hasWeekendLessons = Array.from(slots).some(slotStr => {
            const [d] = slotStr.split('-').map(Number);
            return d >= 5;
          });

          if (!hasWeekendLessons && hasWeekendSchool) {
            for (let d = 5; d < newWeekDays.length; d++) {
              const wd = newWeekDays[d];
              if (!wd.active) continue;
              for (let p = 0; p < (wd.periods || 8); p++) {
                addConstraint('subjects', sName, `${d}-${p}`);
              }
            }
          }
        } else if (isSecmeliSubject) {
          // SEÇMELİ DERSLER (Örn: SEÇMELİ SPOR VE FİZİKİ ETKİNLİKLER, SEÇMELİ OYUN VE OYUN ETKİNLİKLERİ, SEÇMELİ OKUMA BECERİLERİ vb.):
          // 1) Dersin aktif olduğu günler (yerleşmişse o günler, henüz yerleşmemişse okuldaki seçmeli havuz günleri örn: Perşembe)
          const targetElectiveDays = daysWithSubjectLessons.size > 0 ? daysWithSubjectLessons : schoolElectiveDays;

          for (let d = 0; d < newWeekDays.length; d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            const periodsInDay = wd.periods || 8;

            if (!targetElectiveDays.has(d)) {
              // Bu günde bu seçmeli ders yok -> Günün tamamı kısıtlıdır (Pzt, Salı, Çarş, Cuma, Cmt kapalı)
              for (let p = 0; p < periodsInDay; p++) {
                addConstraint('subjects', sName, `${d}-${p}`);
              }
            } else {
              // Bu günde bu seçmeli ders var (örn: Perşembe) -> Sadece normal okul saatlerinde yapılabilir (8. ve 9. saatler kapalı)
              if (d < 5) {
                for (let p = normalDayCutoff; p < periodsInDay; p++) {
                  addConstraint('subjects', sName, `${d}-${p}`);
                }
              }
            }
          }
        } else {
          // Normal müfredat dersleri (örn: TÜRKÇE, MATEMATİK, FEN BİLİMLERİ, SOSYAL BİLGİLER, İNGİLİZCE vb.):
          // 1) Haftaiçi kurs saatleri (8. ve 9. saatler, p >= normalDayCutoff) kesinlikle kısıtlıdır
          for (let d = 0; d < Math.min(5, newWeekDays.length); d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            const periodsInDay = wd.periods || 8;
            for (let p = normalDayCutoff; p < periodsInDay; p++) {
              addConstraint('subjects', sName, `${d}-${p}`);
            }
          }

          // 2) Hafta sonu günleri (Cumartesi, Pazar) normal derslere tamamen kapalıdır
          for (let d = 5; d < newWeekDays.length; d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            for (let p = 0; p < (wd.periods || 8); p++) {
              addConstraint('subjects', sName, `${d}-${p}`);
            }
          }
        }
      });

      // B) SINIF KISITLAMALARI (Örn: 5-1 GRUP haftaiçi ilk 7 saat kapalı; 5E ise haftaiçi 8-9 ve Cumartesi kapalı)
      Object.entries(newClassSchedules).forEach(([cName, matrix]) => {
        let totalHours = 0;
        const classSlotsList: Array<{ d: number; p: number }> = [];

        for (let d = 0; d < 7; d++) {
          for (let p = 0; p < 15; p++) {
            if (matrix[d]?.[p]) {
              totalHours++;
              classSlotsList.push({ d, p });
            }
          }
        }

        const nameUpper = cName.toLocaleUpperCase('tr-TR');
        const isKursClass = (nameUpper.includes("DYK") || nameUpper.includes("GRUP") || nameUpper.includes("KURS") || nameUpper.includes("KULÜP")) && !nameUpper.includes("DESTEK") &&
          (totalHours === 0 || classSlotsList.every(slot => slot.p >= normalDayCutoff || slot.d >= 5));

        if (isKursClass) {
          // Kurs / Grup sınıfları (örn: 5-1 GRUP, 5-2 GRUP, 6-1 GRUP, 8-1 DYK):
          // 1) Haftaiçi her gün ilk 7 ders (gündüz normal okul saatleri, p=0..normalDayCutoff-1) kısıtlıdır
          for (let d = 0; d < Math.min(5, newWeekDays.length); d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            const limit = Math.min(normalDayCutoff, wd.periods || 8);
            for (let p = 0; p < limit; p++) {
              addConstraint('classes', cName, `${d}-${p}`);
            }
          }

          // 2) Eğer grup hafta sonu ders almıyorsa (örn: 5-1 GRUP sadece haftaiçi 8-9. saatlerde ise) hafta sonu kısıtlıdır
          const hasWeekendLessons = classSlotsList.some(slot => slot.d >= 5);
          if (!hasWeekendLessons && hasWeekendSchool) {
            for (let d = 5; d < newWeekDays.length; d++) {
              const wd = newWeekDays[d];
              if (!wd.active) continue;
              for (let p = 0; p < (wd.periods || 8); p++) {
                addConstraint('classes', cName, `${d}-${p}`);
              }
            }
          }
        } else {
          // Normal sınıflar (örn: 5A, 5B, 5C, 5D, 5E, 6A... 8D):
          // 1) Haftaiçi her gün 8. ve 9. saatler (p >= normalDayCutoff) normal sınıflara kısıtlıdır
          for (let d = 0; d < Math.min(5, newWeekDays.length); d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            const periodsInDay = wd.periods || 8;
            for (let p = normalDayCutoff; p < periodsInDay; p++) {
              addConstraint('classes', cName, `${d}-${p}`);
            }
          }

          // 2) Hafta sonu günleri (Cumartesi, Pazar) normal sınıflara tamamen kısıtlıdır
          for (let d = 5; d < newWeekDays.length; d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            for (let p = 0; p < (wd.periods || 8); p++) {
              addConstraint('classes', cName, `${d}-${p}`);
            }
          }
        }
      });

      // C) ÖĞRETMEN KISITLAMALARI VE PROFESYONEL ŞART/KOŞUL AYIKLAMA MOTORU
      // XML'deki yerleşim matrisinden ve dağıtım şartlarından öğretmenlerin kısıtlamalarını (boş günler, sabah kısıtları, gün sonu kısıtları, kurs saatleri) derinlemesine analiz et
      Object.entries(newSchedules).forEach(([tName, weekMatrix]) => {
        let totalHours = 0;
        const daySlots: Record<number, number[]> = {};
        const teacherSlotsList: Array<{ d: number; p: number }> = [];
        
        for (let d = 0; d < 7; d++) {
          daySlots[d] = [];
          for (let p = 0; p < 15; p++) {
            if (weekMatrix[d]?.[p]) {
              totalHours++;
              daySlots[d].push(p);
              teacherSlotsList.push({ d, p });
            }
          }
          daySlots[d].sort((a, b) => a - b);
        }

        if (totalHours === 0) return;

        const activeWeekDays = newWeekDays.map((wd, dIdx) => ({ wd, dIdx })).filter(x => x.wd.active && x.dIdx < 5);
        const taughtWeekdays = activeWeekDays.filter(x => daySlots[x.dIdx].length > 0).map(x => x.dIdx);

        // KURAL 1: HAFTALIK BOŞ GÜNLER (Tam Gün Kapalı)
        // Eğer öğretmenin en az 2 aktif iş günü varsa, haftaiçi ders almadığı tüm günler izinli/boş günüdür
        // Örn: Bircan ÖZTRAK (Perşembe boş), Zafer KALKAN (Çarşamba boş), Hilmi PALA (Perşembe boş)
        if (taughtWeekdays.length >= 2) {
          activeWeekDays.forEach(x => {
            if (daySlots[x.dIdx].length === 0) {
              addDayConstraint('teachers', tName, x.dIdx);
            }
          });
        }

        // KURAL 2: SABAH İLK DERSLER KISITLAMASI (Morning Block Cutoff)
        // Eğer öğretmen ders verdiği günlerin hiçbirinde sabah ilk saatlerde (0..overallMinP-1) derse girmiyorsa
        // Haftanın tüm aktif günlerinde bu sabah saatleri kırmızıyla kapatılmıştır (parçalı kısıt)
        if (taughtWeekdays.length >= 2) {
          const minPeriodsByDay = taughtWeekdays.map(d => Math.min(...daySlots[d]));
          const overallMinP = Math.min(...minPeriodsByDay);
          if (overallMinP > 0) {
            for (let d = 0; d < Math.min(5, newWeekDays.length); d++) {
              const wd = newWeekDays[d];
              if (!wd.active) continue;
              for (let p = 0; p < overallMinP; p++) {
                addConstraint('teachers', tName, `${d}-${p}`);
              }
            }
          }
        }

        // KURAL 3: GÜN SONU / ÖĞLEDEN SONRA KISITLAMASI (Afternoon Block Cutoff)
        // Eğer öğretmen ders verdiği günlerin hiçbirinde overallMaxP'den sonraki saatlere derse girmiyorsa
        // Örn: Sevgi KIRMACI ve Yeşim BİÇER en son 6. derse (p=5) girer; 7, 8, 9. saatlere hiçbir gün girmez
        // Bu durumda 7, 8, 9. saatler (p=6, 7, 8) haftanın tüm aktif günlerinde kırmızıyla kapatılmıştır
        if (taughtWeekdays.length >= 2) {
          const maxPeriodsByDay = taughtWeekdays.map(d => Math.max(...daySlots[d]));
          const overallMaxP = Math.max(...maxPeriodsByDay);
          if (overallMaxP < 8) {
            for (let d = 0; d < Math.min(5, newWeekDays.length); d++) {
              const wd = newWeekDays[d];
              if (!wd.active) continue;
              const periodsInDay = wd.periods || 9;
              for (let p = overallMaxP + 1; p < periodsInDay; p++) {
                addConstraint('teachers', tName, `${d}-${p}`);
              }
            }
          }
        }

        // KURAL 4: KURS / DYK SAATLERİ (8-9. Saatler ve Cumartesi)
        // Gündüz normal saatlerde dersi olup 8-9. saatlerde veya hafta sonunda dersi olmayan öğretmenler için kurs saatleri kapalıdır
        const hasDaytimeLessons = teacherSlotsList.some(slot => slot.d < 5 && slot.p < normalDayCutoff);
        const hasAfterSchoolOrWeekendLessons = teacherSlotsList.some(slot => (slot.d < 5 && slot.p >= normalDayCutoff) || slot.d >= 5);

        if (!hasDaytimeLessons && hasAfterSchoolOrWeekendLessons) {
          // Sadece DYK / Kurs veren öğretmenler için gündüz ilk normal ders saatleri kısıtlıdır
          for (let d = 0; d < Math.min(5, newWeekDays.length); d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            const limit = Math.min(normalDayCutoff, wd.periods || 8);
            for (let p = 0; p < limit; p++) {
              addConstraint('teachers', tName, `${d}-${p}`);
            }
          }
        } else if (hasDaytimeLessons && !hasAfterSchoolOrWeekendLessons) {
          // Normal gündüz dersi veren öğretmenler için haftaiçi 8-9. saatler ve Cumartesi kısıtlıdır
          for (let d = 0; d < Math.min(5, newWeekDays.length); d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            const periodsInDay = wd.periods || 8;
            for (let p = normalDayCutoff; p < periodsInDay; p++) {
              addConstraint('teachers', tName, `${d}-${p}`);
            }
          }
          for (let d = 5; d < newWeekDays.length; d++) {
            const wd = newWeekDays[d];
            if (!wd.active) continue;
            for (let p = 0; p < (wd.periods || 8); p++) {
              addConstraint('teachers', tName, `${d}-${p}`);
            }
          }
        }
        // NOT: Öğretmenin gün içi pencereleri (ilk ve son dersi arasındaki boşluklar) KORUNUR ve ASLA kısıtlanmaz!
      });

      setTeachers(Object.values(tMap).sort((a,b) => a.localeCompare(b, 'tr')));
      setClasses(Object.values(cMap).sort((a,b) => a.localeCompare(b, 'tr')));
      setSubjects(Object.values(sMap).sort((a,b) => a.localeCompare(b, 'tr')));
      setRooms(Object.values(rMap).sort((a,b) => a.localeCompare(b, 'tr')));
      
      setSchedules(newSchedules);
      setClassSchedules(newClassSchedules);
      setRoomSchedules(newRoomSchedules);
      setUnplacedCourses(newUnplaced);
      setConstraints(newConstraints);

      const constrainedTeacherCount = Object.keys(newConstraints.teachers).filter(k => newConstraints.teachers[k].length > 0).length;
      const constrainedClassCount = Object.keys(newConstraints.classes).filter(k => newConstraints.classes[k].length > 0).length;
      const constrainedSubjectCount = Object.keys(newConstraints.subjects).filter(k => newConstraints.subjects[k].length > 0).length;
      const constrainedRoomCount = Object.keys(newConstraints.rooms).filter(k => newConstraints.rooms[k].length > 0).length;
      
      const totalConstrainedEntities = constrainedTeacherCount + constrainedClassCount + constrainedSubjectCount + constrainedRoomCount;

      if (totalConstrainedEntities > 0) {
        showToast(`XML Başarıyla Yüklendi! ${loadedCards} ders yerleşti. ${constrainedTeacherCount} öğretmen, ${constrainedClassCount} sınıf ve ${constrainedSubjectCount} derste tüm kısıt ve koşullar uygulandı.`);
      } else {
        showToast(`XML Başarıyla Yüklendi! ${loadedCards} adet matris hücresi yerleşti.`);
      }
      setMainTab('matrix');
    } catch (error) { showToast("Dosya Okuma Hatası: " + error.message, "error"); }
  };
  const ejectMultipleCellsFromSchedules = (blocksToEject) => {
      if (blocksToEject.length === 0) return;
      
      setSchedules(prevTSched => {
          const nextTSched = JSON.parse(JSON.stringify(prevTSched));
          blocksToEject.forEach(({ cData, dIdx, pStart, blockSize }) => {
              for (let i = 0; i < blockSize; i++) {
                  cData.teachers.forEach(tx => { if (nextTSched[tx]) nextTSched[tx][dIdx][pStart + i] = ''; });
              }
          });
          return nextTSched;
      });

      setClassSchedules(prevCSched => {
          const nextCSched = JSON.parse(JSON.stringify(prevCSched));
          blocksToEject.forEach(({ cData, dIdx, pStart, blockSize }) => {
              for (let i = 0; i < blockSize; i++) {
                  cData.classes.forEach(cx => { if (nextCSched[cx]) nextCSched[cx][dIdx][pStart + i] = ''; });
              }
          });
          return nextCSched;
      });

      setRoomSchedules(prevRSched => {
          const nextRSched = JSON.parse(JSON.stringify(prevRSched));
          blocksToEject.forEach(({ cData, dIdx, pStart, blockSize }) => {
              for (let i = 0; i < blockSize; i++) {
                  cData.rooms?.forEach(rx => { if (nextRSched[rx]) nextRSched[rx][dIdx][pStart + i] = ''; });
              }
          });
          return nextRSched;
      });

      setUnplacedCourses(prevPool => {
          const nextPool = [...prevPool];
          blocksToEject.forEach(({ cData, blockSize }) => {
              if (cData.items && Array.isArray(cData.items)) {
                  cData.items.forEach((itemCard: any) => {
                      nextPool.push({
                          id: itemCard.id || generateId(),
                          teachers: itemCard.teachers || cData.teachers,
                          classes: itemCard.classes || cData.classes,
                          rooms: itemCard.rooms || cData.rooms || [],
                          subject: itemCard.subject || cData.subject,
                          hours: itemCard.hours || blockSize,
                          failCount: 0
                      });
                  });
              } else {
                  nextPool.push({
                      id: cData.id,
                      teachers: cData.teachers,
                      classes: cData.classes,
                      rooms: cData.rooms || [],
                      subject: cData.subject,
                      hours: blockSize,
                      failCount: 0
                  });
              }
          });
          return nextPool;
      });
  };

  const getEjectBlockInfo = (valStr, dIdx, pIdx) => {
      if (!valStr || valStr === '') return null;
      const cData = parseCellData(valStr);
      if (!cData) return null;
      
      const t = cData.teachers[0];
      if (!schedules[t]) return null;
      
      let pStart = pIdx;
      while(pStart > 0 && (schedules[t][dIdx][pStart - 1] === valStr || parseCellData(schedules[t][dIdx][pStart - 1])?.id === cData.id)) pStart--;
      
      let blockSize = Math.max(1, parseInt(cData.span || (cData as any).hours || 1, 10));
      const maxPeriods = schoolSettings.weekDays[dIdx]?.periods || 15;
      while(pStart + blockSize < maxPeriods && (schedules[t][dIdx][pStart + blockSize] === valStr || parseCellData(schedules[t][dIdx][pStart + blockSize])?.id === cData.id)) blockSize++;
      
      return { cData, dIdx, pStart, blockSize, valStr };
  };

  // Cache to prevent duplicate ejections within the same event loop
  const ejectedInThisEventLoop = useRef(new Set());

  const ejectCellIfOccupied = (typeKey, entityName, dIdx, pIdx) => {
      const blocksToEjectMap = new Map();
      
      const checkAndEject = (valStr) => {
          if (!valStr || valStr === '') return;
          if (ejectedInThisEventLoop.current.has(valStr)) return;
          const info = getEjectBlockInfo(valStr, dIdx, pIdx);
          if (info && !blocksToEjectMap.has(info.valStr)) {
              blocksToEjectMap.set(info.valStr, info);
              ejectedInThisEventLoop.current.add(info.valStr);
              setTimeout(() => ejectedInThisEventLoop.current.delete(info.valStr), 0);
          }
      };

      if (typeKey === 'teachers' && schedules[entityName]?.[dIdx]?.[pIdx]) checkAndEject(schedules[entityName][dIdx][pIdx]);
      else if (typeKey === 'classes' && classSchedules[entityName]?.[dIdx]?.[pIdx]) checkAndEject(classSchedules[entityName][dIdx][pIdx]);
      else if (typeKey === 'rooms' && roomSchedules[entityName]?.[dIdx]?.[pIdx]) checkAndEject(roomSchedules[entityName][dIdx][pIdx]);
      else if (typeKey === 'subjects') {
          Object.keys(schedules).forEach(t => {
              const val = schedules[t]?.[dIdx]?.[pIdx];
              if (val) {
                 const cData = parseCellData(val);
                 if (cData && cData.subject === entityName) checkAndEject(val);
              }
          });
      }
      
      if (blocksToEjectMap.size > 0) {
          const blocksToEject = Array.from(blocksToEjectMap.values());
          ejectMultipleCellsFromSchedules(blocksToEject);
          // showToast is handled at the caller or we can do it here:
          // setTimeout(() => { showToast(`Koşul kapatıldığı için çakışan ${blocksToEject.length} ders havuza alındı.`, "info"); }, 50);
      }
  };

  const toggleSpecificConstraint = (typeKey, name, dIdx, pIdx, forceClosedState) => {
    const key = `${dIdx}-${pIdx}`;
    let isClosing = false;
    
    setConstraints(prev => {
       const newConst = {...prev};
       if (!newConst[typeKey][name]) newConst[typeKey][name] = [];
       let list = newConst[typeKey][name];
       
       if (forceClosedState === true && !list.includes(key)) {
           list.push(key);
           isClosing = true;
       }
       else if (forceClosedState === false && list.includes(key)) {
           list = list.filter(k => k !== key);
       }
       newConst[typeKey][name] = list;
       return newConst;
    });
  };

  const toggleDayConstraints = (typeKey, name, dIdx, periods) => {
    const allClosed = Array.from({length: periods}).every((_, p) => constraints[typeKey][name]?.includes(`${dIdx}-${p}`));
    for(let p = 0; p < periods; p++) toggleSpecificConstraint(typeKey, name, dIdx, p, !allClosed); 
  };


  const handleFileUpload = (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result as ArrayBuffer;
        const bytes = new Uint8Array(buffer);
        const fileName = (file.name || '').toLowerCase();

        // Önce UTF-8 ve Windows-1254 (Türkçe karakter) metin çözümü dene
        let textContent = '';
        try {
          textContent = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch {
          try {
            textContent = new TextDecoder('windows-1254').decode(bytes);
          } catch {
            textContent = new TextDecoder('iso-8859-9').decode(bytes);
          }
        }

        if (textContent.includes('\uFFFD')) {
          try {
            const winText = new TextDecoder('windows-1254').decode(bytes);
            if (winText.includes('<DersProgrami') || winText.includes('<GenelBilgiler') || winText.includes('<Ogretmenler')) {
              textContent = winText;
            }
          } catch {}
        }

                

        // 1. Eğer dosya JSON yedeği ise doğrudan yükle
        if (textContent.trim().startsWith('{') && textContent.includes('"schoolInfo"')) {
          try {
            const data = JSON.parse(textContent);
            applyFullBackupData(data);
            showToast("Program yedek verisi başarıyla yüklendi.", "success");
            return;
          } catch {}
        }

        // 2. XML formatında ise parseXMLData ile aç
        if (textContent.includes('<DersProgrami>') || textContent.includes('<DersProgrami') || textContent.includes('<?xml')) {
          parseXMLData(textContent);
          return;
        }

        parseXMLData(textContent);
      } catch (err: any) {
        showToast("Dosya okunamadı: " + err.message, "error");
      }
    };

    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const exportProgramData = () => {
    const data = getFullBackupData();
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ders_programi_yedek_${new Date().getTime()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Program ve nöbet verileri başarıyla dışa aktarıldı.", "success");
  };

  const handleProgramUpload = (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const raw = evt.target?.result as string;
        const data = JSON.parse(raw);
        applyFullBackupData(data);
        showToast("Program ve nöbet verileri başarıyla yüklendi.", "success");
      } catch (err) {
        console.error("Program yükleme hatası:", err);
        showToast("Program dosyası okunamadı. Geçersiz JSON formatı.", "error");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const exportGeneralSettings = () => {
    const safePrincipal = schoolInfo?.principal || (typeof localStorage !== 'undefined' ? localStorage.getItem('ataturk_principal_name') : '') || '';
    const safeSchoolInfo = {
      name: schoolInfo?.name || 'Belirtilmedi',
      year: schoolInfo?.year || '2025-2026',
      principal: safePrincipal,
      vicePrincipal: schoolInfo?.vicePrincipal || '',
      logo: schoolInfo?.logo || ''
    };

    const backupData = {
      backupType: 'general_settings',
      version: '2.0',
      exportedAt: new Date().toISOString(),
      schoolInfo: safeSchoolInfo,
      schoolSettings,
      teachers,
      classes,
      subjects,
      rooms,
      shortNames,
      classTeachers,
      constraints
    };
    const jsonStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeSchoolName = (safeSchoolInfo.name && safeSchoolInfo.name !== 'Belirtilmedi' ? safeSchoolInfo.name : 'Okul').replace(/[^a-zA-Z0-9_\u00C0-\u017F-]/g, '_');
    a.download = `${safeSchoolName}_Genel_Ayarlar_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Genel ayarlar JSON formatında başarıyla yedeklendi.", "success");
  };

  const handleGeneralSettingsUpload = (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const raw = evt.target?.result as string;
        const parsed = JSON.parse(raw);
        applyFullBackupData(parsed);
        const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setLastGeneralSettingsSaved(nowStr);
        showToast("Genel ayarlar JSON yedeğinden başarıyla yüklendi ve güncellendi.", "success");
      } catch (err) {
        console.error("Genel ayarlar yükleme hatası:", err);
        showToast("Ayar dosyası okunamadı. Geçersiz JSON formatı.", "error");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const saveGeneralSettingsManually = () => {
    const safePrincipal = schoolInfo?.principal || (typeof localStorage !== 'undefined' ? localStorage.getItem('ataturk_principal_name') : '') || '';
    const safeSchoolInfo = {
      ...schoolInfo,
      principal: safePrincipal
    };
    const currentWorkspace = {
      schoolSettings,
      schoolInfo: safeSchoolInfo,
      teachers,
      classes,
      subjects,
      rooms,
      shortNames,
      classTeachers,
      schedules,
      classSchedules,
      roomSchedules,
      lockedCells,
      unplacedCourses,
      constraints
    };
    try {
      localStorage.setItem(LOCAL_STORAGE_WORKSPACE_KEY, JSON.stringify(currentWorkspace));
      if (safePrincipal) {
        localStorage.setItem('ataturk_principal_name', safePrincipal);
      }
      const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastGeneralSettingsSaved(nowStr);
      showToast("Tüm genel ayarlar başarıyla kaydedildi.", "success");
    } catch (e) {
      console.error("Genel ayarları kaydetme hatası:", e);
      showToast("Ayarlar kaydedilirken hata oluştu.", "error");
    }
  };

  const handleRequestNewWorkspace = () => {
    setConfirmDialog({
      title: "Yeni Boş Çalışma Alanı",
      message: "Hafızada tutulan tüm ders programı verileri, ders havuzu kartları, öğretmenler, sınıflar, derslikler, nöbet listeleri ve yerel kayıtlar tamamen silinerek sıfırdan boş bir uygulama açılacaktır. Bu işlem geri alınamaz. Devam etmek istiyor musunuz?",
      confirmText: "Evet, Yeni Başlat",
      onConfirm: () => {
        // 1. Çalışan arka plan motorunu sonlandır
        try {
          workerBridgeRef.current?.terminate();
        } catch (e) {
          console.error("Worker stop error:", e);
        }

        // 2. Çekirdek program verilerini sıfırla
        setTeachers([]);
        setClasses([]);
        setSubjects([]);
        setRooms([]);
        setShortNames({});
        setClassTeachers({});
        setSchedules({});
        setClassSchedules({});
        setRoomSchedules({});
        setLockedCells({});
        setUnplacedCourses([]);
        setConstraints({ teachers: {}, classes: {}, subjects: {}, rooms: {} });
        setSchoolInfo({ name: 'Belirtilmedi', year: '2025-2026', principal: '', vicePrincipal: '' });
        setSchoolSettings(DEFAULT_SETTINGS);

        // 3. Analiz, teşhis ve filtre durumlarını sıfırla
        setShadowAnalysis(null);
        setDifficultyHeatmap(null);
        setDeadEndWarnings([]);
        setDeepLearningStats({ learnedPaths: 0, bottlenecks: 0 });
        setConflictReport(null);
        setHighlightedEntity(null);
        setMobileSelectedForSwap(null);
        setInspectingCard(null);
        setEditingItem(null);
        setEditValue("");
        setNewItemName("");
        setDistributeState({ isRunning: false, progress: 0, phase: '', activeCoresCount: 4, recoveryCount: 0 });
        setCoreStates([]);
        setPoolForm({ teachers: [], classes: [], rooms: [], subject: '', format: '2', editingId: null });
        setModalPoolForm({ teachers: [], classes: [], rooms: [], subject: "", format: "2", editingId: null });

        // 4. Tarayıcı yerel hafızasındaki (localStorage) nöbet ve geçici tüm kayıtları temizle
        try {
          localStorage.clear();
        } catch (e) {
          console.error("LocalStorage clear error:", e);
        }

        // 5. Bağımlı bileşenleri (DutyManager vb.) tazelemek için anahtarı güncelle
        setWorkspaceKey(prev => prev + 1);

        // 6. Ana dağıtım motoru görünümüne geç
        setMainTab('matrix');
        setMobileMatrixTab('preview');

        showToast("Yeni boş çalışma alanı açıldı. Tüm veriler başarıyla sıfırlandı.", "success");
      }
    });
  };

  const toggleMultiSelect = (type, value) => {
      setPoolForm(prev => {
          const currentList = prev[type] || [];
          if (currentList.includes(value)) {
              return { ...prev, [type]: currentList.filter(item => item !== value) };
          } else {
              return { ...prev, [type]: [...currentList, value] };
          }
      });
  };

  const handleCreatePoolCard = (options?: CreatePoolCardOptions) => {
    if (poolForm.teachers.length === 0 || poolForm.classes.length === 0 || !poolForm.subject || !poolForm.format) {
        return showToast("Eksik alan var. Öğretmen, Sınıf ve Ders zorunludur.", "warning");
    }
    const parts = poolForm.format
        .replace(/[,;.\s]+/g, '+')
        .split('+')
        .map(s => parseInt(s.trim(), 10))
        .filter(n => !isNaN(n) && n > 0);
    if (parts.length === 0) return showToast("Geçersiz saat formatı. Örnek: 2+1, 3", "error");
    
    let currentUnplaced = unplacedCourses;
    
    if (poolForm.editingId) {
        const inUnplaced = currentUnplaced.find(c => c.id === poolForm.editingId);
        
        if (!inUnplaced) {
            const newTSched = JSON.parse(JSON.stringify(schedules));
            const newCSched = JSON.parse(JSON.stringify(classSchedules));
            const newRSched = JSON.parse(JSON.stringify(roomSchedules));
            
            let cardStrToRemove = null;
            (Object.values(newTSched) as any[]).forEach(days => {
                days.forEach((periods: any) => {
                    periods.forEach((val) => {
                        if (val && val.includes(poolForm.editingId)) {
                            cardStrToRemove = val;
                        }
                    });
                });
            });
            
            if (cardStrToRemove) {
                (Object.values(newTSched) as any[]).forEach(days => days.forEach((periods: any) => periods.forEach((val, pIdx, arr) => { if(val === cardStrToRemove) arr[pIdx] = ''; })));
                (Object.values(newCSched) as any[]).forEach(days => days.forEach((periods: any) => periods.forEach((val, pIdx, arr) => { if(val === cardStrToRemove) arr[pIdx] = ''; })));
                (Object.values(newRSched) as any[]).forEach(days => days.forEach((periods: any) => periods.forEach((val, pIdx, arr) => { if(val === cardStrToRemove) arr[pIdx] = ''; })));
                setSchedules(newTSched);
                setClassSchedules(newCSched);
                setRoomSchedules(newRSched);
            }
        }
        currentUnplaced = currentUnplaced.filter(c => c.id !== poolForm.editingId);
    }

    const shouldSplitByClass = Boolean(options?.splitByClass) && !poolForm.editingId && poolForm.classes.length > 1;
    const targetClassGroups = shouldSplitByClass
        ? poolForm.classes.map(cls => [cls])
        : [poolForm.classes];

    const newCards = targetClassGroups.flatMap(clsGroup =>
        parts.map(h => ({ 
            id: generateId(), 
            teachers: poolForm.teachers, 
            classes: clsGroup, 
            rooms: poolForm.rooms, 
            subject: poolForm.subject, 
            hours: h,
            failCount: 0 
        }))
    );
    
    setUnplacedCourses([...currentUnplaced, ...newCards]);

    if (options?.keepOpen && !poolForm.editingId) {
        setPoolForm(prev => ({ ...prev, classes: [], editingId: null }));
        showToast(`${newCards.length} kart havuza eklendi! Yeni sınıf seçip devam edebilirsiniz.`);
    } else {
        setPoolForm({ teachers: [], classes: [], rooms: [], subject: '', format: '2', editingId: null });
        setPoolMenuOpen(false);
        showToast(poolForm.editingId ? "Kart güncellendi!" : `${newCards.length} kart havuza eklendi!`);
    }
  };

  const handleDeletePoolCard = (id) => setUnplacedCourses(unplacedCourses.filter(c => c.id !== id));

  const handleDeleteEditingCard = (cardId: string) => {
    const inUnplaced = unplacedCourses.some(c => c.id === cardId);
    if (inUnplaced) {
        setUnplacedCourses(unplacedCourses.filter(c => c.id !== cardId));
    } else {
        const newTSched = JSON.parse(JSON.stringify(schedules));
        const newCSched = JSON.parse(JSON.stringify(classSchedules));
        const newRSched = JSON.parse(JSON.stringify(roomSchedules));
        let cardStrToRemove: string | null = null;
        (Object.values(newTSched) as any[]).forEach(days => {
            days.forEach((periods: any) => {
                periods.forEach((val: any) => {
                    if (val && typeof val === 'string' && val.includes(cardId)) {
                        cardStrToRemove = val;
                    }
                });
            });
        });
        if (cardStrToRemove) {
            (Object.values(newTSched) as any[]).forEach(days => days.forEach((periods: any) => periods.forEach((val: any, pIdx: number, arr: any[]) => { if (val === cardStrToRemove) arr[pIdx] = ''; })));
            (Object.values(newCSched) as any[]).forEach(days => days.forEach((periods: any) => periods.forEach((val: any, pIdx: number, arr: any[]) => { if (val === cardStrToRemove) arr[pIdx] = ''; })));
            (Object.values(newRSched) as any[]).forEach(days => days.forEach((periods: any) => periods.forEach((val: any, pIdx: number, arr: any[]) => { if (val === cardStrToRemove) arr[pIdx] = ''; })));
            setSchedules(newTSched);
            setClassSchedules(newCSched);
            setRoomSchedules(newRSched);
        }
    }
    setPoolForm({ teachers: [], classes: [], rooms: [], subject: '', format: '2', editingId: null });
    setPoolMenuOpen(false);
    showToast("Ders kartı silindi.");
  };
  
  const editPoolCard = (card) => {
     setPoolForm({ 
         teachers: card.teachers || [], 
         classes: card.classes || [], 
         rooms: card.rooms || [], 
         subject: card.subject || '', 
         format: String(card.hours),
         editingId: card.id
     });
  };

  
  const workerBridgeRef = useRef<QuantumWorkerBridge | null>(null);

  useEffect(() => {
    globalErrorHandler.init();

    workerBridgeRef.current = new QuantumWorkerBridge({
      onProgress: (globalState, cores) => {
        setDistributeState({
          isRunning: globalState.isRunning,
          progress: globalState.progress,
          phase: globalState.phase,
          activeCoresCount: globalState.activeCoresCount,
          recoveryCount: globalState.recoveryCount
        });
        setCoreStates(cores);
      },
      onWorkerRecovering: (info: WorkerRecoveryInfo) => {
        showToast(
          `Çekirdek #${info.workerIndex + 1} beklenmeyen bir aksaklık sebebiyle otomatik olarak kurtarıldı (${info.retryCount}/${info.maxRetries}).`,
          "warning"
        );
      },
      onError: (err: Error) => {
        globalErrorHandler.logError({
          source: 'worker',
          message: err.message,
          stack: err.stack,
          isFatal: false,
          handled: true
        });
      }
    });

    return () => {
      workerBridgeRef.current?.terminate();
    };
  }, []);

  const terminateWorkers = () => {
    workerBridgeRef.current?.terminate();
  };

  const stopDistributePro = () => {
    backgroundTaskManager.cancelTasksWithLock('SCHEDULE_OPTIMIZATION_MUTEX', 'Kullanıcı durdurdu');
    workerBridgeRef.current?.stop();
    setDistributeState(prev => ({ ...prev, phase: 'İptal Ediliyor, En İyi Sonuç Hazırlanıyor...' }));
    showToast("Dağıtım durduruluyor, bulunan en iyi sonuç getiriliyor...", "info");
  };

  const autoDistributePro = async (runOpts?: { redistributeUnlockedOnly?: boolean } | any) => {
    const redistributeUnlockedOnly = Boolean(runOpts && typeof runOpts === 'object' && runOpts.redistributeUnlockedOnly === true);
    const coreCount = selectedCoreCount;

    // Count unlocked cards currently placed on the board so we can optimize/redistribute even when pool is empty
    const hasBoardLessons = Object.values(schedules || {}).some((grid) =>
      Array.isArray(grid) && grid.some((day) => Array.isArray(day) && day.some((cell) => Boolean(cell && cell.trim())))
    );
    if (unplacedCourses.length === 0 && !hasBoardLessons) {
      return showToast("Dağıtılacak kart havuzda veya tabloda yok.", "warning");
    }

    // Automatic safety snapshot before solver run
    try {
      createSnapshot({
        schoolId: activeSchoolId,
        label: redistributeUnlockedOnly
          ? 'Açık Dersleri Yeniden Dağıtma Öncesi'
          : 'Otomatik Dağıtım Öncesi',
        trigger: 'auto-solver',
        workspace: getFullBackupData(),
      });
    } catch {
      // ignore snapshot quota error
    }

    setInitialDistributeUnplacedCount(unplacedCourses.length);
    const activeHeatmap = difficultyHeatmap || shadowAnalysis?.heatmap || null;

    setDistributeState({ 
      isRunning: true, 
      progress: 0, 
      phase: redistributeUnlockedOnly
        ? `Kilitliler Korunuyor · Açık Dersler Yeniden Dağıtılıyor (${coreCount} Çekirdek)...`
        : activeHeatmap 
          ? `Kuantum AI: Öngörülü Zorluk Haritası ile Hızlandırılıyor (${coreCount} Çekirdek)...` 
          : `Kuantum AI Motoru (${coreCount} Çekirdek) Başlatılıyor...`,
      activeCoresCount: coreCount,
      recoveryCount: 0 
    });
    setCoreStates(Array.from({ length: coreCount }, (_, i) => ({ 
      progress: 0, 
      phase: redistributeUnlockedOnly ? 'Açık bloklar hazırlanıyor...' : activeHeatmap ? 'Zorluk Haritası Yükleniyor...' : 'Hazırlanıyor...',
      workerIndex: i,
      timestamp: performance.now(),
      status: 'idle',
      retryCount: 0
    })));
    
    if (!workerBridgeRef.current) {
      workerBridgeRef.current = new QuantumWorkerBridge({
        onProgress: (globalState, cores) => {
          setDistributeState({
            isRunning: globalState.isRunning,
            progress: globalState.progress,
            phase: globalState.phase,
            activeCoresCount: globalState.activeCoresCount,
            recoveryCount: globalState.recoveryCount
          });
          setCoreStates(cores);
        },
        onWorkerRecovering: (info: WorkerRecoveryInfo) => {
          showToast(
            `Çekirdek #${info.workerIndex + 1} otomatik kurtarıldı (${info.retryCount}/${info.maxRetries}).`,
            "warning"
          );
        },
        onError: (err: Error) => {
          globalErrorHandler.logError({
            source: 'worker',
            message: err.message,
            stack: err.stack,
            isFatal: false,
            handled: true
          });
        }
      });
    }

    try {
      // Dispatch via Background Task Queue to prevent race conditions and lock against concurrent mutations
      const { promise } = backgroundTaskManager.enqueue(
        TaskType.CUSTOM,
        redistributeUnlockedOnly
          ? `Kilitlileri Koru & Yeniden Dağıt (${coreCount} Çekirdek)`
          : `Kuantum Dağıtım (${coreCount} Çekirdek)`,
        {
          fn: async () => {
            return await workerBridgeRef.current!.start({
              unplacedCourses: unplacedCourses as any,
              schoolSettings: { ...(schoolSettings as any), softProfile },
              schedules,
              classSchedules,
              roomSchedules,
              lockedCells,
              constraints,
              coreCount,
              heuristicHeatmap: activeHeatmap,
              options: {
                maxRetriesPerWorker: 3,
                watchdogTimeoutMs: 12000,
                redistributeUnlockedOnly,
                qualityGraceWindowMs: 650,
              }
            });
          }
        },
        {
          priority: 'CRITICAL',
          lockKey: 'SCHEDULE_OPTIMIZATION_MUTEX',
          cancelPreviousWithSameLock: true
        }
      );

      const bestResult = await promise;

      if (bestResult) {
        // Save full undo snapshot right before applying solver result!
        pushManualHistory(redistributeUnlockedOnly ? 'Kilitlileri koruyarak yeniden dağıtım' : 'Otomatik dağıtım');

        setSchedules(bestResult.schedules);
        setClassSchedules(bestResult.classSchedules);
        setRoomSchedules(bestResult.roomSchedules);
        setUnplacedCourses(bestResult.unplacedCourses);
        
        setDistributeState({ isRunning: false, progress: 100, phase: 'Tamamlandı' });

        const qm = bestResult.qualityMetrics;
        const strategyTag = bestResult.strategyName ? ` [${bestResult.strategyName}]` : '';
        const lockSummary = qm && qm.lockedPreserved > 0 ? ` · ${qm.lockedPreserved} kilitli blok korundu` : '';
        const gapSummary = qm ? ` · Öğretmen pencere: ${qm.teacherGaps}` : '';

        if (bestResult.unplacedCourses.length > 0) {
          showToast(
            `Motor${strategyTag} ${bestResult.iter} adımı taradı. ${bestResult.unplacedCourses.length} ders yerleşemedi${lockSummary}.`,
            "warning"
          );
        } else {
          showToast(
            `Kusursuz!${strategyTag} 0 çakışma ile dağıtım tamamlandı${gapSummary}${lockSummary}.`,
            "success"
          );
        }
      }
    } catch (err: any) {
      if (err?.message?.includes('iptal')) {
        setDistributeState({ isRunning: false, progress: 0, phase: 'İptal edildi' });
        return;
      }
      console.error('Distribution error:', err);
      setDistributeState({ isRunning: false, progress: 0, phase: '' });
      showToast(err?.message || "Dağıtım işlemi gerçekleştirilemedi.", "error");
    }
  };


  const checkCellConflict = (cData: any, dIdx: number, pStart: number, blockSize: number) => {
    if (!cData) return { hasConflict: false, reasons: [] };
    const reasons: string[] = [];

    // 1. Teacher conflicts & constraints
    if (cData.teachers && cData.teachers.length > 0) {
      cData.teachers.forEach((t: string) => {
        for (let i = 0; i < blockSize; i++) {
          const p = pStart + i;
          const constraintKey = `${dIdx}-${p}`;
          // Closed / constrained
          if (constraints.teachers?.[t]?.includes(constraintKey)) {
            reasons.push(`${t} öğretmeninin ${p + 1}. ders saati kısıtlı/kapalı.`);
          }
          // Double booked with another card
          const val = schedules[t]?.[dIdx]?.[p];
          if (val && val !== '') {
            const parsed = parseCellData(val);
            if (parsed && parsed.id !== cData.id) {
              reasons.push(`${t} öğretmeni aynı saatte başka bir derste (${parsed.classes?.join(', ')} - ${parsed.subject}).`);
            }
          }
        }
      });
    }

    // 2. Class conflicts & constraints
    if (cData.classes && cData.classes.length > 0) {
      cData.classes.forEach((cl: string) => {
        for (let i = 0; i < blockSize; i++) {
          const p = pStart + i;
          const constraintKey = `${dIdx}-${p}`;
          // Closed / constrained
          if (constraints.classes?.[cl]?.includes(constraintKey)) {
            reasons.push(`${cl} sınıfının ${p + 1}. ders saati kısıtlı/kapalı.`);
          }
          // Double booked with another card
          const val = classSchedules[cl]?.[dIdx]?.[p];
          if (val && val !== '') {
            const parsed = parseCellData(val);
            if (parsed && parsed.id !== cData.id) {
              reasons.push(`${cl} sınıfı aynı saatte başka bir derse atanmış (${parsed.subject} - ${parsed.teachers?.join(', ')}).`);
            }
          }
        }
      });
    }

    // 3. Room conflicts & constraints
    if (cData.rooms && cData.rooms.length > 0) {
      cData.rooms.forEach((r: string) => {
        for (let i = 0; i < blockSize; i++) {
          const p = pStart + i;
          const constraintKey = `${dIdx}-${p}`;
          // Closed / constrained
          if (constraints.rooms?.[r]?.includes(constraintKey)) {
            reasons.push(`${r} dersliğinin ${p + 1}. ders saati kısıtlı/kapalı.`);
          }
          // Double booked with another card
          const val = roomSchedules[r]?.[dIdx]?.[p];
          if (val && val !== '') {
            const parsed = parseCellData(val);
            if (parsed && parsed.id !== cData.id) {
              reasons.push(`${r} dersliği aynı saatte başka bir derse atanmış (${parsed.subject}).`);
            }
          }
        }
      });
    }

    // 4. Subject constraints & distribution rules
    if (cData.subject) {
      for (let i = 0; i < blockSize; i++) {
        const p = pStart + i;
        const constraintKey = `${dIdx}-${p}`;
        if (constraints.subjects?.[cData.subject]?.includes(constraintKey)) {
          reasons.push(`${cData.subject} dersi için ${p + 1}. saat kısıtlı.`);
        }
      }

      const rules = (schoolSettings as any).distributionRules || { preventSameDay: true };
      if (cData.classes && cData.classes.length > 0) {
        cData.classes.forEach((cl: string) => {
          const sameDayCards: any[] = [];
          const seenIds = new Set<string>();

          const daySched = classSchedules[cl]?.[dIdx];
          if (Array.isArray(daySched)) {
            daySched.forEach((cellVal: string) => {
              if (cellVal && cellVal !== '') {
                const parsed = parseCellData(cellVal);
                if (parsed && parsed.subject === cData.subject && parsed.id !== cData.id && !seenIds.has(parsed.id)) {
                  seenIds.add(parsed.id);
                  sameDayCards.push(parsed);
                }
              }
            });
          }

          if (sameDayCards.length > 0) {
            if (rules.preventSameDay) {
              reasons.push(`${cl} sınıfında ${cData.subject} dersi aynı gün içinde birden fazla kez yer alıyor.`);
            }
            if (rules.maxHoursActive) {
              let totalHours = blockSize;
              sameDayCards.forEach(sc => totalHours += (sc.hours || 1));
              if (totalHours > rules.maxHours) {
                reasons.push(`${cl} sınıfında ${cData.subject} dersi günlük ${rules.maxHours} saat sınırını (${totalHours} saat) aşıyor.`);
              }
            }
          }
        });
      }
    }

    return {
      hasConflict: reasons.length > 0,
      reasons
    };
  };

  const pushManualHistory = (label: string) => {
    const snapshot = {
      schedules: JSON.parse(JSON.stringify(schedules)),
      classSchedules: JSON.parse(JSON.stringify(classSchedules)),
      roomSchedules: JSON.parse(JSON.stringify(roomSchedules)),
      unplacedCourses: JSON.parse(JSON.stringify(unplacedCourses)),
      lockedCells: { ...lockedCells },
      label,
    };
    setManualHistory((prev) => [...prev.slice(-24), snapshot]);
    setRedoHistory([]);
  };

  const undoLastManualChange = () => {
    if (manualHistory.length === 0) return;
    const last = manualHistory[manualHistory.length - 1];
    const currentSnapshot = {
      schedules: JSON.parse(JSON.stringify(schedules)),
      classSchedules: JSON.parse(JSON.stringify(classSchedules)),
      roomSchedules: JSON.parse(JSON.stringify(roomSchedules)),
      unplacedCourses: JSON.parse(JSON.stringify(unplacedCourses)),
      lockedCells: { ...lockedCells },
      label: last.label,
    };
    setManualHistory((prev) => prev.slice(0, -1));
    setRedoHistory((prev) => [...prev.slice(-24), currentSnapshot]);
    setSchedules(last.schedules);
    setClassSchedules(last.classSchedules);
    setRoomSchedules(last.roomSchedules);
    setUnplacedCourses(last.unplacedCourses);
    if (last.lockedCells) setLockedCells(last.lockedCells);
    showToast(`Geri alındı: ${last.label}`, "info");
  };

  const redoLastManualChange = () => {
    if (redoHistory.length === 0) return;
    const next = redoHistory[redoHistory.length - 1];
    const currentSnapshot = {
      schedules: JSON.parse(JSON.stringify(schedules)),
      classSchedules: JSON.parse(JSON.stringify(classSchedules)),
      roomSchedules: JSON.parse(JSON.stringify(roomSchedules)),
      unplacedCourses: JSON.parse(JSON.stringify(unplacedCourses)),
      lockedCells: { ...lockedCells },
      label: next.label,
    };
    setRedoHistory((prev) => prev.slice(0, -1));
    setManualHistory((prev) => [...prev.slice(-24), currentSnapshot]);
    setSchedules(next.schedules);
    setClassSchedules(next.classSchedules);
    setRoomSchedules(next.roomSchedules);
    setUnplacedCourses(next.unplacedCourses);
    if (next.lockedCells) setLockedCells(next.lockedCells);
    showToast(`Yinelendi: ${next.label}`, "info");
  };

  useEffect(() => {
    const handleUndoRedoShortcut = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        if (manualHistory.length > 0) {
          e.preventDefault();
          undoLastManualChange();
        }
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        if (redoHistory.length > 0) {
          e.preventDefault();
          redoLastManualChange();
        }
      }
    };
    window.addEventListener('keydown', handleUndoRedoShortcut);
    return () => window.removeEventListener('keydown', handleUndoRedoShortcut);
  }, [manualHistory, redoHistory, schedules, classSchedules, roomSchedules, unplacedCourses, lockedCells]);

  const collectDisplacedBlocks = (
    cardData: any,
    hours: number,
    targetDIdx: number,
    targetPIdx: number,
    tSchedMap: Record<string, string[][]>,
    cSchedMap: Record<string, string[][]>,
    rSchedMap: Record<string, string[][]>,
    destEntity: string,
    activeEntityType: 'teacher' | 'class' | 'room' | 'subject',
    existingCellVal?: string,
    dragContext?: { source?: string; dIdx?: number; pIdx?: number; blockSize?: number }
  ) => {
    const dayPeriods = schoolSettings.weekDays[targetDIdx]?.periods || 15;
    const displaced: Array<{
      cardStr: string;
      cardData: any;
      dIdx: number;
      pStart: number;
      hours: number;
      onTargetRow: boolean;
    }> = [];
    const seenMap = new Map<string, number>();

    const isSameDraggedCard = (curP: number, parsed: any) => {
      if (cardData?.id && parsed?.id) {
        return parsed.id === cardData.id;
      }
      if (
        dragContext?.source === 'timetable' &&
        dragContext.dIdx === targetDIdx &&
        typeof dragContext.pIdx === 'number'
      ) {
        const dragLen = dragContext.blockSize || cardData?.hours || 1;
        if (curP >= dragContext.pIdx && curP < dragContext.pIdx + dragLen) {
          return true;
        }
      }
      return false;
    };

    const scanGrid = (
      grid: string[][] | undefined,
      isTargetRowGrid: boolean,
      allowExistingFallback: boolean
    ) => {
      for (let offset = 0; offset < hours; offset++) {
        const curP = targetPIdx + offset;
        if (curP >= dayPeriods) break;
        let cellVal = grid?.[targetDIdx]?.[curP];
        if (!cellVal && allowExistingFallback && offset === 0 && existingCellVal) {
          cellVal = existingCellVal;
        }
        if (!cellVal || cellVal === '') continue;

        const parsed = parseCellData(cellVal);
        if (!parsed) continue;
        if (isSameDraggedCard(curP, parsed)) continue;

        // Expand to the full contiguous multi-hour block in this grid
        let pStart = curP;
        while (pStart > 0) {
          const prevVal = grid?.[targetDIdx]?.[pStart - 1];
          if (!prevVal) break;
          const prevParsed = parseCellData(prevVal);
          if (prevVal === cellVal || (parsed.id && prevParsed?.id === parsed.id)) {
            pStart--;
          } else {
            break;
          }
        }
        let pEnd = curP + 1;
        while (pEnd < dayPeriods) {
          const nextVal = grid?.[targetDIdx]?.[pEnd];
          if (!nextVal) break;
          const nextParsed = parseCellData(nextVal);
          if (nextVal === cellVal || (parsed.id && nextParsed?.id === parsed.id)) {
            pEnd++;
          } else {
            break;
          }
        }

        const blockHours = Math.max(1, pEnd - pStart);
        const dedupKey = parsed.id
          ? `id:${parsed.id}`
          : `pos:${targetDIdx}:${pStart}:${parsed.subject || ''}:${(parsed.teachers || []).join(',')}:${(parsed.classes || []).join(',')}`;

        const existingIdx = seenMap.get(dedupKey);
        if (existingIdx !== undefined) {
          if (isTargetRowGrid) {
            displaced[existingIdx].onTargetRow = true;
          }
          continue;
        }

        seenMap.set(dedupKey, displaced.length);
        displaced.push({
          cardStr: cellVal,
          cardData: parsed,
          dIdx: targetDIdx,
          pStart,
          hours: blockHours,
          onTargetRow: isTargetRowGrid,
        });
      }
    };

    // 1. Scan the target row first so onTargetRow is accurately flagged
    const targetRowGrid =
      activeEntityType === 'teacher'
        ? tSchedMap[destEntity]
        : activeEntityType === 'class'
        ? cSchedMap[destEntity]
        : activeEntityType === 'room'
        ? rSchedMap[destEntity]
        : undefined;
    scanGrid(targetRowGrid, true, true);

    // 2. Scan every teacher, class, and room assigned to the dragged card
    (cardData.teachers || []).forEach((t: string) => {
      scanGrid(tSchedMap[t], activeEntityType === 'teacher' && t === destEntity, false);
    });
    (cardData.classes || []).forEach((c: string) => {
      scanGrid(cSchedMap[c], activeEntityType === 'class' && c === destEntity, false);
    });
    (cardData.rooms || []).forEach((r: string) => {
      scanGrid(rSchedMap[r], activeEntityType === 'room' && r === destEntity, false);
    });

    return displaced;
  };

  const evaluateDropTarget = (
    currentDrag: any,
    targetRowKey: string,
    targetDIdx: number,
    targetPIdx: number,
    existingCellVal?: any,
    overrideEntityType?: 'teacher' | 'class' | 'room' | 'subject'
  ): { status: 'valid' | 'swap' | 'invalid'; isSwap: boolean; reason?: string; isPerfectSwap?: boolean } => {
    if (!currentDrag || !currentDrag.cardData) return { status: 'invalid', isSwap: false };

    const activeEntityType = (overrideEntityType || previewType) as 'teacher' | 'class' | 'room' | 'subject';
    if (activeEntityType === 'subject') {
      return { status: 'invalid', isSwap: false, reason: 'Ders görünümünde sürükle-bırak yapılamaz' };
    }

    const cardData = currentDrag.cardData;
    const hours = currentDrag.blockSize || cardData.hours || 1;
    const dayPeriods = schoolSettings.weekDays[targetDIdx]?.periods || 15;

    // 1. STRICT SAME-ROW OWNERSHIP: Never allow moving or swapping across different teachers/classes/rooms
    if (currentDrag.source === 'timetable') {
      if (currentDrag.sourceEntity && currentDrag.sourceEntity !== targetRowKey) {
        const entityReason =
          activeEntityType === 'teacher'
            ? 'Ders yalnızca kendi öğretmen satırında taşınabilir'
            : activeEntityType === 'class'
            ? 'Ders yalnızca kendi sınıf satırında taşınabilir'
            : 'Ders yalnızca kendi derslik satırında taşınabilir';
        return { status: 'invalid', isSwap: false, reason: entityReason };
      }
    } else if (currentDrag.source === 'pool') {
      if (activeEntityType === 'teacher') {
        const belongsToTeacher = (cardData.teachers || []).some(
          (t: string) =>
            t === targetRowKey ||
            normalizeTeacherName(t, teachers, shortNames) === normalizeTeacherName(targetRowKey, teachers, shortNames)
        );
        if (!belongsToTeacher) {
          return {
            status: 'invalid',
            isSwap: false,
            reason: 'Bu kart yalnızca kendi öğretmeninin satırına bırakılabilir',
          };
        }
      } else if (activeEntityType === 'class') {
        if (!(cardData.classes || []).includes(targetRowKey)) {
          return {
            status: 'invalid',
            isSwap: false,
            reason: 'Bu kart yalnızca kendi sınıfının satırına bırakılabilir',
          };
        }
      } else if (activeEntityType === 'room') {
        if (cardData.rooms?.length > 0 && !cardData.rooms.includes(targetRowKey)) {
          return {
            status: 'invalid',
            isSwap: false,
            reason: 'Bu kart yalnızca kendi dersliğinin satırına bırakılabilir',
          };
        }
      }
    }

    // 2. Same cell check (no operation needed)
    if (
      currentDrag.source === 'timetable' &&
      currentDrag.sourceEntity === targetRowKey &&
      currentDrag.dIdx === targetDIdx &&
      currentDrag.pIdx === targetPIdx
    ) {
      return { status: 'invalid', isSwap: false, reason: 'Aynı hücre' };
    }

    // 3. Day bounds check
    if (targetPIdx + hours > dayPeriods) {
      return { status: 'invalid', isSwap: false, reason: 'Gün saat sınırını aşıyor' };
    }

    const cardTeachers: string[] = cardData.teachers || [];
    const cardClasses: string[] = cardData.classes || [];
    const cardRooms: string[] = cardData.rooms || [];

    // 4. Collect ALL lessons colliding at [targetPIdx .. targetPIdx + hours - 1] across target row + card's entities
    const displacedBlocks = collectDisplacedBlocks(
      cardData,
      hours,
      targetDIdx,
      targetPIdx,
      schedules,
      classSchedules,
      roomSchedules,
      targetRowKey,
      activeEntityType,
      existingCellVal,
      currentDrag
    );

    // 5. Locked cell check: target span AND every hour of every displaced colliding block (atomic)
    if (
      isCardBlockLocked(
        lockedCells,
        { teachers: cardTeachers, classes: cardClasses, rooms: cardRooms },
        targetDIdx,
        targetPIdx,
        hours,
        targetRowKey
      )
    ) {
      return { status: 'invalid', isSwap: false, reason: 'Hedef saatte kilitli ders bulunuyor' };
    }

    for (const disp of displacedBlocks) {
      if (isCardBlockLocked(lockedCells, disp.cardData, targetDIdx, disp.pStart, disp.hours, targetRowKey)) {
        return {
          status: 'invalid',
          isSwap: false,
          reason: `Hedefte kilitli ders var (${disp.cardData.subject || 'Kilitli'})`,
        };
      }
    }

    // 6. Closed hours constraints check for dragged card
    for (const t of cardTeachers) {
      for (let i = 0; i < hours; i++) {
        if (constraints.teachers?.[t]?.includes(`${targetDIdx}-${targetPIdx + i}`)) {
          return { status: 'invalid', isSwap: false, reason: `${t} için kapalı saat` };
        }
      }
    }
    for (const cl of cardClasses) {
      for (let i = 0; i < hours; i++) {
        if (constraints.classes?.[cl]?.includes(`${targetDIdx}-${targetPIdx + i}`)) {
          return { status: 'invalid', isSwap: false, reason: `${cl} sınıfı için kapalı saat` };
        }
      }
    }
    for (const r of cardRooms) {
      for (let i = 0; i < hours; i++) {
        if (constraints.rooms?.[r]?.includes(`${targetDIdx}-${targetPIdx + i}`)) {
          return { status: 'invalid', isSwap: false, reason: `${r} dersliği için kapalı saat` };
        }
      }
    }
    if (cardData.subject) {
      for (let i = 0; i < hours; i++) {
        if (constraints.subjects?.[cardData.subject]?.includes(`${targetDIdx}-${targetPIdx + i}`)) {
          return { status: 'invalid', isSwap: false, reason: `${cardData.subject} dersi için kapalı saat` };
        }
      }
    }

    // 7. No displaced lessons -> clean move to empty slot
    if (displacedBlocks.length === 0) {
      return { status: 'valid', isSwap: false, reason: 'Uygun — boş saate taşı' };
    }

    // Helper to build a short human-readable label for a displaced card
    const formatDisplacedLabel = (dCard: any) => {
      const sub = dCard.subject || 'Ders';
      const detail =
        activeEntityType === 'teacher'
          ? (dCard.classes || []).join(', ') || (dCard.teachers || []).join(', ')
          : activeEntityType === 'class'
          ? (dCard.teachers || []).join(', ')
          : (dCard.classes || []).join(', ');
      return detail ? `${sub} (${detail})` : sub;
    };

    // 8. Pool drop with collision -> colliding lesson(s) move to unassigned pool
    if (currentDrag.source === 'pool') {
      const label =
        displacedBlocks.length === 1
          ? `"${formatDisplacedLabel(displacedBlocks[0].cardData)}" havuza alınır`
          : `Çakışan ${displacedBlocks.length} ders havuza alınır`;
      return {
        status: 'swap',
        isSwap: true,
        reason: label,
        isPerfectSwap: false,
      };
    }

    // 9. Timetable-to-timetable within the SAME row:
    // Bilateral swap is ONLY allowed when there is 1 displaced lesson ON THE SAME ROW
    // and it fits cleanly at (sourceDIdx, sourcePIdx) with zero overlap, zero closed hours, zero collisions.
    if (displacedBlocks.length === 1 && displacedBlocks[0].onTargetRow) {
      const disp = displacedBlocks[0];
      const sourceDIdx = currentDrag.dIdx;
      const sourcePIdx = currentDrag.pIdx;
      const sourceDayMax = schoolSettings.weekDays[sourceDIdx]?.periods || 15;

      const overlapsTargetSpan =
        sourceDIdx === targetDIdx &&
        !(sourcePIdx + disp.hours <= targetPIdx || sourcePIdx >= targetPIdx + hours);

      let canReturnCleanly = sourcePIdx + disp.hours <= sourceDayMax && !overlapsTargetSpan;

      if (canReturnCleanly) {
        for (let i = 0; i < disp.hours; i++) {
          const sp = sourcePIdx + i;
          if (
            disp.cardData.teachers?.some((t: string) => constraints.teachers?.[t]?.includes(`${sourceDIdx}-${sp}`)) ||
            disp.cardData.classes?.some((c: string) => constraints.classes?.[c]?.includes(`${sourceDIdx}-${sp}`)) ||
            disp.cardData.rooms?.some((r: string) => constraints.rooms?.[r]?.includes(`${sourceDIdx}-${sp}`)) ||
            (disp.cardData.subject && constraints.subjects?.[disp.cardData.subject]?.includes(`${sourceDIdx}-${sp}`))
          ) {
            canReturnCleanly = false;
            break;
          }

          const hasSourceCollision =
            disp.cardData.teachers?.some((t: string) => {
              const v = schedules[t]?.[sourceDIdx]?.[sp];
              if (!v) return false;
              const p = parseCellData(v);
              return p && p.id !== cardData.id && p.id !== disp.cardData.id;
            }) ||
            disp.cardData.classes?.some((c: string) => {
              const v = classSchedules[c]?.[sourceDIdx]?.[sp];
              if (!v) return false;
              const p = parseCellData(v);
              return p && p.id !== cardData.id && p.id !== disp.cardData.id;
            }) ||
            disp.cardData.rooms?.some((r: string) => {
              const v = roomSchedules[r]?.[sourceDIdx]?.[sp];
              if (!v) return false;
              const p = parseCellData(v);
              return p && p.id !== cardData.id && p.id !== disp.cardData.id;
            });

          if (hasSourceCollision) {
            canReturnCleanly = false;
            break;
          }
        }
      }

      return {
        status: 'swap',
        isSwap: true,
        reason: canReturnCleanly
          ? `"${formatDisplacedLabel(disp.cardData)}" ile karşılıklı takas`
          : `Takas yapılamıyor — "${formatDisplacedLabel(disp.cardData)}" havuza alınır`,
        isPerfectSwap: canReturnCleanly,
      };
    }

    // Otherwise (displaced lesson belongs to another teacher/class colliding at target, or multiple displaced lessons):
    // Displace all colliding lesson(s) cleanly to the unassigned pool!
    const displaceReason =
      displacedBlocks.length === 1
        ? `Takas yapılamıyor — "${formatDisplacedLabel(displacedBlocks[0].cardData)}" havuza alınır`
        : `Takas yapılamıyor — çakışan ${displacedBlocks.length} ders havuza alınır`;

    return {
      status: 'swap',
      isSwap: true,
      reason: displaceReason,
      isPerfectSwap: false,
    };
  };

  const getCellCompatibility = (
    rowKey: string,
    absDIdx: number,
    pIdx: number,
    blockSize: number,
    cellVal?: any,
    overrideEntityType?: 'teacher' | 'class' | 'room' | 'subject'
  ): 'valid' | 'swap' | 'invalid' | 'source' | null => {
    if (!activeDragging) return null;
    if (
      activeDragging.source === 'timetable' &&
      activeDragging.sourceEntity === rowKey &&
      activeDragging.dIdx === absDIdx &&
      activeDragging.pIdx === pIdx
    ) {
      return 'source';
    }
    const currentDrag = draggedItemRef.current || activeDragging;
    const res = evaluateDropTarget(currentDrag, rowKey, absDIdx, pIdx, cellVal, overrideEntityType);
    return res.status;
  };

  const executeSimulatedSwap = (
    cardA: any,
    slotA: { entity: string; dIdx: number; pIdx: number; hours: number },
    cardB: any,
    slotB: { entity: string; dIdx: number; pIdx: number; hours: number },
    mode: 'swap' | 'displace' = 'swap'
  ) => {
    const hoursA = slotA.hours || cardA.hours || cardA.span || 1;
    const hoursB = slotB.hours || cardB.hours || cardB.span || 1;

    pushManualHistory(
      mode === 'displace'
        ? `"${cardA.subject}" taşıma ("${cardB.subject}" havuza)`
        : `"${cardA.subject}" ⇄ "${cardB.subject}" takası`
    );

    const newTSched = JSON.parse(JSON.stringify(schedules));
    const newCSched = JSON.parse(JSON.stringify(classSchedules));
    const newRSched = JSON.parse(JSON.stringify(roomSchedules));

    const removeCardAt = (card: any, d: number, p: number, h: number) => {
      for (let i = 0; i < h; i++) {
        card.teachers?.forEach((t: string) => { if (newTSched[t]?.[d]) newTSched[t][d][p + i] = ''; });
        card.classes?.forEach((cl: string) => { if (newCSched[cl]?.[d]) newCSched[cl][d][p + i] = ''; });
        card.rooms?.forEach((r: string) => { if (newRSched[r]?.[d]) newRSched[r][d][p + i] = ''; });
      }
    };

    const placeCardAt = (card: any, d: number, p: number, h: number) => {
      const cardStr = JSON.stringify({
        id: card.id || generateId(),
        teachers: card.teachers || [],
        classes: card.classes || [],
        rooms: card.rooms || [],
        subject: card.subject || '',
        hours: h,
        span: h
      });
      for (let i = 0; i < h; i++) {
        card.teachers?.forEach((t: string) => {
          if (!newTSched[t]) newTSched[t] = Array.from({ length: 7 }, () => Array(15).fill(''));
          if (!newTSched[t][d]) newTSched[t][d] = Array(15).fill('');
          newTSched[t][d][p + i] = cardStr;
        });
        card.classes?.forEach((cl: string) => {
          if (!newCSched[cl]) newCSched[cl] = Array.from({ length: 7 }, () => Array(15).fill(''));
          if (!newCSched[cl][d]) newCSched[cl][d] = Array(15).fill('');
          newCSched[cl][d][p + i] = cardStr;
        });
        card.rooms?.forEach((r: string) => {
          if (!newRSched[r]) newRSched[r] = Array.from({ length: 7 }, () => Array(15).fill(''));
          if (!newRSched[r][d]) newRSched[r][d] = Array(15).fill('');
          newRSched[r][d][p + i] = cardStr;
        });
      }
    };

    removeCardAt(cardA, slotA.dIdx, slotA.pIdx, hoursA);
    removeCardAt(cardB, slotB.dIdx, slotB.pIdx, hoursB);

    placeCardAt(cardA, slotB.dIdx, slotB.pIdx, hoursA);

    if (mode === 'displace') {
      setUnplacedCourses((prev) => [
        ...prev,
        {
          id: cardB.id || generateId(),
          teachers: cardB.teachers || [],
          classes: cardB.classes || [],
          rooms: cardB.rooms || [],
          subject: cardB.subject || '',
          hours: hoursB,
          failCount: 0
        }
      ]);
      setSchedules(newTSched);
      setClassSchedules(newCSched);
      setRoomSchedules(newRSched);
      setSwapSimulationModal(null);
      showToast(`"${cardA.subject}" taşındı; "${cardB.subject}" dağıtım havuzuna aktarıldı.`, 'info');
      return;
    }

    placeCardAt(cardB, slotA.dIdx, slotA.pIdx, hoursB);

    setSchedules(newTSched);
    setClassSchedules(newCSched);
    setRoomSchedules(newRSched);
    setSwapSimulationModal(null);
    showToast(`"${cardA.subject}" ile "${cardB.subject}" dersleri başarıyla takas edildi.`, 'success');
  };

  const handlePlaceInspectedCard = (card: any, dayIdx: number, periodIdx: number) => {
    if (!card) return;
    const hours = card.hours || card.span || 1;
    const maxPeriods = schoolSettings.weekDays?.[dayIdx]?.periods || 15;
    if (periodIdx < 0 || periodIdx + hours > maxPeriods) {
      showToast('Seçilen saat blok uzunluğu için uygun değil.', 'error');
      return;
    }

    pushManualHistory(`"${card.subject}" denetçiden yerleştirme`);

    const newTSched = JSON.parse(JSON.stringify(schedules));
    const newCSched = JSON.parse(JSON.stringify(classSchedules));
    const newRSched = JSON.parse(JSON.stringify(roomSchedules));

    const cardStr = JSON.stringify({
      id: card.id || generateId(),
      teachers: card.teachers || [],
      classes: card.classes || [],
      rooms: card.rooms || [],
      subject: card.subject || '',
      hours,
      span: hours
    });

    for (let i = 0; i < hours; i++) {
      const p = periodIdx + i;
      (card.teachers || []).forEach((t: string) => {
        if (!newTSched[t]) newTSched[t] = Array.from({ length: 7 }, () => Array(15).fill(''));
        if (!newTSched[t][dayIdx]) newTSched[t][dayIdx] = Array(15).fill('');
        newTSched[t][dayIdx][p] = cardStr;
      });
      (card.classes || []).forEach((cl: string) => {
        if (!newCSched[cl]) newCSched[cl] = Array.from({ length: 7 }, () => Array(15).fill(''));
        if (!newCSched[cl][dayIdx]) newCSched[cl][dayIdx] = Array(15).fill('');
        newCSched[cl][dayIdx][p] = cardStr;
      });
      (card.rooms || []).forEach((r: string) => {
        if (!newRSched[r]) newRSched[r] = Array.from({ length: 7 }, () => Array(15).fill(''));
        if (!newRSched[r][dayIdx]) newRSched[r][dayIdx] = Array(15).fill('');
        newRSched[r][dayIdx][p] = cardStr;
      });
    }

    setSchedules(newTSched);
    setClassSchedules(newCSched);
    setRoomSchedules(newRSched);
    setUnplacedCourses((prev) => prev.filter((c) => c.id !== card.id));
    setInspectingCard(null);
    const dayName = schoolSettings.weekDays?.[dayIdx]?.name || `Gün ${dayIdx + 1}`;
    showToast(`"${card.subject}" ${dayName} ${periodIdx + 1}. saate yerleştirildi.`, 'success');
  };

  const isDropTargetValid = (cardData: any, blockSize: number, targetDIdx: number, targetPIdx: number, dragInfo?: any) => {
    const evalRes = evaluateDropTarget(dragInfo || { cardData, blockSize }, dragInfo?.sourceEntity || '', targetDIdx, targetPIdx);
    return evalRes.status !== 'invalid';
  };

  // Keep latest drag dependencies accessible to window pointer listeners with zero stale closures
  latestMatrixDragDepsRef.current = {
    evaluateDropTarget,
    handleDropToTimetable: (
      e: any,
      destEntity: any,
      targetDIdx: number,
      targetPIdx: number,
      targetBlockSize: number,
      existingValue: any,
      overrideEntityType?: 'teacher' | 'class' | 'room' | 'subject',
      fallbackPayload?: any
    ) => handleDropToTimetable(e, destEntity, targetDIdx, targetPIdx, targetBlockSize, existingValue, overrideEntityType, fallbackPayload),
    handleDropToPool: (e: any, fallbackPayload?: any) => handleDropToPool(e, fallbackPayload),
    schedules,
    classSchedules,
    roomSchedules,
    previewType,
    lockedCells,
    showToast,
  };

  const getMatrixCellRawValue = (rowKey: string, dIdx: number, pIdx: number) => {
    const deps = latestMatrixDragDepsRef.current;
    if (deps.previewType === 'teacher') return deps.schedules?.[rowKey]?.[dIdx]?.[pIdx] || '';
    if (deps.previewType === 'class') return deps.classSchedules?.[rowKey]?.[dIdx]?.[pIdx] || '';
    if (deps.previewType === 'room') return deps.roomSchedules?.[rowKey]?.[dIdx]?.[pIdx] || '';
    return '';
  };

  const startMatrixPointerDrag = (e: React.PointerEvent, dragObj: any) => {
    // Allow normal touch tap-to-swap without interfering with mobile scrolling
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, input, select, textarea, a')) return;

    matrixPointerPosRef.current = { x: e.clientX, y: e.clientY };
    matrixPointerDragRef.current = {
      active: false,
      startX: e.clientX,
      startY: e.clientY,
      dragObj,
      lastHitKey: null,
      overPool: false,
    };
  };

  useEffect(() => {
    const cancelMatrixPointerDrag = () => {
      const session = matrixPointerDragRef.current;
      matrixPointerDragRef.current = null;
      if (session?.active) {
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        draggedItemRef.current = null;
        setActiveDragging(null);
        setHoveredDropTarget(null);
        setPoolDragOver(false);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const session = matrixPointerDragRef.current;
      if (!session) return;

      const deps = latestMatrixDragDepsRef.current;
      matrixPointerPosRef.current = { x: e.clientX, y: e.clientY };

      if (!session.active) {
        if (Math.hypot(e.clientX - session.startX, e.clientY - session.startY) < 5) {
          return;
        }

        // Verify timetable card isn't locked before activating drag (atomic block lock check)
        if (session.dragObj.source === 'timetable') {
          const cData = session.dragObj.cardData;
          const bSize = session.dragObj.blockSize || 1;
          const dIdx = session.dragObj.dIdx;
          const pIdx = session.dragObj.pIdx;
          const sEntity = session.dragObj.sourceEntity;
          if (isCardBlockLocked(deps.lockedCells || {}, cData, dIdx, pIdx, bSize, sEntity)) {
            matrixPointerDragRef.current = null;
            deps.showToast?.('Kilitli kartlar sürüklenemez. Önce kilidi açın.', 'warning');
            return;
          }
        }

        session.active = true;
        draggedItemRef.current = session.dragObj;
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';

        if (session.dragObj.source === 'pool') {
          setActiveDragging({
            source: 'pool',
            subject: session.dragObj.cardData?.subject || '',
            hours: session.dragObj.blockSize || 1,
            cardData: session.dragObj.cardData,
          });
        } else {
          setActiveDragging({
            source: 'timetable',
            subject: session.dragObj.cardData?.subject || '',
            hours: session.dragObj.blockSize || 1,
            cardData: session.dragObj.cardData,
            sourceEntity: session.dragObj.sourceEntity,
            dIdx: session.dragObj.dIdx,
            pIdx: session.dragObj.pIdx,
          });
        }
      }

      // Move crisp floating ghost card directly via DOM ref (60fps, zero React re-renders)
      if (matrixDragGhostRef.current) {
        matrixDragGhostRef.current.style.transform = `translate3d(${e.clientX + 14}px, ${e.clientY + 14}px, 0)`;
      }

      // Gentle edge auto-scroll for the scrollable timetable matrix
      const scrollEl = matrixScrollRef.current;
      if (scrollEl) {
        const rect = scrollEl.getBoundingClientRect();
        const edge = 48;
        if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          if (e.clientX - rect.left < edge) scrollEl.scrollLeft -= 14;
          else if (rect.right - e.clientX < edge) scrollEl.scrollLeft += 14;
          if (e.clientY - rect.top < edge) scrollEl.scrollTop -= 12;
          else if (rect.bottom - e.clientY < edge) scrollEl.scrollTop += 12;
        }
      }

      const hitEl = document.elementFromPoint(e.clientX, e.clientY);
      const poolZone = hitEl?.closest('[data-matrix-drop-zone="pool"]');
      if (poolZone && session.dragObj.source === 'timetable') {
        if (!session.overPool) {
          session.overPool = true;
          session.lastHitKey = null;
          setPoolDragOver(true);
          setHoveredDropTarget(null);
        }
        return;
      } else if (session.overPool) {
        session.overPool = false;
        setPoolDragOver(false);
      }

      const cellZone = hitEl?.closest('[data-matrix-drop-zone="cell"]') as HTMLElement | null;
      if (cellZone) {
        const rowKey = cellZone.dataset.rowKey || '';
        const dIdx = Number(cellZone.dataset.dayIdx);
        const pIdx = Number(cellZone.dataset.periodIdx);
        const blockSize = Number(cellZone.dataset.blockSize || '1');
        const hitKey = `${rowKey}|${dIdx}|${pIdx}`;

        if (hitKey !== session.lastHitKey) {
          session.lastHitKey = hitKey;
          const existingVal = getMatrixCellRawValue(rowKey, dIdx, pIdx);
          const evaluation = deps.evaluateDropTarget(session.dragObj, rowKey, dIdx, pIdx, existingVal);
          const parsedTargetCard = existingVal ? parseCellData(existingVal) : null;
          setHoveredDropTarget({
            rowKey,
            dIdx,
            pIdx,
            blockSize,
            evaluation,
            targetCardData: parsedTargetCard,
          });
        }
      } else if (session.lastHitKey !== null) {
        session.lastHitKey = null;
        setHoveredDropTarget(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const session = matrixPointerDragRef.current;
      if (!session) return;
      matrixPointerDragRef.current = null;

      if (!session.active) return;

      // Suppress the synthetic click event that fires immediately after pointerup
      matrixSuppressClickUntilRef.current = Date.now() + 260;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';

      const deps = latestMatrixDragDepsRef.current;
      const dragObj = session.dragObj;

      draggedItemRef.current = null;
      setActiveDragging(null);
      setHoveredDropTarget(null);
      setPoolDragOver(false);

      const fallbackPayload =
        dragObj.source === 'pool'
          ? { source: 'pool', card: dragObj.card || dragObj.cardData }
          : {
              source: 'timetable',
              sourceEntity: dragObj.sourceEntity,
              dIdx: dragObj.dIdx,
              pIdx: dragObj.pIdx,
              blockSize: dragObj.blockSize,
              targetValue: dragObj.targetValue,
            };

      const syntheticEvent = {
        preventDefault: () => {},
        dataTransfer: { getData: () => JSON.stringify(fallbackPayload) },
      };

      const hitEl = document.elementFromPoint(e.clientX, e.clientY);
      if (hitEl?.closest('[data-matrix-drop-zone="pool"]') && dragObj.source === 'timetable') {
        deps.handleDropToPool(syntheticEvent, fallbackPayload);
        return;
      }

      const cellZone = hitEl?.closest('[data-matrix-drop-zone="cell"]') as HTMLElement | null;
      if (cellZone) {
        const rowKey = cellZone.dataset.rowKey || '';
        const dIdx = Number(cellZone.dataset.dayIdx);
        const pIdx = Number(cellZone.dataset.periodIdx);
        const blockSize = Number(cellZone.dataset.blockSize || '1');
        const existingVal = getMatrixCellRawValue(rowKey, dIdx, pIdx);
        deps.handleDropToTimetable(
          syntheticEvent,
          rowKey,
          dIdx,
          pIdx,
          blockSize,
          existingVal,
          undefined,
          fallbackPayload
        );
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && matrixPointerDragRef.current?.active) {
        cancelMatrixPointerDrag();
      }
    };

    const onCaptureClick = (e: MouseEvent) => {
      if (Date.now() < matrixSuppressClickUntilRef.current) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', cancelMatrixPointerDrag);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('click', onCaptureClick, true);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', cancelMatrixPointerDrag);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('click', onCaptureClick, true);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, []);

  const handleDragStart = (e: any, sourceEntity: any, dIdx: number, pIdx: number, targetValue: any, blockSize: number) => {
     if (!targetValue) return; 
     const cardData = parseCellData(targetValue);
     if (!cardData) return;

     // Prevent dragging locked cards across teachers, classes, rooms, or current row
     if (isCardBlockLocked(lockedCells, cardData, dIdx, pIdx, blockSize || 1, sourceEntity)) {
       e.preventDefault();
       showToast("Kilitli kartlar sürüklenemez. Önce kilidi açın.", "warning");
       return;
     }

     const dragObj = {
       source: 'timetable',
       cardData,
       blockSize: blockSize || 1,
       sourceEntity,
       dIdx,
       pIdx,
       targetValue
     };
     draggedItemRef.current = dragObj;

     e.dataTransfer.effectAllowed = 'move';
     try {
       e.dataTransfer.setData('text/plain', JSON.stringify({ 
         source: 'timetable', 
         sourceEntity, 
         dIdx, 
         pIdx, 
         targetValue, 
         blockSize 
       }));
     } catch {
       // Fallback ref guarantees reliable drops
     }

     requestAnimationFrame(() => {
       if (draggedItemRef.current === dragObj) {
         setActiveDragging({ 
           source: 'timetable', 
           subject: cardData.subject || '', 
           hours: blockSize || 1,
           cardData,
           sourceEntity,
           dIdx,
           pIdx
         });
       }
     });
  };

  const handlePoolDragStart = (e: any, card: any) => {
     const dragObj = {
       source: 'pool',
       cardData: card,
       card,
       blockSize: card?.hours || 1
     };
     draggedItemRef.current = dragObj;

     e.dataTransfer.effectAllowed = 'move';
     try {
       e.dataTransfer.setData('text/plain', JSON.stringify({ 
         source: 'pool', 
         card 
       }));
     } catch {
       // Fallback ref guarantees reliable drops
     }

     requestAnimationFrame(() => {
       if (draggedItemRef.current === dragObj) {
         setActiveDragging({ 
           source: 'pool', 
           subject: card?.subject || '', 
           hours: card?.hours || 1,
           cardData: card
         });
       }
     });
  };

  const handleDragEnd = () => {
     draggedItemRef.current = null;
     setActiveDragging(null);
     setHoveredDropTarget(null);
     setPoolDragOver(false);
  };

  const handleCellDragEnter = (e: React.DragEvent<HTMLElement>, targetRowKey: string, targetDIdx: number, targetPIdx: number, targetBlockSize: number, existingVal?: any) => {
     e.preventDefault();
     const currentDrag = draggedItemRef.current || activeDragging;
     if (!currentDrag) return;

     const evaluation = evaluateDropTarget(currentDrag, targetRowKey, targetDIdx, targetPIdx, existingVal);
     const parsedTargetCard = existingVal ? parseCellData(existingVal) : null;
     setHoveredDropTarget((prev) => {
       if (
         prev &&
         prev.rowKey === targetRowKey &&
         prev.dIdx === targetDIdx &&
         prev.pIdx === targetPIdx &&
         prev.evaluation.status === evaluation.status
       ) {
         return prev;
       }
       return {
         rowKey: targetRowKey,
         dIdx: targetDIdx,
         pIdx: targetPIdx,
         blockSize: targetBlockSize,
         evaluation,
         targetCardData: parsedTargetCard,
       };
     });
  };

  const handleCellDragLeave = (e: React.DragEvent<HTMLElement>) => {
     if (!e.currentTarget.contains(e.relatedTarget as Node)) {
       setHoveredDropTarget((prev) => prev ? prev : null);
     }
  };

  const handleCellDragOver = (e: React.DragEvent<HTMLElement>, targetRowKey: string, targetDIdx: number, targetPIdx: number, targetBlockSize: number, existingVal?: any) => {
     e.preventDefault();
     const currentDrag = draggedItemRef.current || activeDragging;
     if (!currentDrag) return;
     const evaluation = evaluateDropTarget(currentDrag, targetRowKey, targetDIdx, targetPIdx, existingVal);
     e.dataTransfer.dropEffect = evaluation.status === 'invalid' ? 'none' : 'move';

     if (
       !hoveredDropTarget ||
       hoveredDropTarget.rowKey !== targetRowKey ||
       hoveredDropTarget.dIdx !== targetDIdx ||
       hoveredDropTarget.pIdx !== targetPIdx ||
       hoveredDropTarget.evaluation.status !== evaluation.status
     ) {
       const parsedTargetCard = existingVal ? parseCellData(existingVal) : null;
       setHoveredDropTarget({
         rowKey: targetRowKey,
         dIdx: targetDIdx,
         pIdx: targetPIdx,
         blockSize: targetBlockSize,
         evaluation,
         targetCardData: parsedTargetCard,
       });
     }
  };

  const handleCellDrop = (e: React.DragEvent<HTMLElement>, destEntity: any, targetDIdx: number, targetPIdx: number, targetBlockSize: number, existingValue: any) => {
     const fallback = draggedItemRef.current;
     const fallbackPayload = fallback
       ? fallback.source === 'pool'
         ? { source: 'pool', card: fallback.card || fallback.cardData }
         : {
             source: 'timetable',
             sourceEntity: fallback.sourceEntity,
             dIdx: fallback.dIdx,
             pIdx: fallback.pIdx,
             blockSize: fallback.blockSize,
             targetValue: fallback.targetValue,
           }
       : undefined;

     draggedItemRef.current = null;
     setActiveDragging(null);
     setHoveredDropTarget(null);
     setPoolDragOver(false);
     handleDropToTimetable(e, destEntity, targetDIdx, targetPIdx, targetBlockSize, existingValue, undefined, fallbackPayload);
  };

  const handleDropToTimetable = (
    e: any,
    destEntity: any,
    targetDIdx: number,
    targetPIdx: number,
    targetBlockSize: number,
    existingValue: any,
    overrideEntityType?: 'teacher' | 'class' | 'room' | 'subject',
    fallbackPayload?: any
  ) => {
     e.preventDefault();
     const activeEntityType = (overrideEntityType || previewType) as 'teacher' | 'class' | 'room' | 'subject';

     let payload: any = null;
     try {
       const raw = e?.dataTransfer?.getData?.('text/plain');
       if (raw) payload = JSON.parse(raw);
     } catch {
       payload = null;
     }
     if (!payload && fallbackPayload) {
       payload = fallbackPayload;
     }
     if (!payload) return;

     // Validate conflict/constraints via unified evaluator first to guarantee zero schedule corruption
     const evalDragObj =
       payload.source === 'pool'
         ? { source: 'pool', cardData: payload.card, blockSize: payload.card?.hours || 1 }
         : {
             source: 'timetable',
             sourceEntity: payload.sourceEntity,
             dIdx: payload.dIdx,
             pIdx: payload.pIdx,
             blockSize: payload.blockSize || 1,
             cardData: parseCellData(payload.targetValue),
           };

     if (!evalDragObj.cardData) return;

     // Dropped on the exact same slot -> silent no-op
     if (
       payload.source === 'timetable' &&
       payload.sourceEntity === destEntity &&
       payload.dIdx === targetDIdx &&
       payload.pIdx === targetPIdx
     ) {
       return;
     }

     const dropEval = evaluateDropTarget(
       evalDragObj,
       destEntity,
       targetDIdx,
       targetPIdx,
       existingValue,
       activeEntityType
     );

     if (dropEval.status === 'invalid') {
       if (dropEval.reason && dropEval.reason !== 'Aynı hücre') {
         showToast(`Taşınamadı: ${dropEval.reason}`, "error");
       }
       return;
     }

     const newTSched = JSON.parse(JSON.stringify(schedules));
     const newCSched = JSON.parse(JSON.stringify(classSchedules));
     const newRSched = JSON.parse(JSON.stringify(roomSchedules));
     let newUnplaced = [...unplacedCourses];

     const executePlacement = (cardData: any, hours: number, d: number, p: number) => {
         const data = typeof cardData === 'string' ? parseCellData(cardData) : cardData;
         if (!data) return;
         const cardDataStr = typeof cardData === 'string' ? cardData : JSON.stringify({
             id: data.id || generateId(),
             teachers: data.teachers || [],
             classes: data.classes || [],
             rooms: data.rooms || [],
             subject: data.subject || '',
             hours: hours
         });
         const maxPeriods = schoolSettings.weekDays[d]?.periods || 15;
         for (let i = 0; i < hours; i++) {
             const curP = p + i;
             if (curP >= maxPeriods) break;
             data.teachers?.forEach((t: string) => {
                 if (!newTSched[t]) newTSched[t] = Array.from({length: 7}, () => Array(15).fill(''));
                 if (!newTSched[t][d]) newTSched[t][d] = Array(15).fill('');
                 newTSched[t][d][curP] = cardDataStr;
             });
             data.classes?.forEach((cl: string) => {
                 if (!newCSched[cl]) newCSched[cl] = Array.from({length: 7}, () => Array(15).fill(''));
                 if (!newCSched[cl][d]) newCSched[cl][d] = Array(15).fill('');
                 newCSched[cl][d][curP] = cardDataStr;
             });
             data.rooms?.forEach((r: string) => {
                 if (!newRSched[r]) newRSched[r] = Array.from({length: 7}, () => Array(15).fill(''));
                 if (!newRSched[r][d]) newRSched[r][d] = Array(15).fill('');
                 newRSched[r][d][curP] = cardDataStr;
             });
         }
     };

     const executeRemoval = (cardData: any, hours: number, d: number, p: number) => {
         const data = typeof cardData === 'string' ? parseCellData(cardData) : cardData;
         if (!data) return;
         const maxPeriods = schoolSettings.weekDays[d]?.periods || 15;
         for (let i = 0; i < hours; i++) {
             const curP = p + i;
             if (curP >= maxPeriods) break;
             data.teachers?.forEach((t: string) => { if (newTSched[t]?.[d]) newTSched[t][d][curP] = ''; });
             data.classes?.forEach((cl: string) => { if (newCSched[cl]?.[d]) newCSched[cl][d][curP] = ''; });
             data.rooms?.forEach((r: string) => { if (newRSched[r]?.[d]) newRSched[r][d][curP] = ''; });
         }
     };

     const dayMaxPeriods = schoolSettings.weekDays[targetDIdx]?.periods || 8;

     const pushDisplacedToPool = (item: { cardData: any; hours: number }) => {
        const existingIds = new Set(newUnplaced.map((u) => u.id));
        const nextId =
          item.cardData.id && !existingIds.has(item.cardData.id)
            ? item.cardData.id
            : generateId();
        newUnplaced.push({
          id: nextId,
          teachers: [...(item.cardData.teachers || [])],
          classes: [...(item.cardData.classes || [])],
          rooms: [...(item.cardData.rooms || [])],
          subject: item.cardData.subject || '',
          hours: item.hours,
          failCount: 0,
        });
     };

     const formatDisplacedOwner = (dCard: any) => {
        const parts = [
          dCard.subject || 'Ders',
          dCard.classes?.length ? dCard.classes.join(', ') : '',
          dCard.teachers?.length ? dCard.teachers.join(', ') : '',
        ].filter(Boolean);
        return parts.join(' · ');
     };

     // 1. DRAG FROM POOL
     if (payload.source === 'pool') {
        const sourceHours = payload.card.hours || 1;
        const sourceCardData = payload.card;
        const fitHours = Math.max(0, Math.min(sourceHours, dayMaxPeriods - targetPIdx));
        const overflowHours = sourceHours - fitHours;

        if (fitHours === 0) {
            showToast("Hedef alan gün sınırları dışında!", "error");
            return;
        }

        const displacedItems = collectDisplacedBlocks(
          sourceCardData,
          fitHours,
          targetDIdx,
          targetPIdx,
          newTSched,
          newCSched,
          newRSched,
          destEntity,
          activeEntityType,
          existingValue,
          { source: 'pool' }
        );

        // Save undo snapshot right before mutating
        pushManualHistory(`"${sourceCardData.subject}" yerleşimi`);

        if (overflowHours > 0) {
            for (let k = 0; k < overflowHours; k++) {
                newUnplaced.push({
                    id: generateId(),
                    teachers: [...(sourceCardData.teachers || [])],
                    classes: [...(sourceCardData.classes || [])],
                    rooms: [...(sourceCardData.rooms || [])],
                    subject: sourceCardData.subject || '',
                    hours: 1,
                    failCount: 0
                });
            }
        }

        // Remove all displaced blocks across all schedule maps and move them to unassigned pool
        displacedItems.forEach((item) => {
            executeRemoval(item.cardData, item.hours, item.dIdx, item.pStart);
            pushDisplacedToPool(item);
        });

        // Keep original teacher/class/room ownership untouched
        const placedCardStr = JSON.stringify({
          id: sourceCardData.id || generateId(),
          teachers: [...(sourceCardData.teachers || [])],
          classes: [...(sourceCardData.classes || [])],
          rooms: [...(sourceCardData.rooms || [])],
          subject: sourceCardData.subject || '',
          hours: fitHours
        });
        executePlacement(placedCardStr, fitHours, targetDIdx, targetPIdx);
        newUnplaced = newUnplaced.filter((c) => c.id !== sourceCardData.id);

        setUnplacedCourses(newUnplaced);
        setSchedules(newTSched);
        setClassSchedules(newCSched);
        setRoomSchedules(newRSched);

        if (displacedItems.length === 1) {
          showToast(
            `"${sourceCardData.subject}" yerleştirildi; çakışan "${formatDisplacedOwner(displacedItems[0].cardData)}" atanmamış ders kartına dönüştürüldü.`,
            "info"
          );
        } else if (displacedItems.length > 1) {
          showToast(
            `"${sourceCardData.subject}" yerleştirildi; çakışan ${displacedItems.length} ders atanmamış ders kartına dönüştürüldü.`,
            "info"
          );
        } else {
          showToast(`"${sourceCardData.subject}" programa yerleştirildi.`, "success");
        }
        return;
     }

     // 2. DRAG FROM TIMETABLE (Same-Row Move, Bilateral Swap, or Displace-to-Pool)
     if (payload.source === 'timetable') {
        const sourceDIdx = payload.dIdx;
        const sourcePIdx = payload.pIdx;
        const sourceHours = payload.blockSize || 1;
        const sourceValue = payload.targetValue;
        const sourceCardData = parseCellData(sourceValue);

        if (!sourceCardData) return;

        // Enforce strict same-row ownership as a safety guard
        if (payload.sourceEntity && payload.sourceEntity !== destEntity) {
          showToast("Ders yalnızca kendi satırı içinde taşınabilir.", "error");
          return;
        }

        // Check if source card is locked across teachers, classes, or rooms (atomic)
        if (isCardBlockLocked(lockedCells, sourceCardData, sourceDIdx, sourcePIdx, sourceHours, destEntity)) {
          showToast("Kilitli dersin yerini değiştiremezsiniz! Önce kilidi açın.", "error");
          return;
        }

        const fitHours = Math.max(0, Math.min(sourceHours, dayMaxPeriods - targetPIdx));
        if (fitHours === 0) {
            showToast("Hedef alan gün sınırları dışında!", "error");
            return;
        }

        const displacedItems = collectDisplacedBlocks(
          sourceCardData,
          fitHours,
          targetDIdx,
          targetPIdx,
          newTSched,
          newCSched,
          newRSched,
          destEntity,
          activeEntityType,
          existingValue,
          { source: 'timetable', dIdx: sourceDIdx, pIdx: sourcePIdx, blockSize: sourceHours }
        );

        // Save undo snapshot before mutating schedules
        pushManualHistory(
          displacedItems.length > 0
            ? `"${sourceCardData.subject}" ⇄ "${displacedItems[0].cardData.subject}"`
            : `"${sourceCardData.subject}" taşıma`
        );

        // 1. Cleanly remove source block across all entities
        executeRemoval(sourceCardData, sourceHours, sourceDIdx, sourcePIdx);

        // 2. Cleanly remove ALL displaced colliding blocks across all entities
        displacedItems.forEach((item) => {
            executeRemoval(item.cardData, item.hours, item.dIdx, item.pStart);
        });

        // 3. Auto-split overflow if source block exceeds day bounds at destination
        const overflowHours = sourceHours - fitHours;
        if (overflowHours > 0) {
            for (let k = 0; k < overflowHours; k++) {
                newUnplaced.push({
                    id: generateId(),
                    teachers: [...(sourceCardData.teachers || [])],
                    classes: [...(sourceCardData.classes || [])],
                    rooms: [...(sourceCardData.rooms || [])],
                    subject: sourceCardData.subject || '',
                    hours: 1,
                    failCount: 0
                });
            }
        }

        // 4. Place source card at target position with its original teacher/class/room ownership preserved
        const placedCardStr = JSON.stringify({
          id: sourceCardData.id || generateId(),
          teachers: [...(sourceCardData.teachers || [])],
          classes: [...(sourceCardData.classes || [])],
          rooms: [...(sourceCardData.rooms || [])],
          subject: sourceCardData.subject || '',
          hours: fitHours
        });
        executePlacement(placedCardStr, fitHours, targetDIdx, targetPIdx);

        // 5. Same-Row Bilateral SWAP vs Displace-to-Pool:
        // Only swap back into the source slot if there is exactly 1 displaced lesson belonging to THIS SAME ROW,
        // and every entity of that lesson is completely free & open at (sourceDIdx, sourcePIdx).
        if (displacedItems.length === 0) {
            showToast(`"${sourceCardData.subject}" ${schoolSettings.weekDays[targetDIdx]?.name || ''} ${targetPIdx + 1}. saate taşındı.`, "success");
        } else if (displacedItems.length === 1 && displacedItems[0].onTargetRow && overflowHours === 0) {
            const singleItem = displacedItems[0];
            const sourceDayMaxPeriods = schoolSettings.weekDays[sourceDIdx]?.periods || 15;
            const fitsAtSource = sourcePIdx + singleItem.hours <= sourceDayMaxPeriods;

            const displacedTeachers: string[] = [...(singleItem.cardData.teachers || [])];
            const displacedClasses: string[] = [...(singleItem.cardData.classes || [])];
            const displacedRooms: string[] = [...(singleItem.cardData.rooms || [])];

            // Verify every hour at source slot is free in the UPDATED schedule maps and open in constraints
            let sourceSlotSafe = fitsAtSource;
            if (sourceSlotSafe) {
              for (let i = 0; i < singleItem.hours; i++) {
                const p = sourcePIdx + i;
                const hasEntityConflictOrClosed =
                  displacedTeachers.some(
                    (t) =>
                      (newTSched[t]?.[sourceDIdx]?.[p] && newTSched[t][sourceDIdx][p] !== '') ||
                      constraints.teachers?.[t]?.includes(`${sourceDIdx}-${p}`)
                  ) ||
                  displacedClasses.some(
                    (c) =>
                      (newCSched[c]?.[sourceDIdx]?.[p] && newCSched[c][sourceDIdx][p] !== '') ||
                      constraints.classes?.[c]?.includes(`${sourceDIdx}-${p}`)
                  ) ||
                  displacedRooms.some(
                    (r) =>
                      (newRSched[r]?.[sourceDIdx]?.[p] && newRSched[r][sourceDIdx][p] !== '') ||
                      constraints.rooms?.[r]?.includes(`${sourceDIdx}-${p}`)
                  ) ||
                  (singleItem.cardData.subject &&
                    constraints.subjects?.[singleItem.cardData.subject]?.includes(`${sourceDIdx}-${p}`));

                if (hasEntityConflictOrClosed) {
                  sourceSlotSafe = false;
                  break;
                }
              }
            }

            if (sourceSlotSafe) {
                const displacedCardStr = JSON.stringify({
                   id: singleItem.cardData.id || generateId(),
                   teachers: displacedTeachers,
                   classes: displacedClasses,
                   rooms: displacedRooms,
                   subject: singleItem.cardData.subject,
                   hours: singleItem.hours
                });

                executePlacement(displacedCardStr, singleItem.hours, sourceDIdx, sourcePIdx);
                showToast(`"${sourceCardData.subject}" ile "${singleItem.cardData.subject}" başarıyla takas edildi.`, "success");
            } else {
                pushDisplacedToPool(singleItem);
                showToast(
                  `"${sourceCardData.subject}" yerleştirildi. Takas mümkün olmadığı için "${formatDisplacedOwner(singleItem.cardData)}" (${singleItem.hours}s) dağıtım bekleyen atanmamış kartlara eklendi.`,
                  "info"
                );
            }
        } else {
            displacedItems.forEach((item) => {
                pushDisplacedToPool(item);
            });
            if (displacedItems.length === 1) {
              showToast(
                `"${sourceCardData.subject}" yerleştirildi. Takas mümkün olmadığı için çakışan "${formatDisplacedOwner(displacedItems[0].cardData)}" (${displacedItems[0].hours}s) atanmamış kartlara eklendi.`,
                "info"
              );
            } else {
              showToast(
                `"${sourceCardData.subject}" yerleştirildi. Takas mümkün olmadığı için çakışan ${displacedItems.length} ders atanmamış kartlara eklendi.`,
                "info"
              );
            }
        }

        setUnplacedCourses(newUnplaced);
        setSchedules(newTSched);
        setClassSchedules(newCSched);
        setRoomSchedules(newRSched);
     }
  };

  const handleCellClick = (e: React.MouseEvent, clickedEntity: string, dIdx: number, pIdx: number, cellVal: string, blockSize: number, isClosed: boolean) => {
    e.stopPropagation();
    const isMobileOrTouch = window.innerWidth < 768 || ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    
    if (isMobileOrTouch) {
      if (!mobileSelectedForSwap) {
        if (cellVal && cellVal !== '') {
          const cData = parseCellData(cellVal);
          if (cData) {
            setMobileSelectedForSwap({
              sourceCardData: cData,
              sourceDIdx: dIdx,
              sourcePIdx: pIdx,
              sourceHours: blockSize,
              sourceValue: cellVal,
              sourceEntity: clickedEntity
            });
            showToast("Kart seçildi. Taşımak istediğiniz hedef hücreye dokunun.", "info");
          }
        } else {
          toggleSpecificConstraint(previewType === 'subject' ? 'subjects' : previewType === 'teacher' ? 'teachers' : previewType === 'class' ? 'classes' : 'rooms', clickedEntity, dIdx, pIdx, !isClosed);
        }
      } else {
        const { sourceDIdx, sourcePIdx, sourceValue, sourceEntity, sourceHours } = mobileSelectedForSwap;
        if (sourceDIdx === dIdx && sourcePIdx === pIdx && sourceValue === cellVal) {
           setMobileSelectedForSwap(null);
           const cData = parseCellData(cellVal);
           if (cData) {
              setModalPoolForm({ editingBlock: cData, teachers: cData.teachers, classes: cData.classes, rooms: cData.rooms || [], subject: cData.subject, format: String(cData.span || 1), editingId: cData.id });
           }
           return;
        }

        const payload = {
          source: 'timetable',
          sourceEntity: sourceEntity,
          dIdx: sourceDIdx,
          pIdx: sourcePIdx,
          blockSize: sourceHours,
          targetValue: sourceValue
        };
        const mockedEvent = {
          preventDefault: () => {},
          dataTransfer: { getData: () => JSON.stringify(payload) },
          currentTarget: { classList: { remove: () => {} } }
        } as unknown as React.DragEvent<HTMLElement>;
        
        handleDropToTimetable(mockedEvent, clickedEntity, dIdx, pIdx, blockSize, cellVal, undefined, payload);
        setMobileSelectedForSwap(null);
      }
    } else {
      if (cellVal && cellVal !== '') {
         const cData = parseCellData(cellVal);
         if (cData) {
            setModalPoolForm({ editingBlock: cData, teachers: cData.teachers, classes: cData.classes, rooms: cData.rooms || [], subject: cData.subject, format: String(cData.span || 1), editingId: cData.id });
         }
      } else {
         toggleSpecificConstraint(previewType === 'subject' ? 'subjects' : previewType === 'teacher' ? 'teachers' : previewType === 'class' ? 'classes' : 'rooms', clickedEntity, dIdx, pIdx, !isClosed);
      }
    }
  };

  const handleDropToPool = (e: any, fallbackPayload?: any) => {
    e.preventDefault();
    const refFallback = draggedItemRef.current;
    draggedItemRef.current = null;
    setPoolDragOver(false);
    setActiveDragging(null);
    setHoveredDropTarget(null);

    let payload: any = null;
    try {
      const raw = e?.dataTransfer?.getData?.('text/plain');
      if (raw) payload = JSON.parse(raw);
    } catch {
      payload = null;
    }
    if (!payload && fallbackPayload) {
      payload = fallbackPayload;
    } else if (!payload && refFallback?.source === 'timetable') {
      payload = {
        source: 'timetable',
        sourceEntity: refFallback.sourceEntity,
        dIdx: refFallback.dIdx,
        pIdx: refFallback.pIdx,
        blockSize: refFallback.blockSize,
        targetValue: refFallback.targetValue,
      };
    }

    if (payload && payload.source === 'timetable') {
       const cData = parseCellData(payload.targetValue);
       if (!cData) return;

       // Prevent removing locked cards to pool across ALL entities (teachers, classes, rooms)
       const blockSize = payload.blockSize || 1;
       if (isCardBlockLocked(lockedCells, cData, payload.dIdx, payload.pIdx, blockSize, payload.sourceEntity)) {
         showToast("Kilitli kart havuza taşınamaz. Önce kilidi açın.", "error");
         return;
       }

       pushManualHistory(`"${cData.subject}" havuza alma`);

       const newTSched = JSON.parse(JSON.stringify(schedules)); 
       const newCSched = JSON.parse(JSON.stringify(classSchedules));
       const newRSched = JSON.parse(JSON.stringify(roomSchedules));

       for (let i = 0; i < blockSize; i++) {
           const curP = payload.pIdx + i;
           cData.teachers?.forEach((t: string) => { if (newTSched[t]?.[payload.dIdx]) newTSched[t][payload.dIdx][curP] = ''; });
           cData.classes?.forEach((cl: string) => { if (newCSched[cl]?.[payload.dIdx]) newCSched[cl][payload.dIdx][curP] = ''; });
           cData.rooms?.forEach((r: string) => { if (newRSched[r]?.[payload.dIdx]) newRSched[r][payload.dIdx][curP] = ''; });
       }

       setSchedules(newTSched); 
       setClassSchedules(newCSched); 
       setRoomSchedules(newRSched);
       setUnplacedCourses([
         ...unplacedCourses, 
         { 
           id: cData.id || generateId(), 
           teachers: cData.teachers || [], 
           classes: cData.classes || [], 
           rooms: cData.rooms || [], 
           subject: cData.subject || '', 
           hours: blockSize, 
           failCount: 0 
         }
       ]);
       showToast(`"${cData.subject}" dersi programdan çıkarılarak havuza alındı.`, "info");
    }
  };

  const exportToCanvasImage = () => {
    const tableEl = document.getElementById('timetable-matrix');
    if (!tableEl) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    const rows = tableEl.querySelectorAll('tr');
    const colsCount = rows[0].cells.length + rows[1].cells.length - 1;
    const cellWidth = 100;
    const cellHeight = 50;
    
    canvas.width = colsCount * cellWidth;
    canvas.height = rows.length * cellHeight;
    
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.font = '12px Arial';
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let y = 0;
    rows.forEach((row, rIdx) => {
        let x = 0;
        Array.from(row.cells).forEach((cell, cIdx) => {
            const colSpan = cell.colSpan || 1;
            const w = cellWidth * colSpan;
            const h = cellHeight;
            
            ctx.fillStyle = rIdx < 2 ? '#f1f5f9' : '#ffffff';
            ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = '#cbd5e1';
            ctx.strokeRect(x, y, w, h);
            
            ctx.fillStyle = '#1e293b';
            const text = cell.innerText.replace(/\n/g, ' ');
            if (text) ctx.fillText(text.substring(0, 30), x + w/2, y + h/2);
            
            x += w;
        });
        y += cellHeight;
    });

    const link = document.createElement('a');
    link.download = `${schoolInfo.name}_Matris.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast("Program resim (PNG) olarak indirildi!");
  };

  const toggleRowLock = (entity: string) => {
    const dataMaster = previewType === 'teacher' ? schedules : previewType === 'class' ? classSchedules : previewType === 'room' ? roomSchedules : subjectSchedules;
    const data = dataMaster[entity];
    if (!data) return;

    const activeDays = schoolSettings.weekDays.filter((d) => d.active);
    const blocks: Array<{ cData: any; dIdx: number; startP: number; blockSize: number }> = [];
    let allLocked = true;

    activeDays.forEach((day) => {
      const absDIdx = day.id - 1;
      let p = 0;
      while (p < day.periods) {
        const val = data[absDIdx]?.[p];
        if (val && val !== '') {
          let blockSize = 1;
          while (p + blockSize < day.periods && data[absDIdx]?.[p + blockSize] === val) {
            blockSize++;
          }
          const cData = parseCellData(val);
          if (cData) {
            blocks.push({ cData, dIdx: absDIdx, startP: p, blockSize });
            if (!isCardBlockLocked(lockedCells, cData, absDIdx, p, blockSize, entity)) {
              allLocked = false;
            }
          }
          p += blockSize;
        } else {
          p++;
        }
      }
    });

    if (blocks.length === 0) return showToast('Kilitlenecek/Açılacak ders bulunamadı.', 'warning');

    pushManualHistory(allLocked ? `${entity} satır kilitlerini açma` : `${entity} satırını kilitleme`);
    let nextLocks = { ...lockedCells };
    blocks.forEach((b) => {
      nextLocks = setCardBlockLock(nextLocks, b.cData, b.dIdx, b.startP, b.blockSize, entity, !allLocked).nextLockedCells;
    });
    setLockedCells(nextLocks);
    showToast(allLocked ? `${entity} satırındaki ${blocks.length} ders bloğunun kilidi açıldı.` : `${entity} satırındaki ${blocks.length} ders bloğu kilitlendi.`);
  };

  /**
   * Atomik ders bloğu kilit aç/kapa (öğretmen, sınıf ve derslik saatleri birlikte kilitlenir/açılır).
   */
  const toggleLock = (e: any, entity: string, dIdx: number, pIdx: number, blockSize = 1, explicitCardData?: any) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();

    const activeGrid =
      schedules[entity] ||
      classSchedules[entity] ||
      roomSchedules[entity] ||
      (previewType === 'class' ? classSchedules[entity] : previewType === 'room' ? roomSchedules[entity] : schedules[entity]);

    const maxPeriods = schoolSettings.weekDays?.[dIdx]?.periods || 15;
    const { startP, blockSize: resolvedSize, cellStr } = resolveContiguousBlockBounds(
      activeGrid,
      dIdx,
      pIdx,
      maxPeriods,
      blockSize
    );
    const cardData = explicitCardData || (cellStr ? parseCellData(cellStr) : null);

    const { nextLockedCells, nowLocked } = setCardBlockLock(
      lockedCells,
      cardData,
      dIdx,
      startP,
      resolvedSize,
      entity
    );

    const cardLabel = cardData?.subject ? `"${cardData.subject}"` : entity;
    pushManualHistory(nowLocked ? `${cardLabel} kilitleme` : `${cardLabel} kilidini açma`);
    setLockedCells(nextLockedCells);
    showToast(
      nowLocked
        ? `${cardLabel} ders bloğu kilitlendi (öğretmen, sınıf ve derslik sabitlendi).`
        : `${cardLabel} ders bloğunun kilidi açıldı.`,
      'info'
    );
  };

  const handleMobileToggleLock = (entity: string, dIdx: number, pIdx: number, blockSize = 1, explicitCardData?: any) => {
    const activeGrid =
      previewType === 'class'
        ? classSchedules[entity]
        : previewType === 'room'
          ? roomSchedules[entity]
          : schedules[entity] || classSchedules[entity] || roomSchedules[entity];

    const maxPeriods = schoolSettings.weekDays?.[dIdx]?.periods || 15;
    const { startP, blockSize: resolvedSize, cellStr } = resolveContiguousBlockBounds(
      activeGrid,
      dIdx,
      pIdx,
      maxPeriods,
      blockSize
    );
    const cardData = explicitCardData || (cellStr ? parseCellData(cellStr) : null);

    const { nextLockedCells, nowLocked } = setCardBlockLock(
      lockedCells,
      cardData,
      dIdx,
      startP,
      resolvedSize,
      entity
    );

    const cardLabel = cardData?.subject ? `"${cardData.subject}"` : entity;
    pushManualHistory(nowLocked ? `${cardLabel} kilitleme` : `${cardLabel} kilidini açma`);
    setLockedCells(nextLockedCells);
    showToast(
      nowLocked
        ? `${cardLabel} ders bloğu kilitlendi.`
        : `${cardLabel} ders kilidi açıldı.`,
      'info'
    );
  };

  const handleMobileSendToPool = (target: MobileQuickActionTarget) => {
    const { cardData, dayIdx, periodIdx, entityType, entityName, cardStr } = target;
    const ownerGrid =
      entityType === 'class' ? classSchedules[entityName] : entityType === 'room' ? roomSchedules[entityName] : schedules[entityName];
    const maxPeriods = schoolSettings.weekDays?.[dayIdx]?.periods || 15;
    let startP = periodIdx;
    let blockSize = cardData.hours || 1;
    if (ownerGrid?.[dayIdx]?.[periodIdx] === cardStr) {
      while (startP > 0 && ownerGrid[dayIdx][startP - 1] === cardStr) startP--;
      let count = 1;
      while (startP + count < maxPeriods && ownerGrid[dayIdx][startP + count] === cardStr) count++;
      blockSize = count;
    }

    // Block sending locked cards to pool (atomic entity-wide check)
    if (isCardBlockLocked(lockedCells, cardData, dayIdx, startP, blockSize, entityName)) {
      showToast('Kilitli ders havuza gönderilemez. Önce kilidi açın.', 'error');
      return;
    }

    pushManualHistory(`"${cardData.subject}" havuza alma`);

    const newTSched = JSON.parse(JSON.stringify(schedules));
    const newCSched = JSON.parse(JSON.stringify(classSchedules));
    const newRSched = JSON.parse(JSON.stringify(roomSchedules));

    for (let i = 0; i < blockSize; i++) {
      const p = startP + i;
      cardData.teachers?.forEach((t: string) => { if (newTSched[t]?.[dayIdx]) newTSched[t][dayIdx][p] = ''; });
      cardData.classes?.forEach((cl: string) => { if (newCSched[cl]?.[dayIdx]) newCSched[cl][dayIdx][p] = ''; });
      cardData.rooms?.forEach((r: string) => { if (newRSched[r]?.[dayIdx]) newRSched[r][dayIdx][p] = ''; });
    }

    setSchedules(newTSched);
    setClassSchedules(newCSched);
    setRoomSchedules(newRSched);

    const newCard = {
      id: cardData.id || generateId(),
      subject: cardData.subject || '',
      teachers: cardData.teachers || [],
      classes: cardData.classes || [],
      rooms: cardData.rooms || [],
      hours: blockSize,
      failCount: 0
    };
    setUnplacedCourses((prev) => [...prev, newCard]);
    showToast(`${cardData.subject} havuza gönderildi.`, 'info');
  };

  const handleMobileStartPlacePoolCard = (card: any) => {
    if (!card) return;
    let targetType: 'teacher' | 'class' | 'room' = 'teacher';
    let targetEntity = '';
    if (Array.isArray(card.teachers) && card.teachers.length > 0 && teachers.includes(card.teachers[0])) {
      targetType = 'teacher';
      targetEntity = card.teachers[0];
    } else if (Array.isArray(card.classes) && card.classes.length > 0 && classes.includes(card.classes[0])) {
      targetType = 'class';
      targetEntity = card.classes[0];
    } else if (Array.isArray(card.rooms) && card.rooms.length > 0 && rooms.includes(card.rooms[0])) {
      targetType = 'room';
      targetEntity = card.rooms[0];
    } else if (teachers.length > 0) {
      targetType = 'teacher';
      targetEntity = teachers[0];
    }
    if (!targetEntity) {
      showToast('Yerleştirme yapılacak öğretmen veya sınıf bulunamadı.', 'error');
      return;
    }
    setPreviewType(targetType);
    setMobileSelectedEntity(targetEntity);
    setMobileMovingCard({
      source: 'pool',
      entityType: targetType,
      entityName: targetEntity,
      dayIdx: 0,
      dayName: '',
      periodIdx: 0,
      periodNumber: 1,
      cardStr: '',
      cardData: { ...card, hours: card.hours || 1, span: card.hours || 1 },
      isLocked: false,
    });
    showToast(`${card.subject} (${card.hours || 1}s) için yeşil boş saate dokunun.`, 'info');
  };

  const handleMobileJumpToEntity = (entityType: 'teacher' | 'class' | 'room', entityName: string) => {
    if (!entityName) return;
    setMobileMovingCard(null);
    setPreviewType(entityType);
    setMobileSelectedEntity(entityName);
  };

  const handleExecuteMobileMoveToSlot = (targetDayIdx: number, targetPeriodIdx: number) => {
    if (!mobileMovingCard) return;

    const source = mobileMovingCard;
    const ownerGrid =
      source.entityType === 'class'
        ? classSchedules[source.entityName]
        : source.entityType === 'room'
          ? roomSchedules[source.entityName]
          : schedules[source.entityName];

    const existingVal = ownerGrid?.[targetDayIdx]?.[targetPeriodIdx] || '';
    const maxTargetPeriods = schoolSettings.weekDays?.[targetDayIdx]?.periods || 15;
    let targetStartP = targetPeriodIdx;
    let targetBlockSize = 1;
    if (existingVal) {
      while (targetStartP > 0 && ownerGrid?.[targetDayIdx]?.[targetStartP - 1] === existingVal) targetStartP--;
      let count = 1;
      while (targetStartP + count < maxTargetPeriods && ownerGrid?.[targetDayIdx]?.[targetStartP + count] === existingVal) count++;
      targetBlockSize = count;
    }

    if (source.source === 'pool') {
      const poolCard = source.cardData;
      const poolBlockSize = poolCard?.hours || 1;
      const evalObj = {
        source: 'pool' as const,
        cardData: poolCard,
        blockSize: poolBlockSize,
      };
      const evaluation = evaluateDropTarget(
        evalObj,
        source.entityName,
        targetDayIdx,
        targetStartP,
        existingVal,
        source.entityType
      );
      if (evaluation.status === 'invalid') {
        showToast(evaluation.reason || 'Hedef saat bu ders için uygun değil.', 'error');
        return;
      }
      const dropPayload = {
        source: 'pool' as const,
        card: poolCard,
      };
      const syntheticEvent = {
        preventDefault: () => {},
        dataTransfer: { getData: () => JSON.stringify(dropPayload) },
        currentTarget: { classList: { remove: () => {} } },
      };
      handleDropToTimetable(
        syntheticEvent,
        source.entityName,
        targetDayIdx,
        targetStartP,
        targetBlockSize,
        existingVal,
        source.entityType,
        dropPayload
      );
      setMobileMovingCard(null);
      return;
    }

    const maxSourcePeriods = schoolSettings.weekDays?.[source.dayIdx]?.periods || 15;
    let sourceStartP = source.periodIdx;
    let sourceBlockSize = source.cardData.hours || 1;
    if (ownerGrid?.[source.dayIdx]?.[source.periodIdx] === source.cardStr) {
      while (sourceStartP > 0 && ownerGrid[source.dayIdx][sourceStartP - 1] === source.cardStr) sourceStartP--;
      let count = 1;
      while (sourceStartP + count < maxSourcePeriods && ownerGrid[source.dayIdx][sourceStartP + count] === source.cardStr) count++;
      sourceBlockSize = count;
    }

    if (source.dayIdx === targetDayIdx && targetPeriodIdx >= sourceStartP && targetPeriodIdx < sourceStartP + sourceBlockSize) {
      setMobileMovingCard(null);
      return;
    }

    const payload = {
      source: 'timetable' as const,
      sourceEntity: source.entityName,
      dIdx: source.dayIdx,
      pIdx: sourceStartP,
      blockSize: sourceBlockSize,
      targetValue: source.cardStr,
      cardData: { ...source.cardData, hours: sourceBlockSize, span: sourceBlockSize }
    };

    const evaluation = evaluateDropTarget(
      payload,
      source.entityName,
      targetDayIdx,
      targetStartP,
      existingVal,
      source.entityType
    );

    if (evaluation.status === 'invalid') {
      showToast(evaluation.reason || 'Hedef saat bu ders için uygun değil.', 'error');
      return;
    }

    const syntheticEvent = {
      preventDefault: () => {},
      dataTransfer: { getData: () => JSON.stringify(payload) },
      currentTarget: { classList: { remove: () => {} } }
    };

    handleDropToTimetable(
      syntheticEvent,
      source.entityName,
      targetDayIdx,
      targetStartP,
      targetBlockSize,
      existingVal,
      source.entityType,
      payload
    );
    setMobileMovingCard(null);
  };

  const handleLockAll = () => {
    let nextLocks = { ...lockedCells };
    const lockFromMap = (map: Record<string, string[][]>) => {
      Object.keys(map || {}).forEach((ent) => {
        const grid = map[ent];
        if (!Array.isArray(grid)) return;
        grid.forEach((day, dIdx) => {
          if (!Array.isArray(day)) return;
          let p = 0;
          while (p < day.length) {
            const val = day[p];
            if (val && val !== '') {
              let span = 1;
              while (p + span < day.length && day[p + span] === val) span++;
              const parsed = parseCellData(val);
              nextLocks = setCardBlockLock(nextLocks, parsed, dIdx, p, span, ent, true).nextLockedCells;
              p += span;
            } else {
              p++;
            }
          }
        });
      });
    };
    lockFromMap(schedules);
    lockFromMap(classSchedules);
    lockFromMap(roomSchedules);
    pushManualHistory('Tüm dersleri kilitleme');
    setLockedCells(nextLocks);
    showToast('Matristeki yerleşmiş TÜM DERSLER (öğretmen, sınıf ve derslik olarak) kilitlendi.');
  };

  const handleUnlockAll = () => {
    if (Object.keys(lockedCells).length === 0) {
      return showToast('Açılacak kilitli ders bulunmuyor.', 'info');
    }
    pushManualHistory('Tüm kilitleri açma');
    setLockedCells({});
    showToast('Tüm derslerin kilitleri kaldırıldı.');
  };

  const clearRowToPool = (entity: string) => {
    const dataMaster = previewType === 'teacher' ? schedules : previewType === 'class' ? classSchedules : previewType === 'room' ? roomSchedules : subjectSchedules;
    const tSched = JSON.parse(JSON.stringify(schedules));
    const cSched = JSON.parse(JSON.stringify(classSchedules));
    const rSched = JSON.parse(JSON.stringify(roomSchedules));
    const activeDays = schoolSettings.weekDays.filter((d) => d.active);
    const removed: any[] = [];

    activeDays.forEach((day) => {
      const absDIdx = day.id - 1;
      let p = 0;
      while (p < day.periods) {
        const val = dataMaster[entity]?.[absDIdx]?.[p];
        if (val && val !== '') {
          let blockSize = 1;
          while (p + blockSize < day.periods && dataMaster[entity]?.[absDIdx]?.[p + blockSize] === val) {
            blockSize++;
          }

          const cData = parseCellData(val);
          if (cData) {
            const isLocked = isCardBlockLocked(lockedCells, cData, absDIdx, p, blockSize, entity);

            if (!isLocked) {
              removed.push({ id: cData.id || generateId(), teachers: cData.teachers, classes: cData.classes, rooms: cData.rooms, subject: cData.subject, hours: blockSize, failCount: 0 });
              for (let i = 0; i < blockSize; i++) {
                cData.teachers.forEach((tx: string) => { if (tSched[tx]?.[absDIdx]) tSched[tx][absDIdx][p + i] = ''; });
                cData.classes.forEach((cx: string) => { if (cSched[cx]?.[absDIdx]) cSched[cx][absDIdx][p + i] = ''; });
                cData.rooms?.forEach((rx: string) => { if (rSched[rx]?.[absDIdx]) rSched[rx][absDIdx][p + i] = ''; });
              }
            }
          }
          p += blockSize;
        } else {
          p++;
        }
      }
    });

    if (removed.length === 0) {
      showToast('Havuza gönderilecek kilitli olmayan ders bulunamadı.', 'warning');
      return;
    }

    pushManualHistory(`"${entity}" satırını havuza alma`);
    setSchedules(tSched);
    setClassSchedules(cSched);
    setRoomSchedules(rSched);
    setUnplacedCourses([...unplacedCourses, ...removed]);
    showToast(`${entity} için ${removed.length} adet blok kart havuza taşındı.`);
  };

  const executeClearAllToPool = () => {
    const tSched = JSON.parse(JSON.stringify(schedules));
    const cSched = JSON.parse(JSON.stringify(classSchedules));
    const rSched = JSON.parse(JSON.stringify(roomSchedules));
    const activeDays = schoolSettings.weekDays.filter((d) => d.active);
    const removed: any[] = [];

    const scanClearMap = (sourceMap: Record<string, string[][]>) => {
      Object.keys(sourceMap || {}).forEach((ent) => {
        activeDays.forEach((day) => {
          const absD = day.id - 1;
          let p = 0;
          while (p < day.periods) {
            const val = sourceMap[ent]?.[absD]?.[p];
            if (val && val !== '') {
              let blockSize = 1;
              while (p + blockSize < day.periods && sourceMap[ent]?.[absD]?.[p + blockSize] === val) {
                blockSize++;
              }

              const cData = parseCellData(val);
              if (cData) {
                const isLocked = isCardBlockLocked(lockedCells, cData, absD, p, blockSize, ent);
                if (!isLocked) {
                  removed.push({
                    id: cData.id || generateId(),
                    teachers: cData.teachers || [],
                    classes: cData.classes || [],
                    rooms: cData.rooms || [],
                    subject: cData.subject || '',
                    hours: blockSize,
                    failCount: 0,
                  });
                  for (let i = 0; i < blockSize; i++) {
                    cData.teachers?.forEach((tx: string) => { if (tSched[tx]?.[absD]) tSched[tx][absD][p + i] = ''; });
                    cData.classes?.forEach((cx: string) => { if (cSched[cx]?.[absD]) cSched[cx][absD][p + i] = ''; });
                    cData.rooms?.forEach((rx: string) => { if (rSched[rx]?.[absD]) rSched[rx][absD][p + i] = ''; });
                    if (sourceMap[ent]?.[absD]) sourceMap[ent][absD][p + i] = '';
                  }
                }
              }
              p += blockSize;
            } else {
              p++;
            }
          }
        });
      });
    };

    scanClearMap(tSched);
    scanClearMap(cSched);
    scanClearMap(rSched);

    if (removed.length === 0) {
      showToast('Havuza gönderilecek kilitli olmayan ders bulunamadı.', 'warning');
      return;
    }

    pushManualHistory('Tüm yerleşimleri havuza alma');
    setSchedules(tSched);
    setClassSchedules(cSched);
    setRoomSchedules(rSched);
    setUnplacedCourses([...unplacedCourses, ...removed]);
    showToast(`Kilitli olmayan ${removed.length} blok kart havuza taşındı.`);
  };

  const handleClearAllToPool = () => {
    setConfirmDialog({
      title: 'Kilitli Olmayan Dersleri Havuza Aktar',
      message: 'Tabloda yerleşmiş tüm kilitsiz ders blokları kaldırılarak Dağıtım Havuzuna geri aktarılacaktır. İşlem Geri Al ile geri alınabilir.',
      confirmText: 'Evet, Havuza Aktar',
      onConfirm: executeClearAllToPool
    });
  };

      
  const getConflictReport = () => {
     const report = {
         kartTest: { title: 'Kartların yerleşim testi', status: 'ok', errors: [] },
         tanimliDersTest: { title: 'Tanımlı derslerin yerleşim testi', status: 'ok', errors: [] },
         sinifOgretmenTest: { title: 'Sınıf ve öğretmen yerleşim testi', status: 'ok', errors: [] },
         ogretmenYeterlilikTest: { title: 'Öğretmen yeterlilik testi', status: 'ok', errors: [] },
         derslikTest: { title: 'Derslik yerleşim testi', status: 'ok', errors: [] }
     };
     
     const activeDays = schoolSettings.weekDays.filter(d => d.active);
     
     // 1. Tanımlı Ders Testi
     unplacedCourses.forEach(card => {
         let availableSlots = 0, maxConsecutiveSlot = 0;
         let possiblePlacements = 0;
         
         for(let dayIdx = 0; dayIdx < activeDays.length; dayIdx++) {
             const day = activeDays[dayIdx];
             const absDIdx = day.id - 1;
             
             
             let hasSubj = false;
             let totalHours = card.hours;
             let sameDayCards = [];
             card.classes.forEach(c => {
                 for(let p=0; p<15; p++) {
                     const cellVal = classSchedules[c]?.[absDIdx]?.[p];
                     if(cellVal) {
                         const parsed = parseCellData(cellVal);
                         if (parsed) {
                             if (parsed.subject === card.subject && parsed.id !== card.id) {
                                 hasSubj = true;
                                 if (!sameDayCards.includes(parsed.id)) {
                                     sameDayCards.push(parsed.id);
                                     totalHours += parsed.span || parsed.span || 1;
                                 }
                             }
                             p += (parsed.span || parsed.span || 1) - 1;
                         }
                     }
                 }
             });
             
             const rules = schoolSettings.distributionRules || { preventSameDay: true };
             if (hasSubj) {
                 if (rules.preventSameDay) continue;
                 if (rules.maxHoursActive && totalHours > rules.maxHours) continue;
             }

             
             let currentConsecutive = 0;
             for(let pIdx=0; pIdx<day.periods; pIdx++) {
                 let isClosed = false; let isBusy = false;
                 card.teachers.forEach(t => {
                    if(constraints.teachers[t]?.includes(`${absDIdx}-${pIdx}`)) isClosed = true;
                    if(schedules[t]?.[absDIdx]?.[pIdx]) isBusy = true;
                 });
                 card.classes.forEach(c => {
                    if(constraints.classes[c]?.includes(`${absDIdx}-${pIdx}`)) isClosed = true;
                    if(classSchedules[c]?.[absDIdx]?.[pIdx]) isBusy = true;
                 });
                 card.rooms?.forEach(r => {
                     if(constraints.rooms?.[r]?.includes(`${absDIdx}-${pIdx}`)) isClosed = true;
                     if(roomSchedules[r]?.[absDIdx]?.[pIdx]) isBusy = true;
                 });
                 if (constraints.subjects?.[card.subject]?.includes(`${absDIdx}-${pIdx}`)) isClosed = true;
                 
                 if (!isClosed && !isBusy) {
                    availableSlots++; 
                    currentConsecutive++;
                    if (currentConsecutive > maxConsecutiveSlot) maxConsecutiveSlot = currentConsecutive;
                    if (currentConsecutive >= card.hours) possiblePlacements++;
                 } else {
                    currentConsecutive = 0;
                 }
             }
         }
         
         if (possiblePlacements === 0) {
             report.tanimliDersTest.status = 'error';
             report.tanimliDersTest.errors.push({
                 label: `${card.classes.join(', ')} || ${card.subject} || ${card.teachers.join(', ')}`,
                 reason: 'Tanımlı dersin parçaları aynı güne geliyor veya kısıtlamalardan dolayı boş yer yok.'
             });
         }
     });

     const subjectCountsByClass = {};
     unplacedCourses.forEach(card => {
         card.classes.forEach(c => {
             if (!subjectCountsByClass[c]) subjectCountsByClass[c] = {};
             if (!subjectCountsByClass[c][card.subject]) subjectCountsByClass[c][card.subject] = [];
             subjectCountsByClass[c][card.subject].push(card);
         });
     });

     Object.keys(subjectCountsByClass).forEach(c => {
         Object.keys(subjectCountsByClass[c]).forEach(subject => {
             const cards = subjectCountsByClass[c][subject];
             
             
             let availableDays = 0;
             const rules = schoolSettings.distributionRules || { preventSameDay: true };
             activeDays.forEach(day => {
                 const absDIdx = day.id - 1;
                 let hasSubj = false;
                 let dayHours = 0;
                 for(let p=0; p<15; p++) {
                     const cellVal = classSchedules[c]?.[absDIdx]?.[p];
                     if(cellVal) {
                         const parsed = parseCellData(cellVal);
                         if (parsed) {
                             if (parsed.subject === subject) {
                                 hasSubj = true;
                                 dayHours += (parsed.span || parsed.span || 1);
                             }
                             p += (parsed.span || parsed.span || 1) - 1;
                         }
                     }
                 }
                 let closedPeriods = 0;
                 for(let p=0; p<day.periods; p++) {
                     if(constraints.classes[c]?.includes(`${absDIdx}-${p}`)) closedPeriods++;
                 }
                 if (closedPeriods === day.periods) hasSubj = true;
                 
                 if (!hasSubj || (!rules.preventSameDay && (!rules.maxHoursActive || dayHours < rules.maxHours))) {
                     availableDays++;
                 }
             });

             
             if (cards.length > availableDays) {
                 report.tanimliDersTest.status = 'error';
                 report.tanimliDersTest.errors.push({
                     label: `${c} || ${subject}`,
                     reason: `${cards.length} farklı kartı var ancak sadece ${availableDays} uygun gün var.`
                 });
             }
         });
     });

     // 2. Öğretmen Yeterlilik Testi (Teacher Capacity)
     teachers.forEach(t => {
         let totalHoursNeeded = 0;
         unplacedCourses.forEach(c => {
             if (c.teachers.includes(t)) totalHoursNeeded += c.hours;
         });
         
         let totalAvailable = 0;
         activeDays.forEach(day => {
             const absDIdx = day.id - 1;
             for(let p=0; p<day.periods; p++) {
                 const isClosed = constraints.teachers[t]?.includes(`${absDIdx}-${p}`);
                 const isBusy = schedules[t]?.[absDIdx]?.[p];
                 if (!isClosed && !isBusy) totalAvailable++;
             }
         });
         
         if (totalHoursNeeded > totalAvailable) {
             report.ogretmenYeterlilikTest.status = 'error';
             report.ogretmenYeterlilikTest.errors.push({
                 label: t,
                 reason: `Kalan ders yükü (${totalHoursNeeded} saat) uygun boşluktan (${totalAvailable} saat) fazla.`
             });
         }
     });

     // 3. Sınıf ve Öğretmen yerleşim testi (Class Capacity)
     classes.forEach(c => {
         let totalHoursNeeded = 0;
         unplacedCourses.forEach(card => {
             if (card.classes.includes(c)) totalHoursNeeded += card.hours;
         });
         
         let totalAvailable = 0;
         activeDays.forEach(day => {
             const absDIdx = day.id - 1;
             for(let p=0; p<day.periods; p++) {
                 const isClosed = constraints.classes[c]?.includes(`${absDIdx}-${p}`);
                 const isBusy = classSchedules[c]?.[absDIdx]?.[p];
                 if (!isClosed && !isBusy) totalAvailable++;
             }
         });
         
         if (totalHoursNeeded > totalAvailable) {
             report.sinifOgretmenTest.status = 'error';
             report.sinifOgretmenTest.errors.push({
                 label: c,
                 reason: `Sınıfın alması gereken ders yükü (${totalHoursNeeded} saat) uygun boşluktan (${totalAvailable} saat) fazla.`
             });
         }
     });

     // Has Conflicts?
     const hasConflicts = Object.values(report).some(r => r.status === 'error');
     return { report, hasConflicts };
  };

  const analyzeConflicts = () => {
     if (unplacedCourses.length === 0) return showToast("Havuza ait analiz edilecek bekleyen kart yok.", "warning");
     const result = getConflictReport();
     setConflictReport(result);
  };
const handleRename = (type, oldName, newName) => {
    if (!newName || !newName.trim()) {
      setEditingItem(null);
      return;
    }
    const name = newName.trim().toUpperCase();
    if (name === oldName) {
      setEditingItem(null);
      return;
    }
    const typeKey = type === 'teacher' ? 'teachers' : type === 'class' ? 'classes' : type === 'room' ? 'rooms' : 'subjects';
    const list = type === 'teacher' ? teachers : type === 'class' ? classes : type === 'room' ? rooms : subjects;
    const setList = type === 'teacher' ? setTeachers : type === 'class' ? setClasses : type === 'room' ? setRooms : setSubjects;

    if (list.includes(name)) {
      showToast("Bu kayıt zaten var!", "error");
      return;
    }
    
    // 1. Update the main list
    setList(list.map(i => i === oldName ? name : i).sort((a,b) => a.localeCompare(b, 'tr')));
    setShortNames(prev => {
      if (!prev[oldName]) return prev;
      const updated = { ...prev, [name]: prev[oldName] };
      delete updated[oldName];
      return updated;
    });

    // Helper to update a cell's internal references
    const updateCellWithRenamedEntity = (cellVal) => {
      if (!cellVal || cellVal === '') return cellVal;
      const cData = parseCellData(cellVal);
      if (!cData) return cellVal;
      
      let modified = false;
      if (type === 'teacher') {
        if (cData.teachers && cData.teachers.includes(oldName)) {
          cData.teachers = cData.teachers.map(t => t === oldName ? name : t);
          modified = true;
        }
      } else if (type === 'class') {
        if (cData.classes && cData.classes.includes(oldName)) {
          cData.classes = cData.classes.map(c => c === oldName ? name : c);
          modified = true;
        }
      } else if (type === 'room') {
        if (cData.rooms && cData.rooms.includes(oldName)) {
          cData.rooms = cData.rooms.map(r => r === oldName ? name : r);
          modified = true;
        }
      } else if (type === 'subject') {
        if (cData.subject === oldName) {
          cData.subject = name;
          modified = true;
        }
      }
      
      if (modified) {
        return JSON.stringify({
          id: cData.id,
          teachers: cData.teachers,
          classes: cData.classes,
          rooms: cData.rooms,
          subject: cData.subject,
          span: cData.span || 1
        });
      }
      return cellVal;
    };

    // Helper to update a schedule structure
    const updateScheduleMap = (schedMap, targetType) => {
      const newSchedMap = {};
      Object.entries(schedMap).forEach(([key, dayList]) => {
        const newKey = (type === targetType && key === oldName) ? name : key;
        if (Array.isArray(dayList)) {
          newSchedMap[newKey] = dayList.map(pList => {
            if (Array.isArray(pList)) {
              return pList.map(cellVal => updateCellWithRenamedEntity(cellVal));
            }
            return pList;
          });
        } else {
          newSchedMap[newKey] = dayList;
        }
      });
      return newSchedMap;
    };

    // 2. Cascade changes to schedules
    setSchedules(prev => updateScheduleMap(prev, 'teacher'));
    setClassSchedules(prev => updateScheduleMap(prev, 'class'));
    setRoomSchedules(prev => updateScheduleMap(prev, 'room'));

    // 3. Cascade changes to unplaced courses (the pool)
    setUnplacedCourses(prevUnplaced => {
      return prevUnplaced.map(card => {
        let modified = false;
        let cTeachers = card.teachers || [];
        let cClasses = card.classes || [];
        let cRooms = card.rooms || [];
        let cSubject = card.subject || '';
        
        if (type === 'teacher' && cTeachers.includes(oldName)) {
          cTeachers = cTeachers.map(t => t === oldName ? name : t);
          modified = true;
        } else if (type === 'class' && cClasses.includes(oldName)) {
          cClasses = cClasses.map(c => c === oldName ? name : c);
          modified = true;
        } else if (type === 'room' && cRooms.includes(oldName)) {
          cRooms = cRooms.map(r => r === oldName ? name : r);
          modified = true;
        } else if (type === 'subject' && cSubject === oldName) {
          cSubject = name;
          modified = true;
        }
        
        if (modified) {
          return { ...card, teachers: cTeachers, classes: cClasses, rooms: cRooms, subject: cSubject };
        }
        return card;
      });
    });

    // 4. Cascade changes to locked cells
    setLockedCells(prevLocked => {
      const nextLocked = {};
      Object.entries(prevLocked).forEach(([key, val]) => {
        const parts = key.split('-');
        if (parts.length >= 3) {
          const entity = parts[0];
          const dIdx = parts[1];
          const pIdx = parts[2];
          
          if (entity === oldName) {
            const newKey = `${name}-${dIdx}-${pIdx}`;
            nextLocked[newKey] = val;
          } else {
            nextLocked[key] = val;
          }
        } else {
          nextLocked[key] = val;
        }
      });
      return nextLocked;
    });

    // 5. Cascade changes to class teachers
    if (type === 'class') {
      setClassTeachers(prev => {
        if (prev[oldName] !== undefined) {
          const next = { ...prev };
          next[name] = next[oldName];
          delete next[oldName];
          return next;
        }
        return prev;
      });
    } else if (type === 'teacher') {
      setClassTeachers(prev => {
        let changed = false;
        const next = { ...prev };
        Object.keys(next).forEach(cName => {
          if (next[cName] === oldName) {
            next[cName] = name;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }

    // 6. Cascade changes to constraints
    setConstraintModal(prev => {
      if (prev && prev.name === oldName && prev.type === type) return { ...prev, name };
      return prev;
    });
    setConstraints(prevConstraints => {
      const nextConstraints = JSON.parse(JSON.stringify(prevConstraints));
      const targetKey = type === 'teacher' ? 'teachers' : type === 'class' ? 'classes' : type === 'room' ? 'rooms' : 'subjects';
      if (nextConstraints[targetKey] && nextConstraints[targetKey][oldName] !== undefined) {
        nextConstraints[targetKey][name] = nextConstraints[targetKey][oldName];
        delete nextConstraints[targetKey][oldName];
      }
      return nextConstraints;
    });

    showToast("İsim ve tüm ilişkili ders kartları başarıyla güncellendi.");
    setEditingItem(null);
  };

  const handleDeleteItem = (type, name) => {
    setConfirmDialog({
       title: "Kayıt Silinecek",
       message: `"${name}" kaydını silmek istediğinize emin misiniz? Bu kayıtla ilgili tüm matris verileri ve ders kartları temizlenecek.`,
       onConfirm: () => {
          const typeKey = type === 'teacher' ? 'teachers' : type === 'class' ? 'classes' : type === 'room' ? 'rooms' : 'subjects';
          
          if (type === 'teacher') setTeachers(prev => prev.filter(t => t !== name));
          else if (type === 'class') setClasses(prev => prev.filter(c => c !== name));
          else if (type === 'room') setRooms(prev => prev.filter(r => r !== name));
          else if (type === 'subject') setSubjects(prev => prev.filter(s => s !== name));
          setShortNames(prev => {
            if (!prev[name]) return prev;
            const updated = { ...prev };
            delete updated[name];
            return updated;
          });

          // Helper to clean up cell value when an entity is deleted
          const cleanCellVal = (cellVal: any) => {
            if (!cellVal || cellVal === '') return '';
            const cData = parseCellData(cellVal);
            if (!cData) return '';

            if (type === 'subject' && cData.subject === name) return '';
            if (type === 'teacher') {
              const remainingTeachers = (cData.teachers || []).filter((t: string) => t !== name);
              if (remainingTeachers.length === 0) return '';
              cData.teachers = remainingTeachers;
            }
            if (type === 'class') {
              const remainingClasses = (cData.classes || []).filter((c: string) => c !== name);
              if (remainingClasses.length === 0) return '';
              cData.classes = remainingClasses;
            }
            if (type === 'room') {
              cData.rooms = (cData.rooms || []).filter((r: string) => r !== name);
            }

            return JSON.stringify({
              id: cData.id,
              teachers: cData.teachers,
              classes: cData.classes,
              rooms: cData.rooms,
              subject: cData.subject,
              span: cData.span || 1
            });
          };

          const cleanScheduleMap = (schedMap: any, targetType: string) => {
            const nextMap: any = {};
            Object.entries(schedMap || {}).forEach(([key, dayList]) => {
              if (type === targetType && key === name) return; // Delete this entity's entire schedule
              if (Array.isArray(dayList)) {
                nextMap[key] = dayList.map(pList => {
                  if (Array.isArray(pList)) {
                    return pList.map(cellVal => cleanCellVal(cellVal));
                  }
                  return pList;
                });
              } else {
                nextMap[key] = dayList;
              }
            });
            return nextMap;
          };

          setSchedules(prev => cleanScheduleMap(prev, 'teacher'));
          setClassSchedules(prev => cleanScheduleMap(prev, 'class'));
          setRoomSchedules(prev => cleanScheduleMap(prev, 'room'));

          // Clean up unplacedCourses
          setUnplacedCourses(prev => {
            return (prev || []).filter(course => {
              if (type === 'subject' && course.subject === name) return false;
              if (type === 'teacher') {
                course.teachers = (course.teachers || []).filter((t: string) => t !== name);
                if (course.teachers.length === 0) return false;
              }
              if (type === 'class') {
                course.classes = (course.classes || []).filter((c: string) => c !== name);
                if (course.classes.length === 0) return false;
              }
              if (type === 'room') {
                course.rooms = (course.rooms || []).filter((r: string) => r !== name);
              }
              return true;
            });
          });

          // Clean up constraints
          setConstraints(prev => {
            const next = { ...prev };
            if (next[typeKey]) {
              const copy = { ...next[typeKey] };
              delete copy[name];
              next[typeKey] = copy;
            }
            return next;
          });

          // Clean up class teachers
          setClassTeachers(prev => {
            let changed = false;
            const next = { ...prev };
            if (type === 'class' && next[name] !== undefined) {
              delete next[name];
              changed = true;
            } else if (type === 'teacher') {
              Object.keys(next).forEach(cName => {
                if (next[cName] === name) {
                  delete next[cName];
                  changed = true;
                }
              });
            }
            return changed ? next : prev;
          });

          // Clean up local duty storage if teacher
          if (type === 'teacher') {
            try {
              const rawExempt = localStorage.getItem('ataturk_exempt_teachers');
              if (rawExempt) {
                const arr = JSON.parse(rawExempt);
                if (Array.isArray(arr)) {
                  localStorage.setItem('ataturk_exempt_teachers', JSON.stringify(arr.filter(t => t !== name)));
                }
              }
              const rawAdmins = localStorage.getItem('ataturk_duty_admins');
              if (rawAdmins) {
                const arr = JSON.parse(rawAdmins);
                if (Array.isArray(arr)) {
                  localStorage.setItem('ataturk_duty_admins', JSON.stringify(arr.filter(a => a !== name)));
                }
              }
            } catch {
              // Ignore localstorage errors
            }
          }
          
          showToast(`${name} ve ilişkili tüm veriler başarıyla silindi.`);
       }
    });
  };

  const handleAddItem = (type) => {
    if (!newItemName.trim()) return;
    const name = newItemName.trim().toUpperCase();
    if (type === 'teacher') {
      if(teachers.includes(name)) return showToast("Zaten var!", "warning");
      setTeachers([...teachers, name].sort((a,b)=>a.localeCompare(b, 'tr')));
      setSchedules({...schedules, [name]: Array.from({length: 7}).map(() => Array(15).fill(''))});
    } else if (type === 'class') {
      if(classes.includes(name)) return showToast("Zaten var!", "warning");
      setClasses([...classes, name].sort((a,b)=>a.localeCompare(b, 'tr')));
      setClassSchedules({...classSchedules, [name]: Array.from({length: 7}).map(() => Array(15).fill(''))});
    } else if (type === 'room') {
      if(rooms.includes(name)) return showToast("Zaten var!", "warning");
      setRooms([...rooms, name].sort((a,b)=>a.localeCompare(b, 'tr')));
      setRoomSchedules({...roomSchedules, [name]: Array.from({length: 7}).map(() => Array(15).fill(''))});
    } else if (type === 'subject') {
      if(subjects.includes(name)) return showToast("Zaten var!", "warning");
      setSubjects([...subjects, name].sort((a,b)=>a.localeCompare(b, 'tr')));
    }
    setNewItemName(""); showToast("Eklendi.");
  };

  const handleAddItemsBulk = (type: 'teacher' | 'class' | 'room' | 'subject', rawNames: string[]) => {
    const uniqueNew = Array.from(new Set(rawNames.map((n) => n.trim().toLocaleUpperCase('tr-TR')).filter(Boolean)));
    if (uniqueNew.length === 0) return;

    if (type === 'teacher') {
      const toAdd = uniqueNew.filter((n) => !teachers.includes(n));
      if (toAdd.length === 0) return showToast('Girilen öğretmenler zaten listede.', 'warning');
      setTeachers((prev) => [...prev, ...toAdd].sort((a, b) => a.localeCompare(b, 'tr')));
      setSchedules((prev) => {
        const next = { ...prev };
        toAdd.forEach((n) => {
          next[n] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
        });
        return next;
      });
      showToast(`${toAdd.length} öğretmen eklendi.`);
    } else if (type === 'class') {
      const toAdd = uniqueNew.filter((n) => !classes.includes(n));
      if (toAdd.length === 0) return showToast('Girilen sınıflar zaten listede.', 'warning');
      setClasses((prev) => [...prev, ...toAdd].sort((a, b) => a.localeCompare(b, 'tr')));
      setClassSchedules((prev) => {
        const next = { ...prev };
        toAdd.forEach((n) => {
          next[n] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
        });
        return next;
      });
      showToast(`${toAdd.length} şube eklendi.`);
    } else if (type === 'room') {
      const toAdd = uniqueNew.filter((n) => !rooms.includes(n));
      if (toAdd.length === 0) return showToast('Girilen derslikler zaten listede.', 'warning');
      setRooms((prev) => [...prev, ...toAdd].sort((a, b) => a.localeCompare(b, 'tr')));
      setRoomSchedules((prev) => {
        const next = { ...prev };
        toAdd.forEach((n) => {
          next[n] = Array.from({ length: 7 }).map(() => Array(15).fill(''));
        });
        return next;
      });
      showToast(`${toAdd.length} derslik eklendi.`);
    } else if (type === 'subject') {
      const toAdd = uniqueNew.filter((n) => !subjects.includes(n));
      if (toAdd.length === 0) return showToast('Girilen dersler zaten listede.', 'warning');
      setSubjects((prev) => [...prev, ...toAdd].sort((a, b) => a.localeCompare(b, 'tr')));
      showToast(`${toAdd.length} ders eklendi.`);
    }
  };

  
  
  const renderRulesModal = () => {
      if (!showRulesModal) return null;
      
      const rules = schoolSettings.distributionRules || {
          preventSameDay: true,
          minGapActive: false,
          minGap: 1,
          maxGapActive: false,
          maxGap: 0,
          maxHoursActive: false,
          maxHours: 2,
      };

      const updateRule = (key, value) => {
          setSchoolSettings(prev => ({
              ...prev,
              distributionRules: {
                  ...(prev.distributionRules || rules),
                  [key]: value
              }
          }));
      };

      return (
        <div
          className="fixed inset-0 bg-[#141926]/55 z-[200] flex items-end md:items-center justify-center p-0 md:p-4 backdrop-blur-xs"
          onClick={() => setShowRulesModal(false)}
          role="dialog"
          aria-modal="true"
        >
           <motion.div 
               initial={{ y: 24, opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               transition={{ duration: 0.18 }}
               className="bg-white rounded-t-3xl md:rounded-2xl border border-[#E6E3DC] shadow-2xl max-w-xl w-full flex flex-col overflow-hidden text-[#141926] text-sm max-h-[92dvh] md:max-h-[85dvh] relative"
               onClick={(e) => e.stopPropagation()}
           >
               <div className="w-full flex justify-center pt-2.5 pb-1 md:hidden shrink-0 bg-white touch-none" onClick={() => setShowRulesModal(false)}>
                   <div className="w-10 h-1 bg-[#D5D0C5] rounded-full"></div>
               </div>
               <div className="bg-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2.5 border-b border-[#E6E3DC] shrink-0">
                 <div className="flex items-center gap-2.5 min-w-0">
                     <div className="w-9 h-9 rounded-xl bg-[#EDF0FA] border border-[#C7D0EE] text-[#26356B] flex items-center justify-center shrink-0">
                       <Settings2 className="w-4.5 h-4.5" />
                     </div>
                     <div className="min-w-0">
                       <h3 className="font-bold text-sm sm:text-base text-[#141926] truncate">Dağıtım Kuralları ve Şartlar</h3>
                       <p className="text-xs text-[#717889] hidden sm:block truncate">Aynı gün yerleşim ve ders aralığı sınırları</p>
                     </div>
                 </div>
                 <button
                   type="button"
                   onClick={() => setShowRulesModal(false)}
                   className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] hover:bg-[#F0EFEA] rounded-xl text-[#717889] hover:text-[#141926] transition-colors flex items-center justify-center cursor-pointer shrink-0"
                   aria-label="Kapat"
                 >
                   <X className="w-5 h-5" />
                 </button>
               </div>
               
               <div className="p-4 sm:p-5 bg-[#F7F6F2] flex flex-col gap-2.5 overflow-y-auto scroll-contain custom-scrollbar flex-1">
                   {/* preventSameDay */}
                   <label className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#E6E3DC] hover:border-[#C7D0EE] cursor-pointer min-h-[52px] transition-colors">
                       <input 
                           type="checkbox" 
                           checked={rules.preventSameDay}
                           onChange={(e) => updateRule('preventSameDay', e.target.checked)}
                           className="w-5 h-5 rounded border-[#D5D0C5] accent-[#26356B] cursor-pointer shrink-0" 
                       />
                       <span className="text-xs sm:text-sm font-semibold text-[#141926] leading-snug">Aynı ders farklı blokları aynı güne gelmesin</span>
                   </label>
                   
                   {/* minGap */}
                   <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white border border-[#E6E3DC] hover:border-[#C7D0EE] min-h-[56px] transition-colors">
                       <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                           <input 
                               type="checkbox" 
                               checked={rules.minGapActive}
                               onChange={(e) => updateRule('minGapActive', e.target.checked)}
                               className="w-5 h-5 rounded border-[#D5D0C5] accent-[#26356B] cursor-pointer shrink-0" 
                           />
                           <span className="text-xs sm:text-sm font-medium text-[#141926] leading-snug">Aynı güne gelen dersler arasına en az boşluk</span>
                       </label>
                       <input 
                           type="number" 
                           min="0"
                           value={rules.minGap}
                           onChange={(e) => updateRule('minGap', parseInt(e.target.value) || 0)}
                           disabled={!rules.minGapActive}
                           className="w-16 h-10 px-2 text-center font-mono tabular-nums font-bold text-sm border border-[#E6E3DC] rounded-xl bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] disabled:opacity-45 outline-none shrink-0"
                       />
                   </div>

                   {/* maxGap */}
                   <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white border border-[#E6E3DC] hover:border-[#C7D0EE] min-h-[56px] transition-colors">
                       <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                           <input 
                               type="checkbox" 
                               checked={rules.maxGapActive}
                               onChange={(e) => updateRule('maxGapActive', e.target.checked)}
                               className="w-5 h-5 rounded border-[#D5D0C5] accent-[#26356B] cursor-pointer shrink-0" 
                           />
                           <span className="text-xs sm:text-sm font-medium text-[#141926] leading-snug">Aynı güne gelen dersler arasına en fazla boşluk</span>
                       </label>
                       <input 
                           type="number" 
                           min="0"
                           value={rules.maxGap}
                           onChange={(e) => updateRule('maxGap', parseInt(e.target.value) || 0)}
                           disabled={!rules.maxGapActive}
                           className="w-16 h-10 px-2 text-center font-mono tabular-nums font-bold text-sm border border-[#E6E3DC] rounded-xl bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] disabled:opacity-45 outline-none shrink-0"
                       />
                   </div>

                   {/* maxHours */}
                   <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white border border-[#E6E3DC] hover:border-[#C7D0EE] min-h-[56px] transition-colors">
                       <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                           <input 
                               type="checkbox" 
                               checked={rules.maxHoursActive}
                               onChange={(e) => updateRule('maxHoursActive', e.target.checked)}
                               className="w-5 h-5 rounded border-[#D5D0C5] accent-[#26356B] cursor-pointer shrink-0" 
                           />
                           <span className="text-xs sm:text-sm font-medium text-[#141926] leading-snug">Aynı güne gelen toplam ders saati sınırı</span>
                       </label>
                       <input 
                           type="number" 
                           min="1"
                           value={rules.maxHours}
                           onChange={(e) => updateRule('maxHours', parseInt(e.target.value) || 1)}
                           disabled={!rules.maxHoursActive}
                           className="w-16 h-10 px-2 text-center font-mono tabular-nums font-bold text-sm border border-[#E6E3DC] rounded-xl bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] disabled:opacity-45 outline-none shrink-0"
                       />
                   </div>
               </div>

               <div className="bg-white border-t border-[#E6E3DC] px-4 sm:px-5 py-3.5 pb-safe sm:pb-3.5 flex justify-end gap-2 items-center shrink-0">
                   <button
                     type="button"
                     onClick={() => setShowRulesModal(false)}
                     className="btn-tactile w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-6 py-2 bg-[#26356B] hover:bg-[#1B2652] text-white rounded-xl font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
                   >
                       Kaydet ve Kapat
                   </button>
               </div>
           </motion.div>
        </div>
      );
  };

  const renderConflictModal = () => {
      if (!conflictReport) return null;
      const { report, hasConflicts } = conflictReport;
      
      const tests = [
          report.kartTest,
          report.tanimliDersTest,
          report.sinifOgretmenTest,
          report.ogretmenYeterlilikTest,
          report.derslikTest
      ];

      return (
        <div
          className="fixed inset-0 bg-[#141926]/55 z-[200] flex items-end md:items-center justify-center p-0 md:p-4 backdrop-blur-xs"
          onClick={() => setConflictReport(null)}
          role="dialog"
          aria-modal="true"
        >
           <motion.div 
               initial={{ y: 24, opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               transition={{ duration: 0.18 }}
               className="bg-white rounded-t-3xl md:rounded-2xl border border-[#E6E3DC] shadow-2xl max-w-4xl w-full flex flex-col h-[92dvh] md:h-[82dvh] overflow-hidden relative"
               onClick={(e) => e.stopPropagation()}
           >
               {/* Drag Handle for Mobile */}
               <div className="w-full flex justify-center pt-2.5 pb-1 md:hidden shrink-0 bg-white touch-none" onClick={() => setConflictReport(null)}>
                   <div className="w-10 h-1 bg-[#D5D0C5] rounded-full"></div>
               </div>
               {/* Clean Institutional Header */}
               <div className="bg-white text-[#141926] px-4 sm:px-5 py-3 sm:py-4 flex items-center justify-between gap-2.5 border-b border-[#E6E3DC] shrink-0">
                 <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                     <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${hasConflicts ? 'bg-[#FEF7EC] border-[#E7C697] text-[#B45309]' : 'bg-[#EDF6F0] border-[#CAE4D4] text-[#15694B]'}`}>
                       {hasConflicts ? <AlertTriangle className="w-4.5 h-4.5" /> : <CheckCircle2 className="w-4.5 h-4.5" />}
                     </div>
                     <div className="min-w-0">
                       <h3 className="font-bold text-sm sm:text-base text-[#141926] truncate">Program Dağıtım Ön Kontrolü</h3>
                       <p className="text-xs text-[#717889] truncate">
                         {hasConflicts ? 'Dağıtım öncesi incelenmesi gereken çakışmalar tespit edildi' : 'Tüm ön kontroller başarılı · Dağıtıma hazır'}
                       </p>
                     </div>
                 </div>
                 <button
                   type="button"
                   onClick={() => setConflictReport(null)}
                   className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] hover:bg-[#F0EFEA] rounded-xl text-[#717889] hover:text-[#141926] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                   aria-label="Kapat"
                 >
                   <X className="w-5 h-5" />
                 </button>
               </div>
               
               {/* Content area */}
               <div className="flex-1 flex flex-col overflow-hidden bg-[#F7F6F2] text-[#141926] text-sm">
                   <div className="flex-1 overflow-y-auto scroll-contain p-3.5 sm:p-5 space-y-2.5 custom-scrollbar">
                       {tests.map((test, i) => (
                           <div key={i} className="bg-white rounded-xl border border-[#E6E3DC] overflow-hidden">
                               <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                                   <div className="flex items-center gap-2.5 min-w-0">
                                       {test.status === 'ok' ? (
                                           <CheckCircle2 className="w-4 h-4 text-[#15694B] shrink-0" />
                                       ) : (
                                           <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
                                       )}
                                       <span className="font-bold text-xs sm:text-sm text-[#141926] truncate">{test.title}</span>
                                   </div>
                                   <span className={`text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${test.status === 'ok' ? 'text-[#15694B]' : 'text-[#B45309]'}`}>
                                       {test.status === 'ok' ? 'Sorun yok' : `${test.errors.length} uyarı`}
                                   </span>
                               </div>
                               
                               {test.errors.length > 0 && (
                                   <div className="border-t border-[#ECE9E2] divide-y divide-[#F0EFEA] bg-[#FCFBF9]">
                                       {test.errors.map((err, j) => (
                                           <div key={j} className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs">
                                               <span className="font-semibold text-[#141926]">{err.label}</span>
                                               <span className="text-[#5A6275] sm:text-right">{err.reason}</span>
                                           </div>
                                       ))}
                                   </div>
                               )}
                           </div>
                       ))}

                       {rooms.length > 0 && (
                         <div className="bg-white rounded-xl border border-[#E6E3DC] p-3.5 space-y-1.5 text-xs text-[#4B5263]">
                           <div className="font-bold text-[#141926]">Taranan Derslikler ({rooms.length})</div>
                           <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-[#5A6275]">
                             {rooms.map(r => (
                               <span key={r} className="inline-flex items-center gap-1">
                                 <Check className="w-3 h-3 text-[#15694B]" />
                                 {r}
                               </span>
                             ))}
                           </div>
                         </div>
                       )}
                   </div>
               </div>

               {/* Footer */}
               <div className="bg-white border-t border-[#E6E3DC] px-4 sm:px-5 py-3.5 pb-safe sm:pb-3.5 flex items-center justify-end gap-2.5 shrink-0">
                   <button
                     type="button"
                     onClick={() => setConflictReport(null)}
                     className="min-h-[44px] sm:min-h-[40px] px-4 py-2 bg-white border border-[#E6E3DC] hover:bg-[#F7F6F2] text-[#4B5263] rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                   >
                       Kapat
                   </button>
                   {!hasConflicts && (
                       <button
                         type="button"
                         onClick={() => { setConflictReport(null); autoDistributePro(); }}
                         className="btn-tactile min-h-[44px] sm:min-h-[40px] flex-1 sm:flex-initial px-5 py-2 bg-[#26356B] hover:bg-[#1B2652] text-white rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                       >
                           <Play className="w-4 h-4 shrink-0" /> Dağıtıma Başla
                       </button>
                   )}
               </div>
           </motion.div>
        </div>
      );
  };
const handleModalCreatePoolCard = () => {
    if (modalPoolForm.teachers.length === 0 || modalPoolForm.classes.length === 0 || !modalPoolForm.subject || !modalPoolForm.format) {
        return showToast("Eksik alan var. Öğretmen, Sınıf ve Ders zorunludur.", "warning");
    }
    const parts = modalPoolForm.format.split('+').map(s => parseInt(s.trim())).filter(n => !isNaN(n) && n > 0);
    if (parts.length === 0) return showToast("Geçersiz saat formatı. Örnek: 2+1, 3", "error");
    
    let currentUnplaced = unplacedCourses;
    if (modalPoolForm.editingId) {
        currentUnplaced = currentUnplaced.filter(c => c.id !== modalPoolForm.editingId);
    }

    const newCards = parts.map(h => ({ 
        id: generateId(), 
        teachers: modalPoolForm.teachers, 
        classes: modalPoolForm.classes, 
        rooms: modalPoolForm.rooms, 
        subject: modalPoolForm.subject, 
        hours: h,
        failCount: 0 
    }));
    
    setUnplacedCourses([...currentUnplaced, ...newCards]);
    setModalPoolForm(prev => ({ ...prev, subject: '', format: '2', editingId: null, editingBlock: null }));
    showToast(modalPoolForm.editingId ? "Kart güncellendi!" : "Kartlar havuza eklendi!");
  };

  const toggleMultiSelectModal = (t, value) => {
      setModalPoolForm(prev => {
          const currentList = prev[t] || [];
          if (currentList.includes(value)) {
              return { ...prev, [t]: currentList.filter(item => item !== value) };
          } else {
              return { ...prev, [t]: [...currentList, value] };
          }
      });
  };

  const editModalPoolCard = (card) => {
     setModalPoolForm({ editingBlock: card._editingBlock || null, 
         teachers: card.teachers || [], 
         classes: card.classes || [], 
         rooms: card.rooms || [], 
         subject: card.subject || '', 
         format: String(card.hours), 
         editingId: card.id 
     });
  };

  const renderSettingMenuMobileModal = () => {
    if (!settingMenuMobileOpen) return null;

    const options = [
      { id: 'info', label: 'Okul Bilgileri', icon: Info },
      { id: 'time', label: 'Gün & Saat Ayarları', icon: Clock },
      { id: 'teachers', label: 'Öğretmenler', icon: Presentation },
      { id: 'classes', label: 'Sınıflar', icon: Users },
      { id: 'rooms', label: 'Derslikler', icon: MapPin },
      { id: 'subjects', label: 'Dersler', icon: Book }
    ];

    return (
      <div 
        className="md:hidden fixed inset-0 z-[200] flex items-end justify-center bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200"
        onClick={() => setSettingMenuMobileOpen(false)}
      >
        <div className="absolute inset-0" />
        <div 
          className="bg-white w-full rounded-t-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in slide-in-from-bottom-6 duration-200 relative z-10 border-t border-slate-100"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drag handle */}
          <div className="w-12 h-1 bg-slate-300 rounded-full mx-auto mt-3 mb-1 shrink-0" />
          
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div>
              <h3 className="font-extrabold text-slate-800 text-sm">Ayarlar Menüsü</h3>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">Düzenlemek istediğiniz bölümü seçin.</p>
            </div>
            <button 
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSettingMenuMobileOpen(false);
              }} 
              className="p-2 text-slate-400 hover:text-slate-600 active:bg-slate-200 rounded-xl transition-colors bg-slate-100"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="overflow-y-auto p-2.5 custom-scrollbar flex-1 touch-manipulation">
            {options.map(opt => {
              const isSelected = settingTab === opt.id;
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`w-full min-h-[52px] flex items-center justify-between p-3.5 rounded-2xl transition-all text-left mb-1.5 active:scale-[0.98] touch-manipulation select-none cursor-pointer ${isSelected ? 'bg-blue-50/80 border-blue-200 border shadow-xs' : 'hover:bg-slate-50 active:bg-slate-100 border border-transparent'}`}
                  onClick={(e) => {
                     e.stopPropagation();
                     setSettingTab(opt.id);
                     setSettingMenuMobileOpen(false);
                  }}
                >
                   <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <span className={`text-sm font-bold block leading-tight ${isSelected ? 'text-blue-700 font-extrabold' : 'text-slate-800'}`}>{opt.label}</span>
                        <span className="text-[10px] text-slate-400 font-medium">Ayarları görüntüle ve düzenle</span>
                      </div>
                   </div>
                   {isSelected && (
                     <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                       <Check className="w-4 h-4" />
                     </div>
                   )}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderTeacherSelectModal = () => {
    if (!teacherSelectModal) return null;
    
    return (
      <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-[#141926]/50 backdrop-blur-xs p-0 sm:p-4">
        <div className="absolute inset-0" onClick={() => setTeacherSelectModal(null)} />
        <div className="mobile-sheet-enter bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E6E3DC] overflow-hidden flex flex-col max-h-[85dvh] sm:max-h-[75dvh] relative z-10 pb-safe sm:pb-0">
          <div className="w-full flex justify-center pt-2.5 pb-1 sm:hidden shrink-0 touch-none bg-white" onClick={() => setTeacherSelectModal(null)}>
            <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
          </div>
          <div className="px-4 py-3.5 border-b border-[#E6E3DC] flex items-center justify-between gap-2 shrink-0 bg-white">
            <div className="min-w-0">
              <h3 className="font-bold text-[#141926] text-sm truncate">Sınıf Öğretmeni Seçimi</h3>
              <p className="text-xs text-[#717889] font-medium mt-0.5 truncate"><span className="text-[#26356B] font-bold">{teacherSelectModal}</span> sınıfı için rehber öğretmen seçin.</p>
            </div>
            <button
              type="button"
              onClick={() => setTeacherSelectModal(null)}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] text-[#717889] hover:text-[#141926] hover:bg-[#F0EFEA] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="overflow-y-auto scroll-contain p-2.5 sm:p-3 custom-scrollbar flex-1">
            <button
              type="button"
              className={`w-full min-h-[52px] flex items-center justify-between p-3 rounded-xl transition-colors text-left mb-1.5 cursor-pointer ${!classTeachers[teacherSelectModal] ? 'bg-[#EDF0FA] border-[#C7D0EE] border' : 'hover:bg-[#F7F6F2] border border-transparent'}`}
              onClick={() => {
                 const next = {...classTeachers};
                 delete next[teacherSelectModal];
                 setClassTeachers(next);
                 setTeacherSelectModal(null);
              }}
            >
               <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${!classTeachers[teacherSelectModal] ? 'bg-[#26356B] text-white' : 'bg-[#F0EFEA] text-[#717889]'}`}>
                    <Ban className="w-4 h-4" />
                  </div>
                  <span className={`text-sm font-bold truncate ${!classTeachers[teacherSelectModal] ? 'text-[#26356B]' : 'text-[#4B5263]'}`}>Atama Yapılmadı</span>
               </div>
               {!classTeachers[teacherSelectModal] && <Check className="w-4 h-4 text-[#26356B] shrink-0" />}
            </button>

            {teachers.map(t => {
              const isSelected = classTeachers[teacherSelectModal] === t;
              return (
                <button
                  key={t}
                  type="button"
                  className={`w-full min-h-[52px] flex items-center justify-between p-3 rounded-xl transition-colors text-left mb-1.5 cursor-pointer ${isSelected ? 'bg-[#EDF0FA] border-[#C7D0EE] border' : 'hover:bg-[#F7F6F2] border border-[#ECE9E2]/70'}`}
                  onClick={() => {
                     setClassTeachers({...classTeachers, [teacherSelectModal]: t});
                     setTeacherSelectModal(null);
                  }}
                >
                   <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isSelected ? 'bg-[#26356B] text-white' : 'bg-[#EDF0FA] text-[#26356B]'}`}>
                        <Users className="w-4 h-4" />
                      </div>
                      <span className={`text-sm font-bold truncate ${isSelected ? 'text-[#26356B]' : 'text-[#141926]'}`}>{t}</span>
                   </div>
                   {isSelected && <Check className="w-4 h-4 text-[#26356B] shrink-0" />}
                </button>
              )
            })}
            {teachers.length === 0 && (
               <div className="p-6 text-center text-[#717889] text-sm font-medium">
                 Henüz sisteme eklenmiş bir öğretmen bulunmuyor. Öğretmenler sekmesinden ekleyebilirsiniz.
               </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderConstraintModal = () => {
    if (!constraintModal) return null;
    return (
      <EntityScheduleModal
        modal={constraintModal}
        onClose={() => setConstraintModal(null)}
        onSwitchEntity={(nextName) => {
          const t = constraintModal.type === 'subjects' ? 'subject' : constraintModal.type;
          setConstraintTargets([]);
          setShowConstraintTargets(false);
          setConstraintModal({ type: constraintModal.type, name: nextName });
          setModalPoolForm({
            editingBlock: null,
            teachers: t === 'teacher' ? [nextName] : [],
            classes: t === 'class' ? [nextName] : [],
            rooms: t === 'room' ? [nextName] : [],
            subject: t === 'subject' ? nextName : '',
            format: '2',
            editingId: null,
          });
        }}
        onRename={handleRename}
        schoolSettings={schoolSettings}
        teachers={teachers}
        classes={classes}
        rooms={rooms}
        subjects={subjects}
        schedules={schedules}
        classSchedules={classSchedules}
        roomSchedules={roomSchedules}
        constraints={constraints}
        lockedCells={lockedCells}
        unplacedCourses={unplacedCourses}
        parseCellData={parseCellData}
        getColorForSubject={getColorForSubject}
        calculateSafeTotalWorkload={calculateSafeTotalWorkload}
        checkCellConflict={checkCellConflict}
        evaluateDropTarget={evaluateDropTarget}
        onDropToTimetable={handleDropToTimetable}
        onDropToPool={handleDropToPool}
        onToggleLock={toggleLock}
        onEjectCell={(tKey, eName, dIdx, pIdx) => {
          pushManualHistory('Dersi havuza alma');
          ejectCellIfOccupied(tKey, eName, dIdx, pIdx);
        }}
        onOpenSwapSimulator={(cardA, slotA) => {
          const modalEntityType =
            constraintModal?.type === 'classes' || constraintModal?.type === 'class'
              ? 'class'
              : constraintModal?.type === 'rooms' || constraintModal?.type === 'room'
                ? 'room'
                : 'teacher';
          setSwapSimulationModal({
            isOpen: true,
            cardA,
            slotA,
            cardB: null,
            slotB: null as any,
            entityType: modalEntityType,
          });
        }}
        onToggleSpecificConstraint={(tKey, targets, absDIdx, pIdx, forceClosedState) => {
          const key = `${absDIdx}-${pIdx}`;
          setConstraints((prev) => {
            const newConst = JSON.parse(JSON.stringify(prev));
            targets.forEach((t) => {
              if (!newConst[tKey][t]) newConst[tKey][t] = [];
              const list = newConst[tKey][t];
              if (forceClosedState && !list.includes(key)) {
                list.push(key);
              } else if (!forceClosedState && list.includes(key)) {
                newConst[tKey][t] = list.filter((k: string) => k !== key);
              }
            });
            return newConst;
          });
          if (forceClosedState) {
            targets.forEach((t) => ejectCellIfOccupied(tKey, t, absDIdx, pIdx));
          }
        }}
        onToggleDayConstraints={(tKey, targets, absDIdx, periods, targetState) => {
          setConstraints((prev) => {
            const newConst = JSON.parse(JSON.stringify(prev));
            targets.forEach((t) => {
              if (!newConst[tKey][t]) newConst[tKey][t] = [];
              for (let p = 0; p < periods; p++) {
                const key = `${absDIdx}-${p}`;
                if (targetState && !newConst[tKey][t].includes(key)) newConst[tKey][t].push(key);
                else if (!targetState) newConst[tKey][t] = newConst[tKey][t].filter((k: string) => k !== key);
              }
            });
            return newConst;
          });
          if (targetState) {
            targets.forEach((t) => {
              for (let p = 0; p < periods; p++) ejectCellIfOccupied(tKey, t, absDIdx, p);
            });
          }
        }}
        onTogglePeriodConstraints={(tKey, targets, activeDaysList, pIdx, targetState) => {
          setConstraints((prev) => {
            const newConst = JSON.parse(JSON.stringify(prev));
            targets.forEach((t) => {
              if (!newConst[tKey][t]) newConst[tKey][t] = [];
              activeDaysList.forEach((d: any) => {
                if (pIdx < d.periods) {
                  const key = `${d.id - 1}-${pIdx}`;
                  if (targetState && !newConst[tKey][t].includes(key)) newConst[tKey][t].push(key);
                  else if (!targetState) newConst[tKey][t] = newConst[tKey][t].filter((k: string) => k !== key);
                }
              });
            });
            return newConst;
          });
          if (targetState) {
            targets.forEach((t) => {
              activeDaysList.forEach((d: any) => {
                if (pIdx < d.periods) ejectCellIfOccupied(tKey, t, d.id - 1, pIdx);
              });
            });
          }
        }}
        constraintTargets={constraintTargets}
        setConstraintTargets={setConstraintTargets}
        modalPoolForm={modalPoolForm}
        setModalPoolForm={setModalPoolForm}
        toggleMultiSelectModal={toggleMultiSelectModal}
        handleModalCreatePoolCard={handleModalCreatePoolCard}
        editModalPoolCard={editModalPoolCard}
        handleDeletePoolCard={handleDeletePoolCard}
        canUndo={manualHistory.length > 0}
        lastUndoLabel={manualHistory.length > 0 ? manualHistory[manualHistory.length - 1].label : null}
        onUndo={undoLastManualChange}
        showToast={showToast}
      />
    );
  };

  const renderSettings = () => {
    const list = settingTab === 'teachers' ? teachers : settingTab === 'classes' ? classes : settingTab === 'rooms' ? rooms : subjects;
    const title = settingTab === 'teachers' ? 'Öğretmen' : settingTab === 'classes' ? 'Sınıf' : settingTab === 'rooms' ? 'Derslik' : 'Ders';

    return (
      <div className="h-full bg-white rounded-none sm:rounded-xl border-0 sm:border border-slate-200/90 flex flex-col md:flex-row overflow-hidden relative">
        
        {/* Desktop Settings Navigation */}
        <div className="hidden md:flex w-60 bg-slate-50/70 border-r border-slate-200/80 flex-col p-3 gap-1 shrink-0">
           <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
             Ayar Bölümleri
           </div>
           {[
             { id: 'info', label: 'Okul Bilgileri', icon: Info },
             { id: 'time', label: 'Gün & Saat Ayarları', icon: Clock },
             { id: 'teachers', label: 'Öğretmenler', icon: Presentation },
             { id: 'classes', label: 'Sınıflar', icon: Users },
             { id: 'rooms', label: 'Derslikler', icon: MapPin },
             { id: 'subjects', label: 'Dersler', icon: Book },
           ].map((item) => {
             const Icon = item.icon;
             const active = settingTab === item.id;
             return (
               <button
                 key={item.id}
                 type="button"
                 onClick={() => setSettingTab(item.id as any)}
                 className={`h-9 px-3 rounded-lg flex items-center gap-2.5 font-semibold text-xs transition-colors shrink-0 cursor-pointer ${
                   active
                     ? 'bg-indigo-50 text-indigo-800 font-bold'
                     : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                 }`}
               >
                 <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-700' : 'text-slate-400'}`} />
                 <span>{item.label}</span>
               </button>
             );
           })}
        </div>

        {/* Mobile Dropdown Trigger */}
        <div className="md:hidden w-full bg-slate-50/80 border-b border-slate-200 p-2.5 shrink-0">
           <button
             id="mobile-settings-menu-trigger"
             type="button"
             onClick={(e) => {
               e.preventDefault();
               e.stopPropagation();
               setSettingMenuMobileOpen(prev => !prev);
             }}
             className="w-full min-h-[50px] bg-white hover:bg-slate-50 border border-slate-200 hover:border-indigo-300 px-3.5 py-2 rounded-xl flex items-center justify-between transition-colors touch-manipulation select-none cursor-pointer group"
             aria-label="Ayarlar Menüsünü Değiştir"
             aria-haspopup="dialog"
             aria-expanded={settingMenuMobileOpen}
             title="Ayarlar menüsü bölümlerini açmak için dokunun"
           >
             <div className="flex items-center gap-3 text-slate-800 font-semibold text-sm min-w-0">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200/80 flex items-center justify-center shrink-0 text-indigo-700">
                  {settingTab === 'info' && <Info className="w-4 h-4" />}
                  {settingTab === 'time' && <Clock className="w-4 h-4" />}
                  {settingTab === 'teachers' && <Presentation className="w-4 h-4" />}
                  {settingTab === 'classes' && <Users className="w-4 h-4" />}
                  {settingTab === 'rooms' && <MapPin className="w-4 h-4" />}
                  {settingTab === 'subjects' && <Book className="w-4 h-4" />}
                </div>
                <div className="flex flex-col text-left min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold leading-none">Ayar Bölümü</span>
                  <span className="text-sm font-bold text-slate-900 mt-0.5 leading-tight truncate">
                    {settingTab === 'info' && 'Okul Bilgileri'}
                    {settingTab === 'time' && 'Gün & Saat Ayarları'}
                    {settingTab === 'teachers' && 'Öğretmenler'}
                    {settingTab === 'classes' && 'Sınıflar'}
                    {settingTab === 'rooms' && 'Derslikler'}
                    {settingTab === 'subjects' && 'Dersler'}
                  </span>
                </div>
             </div>
             <div className="flex items-center gap-1.5 text-slate-400 shrink-0">
                <span className="text-xs font-semibold text-indigo-700">Değiştir</span>
                <ChevronDown className={`w-4 h-4 text-indigo-600 transition-transform duration-150 ${settingMenuMobileOpen ? 'rotate-180' : ''}`} />
             </div>
           </button>
        </div>

        <div className="flex-1 p-4 md:p-6 overflow-auto bg-white custom-scrollbar">
           {settingTab === 'info' ? (
              <div className="max-w-2xl flex flex-col gap-6">
                 <div className="border-b border-slate-200/80 pb-3">
                   <h2 className="text-base sm:text-lg font-bold text-slate-900">Okul Bilgileri ve Yönetim</h2>
                   <p className="text-xs text-slate-500 mt-0.5">Çıktı, çarşaf liste ve resmi raporlarda kullanılacak kurum kimliği</p>
                 </div>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                       <label className="text-xs font-semibold text-slate-600">Okul Adı</label>
                       <input 
                         type="text" 
                         className="border border-slate-200 hover:border-slate-300 bg-white px-3 py-2.5 rounded-lg focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-sm font-medium text-slate-900 transition-colors" 
                         placeholder="Örn: Atatürk Anadolu Lisesi"
                         value={schoolInfo.name} 
                         onChange={e => setSchoolInfo({...schoolInfo, name: e.target.value})} 
                       />
                    </div>
                    <div className="flex flex-col gap-1.5">
                       <label className="text-xs font-semibold text-slate-600">Eğitim Öğretim Yılı</label>
                       <input 
                         type="text" 
                         className="border border-slate-200 hover:border-slate-300 bg-white px-3 py-2.5 rounded-lg focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-sm font-medium text-slate-900 transition-colors font-mono tabular-nums" 
                         placeholder="2025-2026"
                         value={schoolInfo.year} 
                         onChange={e => setSchoolInfo({...schoolInfo, year: e.target.value})} 
                       />
                    </div>
                    <div className="flex flex-col gap-1.5">
                       <label className="text-xs font-semibold text-slate-600">Okul Müdürü</label>
                       <input 
                         type="text" 
                         className="border border-slate-200 hover:border-slate-300 bg-white px-3 py-2.5 rounded-lg focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-sm font-medium text-slate-900 uppercase transition-colors" 
                         placeholder="MÜDÜR ADI SOYADI"
                         value={schoolInfo.principal} 
                         onChange={e => setSchoolInfo({...schoolInfo, principal: e.target.value})} 
                       />
                    </div>
                    <div className="flex flex-col gap-1.5">
                       <label className="text-xs font-semibold text-slate-600">Müdür Yardımcısı</label>
                       <input 
                         type="text" 
                         className="border border-slate-200 hover:border-slate-300 bg-white px-3 py-2.5 rounded-lg focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-sm font-medium text-slate-900 uppercase transition-colors" 
                         placeholder="MÜDÜR YARDIMCISI ADI SOYADI"
                         value={schoolInfo.vicePrincipal} 
                         onChange={e => setSchoolInfo({...schoolInfo, vicePrincipal: e.target.value})} 
                       />
                    </div>
                 </div>

                 {/* Okul Logosu Yükleme ve Yönetim Kartı */}
                 <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5">
                   <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-2 shrink-0 overflow-hidden">
                     <img
                       src={resolveSchoolLogoUrl(schoolInfo.logo)}
                       alt="Okul Logosu"
                       className="w-full h-full object-contain"
                     />
                   </div>
                   <div className="flex-1 min-w-0 flex flex-col gap-2">
                     <div>
                       <h3 className="text-sm font-bold text-slate-900">Okul Logosu (Tüm Yazdırılan Belgeler İçin)</h3>
                       <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                         {schoolInfo.logo
                           ? 'Özel okul logonuz aktif. Nöbet çizelgeleri, günlük vekalet raporları, ders programı çıktıları ve PDF/PNG belgelerinde otomatik kullanılır.'
                           : 'Varsayılan okul logosu kullanılıyor. İsterseniz kendi okul logonuzu (PNG, JPG, WebP, SVG) yükleyebilirsiniz.'}
                       </p>
                     </div>
                     <div className="flex flex-wrap items-center gap-2 pt-1">
                       <label className="inline-flex items-center justify-center gap-2 px-3.5 h-9 rounded-lg bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold cursor-pointer transition-colors btn-tactile touch-manipulation">
                         <Upload className="w-3.5 h-3.5 shrink-0" />
                         <span>{schoolInfo.logo ? 'Logoyu Değiştir' : 'Logo Yükle'}</span>
                         <input
                           type="file"
                           accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*"
                           className="sr-only"
                           onChange={async (e) => {
                             const inputEl = e.currentTarget;
                             const file = inputEl.files?.[0];
                             if (!file) return;
                             try {
                               const processedDataUrl = await processUploadedLogoFile(file);
                               setSchoolInfo((prev) => ({ ...prev, logo: processedDataUrl }));
                               showToast('Okul logosu başarıyla güncellendi ve tüm belgelere bağlandı.', 'success');
                             } catch (err: any) {
                               showToast(err?.message || 'Logo yüklenemedi.', 'error');
                             } finally {
                               inputEl.value = '';
                             }
                           }}
                         />
                       </label>
                       {schoolInfo.logo && (
                         <button
                           type="button"
                           onClick={() => {
                             setSchoolInfo((prev) => ({ ...prev, logo: '' }));
                             showToast('Varsayılan okul logosuna geri dönüldü.', 'info');
                           }}
                           className="inline-flex items-center justify-center gap-1.5 px-3 h-9 rounded-lg bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 text-xs font-semibold transition-colors cursor-pointer touch-manipulation"
                         >
                           <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                           <span>Varsayılana Dön</span>
                         </button>
                       )}
                     </div>
                   </div>
                 </div>
              </div>
           ) : settingTab === 'time' ? (
             <div className="max-w-4xl flex flex-col lg:flex-row gap-6 lg:gap-8">
                <div className="flex-1">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-4 border-b border-slate-200/80 pb-2.5">Okul Çalışma Günleri</h2>
                  <div className="space-y-2.5">
                     {schoolSettings.weekDays.map((day, idx) => (
                       <div key={day.id} className="flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 p-3 sm:px-4 rounded-xl border border-slate-200/90">
                         <label className="flex items-center gap-2.5 w-32 font-semibold text-slate-800 cursor-pointer text-sm">
                            <input type="checkbox" className="w-4 h-4 accent-indigo-600 rounded" checked={day.active} onChange={(e) => { const newDays = [...schoolSettings.weekDays]; newDays[idx].active = e.target.checked; setSchoolSettings({...schoolSettings, weekDays: newDays}); }} />
                            {day.name}
                         </label>
                         <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500 font-medium">Ders Sayısı:</span>
                            <input type="number" min="0" max="15" className="border border-slate-200 focus:border-indigo-500 outline-none rounded-lg px-2 py-1 w-20 text-center font-mono font-bold text-indigo-700 bg-white tabular-nums" value={day.periods} disabled={!day.active} onChange={(e) => { const newDays = [...schoolSettings.weekDays]; newDays[idx].periods = parseInt(e.target.value) || 0; setSchoolSettings({...schoolSettings, weekDays: newDays}); }}/>
                         </div>
                       </div>
                     ))}
                  </div>
                </div>
                <div className="flex-1">
                  <h2 className="text-xl font-bold text-slate-800 mb-4 border-b pb-2">Ders Saatleri (Zil)</h2>
                  <div className="space-y-2 max-h-[500px] overflow-y-auto custom-scrollbar">
                     {schoolSettings.lessonTimes.map((lt, idx) => (
                       <div key={idx} className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 shadow-sm">
                         <span className="font-bold text-slate-500 text-sm w-16">{idx+1}. Ders</span>
                         <div className="flex items-center gap-2">
                             <input type="time" className="border border-slate-300 rounded-lg px-2 py-1 text-sm font-bold text-slate-700 focus:border-blue-500 bg-white" value={lt.start} onChange={(e) => { const newTimes = [...schoolSettings.lessonTimes]; newTimes[idx].start = e.target.value; setSchoolSettings({...schoolSettings, lessonTimes: newTimes}); }}/>
                             <span className="text-slate-400 font-bold">-</span>
                             <input type="time" className="border border-slate-300 rounded-lg px-2 py-1 text-sm font-bold text-slate-700 focus:border-blue-500 bg-white" value={lt.end} onChange={(e) => { const newTimes = [...schoolSettings.lessonTimes]; newTimes[idx].end = e.target.value; setSchoolSettings({...schoolSettings, lessonTimes: newTimes}); }}/>
                         </div>
                       </div>
                     ))}
                  </div>
                </div>
              </div>
           ) : (
              <div className="max-w-4xl flex flex-col h-full">
                <h2 className="text-xl font-bold text-slate-800 mb-4 border-b pb-2">{title} Yönetimi ve Kısıtlamalar</h2>
                <div className="flex gap-2 mb-3 sm:mb-4">
                  <input 
                    type="text" 
                    className="flex-1 border border-slate-300 p-2.5 rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none uppercase font-semibold text-sm transition-all shadow-2xs" 
                    placeholder={`Yeni ${title} Adı...`} 
                    value={newItemName} 
                    onChange={e=>setNewItemName(e.target.value)} 
                    onKeyDown={e => e.key === 'Enter' && handleAddItem(getSingleType(settingTab))} 
                  />
                  <button 
                    type="button"
                    onClick={() => handleAddItem(getSingleType(settingTab))} 
                    className="bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white px-4 sm:px-6 rounded-xl font-bold text-sm flex items-center gap-1.5 shrink-0 shadow-xs active:scale-[0.98] transition-all touch-manipulation cursor-pointer"
                  >
                    <Plus className="w-5 h-5"/> 
                    <span>Ekle</span>
                  </button>
                </div>

                <div className="bg-slate-50/90 rounded-2xl border border-slate-200/90 shadow-inner flex-1 overflow-y-auto overscroll-y-contain touch-pan-y p-2 sm:p-3 custom-scrollbar">
                   {list.length === 0 ? (
                     <div className="flex flex-col items-center justify-center py-12 px-4 text-center my-auto">
                       <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mb-3 shadow-2xs">
                         {settingTab === 'teachers' && <Presentation className="w-7 h-7 text-blue-500" />}
                         {settingTab === 'classes' && <Users className="w-7 h-7 text-indigo-500" />}
                         {settingTab === 'rooms' && <MapPin className="w-7 h-7 text-amber-500" />}
                         {settingTab === 'subjects' && <Book className="w-7 h-7 text-emerald-500" />}
                       </div>
                       <p className="font-bold text-slate-800 text-sm">Henüz {title} eklenmemiş</p>
                       <p className="text-xs text-slate-400 max-w-xs mt-1 font-medium">
                         Yeni bir {title.toLowerCase()} eklemek için yukarıdaki alana adını yazıp &quot;Ekle&quot; butonuna dokunun.
                       </p>
                     </div>
                   ) : (
                     <>
                       {/* List Count Header */}
                       <div className="flex items-center justify-between px-2 py-1.5 mb-2 text-xs font-bold text-slate-500">
                         <span className="uppercase tracking-wider text-[10px] text-slate-400">Kayıt Listesi</span>
                         <span className="bg-white px-2.5 py-0.5 rounded-full border border-slate-200 text-[11px] font-mono text-slate-600 shadow-2xs">
                           Toplam {list.length} {title}
                         </span>
                       </div>

                       {/* Mobile View: High-Touch Cards (< sm) */}
                       <div className="flex flex-col gap-2.5 sm:hidden">
                         {list.map((item, idx) => {
                           const typeKey = settingTab;
                           const hasConstraints = constraints[typeKey][item] && constraints[typeKey][item].length > 0;
                           const isCurrentlyEditing = editingItem === item;

                           return (
                             <div
                               key={`mob-${item}`}
                               id={`setting-row-${idx}`}
                               className={`rounded-xl border p-3 transition-all touch-manipulation select-none ${
                                 isCurrentlyEditing 
                                   ? 'bg-blue-50/90 border-blue-300 shadow-sm' 
                                   : 'bg-white border-slate-200/90 shadow-2xs active:border-slate-300'
                               }`}
                             >
                               {isCurrentlyEditing ? (
                                 <div className="flex flex-col gap-2.5">
                                   <div className="flex items-center gap-2">
                                     <span className="text-xs font-mono font-bold text-blue-600 bg-blue-100 px-2 py-0.5 rounded-md shrink-0">
                                       #{idx + 1}
                                     </span>
                                     <span className="text-xs font-bold text-slate-500">İsmi Düzenle:</span>
                                   </div>
                                   <input
                                     id={`setting-edit-input-${idx}`}
                                     type="text"
                                     className="border-2 border-blue-500 rounded-xl px-3 py-2 w-full uppercase text-sm font-bold bg-white text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-300"
                                     autoFocus
                                     value={editValue}
                                     onChange={(e) => setEditValue(e.target.value)}
                                     onKeyDown={(e) => {
                                       if (e.key === 'Enter') {
                                         e.preventDefault();
                                         handleRename(getSingleType(settingTab), item, editValue);
                                       } else if (e.key === 'Escape') {
                                         e.preventDefault();
                                         setEditingItem(null);
                                       }
                                     }}
                                     placeholder="Yeni isim yazınız..."
                                   />
                                   <div className="grid grid-cols-2 gap-2 pt-1">
                                     <button
                                       id={`setting-save-btn-${idx}`}
                                       type="button"
                                       onClick={(e) => {
                                         e.preventDefault();
                                         handleRename(getSingleType(settingTab), item, editValue);
                                       }}
                                       className="min-h-[44px] bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98] transition-transform"
                                     >
                                       <Check className="w-4 h-4" />
                                       <span>Kaydet</span>
                                     </button>
                                     <button
                                       id={`setting-cancel-btn-${idx}`}
                                       type="button"
                                       onClick={(e) => {
                                         e.preventDefault();
                                         setEditingItem(null);
                                       }}
                                       className="min-h-[44px] bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                                     >
                                       <X className="w-4 h-4" />
                                       <span>İptal</span>
                                     </button>
                                   </div>
                                 </div>
                               ) : (
                                 <div className="flex flex-col gap-2.5">
                                   {/* Item Header */}
                                   <div className="flex items-start justify-between gap-2">
                                     <div className="flex items-center gap-2 min-w-0">
                                       <span className="w-6 h-6 rounded-lg bg-slate-100 font-mono text-[11px] font-bold text-slate-500 flex items-center justify-center shrink-0">
                                         {idx + 1}
                                       </span>
                                       <span className="font-bold text-slate-800 text-sm tracking-tight truncate">
                                         {item}
                                       </span>
                                     </div>
                                     {shortNames[item] && shortNames[item] !== item && (
                                       <span className="text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-100 px-1.5 py-0.5 rounded-md font-semibold shrink-0">
                                         {shortNames[item]}
                                       </span>
                                     )}
                                   </div>

                                   {/* Class Teacher Picker (classes view only) */}
                                   {settingTab === 'classes' && (
                                     <div className="bg-slate-50 p-2 rounded-xl border border-slate-100 flex items-center justify-between gap-2">
                                       <span className="text-[11px] font-bold text-slate-500 shrink-0">Sınıf Öğr:</span>
                                       <button
                                         type="button"
                                         onClick={() => setTeacherSelectModal(item)}
                                         className="flex-1 min-h-[38px] border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 flex items-center justify-between gap-1.5 shadow-2xs transition-all touch-manipulation"
                                       >
                                         <span className="truncate text-left font-semibold">
                                           {classTeachers[item] || "Atanmadı"}
                                         </span>
                                         <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                       </button>
                                     </div>
                                   )}

                                   {/* Actions Bar */}
                                   <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                                     <button
                                       type="button"
                                       onClick={() => {
                                         setConstraintTargets([]);
                                         setShowConstraintTargets(false);
                                         setConstraintModal({ type: getSingleType(settingTab), name: item });
                                       }}
                                       className={`flex-1 min-h-[40px] px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 touch-manipulation active:scale-[0.98] ${
                                         hasConstraints
                                           ? 'bg-red-50 text-red-700 border border-red-200 active:bg-red-100'
                                           : 'bg-slate-100/80 text-slate-700 border border-slate-200/80 active:bg-slate-200'
                                       }`}
                                     >
                                       <Ban className="w-3.5 h-3.5 shrink-0" />
                                       <span>{hasConstraints ? 'Kısıtlı' : 'Koşullar'}</span>
                                     </button>

                                     <div className="flex items-center gap-1.5 shrink-0">
                                       <button
                                         type="button"
                                         onClick={() => {
                                           setEditingItem(item);
                                           setEditValue(item);
                                         }}
                                         className="min-h-[40px] px-3 text-blue-600 bg-blue-50 border border-blue-100 hover:bg-blue-100 active:bg-blue-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 touch-manipulation active:scale-[0.98]"
                                         title="Düzenle"
                                       >
                                         <Edit2 className="w-3.5 h-3.5" />
                                         <span>Düzenle</span>
                                       </button>

                                       <button
                                         type="button"
                                         onClick={() => handleDeleteItem(getSingleType(settingTab), item)}
                                         className="w-10 min-h-[40px] flex items-center justify-center text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 active:bg-red-200 rounded-xl transition-colors touch-manipulation active:scale-[0.98]"
                                         title="Sil"
                                         aria-label="Sil"
                                       >
                                         <Trash2 className="w-4 h-4" />
                                       </button>
                                     </div>
                                   </div>
                                 </div>
                               )}
                             </div>
                           );
                         })}
                       </div>

                       {/* Desktop View: High-Density Table (>= sm) */}
                       <table className="hidden sm:table w-full text-left border-collapse">
                         <tbody>
                           {list.map((item, idx) => {
                             const typeKey = settingTab;
                             const hasConstraints = constraints[typeKey][item] && constraints[typeKey][item].length > 0;
                             const isCurrentlyEditing = editingItem === item;
                             return (
                               <tr
                                 key={`desk-${item}`}
                                 id={`setting-desk-row-${idx}`}
                                 className={`border-b border-slate-200/80 transition-colors group ${
                                   isCurrentlyEditing ? 'bg-blue-50/80 shadow-xs' : 'hover:bg-white'
                                 }`}
                               >
                                 <td className="p-3 font-semibold text-slate-700 text-sm">
                                   {isCurrentlyEditing ? (
                                     <div className="flex items-center gap-2">
                                       <span className="text-blue-600 font-bold font-mono text-xs shrink-0">
                                         {idx + 1}.
                                       </span>
                                       <input
                                         id={`setting-desk-edit-input-${idx}`}
                                         type="text"
                                         className="border-2 border-blue-500 rounded-lg px-2.5 py-1.5 w-full uppercase text-sm font-bold bg-white text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
                                         autoFocus
                                         value={editValue}
                                         onChange={(e) => setEditValue(e.target.value)}
                                         onKeyDown={(e) => {
                                           if (e.key === 'Enter') {
                                             e.preventDefault();
                                             handleRename(getSingleType(settingTab), item, editValue);
                                           } else if (e.key === 'Escape') {
                                             e.preventDefault();
                                             setEditingItem(null);
                                           }
                                         }}
                                         placeholder="Yeni isim yazınız..."
                                       />
                                     </div>
                                   ) : (
                                     <div className="flex flex-col sm:flex-row sm:items-center justify-between w-full gap-2">
                                       <div className="flex items-center gap-2">
                                         <span className="font-bold text-slate-800">{idx + 1}. {item}</span>
                                         {shortNames[item] && shortNames[item] !== item && (
                                           <span
                                             className="text-[10px] font-mono bg-slate-100 text-slate-500 border border-slate-200 px-1.5 py-0.5 rounded"
                                             title={`Kısa Kod: ${shortNames[item]}`}
                                           >
                                             Kısa: {shortNames[item]}
                                           </span>
                                         )}
                                       </div>
                                       {settingTab === 'classes' && (
                                         <div className="flex items-center gap-2 mt-2 sm:mt-0 ml-0 sm:ml-4 bg-slate-100 sm:bg-transparent p-2 sm:p-0 rounded-lg sm:rounded-none">
                                           <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                                             Sınıf Öğr:
                                           </span>
                                           <button
                                             type="button"
                                             onClick={() => setTeacherSelectModal(item)}
                                             className="flex-1 sm:flex-none min-w-[140px] border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 flex items-center justify-between gap-2 shadow-2xs transition-all touch-manipulation cursor-pointer"
                                           >
                                             <span className="truncate">
                                               {classTeachers[item] || "Atanmadı"}
                                             </span>
                                             <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                           </button>
                                         </div>
                                       )}
                                     </div>
                                   )}
                                 </td>
                                 <td className="p-3 text-right">
                                   {isCurrentlyEditing ? (
                                     <div className="flex gap-1.5 sm:gap-2 justify-end items-center">
                                       <button
                                         id={`setting-desk-save-btn-${idx}`}
                                         type="button"
                                         onClick={(e) => {
                                           e.preventDefault();
                                           handleRename(getSingleType(settingTab), item, editValue);
                                         }}
                                         className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95 shrink-0"
                                         title="Kaydet (Enter)"
                                       >
                                         <Check className="w-4 h-4" />
                                         <span>Kaydet</span>
                                       </button>
                                       <button
                                         id={`setting-desk-cancel-btn-${idx}`}
                                         type="button"
                                         onClick={(e) => {
                                           e.preventDefault();
                                           setEditingItem(null);
                                         }}
                                         className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 active:bg-slate-400 text-slate-700 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
                                         title="Vazgeç (Esc)"
                                       >
                                         <X className="w-4 h-4" />
                                         <span>İptal</span>
                                       </button>
                                     </div>
                                   ) : (
                                     <div className="flex gap-1.5 sm:gap-2 justify-end flex-wrap">
                                       <button
                                         type="button"
                                         onClick={() => {
                                           setConstraintTargets([]);
                                           setShowConstraintTargets(false);
                                           setConstraintModal({ type: getSingleType(settingTab), name: item });
                                         }}
                                         className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer touch-manipulation ${
                                           hasConstraints
                                             ? 'bg-red-100 text-red-700 border border-red-200 hover:bg-red-200 active:bg-red-300'
                                             : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 active:bg-slate-200'
                                         }`}
                                       >
                                         <Ban className="w-3.5 h-3.5" />
                                         <span>{hasConstraints ? 'Kısıtlı' : 'Koşullar'}</span>
                                       </button>
                                       <button
                                         type="button"
                                         onClick={() => {
                                           setEditingItem(item);
                                           setEditValue(item);
                                         }}
                                         className="p-1.5 text-blue-600 hover:bg-blue-100 active:bg-blue-200 rounded-lg transition-colors bg-white border border-slate-200 cursor-pointer touch-manipulation"
                                         title="Düzenle"
                                       >
                                         <Edit2 className="w-4 h-4" />
                                       </button>
                                       <button
                                         type="button"
                                         onClick={() => handleDeleteItem(getSingleType(settingTab), item)}
                                         className="p-1.5 text-red-600 hover:bg-red-100 active:bg-red-200 rounded-lg transition-colors bg-white border border-slate-200 cursor-pointer touch-manipulation"
                                         title="Sil"
                                       >
                                         <Trash2 className="w-4 h-4" />
                                       </button>
                                     </div>
                                   )}
                                 </td>
                                </tr>
                             );
                           })}
                         </tbody>
                       </table>
                     </>
                   )}
                </div>
             </div>
           )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-[100dvh] flex flex-col bg-slate-50 text-slate-800 font-sans overflow-hidden">
      {renderConstraintModal()}
      {renderTeacherSelectModal()}
      {renderSettingMenuMobileModal()}
      {toast && (
        <div className={`fixed top-4 right-4 z-[200] px-6 py-3 rounded-xl font-bold shadow-2xl transition-all duration-300 transform translate-y-0 opacity-100 border-l-4 flex items-center gap-3
          ${toast.type === 'error' ? 'bg-white text-red-700 border-red-500' : toast.type === 'warning' ? 'bg-white text-amber-600 border-amber-500' : toast.type === 'info' ? 'bg-white text-blue-700 border-blue-500' : 'bg-slate-800 text-white border-green-500'}`}>
          {toast.type === 'error' ? <AlertTriangle className="w-5 h-5 text-red-500" /> : toast.type === 'warning' ? <AlertCircle className="w-5 h-5 text-amber-500" /> : toast.type === 'info' ? <Info className="w-5 h-5 text-blue-500" /> : <CheckCircle2 className="w-5 h-5 text-green-400" />}
          {toast.message || toast.msg}
        </div>
      )}

      <QuantumTelemetryModal
        distributeState={distributeState as any}
        coreStates={coreStates}
        onStop={stopDistributePro}
        totalInitialUnplaced={initialDistributeUnplacedCount || unplacedCourses.length}
        lockedBlockCount={countLockedLessonBlocks(
          schedules,
          classSchedules,
          roomSchedules,
          lockedCells,
          parseCellData
        )}
      />

      <ConflictInspectorModal
        card={inspectingCard}
        onClose={() => setInspectingCard(null)}
        schoolSettings={schoolSettings as any}
        schedules={schedules}
        classSchedules={classSchedules}
        roomSchedules={roomSchedules}
        lockedCells={lockedCells}
        constraints={constraints as any}
        onSelectSlot={
          inspectingCard && unplacedCourses.some((c) => c.id === inspectingCard.id)
            ? (dayIdx, periodIdx) => handlePlaceInspectedCard(inspectingCard, dayIdx, periodIdx)
            : undefined
        }
      />

      {confirmDialog && (
         <div
           className="fixed inset-0 bg-[#141926]/55 z-[250] flex items-end md:items-center justify-center p-0 md:p-4 backdrop-blur-xs"
           onClick={() => setConfirmDialog(null)}
           role="dialog"
           aria-modal="true"
         >
            <motion.div 
               initial={{ y: 24, opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               exit={{ y: 24, opacity: 0 }}
               transition={{ duration: 0.18 }}
               className="bg-white p-5 sm:p-6 pb-safe-lg sm:pb-6 rounded-t-3xl md:rounded-2xl shadow-2xl max-w-md w-full relative border border-[#E6E3DC]"
               onClick={(e) => e.stopPropagation()}
            >
               {/* Drag Handle for Mobile */}
               <div className="w-full flex justify-center pb-3 md:hidden -mt-2 touch-none" onClick={() => setConfirmDialog(null)}>
                   <div className="w-10 h-1 bg-[#D5D0C5] rounded-full"></div>
               </div>
               <div className="flex items-start gap-3 mb-2">
                 <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-center shrink-0 mt-0.5">
                   <AlertTriangle className="w-5 h-5" />
                 </div>
                 <div className="min-w-0">
                   <h3 className="text-base sm:text-lg font-bold text-[#141926] tracking-tight leading-snug">{confirmDialog.title}</h3>
                   <p className="text-xs sm:text-sm text-[#5A6275] mt-1 leading-relaxed">{confirmDialog.message}</p>
                 </div>
               </div>
               <div className="flex items-center justify-end gap-2.5 mt-5 pt-3.5 border-t border-[#ECE9E2]">
                 <button
                   type="button"
                   onClick={() => setConfirmDialog(null)}
                   className="min-h-[44px] sm:min-h-[40px] flex-1 sm:flex-initial px-4 py-2 font-semibold text-xs sm:text-sm text-[#4B5263] bg-white border border-[#E6E3DC] hover:bg-[#F7F6F2] rounded-xl transition-colors cursor-pointer"
                 >
                   İptal
                 </button>
                 <button
                   type="button"
                   onClick={() => { confirmDialog.onConfirm(); setConfirmDialog(null); }}
                   className="btn-tactile min-h-[44px] sm:min-h-[40px] flex-[1.5] sm:flex-initial px-4 py-2 font-semibold text-xs sm:text-sm bg-[#B91C1C] hover:bg-[#991B1B] text-white rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                 >
                   {confirmDialog.confirmText || "Evet, Onaylıyorum"}
                 </button>
               </div>
            </motion.div>
         </div>
      )}

      {renderRulesModal()}
      {renderConflictModal()}
      <DeepPredictiveAnalysisModal
        isOpen={isDeepModalOpen}
        onClose={() => setIsDeepModalOpen(false)}
        analysis={shadowAnalysis}
        isRunningDeep={isRunningDeepAnalysis}
        onForceDeepRun={handleForceDeepRun}
        onApplyPredictiveSort={handleApplyPredictiveSort}
        deepLearningActive={deepLearningActive}
        onToggleDeepLearning={setDeepLearningActive}
      />

      <SpotlightPaletteModal
        isOpen={isSpotlightOpen}
        onClose={() => setIsSpotlightOpen(false)}
        teachers={teachers}
        classes={classes}
        rooms={rooms}
        subjects={subjects}
        unplacedCount={unplacedCourses.length}
        onSelectEntity={handleSelectEntityFromSpotlight}
        onOpenSplitCompare={(entityA) => {
          if (entityA) {
            setSplitCompareInitialA(entityA);
            setSplitCompareInitialB({ type: 'class', name: classes[0] || '' });
          }
          setIsSplitCompareOpen(true);
        }}
        onOpenConstraintModal={(type, name) => {
          setConstraintTargets([]);
          setShowConstraintTargets(false);
          setConstraintModal({ type: type === 'subject' ? 'subjects' : type, name });
          setModalPoolForm({
            editingBlock: null,
            teachers: type === 'teacher' ? [name] : [],
            classes: type === 'class' ? [name] : [],
            rooms: type === 'room' ? [name] : [],
            subject: type === 'subject' ? name : '',
            format: '2',
            editingId: null
          });
        }}
        onTriggerAction={(actionId) => {
          if (actionId === 'action_distribute' || actionId === 'start_distribution') {
            autoDistributePro();
          } else if (actionId === 'action_telemetry' || actionId === 'action_deep_analysis' || actionId === 'open_predictive') {
            setIsDeepModalOpen(true);
          } else if (actionId === 'toggle_heatmap' || actionId === 'action-heatmap') {
            setHeatmapOverlayActive(prev => {
              const next = !prev;
              showToast(next ? 'Ders Yükü Isı Haritası Katmanı Açıldı' : 'Isı Haritası Kapatıldı', next ? 'info' : 'success');
              return next;
            });
          } else if (actionId === 'open_split_compare') {
            setIsSplitCompareOpen(true);
} else if (actionId === 'action_rules') {
            setShowRulesModal(true);
          } else if (actionId === 'action_export_image') {
            exportToCanvasImage();
          } else if (actionId === 'action_lock_all') {
            handleLockAll();
          } else if (actionId === 'action_unlock_all') {
            handleUnlockAll();
          } else if (actionId === 'action_clear_pool') {
            handleClearAllToPool();
          } else if (actionId === 'action_duty') {
            setMainTab('duty');
          } else if (actionId === 'action_settings') {
            setMainTab('settings');
          }
        }}
      />

      {exportMenuOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[250] bg-[#141926]/30 flex items-center justify-center">
              <div className="bg-white border border-[#E6E3DC] rounded-xl px-5 py-3 text-xs font-semibold text-[#141926] shadow-lg">
                Çıktı ve raporlama modülü yükleniyor...
              </div>
            </div>
          }
        >
          <ExportReportingModal
        isOpen={exportMenuOpen}
        onClose={() => setExportMenuOpen(false)}
        schedules={schedules}
        classSchedules={classSchedules}
        teachers={teachers}
        classes={classes}
        schoolInfo={schoolInfo}
        schoolSettings={schoolSettings}
        shortNames={shortNames}
      />
        </Suspense>
      )}

      <SplitCompareModal
        isOpen={isSplitCompareOpen}
        onClose={() => setIsSplitCompareOpen(false)}
        initialEntityA={splitCompareInitialA}
        initialEntityB={splitCompareInitialB}
        teachers={teachers}
        classes={classes}
        rooms={rooms}
        schoolSettings={schoolSettings as any}
        schedules={schedules}
        classSchedules={classSchedules}
        roomSchedules={roomSchedules}
        constraints={constraints as any}
        lockedCells={lockedCells}
        onOpenQuickCreate={(teacher, cls) => {
          setIsSplitCompareOpen(false);
          setPoolForm(prev => ({
            ...prev,
            teachers: [teacher],
            classes: [cls],
            rooms: [],
            subject: subjects[0] || '',
            format: '2',
            editingId: null
          }));
          setPoolMenuOpen(true);
        }}
      />

      <CourseCardEditorModal
        isOpen={poolMenuOpen}
        poolForm={poolForm}
        setPoolForm={setPoolForm}
        onToggleMultiSelect={toggleMultiSelect}
        onSubmit={handleCreatePoolCard}
        onDeleteCard={handleDeleteEditingCard}
        onClose={() => {
          setPoolForm({ teachers: [], classes: [], rooms: [], subject: '', format: '2', editingId: null });
          setPoolMenuOpen(false);
        }}
        teachers={teachers}
        classes={classes}
        rooms={rooms}
        subjects={subjects}
        schedules={schedules}
        classSchedules={classSchedules}
        unplacedCourses={unplacedCourses}
        dailyPeriods={schoolSettings.dailyPeriods || 8}
      />

      <AnimatePresence>
        {isBooting && (
          <motion.div
            key="startup-boot-overlay"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[9999] bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-6 select-none"
          >
            <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center shadow-sm">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-200/80 flex items-center justify-center mb-4">
                <Cloud className="w-6 h-6 text-indigo-700" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                Kuantum Pro
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 min-h-[20px]">
                {bootStatusText}
              </p>

              <div className="w-full mt-6">
                <div className="flex items-center justify-between text-xs text-[#717889] mb-2">
                  <span>Google Drive &amp; Çalışma Alanı</span>
                  <span className="font-mono tabular-nums font-bold text-[#26356B]">
                    %{Math.min(100, Math.max(0, Math.round(bootProgress)))}
                  </span>
                </div>
                <div className="w-full h-2 bg-[#F0EFEA] rounded-full overflow-hidden border border-[#E6E3DC]">
                  <div
                    className="h-full bg-[#26356B] transition-all duration-150 ease-out rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, bootProgress))}%` }}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <GoogleDriveSyncModal
        isOpen={isDriveModalOpen}
        onClose={() => setIsDriveModalOpen(false)}
        currentUser={driveUser}
        accessToken={driveToken}
        onAuthSuccess={(user, token) => {
          setDriveUser(user);
          setDriveToken(token);
        }}
        onAuthLogout={() => {
          setDriveUser(null);
          setDriveToken(null);
        }}
        getCurrentAppData={getFullBackupData}
        onApplyCloudData={applyFullBackupData}
        showToast={showToast}
      />

      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xml,.txt" className="hidden" />
      <input type="file" ref={programInputRef} onChange={handleProgramUpload} accept=".json" className="hidden" />
      <input type="file" ref={generalSettingsInputRef} onChange={handleGeneralSettingsUpload} accept=".json" className="hidden" />

      {activeRole === 'teacher' ? (
        <div className="h-[100dvh] w-full overflow-hidden">
          <Suspense
            fallback={
              <div className="h-full w-full bg-[#F7F6F2] flex items-center justify-center text-xs font-semibold text-[#4B5263]">
                Öğretmen portalı yükleniyor...
              </div>
            }
          >
            <TeacherMobilePortal
              schoolName={activeSchoolProfile?.name || schoolInfo?.name || 'Okul'}
              teachers={teachers}
              selectedTeacher={activePortalTeacher}
              onSelectTeacher={(t) => {
                setActivePortalTeacher(t);
                setActivePortalTeacherState(t);
              }}
              schedules={schedules}
              schoolSettings={schoolSettings}
              coverAcknowledgements={coverAcknowledgements}
              onAcknowledgeCover={handleAcknowledgeCover}
              announcements={announcements}
              onMarkAnnouncementRead={handleMarkAnnouncementRead}
              onExitTeacherPortal={() => handleChangeRole('principal')}
            />
          </Suspense>
        </div>
      ) : (
        <AppShell
          mainTab={mainTab as MainTabKey}
          onSelectMainTab={(tab) => {
            if (tab !== 'matrix' && focusMode) {
              setFocusMode(false);
              setIsTimetableExpanded(false);
            }
            setMainTab(tab);
          }}
          activeSchoolProfile={activeSchoolProfile}
          schoolDisplayName={schoolInfo?.name || ''}
          activeRole={activeRole}
          teacherCount={teachers.length}
          classCount={classes.length}
          unplacedCount={unplacedCourses.length}
          qualityScore={liveQualitySummary.overallScore}
          focusMode={focusMode}
          onToggleFocusMode={toggleFocusMode}
          driveUser={driveUser}
          driveToken={driveToken}
          isReconnectingDrive={isReconnectingDrive}
          onQuickDriveReconnect={handleQuickDriveReconnect}
          onOpenDriveModal={() => setIsDriveModalOpen(true)}
          onOpenSpotlight={() => setIsSpotlightOpen(true)}
          onOpenExportModal={() => setExportMenuOpen(true)}
          onOpenQualityModal={() => setQualityModalState({ open: true, tab: 'quality' })}
          onOpenImportHub={() => setIsImportHubOpen(true)}
          onOpenEkDers={() => setIsEkDersOpen(true)}
          onOpenWizard={() => setIsWizardOpen(true)}
          onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)}
          onOpenHealthVault={(tab = 'health') => setHealthVaultModalState({ open: true, tab })}
          onOpenKioskBoard={() => setIsKioskBoardOpen(true)}
          onEnterTeacherPortal={() => handleChangeRole('teacher')}
          fileMenuOpen={fileMenuOpen}
          setFileMenuOpen={setFileMenuOpen}
          onRequestNewWorkspace={() => {
            try {
              createSnapshot({
                schoolId: activeSchoolId,
                label: 'Yeni Çalışma Alanı Öncesi Otomatik Yedek',
                trigger: 'auto-reset',
                workspace: getFullBackupData(),
              });
            } catch {
              // ignore
            }
            handleRequestNewWorkspace();
          }}
          onTriggerProgramUpload={() => programInputRef.current?.click()}
          onExportProgramData={exportProgramData}
          onTriggerLegacyXmlUpload={() => fileInputRef.current?.click()}
          onExportXmlData={exportXMLData}
        >
        {mainTab === 'overview' ? (
          <div className="h-full bg-[#F7F6F2] rounded-none sm:rounded-2xl border-0 sm:border border-[#E6E3DC] overflow-hidden">
            <ExecutiveDashboard
              activeSchool={activeSchoolProfile}
              activeRole={activeRole}
              teachers={teachers}
              classes={classes}
              schedules={schedules}
              classSchedules={classSchedules}
              unplacedCourses={unplacedCourses}
              schoolSettings={schoolSettings}
              softProfile={softProfile}
              coverAcknowledgements={coverAcknowledgements}
              announcements={announcements}
              onPublishAnnouncement={handlePublishAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
              onNavigateMatrix={() => setMainTab('matrix')}
              onNavigateDuty={() => setMainTab('duty')}
              onOpenQualityModal={(tab) => setQualityModalState({ open: true, tab: tab || 'quality' })}
              onOpenImportHub={() => setIsImportHubOpen(true)}
              onOpenEkDers={() => setIsEkDersOpen(true)}
              onOpenExportModal={() => setExportMenuOpen(true)}
              onOpenWizard={() => setIsWizardOpen(true)}
              onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)}
              onOpenTeacherPortal={() => handleChangeRole('teacher')}
            />
          </div>
        ) : mainTab === 'matrix' ? (
          <div className="h-full flex flex-col gap-2.5 min-h-0">
            {!focusMode && (
              <DistributionControlStrip
                isDistributing={distributeState.isRunning}
                unplacedCount={unplacedCourses.length}
                placedHours={liveQualitySummary.placedHours}
                totalHours={liveQualitySummary.totalHours}
                placementRate={liveQualitySummary.placementRate}
                qualityScore={liveQualitySummary.overallScore}
                teacherGaps={liveQualitySummary.totalTeacherGaps}
                lockedBlockCount={countLockedLessonBlocks(
                  schedules,
                  classSchedules,
                  roomSchedules,
                  lockedCells,
                  parseCellData
                )}
                deadEndCount={poolAnalysisStats.deadEndCount}
                scenarioCount={scenarios.length}
                selectedCoreCount={selectedCoreCount}
                onSelectCoreCount={setSelectedCoreCount}
                softProfile={softProfile}
                onUpdateSoftProfile={handleUpdateSoftProfile}
                deepLearningActive={deepLearningActive}
                isRunningDeepAnalysis={isRunningDeepAnalysis}
                feasibilityScore={shadowAnalysis?.feasibilityScore ?? null}
                onToggleDeepLearning={setDeepLearningActive}
                onOpenDeepAnalysis={() => {
                  setIsDeepModalOpen(true);
                  handleForceDeepRun();
                }}
                onAutoDistribute={() => autoDistributePro()}
                onRedistributeUnlocked={() =>
                  autoDistributePro({ redistributeUnlockedOnly: true })
                }
                onRunPreAnalysis={analyzeConflicts}
                onOpenRulesModal={() => setShowRulesModal(true)}
                onOpenQualityModal={(tab) => setQualityModalState({ open: true, tab })}
                onFilterDeadEnds={() => {
                  setIsTimetableExpanded(false);
                  setPoolRiskFilter('dead_end');
                }}
                isPoolCollapsed={isTimetableExpanded}
                onExpandPool={() => setIsTimetableExpanded(false)}
              />
            )}

            <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-2 md:gap-4">
             {/* Mobile-only Timeline View (Kompakt Ders Blokları & Akıllı Hücre Taşıma) */}
             <div className="md:hidden flex-1 h-full w-full overflow-hidden flex flex-col">
                <MobileTimelineView
                  previewType={previewType as 'teacher' | 'class' | 'room'}
                  setPreviewType={(t) => setPreviewType(t)}
                  selectedEntity={mobileSelectedEntity}
                  onSelectEntity={(e) => setMobileSelectedEntity(e)}
                  teachers={teachers}
                  classes={classes}
                  rooms={rooms}
                  schedules={schedules}
                  classSchedules={classSchedules}
                  roomSchedules={roomSchedules}
                  schoolSettings={schoolSettings}
                  lockedCells={lockedCells}
                  unplacedCourses={unplacedCourses}
                  isDistributing={distributeState.isRunning}
                  onAutoDistribute={() => autoDistributePro()}
                  onRedistributeUnlocked={() => autoDistributePro({ redistributeUnlockedOnly: true })}
                  softProfile={softProfile}
                  onUpdateSoftProfile={handleUpdateSoftProfile}
                  canUndo={manualHistory.length > 0}
                  onUndo={undoLastManualChange}
                  onStartPlacePoolCard={handleMobileStartPlacePoolCard}
                  constraints={constraints as any}
                  evaluateDropTarget={evaluateDropTarget}
                  onToggleLock={handleMobileToggleLock}
                  onOpenQuickAction={(target) => setMobileQuickActionTarget(target)}
                  movingCard={mobileMovingCard}
                  onCancelMove={() => setMobileMovingCard(null)}
                  onExecuteMoveToSlot={handleExecuteMobileMoveToSlot}
                />
             </div>
             <div className={`${isTimetableExpanded ? 'hidden' : 'w-72 xl:w-80 shrink-0 bg-white dark:bg-[#141926] rounded-2xl border border-[#E6E3DC] dark:border-[#242C3F] flex flex-col h-full hidden md:flex overflow-hidden'}`}>
                <div className="bg-white dark:bg-[#141926] px-3.5 py-2.5 border-b border-[#ECE9E2] dark:border-[#242C3F] shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#EDF0FA] dark:bg-[#1E2A45] border border-[#C7D0EE]/80 dark:border-[#344878] text-[#26356B] dark:text-[#9DB2F2] flex items-center justify-center shrink-0">
                        <LayoutList className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-bold text-xs text-[#141926] dark:text-[#E8EDF7] tracking-tight leading-none">Dağıtım Havuzu</h3>
                          <span className="text-[11px] font-mono tabular-nums font-bold text-[#26356B] dark:text-[#9DB2F2] leading-none">
                            ({unplacedCourses.length})
                          </span>
                        </div>
                        <p className="text-[10.5px] text-[#717889] dark:text-[#8E9AB2] leading-tight mt-0.5 truncate">Bekleyen ders blokları</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button 
                        onClick={() => {
                          setPoolForm({ teachers: [], classes: [], rooms: [], subject: subjects[0] || '', format: '2', editingId: null });
                          setPoolMenuOpen(true);
                        }} 
                        className="btn-tactile bg-[#26356B] hover:bg-[#1B2652] text-white h-7 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                        title="Yeni Dağıtım Kartı Ekle"
                      >
                        <Plus className="w-3.5 h-3.5" /> <span>Ekle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsTimetableExpanded(true)}
                        className="w-7 h-7 rounded-lg text-[#717889] hover:text-[#141926] hover:bg-[#F0EFEA] flex items-center justify-center transition-colors cursor-pointer"
                        title="Havuzu Gizle ve Tabloyu Genişlet"
                        aria-label="Havuzu Gizle ve Tabloyu Genişlet"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Streamlined Pool Filters & Dead-End Alert (Engine controls live in top DistributionControlStrip) */}
                <div className="p-3 bg-white dark:bg-[#141926] border-b border-[#E6E3DC] dark:border-[#242C3F] shrink-0 space-y-2">
                  {/* Dead-End Global Warning Alert Banner */}
                  {poolAnalysisStats.deadEndCount > 0 && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200/90 text-rose-900 shadow-2xs flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          <span className="font-black text-[11px] text-rose-800 truncate">{poolAnalysisStats.deadEndCount} Kartta %100 Tıkanma!</span>
                        </div>
                        <button 
                          onClick={() => setPoolRiskFilter(poolRiskFilter === 'dead_end' ? 'all' : 'dead_end')}
                          className="text-[9.5px] font-extrabold bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 px-2 py-0.5 rounded-md shadow-2xs transition-colors shrink-0 cursor-pointer"
                        >
                          {poolRiskFilter === 'dead_end' ? 'Tümünü Göster' : 'Tıkananları Filtrele'}
                        </button>
                      </div>
                      <p className="text-[10px] text-rose-700 leading-snug">
                        Öğretmen kısıtları veya kilitli dersler sebebiyle bu kartlar için tahtada yerleşebilecek hiçbir saat kalmadı.
                      </p>
                    </div>
                  )}

                  {/* Pool Filters & Search Toolbar */}
                  <div className="space-y-2">
                    {/* Search Bar */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input 
                        type="text" 
                        value={poolSearchQuery} 
                        onChange={(e) => setPoolSearchQuery(e.target.value)}
                        placeholder="Havuzda ara (Ders, Öğretmen, Sınıf)..."
                        className="w-full pl-8 pr-7 py-1.5 bg-slate-50 hover:bg-white focus:bg-white rounded-lg border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 shadow-2xs transition-colors"
                      />
                      {poolSearchQuery && (
                        <button onClick={() => setPoolSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Segmented Risk Filter Tabs */}
                    <div className="grid grid-cols-4 gap-1 p-0.5 bg-slate-100/90 rounded-lg text-[9.5px] font-bold">
                      <button 
                        onClick={() => setPoolRiskFilter('all')}
                        className={`py-1 px-1 rounded-md text-center transition-all truncate cursor-pointer ${
                          poolRiskFilter === 'all' ? 'bg-white text-indigo-700 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                        }`}
                        title="Tüm Bekleyen Kartlar"
                      >
                        Tümü ({poolAnalysisStats.total})
                      </button>
                      <button 
                        onClick={() => setPoolRiskFilter('dead_end')}
                        className={`py-1 px-0.5 rounded-md text-center transition-all truncate flex items-center justify-center gap-1 cursor-pointer ${
                          poolRiskFilter === 'dead_end' ? 'bg-rose-600 text-white shadow-xs font-black' : 'text-rose-700 hover:bg-rose-50'
                        }`}
                        title="%100 Tıkanma Riski Olan Kartlar (0 Geçerli Slot)"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${poolRiskFilter === 'dead_end' ? 'bg-white' : 'bg-rose-500'}`}></span>
                        Tıkanma ({poolAnalysisStats.deadEndCount})
                      </button>
                      <button 
                        onClick={() => setPoolRiskFilter('critical_bottleneck')}
                        className={`py-1 px-0.5 rounded-md text-center transition-all truncate flex items-center justify-center gap-1 cursor-pointer ${
                          poolRiskFilter === 'critical_bottleneck' ? 'bg-amber-500 text-white shadow-xs font-black' : 'text-amber-700 hover:bg-amber-50'
                        }`}
                        title="Kritik Darboğaz ve Yüksek Çekişmeli Kartlar (1-5 Slot)"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${poolRiskFilter === 'critical_bottleneck' ? 'bg-white' : 'bg-amber-500'}`}></span>
                        Darboğaz ({poolAnalysisStats.criticalCount + poolAnalysisStats.contentionCount})
                      </button>
                      <button 
                        onClick={() => setPoolRiskFilter('optimal')}
                        className={`py-1 px-1 rounded-md text-center transition-all truncate flex items-center justify-center gap-1 cursor-pointer ${
                          poolRiskFilter === 'optimal' ? 'bg-emerald-600 text-white shadow-xs font-black' : 'text-emerald-700 hover:bg-emerald-50'
                        }`}
                        title="Rahat ve Esnek Yerleşim Alanına Sahip Kartlar"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${poolRiskFilter === 'optimal' ? 'bg-white' : 'bg-emerald-500'}`}></span>
                        Rahat ({poolAnalysisStats.optimalCount})
                      </button>
                    </div>

                    {/* Sort Selector & Summary Row */}
                    <div className="flex items-center justify-between text-[10px] text-slate-500 px-1 pt-0.5">
                      <span className="font-semibold text-slate-400">
                        {filteredAndSortedPoolCards.length} kart listeleniyor
                      </span>
                      <div className="flex items-center gap-1">
                        <TrendingUp className="w-3 h-3 text-slate-400 shrink-0" />
                        <select 
                          value={poolSortMode} 
                          onChange={(e) => setPoolSortMode(e.target.value as any)}
                          className="bg-transparent text-indigo-700 font-bold text-[10px] focus:outline-none cursor-pointer"
                        >
                          <option value="risk">Darboğaz / Risk Sıralı</option>
                          <option value="hours">Blok Saati (Azalan)</option>
                          <option value="teacher">Öğretmen Adı (A-Z)</option>
                          <option value="subject">Ders Adı (A-Z)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <div 
                  data-matrix-drop-zone="pool"
                  className={`flex-1 overflow-y-auto p-2.5 custom-scrollbar relative transition-colors ${
                    poolDragOver 
                      ? 'bg-amber-50/90 dark:bg-[#2F2414]/80 ring-2 ring-inset ring-amber-400' 
                      : 'bg-slate-50/70 dark:bg-[#0D111A]'
                  }`} 
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!poolDragOver) setPoolDragOver(true);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setPoolDragOver(false);
                    }
                  }}
                  onDrop={handleDropToPool}
                >
                  {poolDragOver && (
                    <div className="absolute inset-0 z-30 bg-amber-500/15 backdrop-blur-[1px] border-2 border-dashed border-amber-500 rounded-lg flex flex-col items-center justify-center gap-1.5 pointer-events-none p-4 text-center">
                      <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md animate-bounce">
                        <ArrowDown className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-black text-amber-800">Dersi Dağıtım Havuzuna Bırak</span>
                      <span className="text-[10px] text-amber-700 font-medium">Programdan çıkarılıp havuza aktarılacak</span>
                    </div>
                  )}
                    {unplacedCourses.length === 0 ? (
                        <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-slate-400 p-6 text-center border-2 border-dashed border-slate-200 rounded-xl bg-white/60">
                            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-2.5 shadow-2xs">
                                <LayoutList className="w-6 h-6 opacity-80" />
                            </div>
                            <p className="text-xs font-bold text-slate-700">Dağıtım Havuzu Boş</p>
                            <p className="text-[11px] text-slate-400 mt-1 max-w-[200px]">Tüm dersler programa yerleşti veya henüz kart eklenmedi.</p>
                            <button 
                                onClick={() => {
                                  setPoolForm({ teachers: [], classes: [], rooms: [], subject: subjects[0] || '', format: '2', editingId: null });
                                  setPoolMenuOpen(true);
                                }}
                                className="mt-3 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                            >
                                <Plus className="w-3.5 h-3.5" /> Yeni Kart Oluştur
                            </button>
                        </div>
                    ) : filteredAndSortedPoolCards.length === 0 ? (
                        <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-slate-400 p-4 text-center">
                            <Search className="w-8 h-8 mb-2 opacity-40" />
                            <p className="text-xs font-bold text-slate-600">Aramaya uygun kart bulunamadı</p>
                            <button 
                                onClick={() => { setPoolSearchQuery(''); setPoolRiskFilter('all'); }}
                                className="mt-2 text-xs font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                            >
                                Filtreleri Temizle
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-2 pb-16">
                            {filteredAndSortedPoolCards.map((card) => {
                                const spec = getSubjectColorSpec(card.subject, card.isElective, matrixPrefs);
                                const status = getCardBottleneckStatus(card);
                                return (
                                   <div 
                                      key={card.id}
                                      onPointerDown={(e) =>
                                        startMatrixPointerDrag(e, {
                                          source: 'pool',
                                          cardData: card,
                                          card,
                                          blockSize: card?.hours || 1,
                                        })
                                      }
                                      onClick={() => { editPoolCard(card); setPoolMenuOpen(true); }}
                                      className={`group relative rounded-xl border transition-all duration-150 select-none cursor-grab active:cursor-grabbing p-2.5 flex flex-col gap-1.5 hover:shadow-xs ${spec.cardClass} ${status.cardBorderClass}`}
                                   >
                                      {/* Desktop Overlay Action Toolbar */}
                                      <div className="absolute top-2 right-2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10 bg-white/95 p-0.5 rounded-lg border border-[#E6E3DC] shadow-2xs">
                                          <button 
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); setInspectingCard(card); }} 
                                              title="Çakışma Analizörünü Aç" 
                                              className="p-1 text-[#5A6275] hover:text-[#26356B] hover:bg-[#EDF0FA] rounded transition-colors cursor-pointer"
                                          >
                                              <Search className="w-3 h-3"/>
                                          </button>
                                          <button 
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); editPoolCard(card); setPoolMenuOpen(true); }} 
                                              title="Kartı Düzenle" 
                                              className="p-1 text-[#5A6275] hover:text-[#26356B] hover:bg-[#EDF0FA] rounded transition-colors cursor-pointer"
                                          >
                                              <Edit2 className="w-3 h-3"/>
                                          </button>
                                          <button 
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); handleDeletePoolCard(card.id); }} 
                                              title="Kartı Sil" 
                                              className="p-1 text-[#5A6275] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded transition-colors cursor-pointer"
                                          >
                                              <Trash2 className="w-3 h-3"/>
                                          </button>
                                      </div>

                                      {/* Bottleneck Warning Header */}
                                      {status.category !== 'optimal' && (
                                         <div className="flex items-center justify-between gap-1 pr-14">
                                            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-bold tracking-tight ${status.badgeClass}`}>
                                               {status.category === 'dead_end' ? <ShieldAlert className="w-3 h-3 shrink-0" /> : <AlertTriangle className="w-3 h-3 shrink-0" />}
                                               <span className="truncate">{status.badgeLabel}</span>
                                            </span>
                                            <button
                                               onPointerDown={(e) => { e.stopPropagation(); setInspectingCard(card); }} 
                                               onClick={(e) => e.stopPropagation()}
                                               className="text-[9.5px] font-semibold text-[#26356B] hover:text-[#1B2652] bg-white/90 px-1.5 py-0.5 rounded-md border border-[#C7D0EE] flex items-center gap-0.5 shrink-0 cursor-pointer"
                                               title="Kart Çakışma Analizörünü Aç"
                                            >
                                               <Search className="w-2.5 h-2.5" /> İncele
                                            </button>
                                         </div>
                                      )}

                                      {/* Teacher Name Row */}
                                      <div className="flex items-center gap-1.5 pr-14 min-w-0">
                                         <GripVertical className="w-3 h-3 opacity-35 group-hover:opacity-75 shrink-0 -ml-0.5 transition-opacity" />
                                         <span className="font-bold text-xs leading-snug truncate">
                                            {card.teachers.join(', ') || 'Öğretmen Belirtilmedi'}
                                         </span>
                                      </div>

                                      {/* Class & Room Metadata */}
                                      <div className={`flex flex-wrap items-center gap-1.5 text-[11px] ${spec.subTextClass}`}>
                                         <span className="font-semibold">
                                            {card.classes.join(', ') || 'Sınıf Yok'}
                                         </span>
                                         {card.rooms?.length > 0 && (
                                            <span className="font-medium flex items-center gap-0.5">
                                               · <MapPin className="w-2.5 h-2.5 opacity-80" />
                                               {card.rooms.join(', ')}
                                            </span>
                                         )}
                                         {card.isElective && (
                                            <span className="text-[10px] font-semibold">
                                               · Seçmeli
                                            </span>
                                         )}
                                      </div>

                                      {/* Subject & Hours Footer */}
                                      <div className="flex justify-between items-center pt-1.5 border-t border-black/[0.06]">
                                         <span className="text-xs font-semibold truncate">
                                            {card.subject}
                                         </span>
                                         <span className={`text-[10.5px] font-mono tabular-nums font-bold px-1.5 py-0.5 rounded-md shrink-0 ${spec.metaChipClass}`}>
                                            {card.hours}s
                                         </span>
                                      </div>
                                   </div>
                                );
                            })}
                        </div>
                    )}
                </div>
             </div>

              <div className="flex-1 bg-white dark:bg-[#141926] rounded-2xl border border-[#E6E3DC] dark:border-[#242C3F] flex-col overflow-hidden relative hidden md:flex">
                {/* Grouped Practical Timetable Toolbar */}
                <div ref={toolbarMenusRef} id="timetable-top-toolbar" className="relative z-[60] bg-white dark:bg-[#141926] px-3 py-2 border-b border-[#E6E3DC] dark:border-[#242C3F] flex items-center justify-between gap-2 shrink-0 overflow-visible min-h-[48px]">
                    {/* Group 1: Pool Toggle + View Switcher + Search Filter */}
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => {
                              if (focusMode) {
                                setFocusMode(false);
                                setIsTimetableExpanded(false);
                              } else {
                                setIsTimetableExpanded((prev) => !prev);
                              }
                            }}
                            className={`btn-tactile h-[34px] px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              isTimetableExpanded
                                ? 'bg-[#EDF0FA] border-[#C7D0EE] text-[#26356B] hover:bg-[#DFE4F7]'
                                : 'bg-[#F7F6F2] border-[#E6E3DC] text-[#353C4D] hover:bg-[#F0EFEA]'
                            }`}
                            title={isTimetableExpanded ? 'Dağıtım Havuzunu Göster' : 'Havuzu Gizle ve Tabloyu Genişlet'}
                        >
                            {isTimetableExpanded ? <Minimize2 className="w-3.5 h-3.5 text-[#26356B]" /> : <Maximize2 className="w-3.5 h-3.5 text-[#717889]" />}
                            <span>{isTimetableExpanded ? 'Havuzu Aç' : 'Havuzu Gizle'}</span>
                            {isTimetableExpanded && unplacedCourses.length > 0 && (
                              <span className="font-mono tabular-nums text-[10.5px] font-bold text-[#26356B]">
                                ({unplacedCourses.length})
                              </span>
                            )}
                        </button>

                        {/* View Type Dropdown Menu */}
                        <div className="relative">
                            <button 
                                id="btn-timetable-view-dropdown"
                                type="button"
                                onClick={() => { setViewMenuOpen(!viewMenuOpen); setDisplayMenuOpen(false); setActionsMenuOpen(false); setLockMenuOpen(false); }}
                                className="btn-tactile bg-white hover:bg-[#F7F6F2] border border-[#E6E3DC] hover:border-[#C7D0EE] text-[#141926] px-2.5 py-1 rounded-lg font-semibold text-xs flex items-center gap-2 h-[34px] touch-manipulation cursor-pointer whitespace-nowrap"
                                title="Program Görünümünü Seçin"
                            >
                                <span className="p-1 rounded-md bg-[#EDF0FA] text-[#26356B]">
                                    {previewType === 'teacher' && <Users className="w-3.5 h-3.5 shrink-0" />}
                                    {previewType === 'class' && <Presentation className="w-3.5 h-3.5 shrink-0" />}
                                    {previewType === 'room' && <MapPin className="w-3.5 h-3.5 shrink-0" />}
                                    {previewType === 'subject' && <Book className="w-3.5 h-3.5 shrink-0" />}
                                </span>
                                <span className="font-semibold text-[#141926]">
                                    {previewType === 'teacher' ? 'Öğretmenler' : previewType === 'class' ? 'Sınıflar' : previewType === 'room' ? 'Derslikler' : 'Dersler'}
                                </span>
                                <ChevronDown className={`w-3.5 h-3.5 text-[#717889] transition-transform duration-150 ${viewMenuOpen ? 'rotate-180 text-[#26356B]' : ''}`} />
                            </button>

                            {viewMenuOpen && (
                                <div className="absolute left-0 top-full mt-1.5 w-60 bg-white rounded-xl shadow-2xl ring-1 ring-slate-900/10 border border-slate-200 z-[100] overflow-hidden py-1 divide-y divide-slate-100">
                                    <button 
                                        type="button"
                                        onClick={() => { setPreviewType('teacher'); setViewMenuOpen(false); }} 
                                        className={`w-full text-left px-3.5 py-2.5 text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${previewType === 'teacher' ? 'bg-indigo-50/90 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'}`}
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-indigo-100/70 text-indigo-700 flex items-center justify-center shrink-0">
                                                <Users className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-slate-800">Öğretmenler</div>
                                                <div className="text-[10px] text-slate-500 font-normal">Öğretmen bazlı haftalık program</div>
                                            </div>
                                        </div>
                                        {previewType === 'teacher' && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                                    </button>

                                    <button 
                                        type="button"
                                        onClick={() => { setPreviewType('class'); setViewMenuOpen(false); }} 
                                        className={`w-full text-left px-3.5 py-2.5 text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${previewType === 'class' ? 'bg-indigo-50/90 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'}`}
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-indigo-100/70 text-indigo-700 flex items-center justify-center shrink-0">
                                                <Presentation className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-slate-800">Sınıflar</div>
                                                <div className="text-[10px] text-slate-500 font-normal">Sınıf bazlı haftalık program</div>
                                            </div>
                                        </div>
                                        {previewType === 'class' && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                                    </button>

                                    <button 
                                        type="button"
                                        onClick={() => { setPreviewType('room'); setViewMenuOpen(false); }} 
                                        className={`w-full text-left px-3.5 py-2.5 text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${previewType === 'room' ? 'bg-indigo-50/90 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'}`}
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-indigo-100/70 text-indigo-700 flex items-center justify-center shrink-0">
                                                <MapPin className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-slate-800">Derslikler</div>
                                                <div className="text-[10px] text-slate-500 font-normal">Derslik doluluk ve kullanım</div>
                                            </div>
                                        </div>
                                        {previewType === 'room' && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                                    </button>

                                    <button 
                                        type="button"
                                        onClick={() => { setPreviewType('subject'); setViewMenuOpen(false); }} 
                                        className={`w-full text-left px-3.5 py-2.5 text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${previewType === 'subject' ? 'bg-indigo-50/90 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'}`}
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-indigo-100/70 text-indigo-700 flex items-center justify-center shrink-0">
                                                <Book className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-slate-800">Dersler</div>
                                                <div className="text-[10px] text-slate-500 font-normal">Ders bazında haftalık dağılım</div>
                                            </div>
                                        </div>
                                        {previewType === 'subject' && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Quick Row Search Filter */}
                        <div id="timetable-search-container" className="relative flex items-center min-w-[140px] max-w-[210px] shrink-0">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none shrink-0" />
                            <input
                                id="input-timetable-search"
                                type="text"
                                value={timetableSearchQuery}
                                onChange={(e) => setTimetableSearchQuery(e.target.value)}
                                placeholder={previewType === 'teacher' ? 'Öğretmen ara...' : previewType === 'class' ? 'Sınıf ara...' : previewType === 'room' ? 'Derslik ara...' : 'Ders ara...'}
                                className="w-full bg-white dark:bg-[#182032] border border-slate-300 dark:border-[#2C364D] hover:border-slate-400 dark:hover:border-[#3D4C6E] focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-lg pl-8 pr-7 py-1 text-xs text-slate-800 dark:text-[#E8EDF7] placeholder-slate-400 dark:placeholder-[#7A87A1] transition-all h-[34px] shadow-2xs"
                            />
                            {timetableSearchQuery && (
                                <button 
                                    id="btn-timetable-search-clear"
                                    onClick={() => setTimetableSearchQuery('')} 
                                    className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-white p-0.5 cursor-pointer" 
                                    title="Aramayı Temizle"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Group 2 & 3: 1-Click Density + Focus Mode + Quick Distribute + Undo + Compare + Display + Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                        {/* 1-Click Segmented Density Control */}
                        <div
                            className="hidden lg:inline-flex items-center p-0.5 rounded-lg bg-[#F0EFEA] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F] h-[34px] shrink-0"
                            role="group"
                            aria-label="Tablo Yoğunluğu"
                        >
                            {(
                              [
                                { id: 'compact', label: 'Sıkı' },
                                { id: 'normal', label: 'Dengeli' },
                                { id: 'spacious', label: 'Geniş' },
                              ] as const
                            ).map((d) => {
                              const active = timetableDensity === d.id;
                              return (
                                <button
                                  key={d.id}
                                  type="button"
                                  onClick={() => setTimetableDensity(d.id)}
                                  className={`h-[28px] px-2.5 rounded-md text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                                    active
                                      ? 'bg-white dark:bg-[#1E2A45] text-[#26356B] dark:text-[#DCE5FA] font-bold shadow-2xs'
                                      : 'text-[#5A6275] dark:text-[#9AA5BE] hover:text-[#141926] dark:hover:text-white font-medium'
                                  }`}
                                  title={`Hücre yoğunluğu: ${d.label}`}
                                >
                                  {d.label}
                                </button>
                              );
                            })}
                        </div>

                        {/* 1-Click Focus Mode Toggle (Collapses Sidebar + Pool together) */}
                        <button
                            type="button"
                            onClick={toggleFocusMode}
                            className={`btn-tactile h-[34px] px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              focusMode
                                ? 'bg-[#26356B] border-[#26356B] text-white hover:bg-[#1B2652]'
                                : 'bg-white dark:bg-[#182032] border-[#E6E3DC] dark:border-[#2C364D] text-[#353C4D] dark:text-[#E8EDF7] hover:bg-[#F7F6F2] dark:hover:bg-[#1F2940]'
                            }`}
                            title={focusMode ? 'Odak Modundan Çık (Esc)' : 'Odak Modu: Sol menü ve havuzu tek tıkla gizle'}
                        >
                            {focusMode ? <Minimize2 className="w-3.5 h-3.5 shrink-0" /> : <Maximize2 className="w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2] shrink-0" />}
                            <span>{focusMode ? 'Odak Açık' : 'Odak Modu'}</span>
                        </button>

                        {focusMode && (
                            <button
                                type="button"
                                onClick={() => autoDistributePro()}
                                disabled={distributeState.isRunning}
                                className="btn-tactile h-[34px] px-3 rounded-lg bg-[#26356B] hover:bg-[#1B2652] disabled:opacity-45 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                title="Otomatik Dağıtımı Başlat"
                            >
                                <Wand2 className={`w-3.5 h-3.5 shrink-0 ${distributeState.isRunning ? 'animate-spin' : ''}`} />
                                <span>{distributeState.isRunning ? 'Dağıtılıyor...' : unplacedCourses.length > 0 ? 'Otomatik Dağıt' : 'Kalite İyileştir'}</span>
                            </button>
                        )}
                        {manualHistory.length > 0 && (
                            <button
                                id="btn-timetable-undo"
                                type="button"
                                onClick={undoLastManualChange}
                                className="btn-tactile bg-white hover:bg-[#F7F6F2] border border-[#E6E3DC] hover:border-[#C7D0EE] text-[#353C4D] px-2.5 py-1 rounded-lg font-semibold text-xs flex items-center gap-1.5 h-[34px] cursor-pointer whitespace-nowrap"
                                title={`Geri Al: ${manualHistory[manualHistory.length - 1]?.label || ''} (Ctrl+Z)`}
                            >
                                <Undo2 className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
                                <span>Geri Al</span>
                                <span className="text-[10.5px] font-mono text-[#717889] tabular-nums">({manualHistory.length})</span>
                            </button>
                        )}
                        {redoHistory.length > 0 && (
                            <button
                                id="btn-timetable-redo"
                                type="button"
                                onClick={redoLastManualChange}
                                className="btn-tactile bg-white hover:bg-[#F7F6F2] border border-[#E6E3DC] hover:border-[#C7D0EE] text-[#353C4D] px-2.5 py-1 rounded-lg font-semibold text-xs flex items-center gap-1.5 h-[34px] cursor-pointer whitespace-nowrap"
                                title={`Yinele: ${redoHistory[redoHistory.length - 1]?.label || ''} (Ctrl+Shift+Z)`}
                            >
                                <Redo2 className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
                                <span className="hidden xl:inline">Yinele</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setIsSplitCompareOpen(true)}
                            className="btn-tactile bg-white hover:bg-[#F7F6F2] border border-[#E6E3DC] hover:border-[#D5D0C5] text-[#353C4D] px-2.5 py-1 rounded-lg font-semibold text-xs flex items-center gap-1.5 h-[34px] cursor-pointer whitespace-nowrap"
                            title="İki Öğretmen veya Sınıfı Yan Yana Karşılaştır"
                        >
                            <ArrowLeftRight className="w-3.5 h-3.5 text-[#717889] shrink-0" />
                            <span className="hidden 2xl:inline">Karşılaştır</span>
                        </button>
                        {/* Display & Zoom Settings Dropdown */}
                        <div className="relative">
                            <button 
                                id="btn-timetable-display-dropdown"
                                type="button"
                                onClick={() => { setDisplayMenuOpen(!displayMenuOpen); setViewMenuOpen(false); setActionsMenuOpen(false); setLockMenuOpen(false); }}
                                className="btn-tactile bg-white hover:bg-[#F7F6F2] border border-[#E6E3DC] hover:border-[#D5D0C5] text-[#353C4D] px-2.5 py-1 rounded-lg font-semibold text-xs flex items-center gap-1.5 h-[34px] touch-manipulation cursor-pointer whitespace-nowrap"
                                title="Tablo Ölçeği ve Görünüm Ayarları"
                            >
                                <Layers className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
                                <span>Görünüm</span>
                                <ChevronDown className={`w-3.5 h-3.5 text-[#717889] transition-transform duration-150 ${displayMenuOpen ? 'rotate-180 text-[#26356B]' : ''}`} />
                            </button>

                            {displayMenuOpen && (
                                <div className="absolute right-0 top-full mt-1.5 w-68 bg-white rounded-xl shadow-2xl ring-1 ring-slate-900/10 border border-slate-200 z-[100] overflow-hidden p-3 space-y-3">
                                    {/* Density Section */}
                                    <div>
                                        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                                            <span>Hücre Yoğunluğu</span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
                                            <button
                                                type="button"
                                                onClick={() => setTimetableDensity('compact')}
                                                className={`py-1.5 rounded-md text-xs font-semibold transition-all text-center cursor-pointer ${timetableDensity === 'compact' ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/80 font-bold' : 'text-slate-600 hover:text-slate-900'}`}
                                            >
                                                Sıkışık
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTimetableDensity('normal')}
                                                className={`py-1.5 rounded-md text-xs font-semibold transition-all text-center cursor-pointer ${timetableDensity === 'normal' ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/80 font-bold' : 'text-slate-600 hover:text-slate-900'}`}
                                            >
                                                Standart
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTimetableDensity('spacious')}
                                                className={`py-1.5 rounded-md text-xs font-semibold transition-all text-center cursor-pointer ${timetableDensity === 'spacious' ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/80 font-bold' : 'text-slate-600 hover:text-slate-900'}`}
                                            >
                                                Geniş
                                            </button>
                                        </div>
                                    </div>

                                    {/* Zoom Section */}
                                    <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tablo Ölçeği</span>
                                            <span className="text-xs font-bold text-indigo-600 tabular-nums">%{tableZoom}</span>
                                        </div>
                                        <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                                            <button 
                                                type="button"
                                                onClick={() => setTableZoom(prev => Math.max(40, prev - 10))} 
                                                className="p-1 hover:bg-slate-200 rounded text-slate-600 transition-colors cursor-pointer" 
                                                title="Küçült (-10%)"
                                            >
                                                <ZoomOut className="w-4 h-4" />
                                            </button>
                                            <input 
                                                type="range" 
                                                min="40" 
                                                max="150" 
                                                step="10"
                                                value={tableZoom} 
                                                onChange={(e) => setTableZoom(Number(e.target.value))} 
                                                className="flex-1 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                                            />
                                            <button 
                                                type="button"
                                                onClick={() => setTableZoom(prev => Math.min(150, prev + 10))} 
                                                className="p-1 hover:bg-slate-200 rounded text-slate-600 transition-colors cursor-pointer" 
                                                title="Büyüt (+10%)"
                                            >
                                                <ZoomIn className="w-4 h-4" />
                                            </button>
                                            <button 
                                                type="button"
                                                onClick={() => setTableZoom(100)} 
                                                className="text-[10px] font-bold text-indigo-600 hover:underline px-1 py-0.5 cursor-pointer"
                                                title="Varsayılana Sıfırla"
                                            >
                                                Sıfırla
                                            </button>
                                        </div>
                                    </div>

                                    {/* Toggle Options */}
                                    <div className="border-t border-[#E6E3DC] pt-2.5 space-y-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setShowMiniMatrix(!showMiniMatrix)}
                                            className={`w-full flex items-center justify-between p-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${showMiniMatrix ? 'bg-[#EDF0FA] text-[#26356B]' : 'hover:bg-[#F7F6F2] text-[#4B5263]'}`}
                                        >
                                            <div className="flex items-center gap-2">
                                                <Grid className={`w-4 h-4 ${showMiniMatrix ? 'text-[#26356B]' : 'text-[#717889]'}`} />
                                                <span>Mini Doluluk Matrisi</span>
                                            </div>
                                            <div className={`w-7 h-4 rounded-full transition-colors relative flex items-center px-0.5 ${showMiniMatrix ? 'bg-[#26356B] justify-end' : 'bg-[#D5D0C5] justify-start'}`}>
                                                <div className="w-3 h-3 rounded-full bg-white shadow-xs"></div>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setIsTimetableExpanded(!isTimetableExpanded)}
                                            className={`w-full flex items-center justify-between p-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${isTimetableExpanded ? 'bg-[#EDF0FA] text-[#26356B]' : 'hover:bg-[#F7F6F2] text-[#4B5263]'}`}
                                        >
                                            <div className="flex items-center gap-2">
                                                {isTimetableExpanded ? <Minimize2 className="w-4 h-4 text-[#26356B]" /> : <Maximize2 className="w-4 h-4 text-[#717889]" />}
                                                <span>Tam Genişlik (Havuzu Gizle)</span>
                                            </div>
                                            <div className={`w-7 h-4 rounded-full transition-colors relative flex items-center px-0.5 ${isTimetableExpanded ? 'bg-[#26356B] justify-end' : 'bg-[#D5D0C5] justify-start'}`}>
                                                <div className="w-3 h-3 rounded-full bg-white shadow-xs"></div>
                                            </div>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Actions & Operations Dropdown Menu */}
                        {/* Matrix Personalization (Density, Font, Color Studio) + MEB Quick Button */}
                        <MatrixPersonalizationPopover subjects={subjects} />

                        <button
                            type="button"
                            onClick={() => setMebWizardOpen(true)}
                            className="hidden xl:flex h-8 px-2.5 rounded-lg bg-[#EDF6F0] dark:bg-[#0F2922] hover:bg-[#E1F0E6] dark:hover:bg-[#14372D] border border-[#CAE4D4] dark:border-[#1E4F40] text-[#14432E] dark:text-[#6EE7B7] text-xs font-bold items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            title="MEB Hazır Haftalık Ders Çizelgesini Şubelere Dağıt"
                        >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>MEB Şablon</span>
                        </button>

                        <div className="relative">
                            <button 
                                id="btn-timetable-actions-dropdown"
                                type="button"
                                onClick={() => { setActionsMenuOpen(!actionsMenuOpen); setViewMenuOpen(false); setDisplayMenuOpen(false); setLockMenuOpen(false); }}
                                className="bg-white dark:bg-[#1D2433] hover:bg-slate-50 dark:hover:bg-[#232B3D] active:bg-slate-100 border border-slate-300 dark:border-[#283246] hover:border-slate-400 text-slate-700 dark:text-[#D5DDEB] px-3 py-1 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 h-[34px] touch-manipulation cursor-pointer whitespace-nowrap"
                                title="Tablo İşlemleri ve Kilit Yönetimi"
                            >
                                <Settings2 className="w-3.5 h-3.5 text-slate-600 dark:text-[#A9B4C9] shrink-0" />
                                <span className="font-bold text-slate-700 dark:text-[#D5DDEB]">İşlemler</span>
                                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${actionsMenuOpen ? 'rotate-180 text-indigo-600 dark:text-[#8EA4F4]' : ''}`} />
                            </button>

                            {actionsMenuOpen && (
                                <div className="absolute right-0 top-full mt-1.5 w-72 bg-white rounded-xl shadow-2xl ring-1 ring-[#141926]/10 border border-[#E6E3DC] z-[100] overflow-hidden py-1.5 divide-y divide-[#ECE9E2]">
                                    <div className="px-3.5 py-2 flex items-center justify-between text-[11px] text-[#717889]">
                                        <span className="font-semibold text-[#141926]">Kilit &amp; Dağıtım Yönetimi</span>
                                        <span className="font-mono tabular-nums text-[#B45309] font-semibold">
                                            {countLockedLessonBlocks(schedules, classSchedules, roomSchedules, lockedCells, parseCellData)} kilitli blok
                                        </span>
                                    </div>
                                    <div className="py-1">
                                        <button
                                            type="button"
                                            disabled={distributeState.isRunning}
                                            onClick={() => {
                                              setActionsMenuOpen(false);
                                              autoDistributePro({ redistributeUnlockedOnly: true });
                                            }}
                                            className="w-full text-left px-3.5 py-2 text-xs font-bold hover:bg-[#EDF0FA] text-[#26356B] flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                                        >
                                            <div className="w-7 h-7 rounded-lg bg-[#EDF0FA] border border-[#C7D0EE] text-[#26356B] flex items-center justify-center shrink-0">
                                                <Wand2 className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-[#141926]">Kilitlileri Koru &amp; Yeniden Dağıt</div>
                                                <div className="text-[10px] text-[#717889] font-normal">Sabit derslere dokunmadan açıkları optimize et</div>
                                            </div>
                                        </button>

                                        <button 
                                            type="button"
                                            onClick={() => { handleLockAll(); setActionsMenuOpen(false); }} 
                                            className="w-full text-left px-3.5 py-2 text-xs font-bold hover:bg-[#FEF7EC] text-[#353C4D] hover:text-[#B45309] flex items-center gap-2.5 transition-colors cursor-pointer"
                                        >
                                            <div className="w-7 h-7 rounded-lg bg-[#FEF7EC] border border-[#E7C697] text-[#B45309] flex items-center justify-center shrink-0">
                                                <Lock className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-[#141926]">Tümünü Kilitle</div>
                                                <div className="text-[10px] text-[#717889] font-normal">Yerleşmiş tüm ders bloklarını sabitle</div>
                                            </div>
                                        </button>

                                        <button 
                                            type="button"
                                            onClick={() => { handleUnlockAll(); setActionsMenuOpen(false); }} 
                                            className="w-full text-left px-3.5 py-2 text-xs font-bold hover:bg-[#FEF2F2] text-[#353C4D] hover:text-[#B91C1C] flex items-center gap-2.5 transition-colors cursor-pointer"
                                        >
                                            <div className="w-7 h-7 rounded-lg bg-[#FEF2F2] border border-[#F0D3D7] text-[#B91C1C] flex items-center justify-center shrink-0">
                                                <Unlock className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-[#141926]">Tüm Kilitleri Aç</div>
                                                <div className="text-[10px] text-[#717889] font-normal">Tablodaki tüm kart kilitlerini kaldır</div>
                                            </div>
                                        </button>
                                    </div>

                                    <div className="py-1">
                                        <button 
                                            type="button"
                                            onClick={() => { setActionsMenuOpen(false); handleClearAllToPool(); }} 
                                            className="w-full text-left px-3.5 py-2 text-xs font-bold hover:bg-rose-50 text-rose-700 flex items-center gap-2.5 transition-colors cursor-pointer"
                                        >
                                            <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                                                <Eraser className="w-4 h-4 text-rose-600" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-rose-700">Havuza Geri Aktar</div>
                                                <div className="text-[10px] text-slate-500 font-normal">Kilitli olmayan dersleri temizle</div>
                                            </div>
                                        </button>
                                    </div>

                                    <div className="py-1">
                                        <button 
                                            type="button"
                                            onClick={() => { setActionsMenuOpen(false); setExportMenuOpen(true); }} 
                                            className="w-full text-left px-3.5 py-2 text-xs font-bold hover:bg-emerald-50 text-emerald-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                                        >
                                            <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                                <Printer className="w-4 h-4 text-emerald-700" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-emerald-800">Çıktı & Rapor Al</div>
                                                <div className="text-[10px] text-slate-500 font-normal">PDF ve Excel formatında aktar</div>
                                            </div>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>


                <div 
                  ref={matrixScrollRef}
                  className="flex-1 overflow-auto bg-[#F7F6F2] dark:bg-[#0D111A] p-2 custom-scrollbar select-none relative"
                >
                   {/* Floating Drag Ghost Card (60fps, warm porcelain tactile lift) */}
                   {activeDragging && (() => {
                     const ghostSpec = getSubjectColorSpec(activeDragging.subject, activeDragging.cardData?.isElective, matrixPrefs);
                     return (
                       <div
                         ref={matrixDragGhostRef}
                         style={{
                           transform: `translate3d(${matrixPointerPosRef.current.x + 14}px, ${matrixPointerPosRef.current.y + 14}px, 0)`,
                         }}
                         className={`fixed top-0 left-0 z-[9999] pointer-events-none select-none backdrop-blur-xs border shadow-xl rounded-xl px-3 py-2 min-w-[136px] max-w-[224px] ring-1 ring-[#26356B]/25 ${ghostSpec.cardClass}`}
                       >
                         <div className="flex items-center justify-between gap-2">
                           <span className="font-bold text-xs truncate">
                             {activeDragging.subject || 'Ders'}
                           </span>
                           <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md shrink-0 tabular-nums ${ghostSpec.metaChipClass}`}>
                             {activeDragging.hours}s
                           </span>
                         </div>
                         <div className={`text-[10.5px] truncate mt-0.5 font-medium ${ghostSpec.subTextClass}`}>
                           {previewType === 'teacher'
                             ? (activeDragging.cardData?.classes || []).join(', ')
                             : (activeDragging.cardData?.teachers || []).join(', ')}
                         </div>
                       </div>
                     );
                   })()}

                   {/* Floating Zero-Layout-Shift Editorial Drag Guide Bar */}
                   {activeDragging && (
                     <div className="fixed bottom-5 left-1/2 -translate-x-1/2 max-w-[92vw] bg-[#141926]/95 backdrop-blur-md text-white px-4 py-2.5 rounded-2xl shadow-2xl border border-white/10 flex flex-wrap items-center justify-center gap-3 text-xs z-[140] pointer-events-none">
                       <div className="flex items-center gap-2 flex-wrap">
                         <span className="font-medium text-white/60">Taşınan:</span>
                         <span className="font-bold text-white">{activeDragging.subject || 'Ders'}</span>
                         <span className="text-white/75 tabular-nums font-mono text-[11px]">
                           {activeDragging.hours}s
                           {activeDragging.cardData?.classes?.length > 0 ? ` · ${activeDragging.cardData.classes.join(', ')}` : ''}
                           {activeDragging.cardData?.teachers?.length > 0 ? ` · ${activeDragging.cardData.teachers.join(', ')}` : ''}
                         </span>
                       </div>

                       {hoveredDropTarget ? (
                         <div className="flex items-center gap-2 bg-white/10 px-3 py-1 rounded-xl border border-white/15">
                           <span className="font-semibold text-white/90 tabular-nums">
                             {hoveredDropTarget.rowKey} · {schoolSettings.weekDays[hoveredDropTarget.dIdx]?.name} {hoveredDropTarget.pIdx + 1}. Ders
                           </span>
                           {hoveredDropTarget.evaluation.status === 'valid' && (
                             <span className="flex items-center gap-1 text-emerald-300 font-semibold">
                               <CheckCircle2 className="w-3.5 h-3.5" />
                               Boş saate taşı
                             </span>
                           )}
                           {hoveredDropTarget.evaluation.status === 'swap' && (
                             <span className="flex items-center gap-1 text-amber-300 font-semibold">
                               <ArrowLeftRight className="w-3.5 h-3.5" />
                               {hoveredDropTarget.evaluation.reason || 'Takas / Havuza Al'}
                             </span>
                           )}
                           {hoveredDropTarget.evaluation.status === 'invalid' && (
                             <span className="flex items-center gap-1 text-rose-300 font-semibold">
                               <AlertCircle className="w-3.5 h-3.5" />
                               {hoveredDropTarget.evaluation.reason || 'Kısıtlı / Çakışma'}
                             </span>
                           )}
                         </div>
                       ) : poolDragOver ? (
                         <span className="text-amber-300 font-semibold">
                           Bırakarak dağıtım havuzuna aktar
                         </span>
                       ) : (
                         <span className="text-[11px] text-white/75">
                           Yeşil: Uygun · Kehribar: Takas / Havuza Al · Esc: İptal
                         </span>
                       )}
                     </div>
                   )}

                   {highlightedSmartSlots && (
                      <div className="mb-2 px-3.5 py-2 rounded-xl bg-[#EDF6F0] dark:bg-[#0F2922] border border-[#CAE4D4] dark:border-[#1E4F40] flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-[#14432E] dark:text-[#A7F3D0] font-semibold">
                          <Sparkles className="w-4 h-4 text-[#15694B] dark:text-[#34D399] shrink-0" />
                          <span>
                            <strong>{highlightedSmartSlots.rowKey}</strong> için en uygun {highlightedSmartSlots.slots.length} boş slot vurgulandı — taşımak için yeşil bir hücreye tıklayın.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setHighlightedSmartSlots(null)}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#161B26] border border-[#CAE4D4] dark:border-[#1E4F40] text-[11px] font-bold text-[#14432E] dark:text-[#A7F3D0] cursor-pointer shrink-0"
                        >
                          Temizle
                        </button>
                      </div>
                   )}

                   <table id="timetable-matrix" className="w-full border-collapse bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] rounded-xl overflow-hidden origin-top-left hidden md:table" style={tableZoom !== 100 ? { zoom: tableZoom / 100 } : undefined}>
                      <thead className="sticky top-0 z-40 bg-[#F7F6F2] dark:bg-[#1B2231] text-[#353C4D] dark:text-[#D5DDEB]">
                         <tr>
                            <th rowSpan="2" className="sticky left-0 z-50 border-r border-b border-[#DCD7CC] dark:border-[#283246] py-2 px-3 w-36 md:w-44 text-left font-bold bg-[#F0EFEA] dark:bg-[#1D2433] text-[#141926] dark:text-[#F1F4F9] text-xs">
                               <div className="flex items-center justify-between">
                                  <span>{previewType === 'teacher' ? 'Öğretmen' : previewType === 'class' ? 'Sınıf' : previewType === 'room' ? 'Derslik' : 'Ders'}</span>
                               </div>
                            </th>
                            {schoolSettings.weekDays.filter(d=>d.active).map((d, dIndex) => {
                               const dayTints = [
                                 'bg-[#EDF0FA]/70 text-[#1D2A59] dark:bg-[#1B2440] dark:text-[#C7D2FE]',
                                 'bg-[#EDF6F0]/75 text-[#14432E] dark:bg-[#122922] dark:text-[#A7F3D0]',
                                 'bg-[#FBF4E8]/80 text-[#593310] dark:bg-[#2C2113] dark:text-[#FDE68A]',
                                 'bg-[#F3F0FA]/75 text-[#352363] dark:bg-[#231C38] dark:text-[#DDD6FE]',
                                 'bg-[#ECF6F6]/75 text-[#134447] dark:bg-[#122A2E] dark:text-[#99F6E4]',
                                 'bg-[#FBF0F1]/75 text-[#5C1A26] dark:bg-[#311A22] dark:text-[#FBCFE8]',
                                 'bg-[#F3F7EC]/75 text-[#2F4414] dark:bg-[#1E2A14] dark:text-[#D9F99D]',
                               ];
                               const theme = dayTints[dIndex % dayTints.length];
                               return (
                                 <th 
                                   key={d.id} 
                                   colSpan={d.periods} 
                                   className={`border-r border-b border-[#DCD7CC] dark:border-[#283246] py-1.5 px-2 font-bold text-center ${theme} text-xs`}
                                 >
                                   <div className="flex items-center justify-center gap-1.5">
                                      <span>{d.name}</span>
                                      <span className="text-[10px] font-mono tabular-nums font-medium opacity-70">
                                         · {d.periods}s
                                      </span>
                                   </div>
                                 </th>
                               );
                            })}
                         </tr>
                         <tr>
                            {(() => {
                              const liveBellSlots = getBellSchedule(schoolSettings);
                              return schoolSettings.weekDays.filter(d=>d.active).map((d) => 
                               Array.from({length: d.periods}).map((_, i) => {
                                 const isLastPeriodOfDay = i === d.periods - 1;
                                 const bellLabel = liveBellSlots[i]?.start || schoolSettings.lessonTimes[i]?.start;
                                 return (
                                   <th 
                                     key={`${d.id}-${i}`} 
                                     className={`border-b border-[#E2DED5] dark:border-[#283246] py-1 px-1 text-[10px] font-semibold text-center bg-[#FAF9F6] dark:bg-[#161B26] text-[#717889] dark:text-[#8290A8] min-w-[54px] md:min-w-[68px] tabular-nums ${
                                       isLastPeriodOfDay ? 'border-r border-[#CFCAC0] dark:border-[#37435C]' : 'border-r border-[#ECE9E2] dark:border-[#232B3D]'
                                     }`}
                                   >
                                     <span className="font-mono font-bold text-[#353C4D] dark:text-[#D5DDEB]">{(i+1)}</span>
                                     {matrixPrefs.showBellTimes && bellLabel && (
                                       <>
                                         <br/>
                                         <span className="text-[8.5px] font-mono font-normal text-[#8B91A1] dark:text-[#6E7C96]">{bellLabel}</span>
                                       </>
                                     )}
                                   </th>
                                 );
                               })
                             );
                            })()}
                         </tr>
                      </thead>
                      <tbody className="text-[10px] md:text-xs">
                         {(() => {
                            const dataMaster = previewType === 'teacher' ? schedules : previewType === 'class' ? classSchedules : previewType === 'room' ? roomSchedules : subjectSchedules;
                            const allRowKeys = previewType === 'teacher' ? teachers : previewType === 'class' ? classes : previewType === 'room' ? rooms : subjects;
                            const activeDays = schoolSettings.weekDays.filter(d => d.active);

                            const filteredRowKeys = allRowKeys.filter(key => {
                               if (!timetableSearchQuery.trim()) return true;
                               return key.toLowerCase().includes(timetableSearchQuery.toLowerCase().trim());
                            });

                            const effectiveDensityKey =
                              matrixPrefs.density === 'compact'
                                ? 'compact'
                                : matrixPrefs.density === 'comfortable'
                                  ? 'spacious'
                                  : timetableDensity;

                            const fontScaleTop =
                              matrixPrefs.fontSize === 'sm'
                                ? 'text-[10px] leading-tight'
                                : matrixPrefs.fontSize === 'lg'
                                  ? 'text-xs md:text-[13.5px] leading-tight'
                                  : 'text-[11px] md:text-xs leading-tight';

                            const fontScaleBottom =
                              matrixPrefs.fontSize === 'sm'
                                ? 'text-[8px] leading-tight'
                                : matrixPrefs.fontSize === 'lg'
                                  ? 'text-[10px] md:text-[11px] leading-tight'
                                  : 'text-[8.5px] md:text-[9.5px] leading-tight';

                            const densityConfig = {
                               compact: {
                                  cellMinH: "min-h-[38px]",
                                  cellPadding: "p-0.5",
                                  topText: fontScaleTop,
                                  bottomText: fontScaleBottom,
                                  subText: "text-[7px]",
                                  badgeSize: "text-[7.5px] px-1 py-0.2",
                                  emptyMinH: "min-h-[38px]",
                                  rowHeaderPadding: "p-1.5",
                               },
                               normal: {
                                  cellMinH: "min-h-[46px] md:min-h-[52px]",
                                  cellPadding: "p-1",
                                  topText: fontScaleTop,
                                  bottomText: fontScaleBottom,
                                  subText: "text-[7.5px] md:text-[8px]",
                                  badgeSize: "text-[8px] px-1 py-0.2",
                                  emptyMinH: "min-h-[44px] md:min-h-[52px]",
                                  rowHeaderPadding: "p-2",
                               },
                               spacious: {
                                  cellMinH: "min-h-[58px] md:min-h-[64px]",
                                  cellPadding: "p-1.5",
                                  topText: fontScaleTop,
                                  bottomText: fontScaleBottom,
                                  subText: "text-[8.5px] md:text-[9px]",
                                  badgeSize: "text-[9px] px-1.5 py-0.5",
                                  emptyMinH: "min-h-[56px] md:min-h-[62px]",
                                  rowHeaderPadding: "p-2.5",
                               },
                            }[effectiveDensityKey];

                            if (filteredRowKeys.length === 0) {
                               return (
                                  <tr>
                                     <td colSpan={1 + activeDays.reduce((acc, d) => acc + d.periods, 0)} className="py-12 text-center bg-slate-50/50">
                                        <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                                           <Search className="w-8 h-8 opacity-40 text-slate-400" />
                                           <span className="text-xs font-bold text-slate-600">"{timetableSearchQuery}" aramasına uygun satır bulunamadı</span>
                                           <button 
                                              onClick={() => setTimetableSearchQuery('')} 
                                              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                                           >
                                              Filtreyi Temizle
                                           </button>
                                        </div>
                                     </td>
                                  </tr>
                                );
                            }

                            return filteredRowKeys.map((rowKey, rIdx) => {
                               // Calculate workload hours
                               let placedHours = 0;
                               activeDays.forEach(day => {
                                   const absD = day.id - 1;
                                   for (let p = 0; p < day.periods; p++) {
                                       if (dataMaster[rowKey]?.[absD]?.[p]) placedHours++;
                                   }
                               });

                               const unplacedCount = unplacedCourses.filter(c => {
                                   if (previewType === 'teacher') return c.teachers?.some((t: string) => normalizeTeacherName(t, teachers, shortNames) === normalizeTeacherName(rowKey, teachers, shortNames));
                                   if (previewType === 'class') return c.classes?.includes(rowKey);
                                   if (previewType === 'room') return c.rooms?.includes(rowKey);
                                   if (previewType === 'subject') return normalizeSubjectName(c.subject, subjects, shortNames) === normalizeSubjectName(rowKey, subjects, shortNames);
                                   return false;
                               }).length;

                               const unplacedHours = unplacedCourses.filter(c => {
                                   if (previewType === 'teacher') return c.teachers?.some((t: string) => normalizeTeacherName(t, teachers, shortNames) === normalizeTeacherName(rowKey, teachers, shortNames));
                                   if (previewType === 'class') return c.classes?.includes(rowKey);
                                   if (previewType === 'room') return c.rooms?.includes(rowKey);
                                   if (previewType === 'subject') return normalizeSubjectName(c.subject, subjects, shortNames) === normalizeSubjectName(rowKey, subjects, shortNames);
                                   return false;
                               }).reduce((sum, c) => sum + (c.hours || 1), 0);

                               const totalHours = placedHours + unplacedHours;
                               const pct = totalHours > 0 ? Math.round((placedHours / totalHours) * 100) : 100;
                               const isHighlighted = highlightedEntity === rowKey;

                               return (
                                 <tr 
                                   key={rowKey} 
                                   id={`row-${previewType}-${rowKey}`}
                                   className={`border-b border-[#EAE7DF] dark:border-[#232B3D] hover:bg-[#EDF0FA]/25 dark:hover:bg-[#1E2A45]/30 group transition-colors duration-150 ${isHighlighted ? 'bg-[#EDF0FA]/70 dark:bg-[#1E2A45]/70 ring-1 ring-[#26356B] dark:ring-[#5E7CE2]' : ''}`}
                                 >
                                    <td className={`border-r border-[#DCD7CC] dark:border-[#2B354C] ${densityConfig.rowHeaderPadding} font-bold text-[#141926] dark:text-[#E8EDF7] bg-white dark:bg-[#141926] sticky left-0 z-30 group-hover:bg-[#FAF9F6] dark:group-hover:bg-[#1A2132] relative cursor-pointer transition-colors`} onClick={() => { setConstraintTargets([]); setShowConstraintTargets(false); setConstraintModal({ type: previewType === 'subject' ? 'subjects' : previewType, name: rowKey }); setModalPoolForm({ editingBlock: null, teachers: previewType === 'teacher' ? [rowKey] : [], classes: previewType === 'class' ? [rowKey] : [], rooms: previewType === 'room' ? [rowKey] : [], subject: previewType === 'subject' ? rowKey : '', format: '2', editingId: null }); }}>
                                        <div className="flex flex-col gap-1">
                                           <div className="flex justify-between items-center">
                                              <span className="truncate pr-5 flex items-center gap-1.5 text-[#1D2A59] dark:text-[#DCE5FA] group-hover:text-[#26356B] dark:group-hover:text-white font-bold text-xs">
                                                  {rowKey}
                                                  {unplacedCount > 0 && (
                                                      <span className="text-[#B91C1C] dark:text-[#FCA5A5] font-mono tabular-nums text-[10px] font-bold shrink-0" title={`Havuzda bekleyen ${unplacedCount} kart (${unplacedHours} saat)`}>
                                                        +{unplacedCount}
                                                      </span>
                                                  )}
                                                  <Plus className="w-3 h-3 text-[#26356B]/50 dark:text-[#9DB2F2]/60 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" title="Kart oluştur / Koşullar" />
                                              </span>
                                              <div className="absolute right-1 top-0 bottom-0 flex items-center opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-l from-white via-white dark:from-[#1A2132] dark:via-[#1A2132] to-transparent pl-4" onClick={e => e.stopPropagation()}>
                                                  <button onClick={() => toggleRowLock(rowKey)} className="p-1 hover:bg-[#F0EFEA] dark:hover:bg-[#242E46] rounded text-[#717889] dark:text-[#9AA5BE] hover:text-[#141926] dark:hover:text-white cursor-pointer" title="Satırdaki dersleri kilitle/aç"><Lock className="w-3 h-3"/></button>
                                                  <button onClick={() => clearRowToPool(rowKey)} className="p-1 hover:bg-[#FEF2F2] dark:hover:bg-[#3A1B20] rounded text-[#717889] dark:text-[#9AA5BE] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] cursor-pointer" title="Kilitli olmayanları havuza aktar"><Eraser className="w-3 h-3"/></button>
                                              </div>
                                           </div>

                                           {/* Workload Progress Indicator */}
                                           {totalHours > 0 && (
                                             <div className="flex items-center gap-1.5 mt-0.5" title={`Haftalık Doluluk: ${placedHours} / ${totalHours} saat (%${pct})`}>
                                                <div className="w-14 h-1 bg-[#EAE7DF] dark:bg-[#242C3F] rounded-full overflow-hidden shrink-0">
                                                   <div 
                                                     className={`h-full rounded-full transition-all duration-300 ${pct === 100 ? 'bg-[#15694B] dark:bg-[#34D399]' : pct > 75 ? 'bg-[#26356B] dark:bg-[#6E8CE8]' : 'bg-[#B45309] dark:bg-[#FBBF24]'}`} 
                                                     style={{ width: `${pct}%` }}
                                                   ></div>
                                                </div>
                                                <span className="text-[9.5px] font-mono tabular-nums font-semibold text-[#717889] dark:text-[#8E9AB2] shrink-0">
                                                   {placedHours}/{totalHours}s
                                                </span>
                                             </div>
                                           )}

                                           {/* Mini Weekly Constraint & Occupancy Matrix */}
                                           {showMiniMatrix && (() => {
                                               const typeConstraints = constraints[previewType === 'teacher' ? 'teachers' : previewType === 'class' ? 'classes' : previewType === 'room' ? 'rooms' : 'subjects'][rowKey] || [];
                                               const maxPeriodsAcrossDays = Math.max(...activeDays.map(d => d.periods), 1);
                                               return (
                                                  <div className="flex flex-col gap-[1px] mt-0.5 bg-slate-50 border border-slate-200/90 rounded p-1 w-fit select-none" title="Haftalık Koşul ve Doluluk (Kırmızı: Kapalı, Yeşil: Boş/Kullanılabilir, Gri: Dolu)">
                                                     <div className="flex gap-[2px] items-center">
                                                        <span className="w-4 shrink-0 text-[6.5px] font-black text-slate-400 text-center">G</span>
                                                        <div className="flex gap-[1.5px]">
                                                           {Array.from({length: maxPeriodsAcrossDays}).map((_, pIdx) => (
                                                              <span key={pIdx} className="w-1.5 h-1.5 flex items-center justify-center text-[6.5px] font-bold text-slate-400 leading-none">
                                                                 {pIdx + 1}
                                                              </span>
                                                           ))}
                                                        </div>
                                                     </div>
                                                     {activeDays.map((day) => (
                                                         <div key={day.id} className="flex gap-[2px] items-center">
                                                             <span className="w-4 shrink-0 text-[7px] font-bold text-slate-500 text-left truncate leading-none" title={day.name}>{day.name.slice(0, 2)}</span>
                                                             <div className="flex gap-[1.5px]">
                                                                 {Array.from({length: maxPeriodsAcrossDays}).map((_, pIdx) => {
                                                                     if (pIdx >= day.periods) {
                                                                         return <div key={pIdx} className="w-1.5 h-1.5 opacity-0"></div>;
                                                                     }
                                                                     const isClosed = typeConstraints.includes(`${day.id - 1}-${pIdx}`);
                                                                     const hasLesson = !!dataMaster[rowKey]?.[day.id - 1]?.[pIdx];
                                                                     let cellColorClass = 'bg-emerald-500';
                                                                     if (isClosed) cellColorClass = 'bg-rose-500';
                                                                     else if (hasLesson) cellColorClass = 'bg-slate-400';
                                                                     return (
                                                                         <div 
                                                                             key={pIdx} 
                                                                             title={`${day.name} ${pIdx+1}. Ders: ${isClosed ? 'Kapalı/Kısıtlı' : hasLesson ? 'Dolu' : 'Boş'}`} 
                                                                             className={`w-1.5 h-1.5 rounded-[1px] ${cellColorClass}`}
                                                                         ></div>
                                                                     );
                                                                 })}
                                                             </div>
                                                         </div>
                                                     ))}
                                                  </div>
                                               );
                                           })()}
                                        </div>
                                    </td>
                                    {activeDays.map((day) => {
                                       const absDIdx = day.id - 1;
                                       let cells = [];
                                       let pIdx = 0;
                                       while (pIdx < day.periods) {
                                           let cellVal = dataMaster[rowKey]?.[absDIdx]?.[pIdx];
                                           if (!cellVal && previewType === 'teacher') {
                                               const shortT = shortNames[rowKey];
                                               if (shortT && schedules[shortT]?.[absDIdx]?.[pIdx]) {
                                                   cellVal = schedules[shortT][absDIdx][pIdx];
                                               } else {
                                                   for (const cSched of Object.values(classSchedules || {})) {
                                                       const cCell = cSched?.[absDIdx]?.[pIdx];
                                                       if (cCell) {
                                                           const cParsed = parseCellData(cCell);
                                                           if (cParsed && cParsed.teachers?.some((t: string) => normalizeTeacherName(t, teachers, shortNames) === normalizeTeacherName(rowKey, teachers, shortNames))) {
                                                               cellVal = cCell;
                                                               break;
                                                           }
                                                       }
                                                   }
                                               }
                                           } else if (!cellVal && previewType === 'subject') {
                                               const shortS = shortNames[rowKey];
                                               if (shortS && subjectSchedules[shortS]?.[absDIdx]?.[pIdx]) {
                                                   cellVal = subjectSchedules[shortS][absDIdx][pIdx];
                                               }
                                           }
                                           const cData = cellVal ? parseCellData(cellVal) : null;
                                           let isClosed = false;

                                           if (previewType === "teacher") isClosed = constraints.teachers[rowKey]?.includes(`${absDIdx}-${pIdx}`);
                                           else if (previewType === "class") isClosed = constraints.classes[rowKey]?.includes(`${absDIdx}-${pIdx}`);
                                           else if (previewType === "room") isClosed = constraints.rooms[rowKey]?.includes(`${absDIdx}-${pIdx}`);
                                           else if (previewType === "subject") isClosed = constraints.subjects[rowKey]?.includes(`${absDIdx}-${pIdx}`);

                                           if (cData && cellVal !== "") {
                                               let blockSize = 1;
                                               while (pIdx + blockSize < day.periods && dataMaster[rowKey]?.[absDIdx]?.[pIdx + blockSize] === cellVal) {
                                                   blockSize++;
                                               }
                                               
                                               let topText = "";
                                               let bottomText = "";
                                               let subText = "";
                                               
                                               if (previewType === "teacher") {
                                                   topText = cData.classes.join(", ");
                                                   bottomText = cData.subject;
                                                   subText = cData.rooms?.length > 0 ? cData.rooms.join(", ") : "";
                                               } else if (previewType === "class") {
                                                   topText = cData.subject;
                                                   bottomText = cData.teachers.join(", ");
                                                   subText = cData.rooms?.length > 0 ? cData.rooms.join(", ") : "";
                                               } else if (previewType === "room") {
                                                   topText = cData.teachers.join(", ");
                                                   bottomText = cData.classes.join(", ");
                                                   subText = cData.subject;
                                               } else {
                                                   topText = cData.teachers.join(", ");
                                                   bottomText = cData.classes.join(", ");
                                                   subText = cData.rooms?.length > 0 ? cData.rooms.join(", ") : "";
                                               }
                                               const cClass = getColorForSubject(cData.subject);
                                               
                                               const lockEntity = previewType === "teacher" ? (cData.teachers[0] || rowKey) : previewType === "class" ? (cData.classes[0] || rowKey) : previewType === "room" ? (cData.rooms[0] || rowKey) : (cData.teachers[0] || rowKey);
                                               const isLocked = isCardBlockLocked(lockedCells, cData, absDIdx, pIdx, blockSize, rowKey);

                                               const conflictInfo = checkCellConflict(cData, absDIdx, pIdx, blockSize);
                                               const hasConflict = conflictInfo.hasConflict;
                                               const conflictTooltip = hasConflict ? "Çakışma / Kural Uyarısı:\n• " + conflictInfo.reasons.join("\n• ") : undefined;

                                               const hData = heatmapOverlayActive ? getSlotHeatmapData(absDIdx, pIdx) : null;
                                               const hColor = hData ? getHeatmapColor(hData.activeIntensity, heatmapOverlayOpacity) : null;
                                               const isSelectedForSwap = mobileSelectedForSwap && mobileSelectedForSwap.sourceEntity === rowKey && mobileSelectedForSwap.sourceDIdx === absDIdx && mobileSelectedForSwap.sourcePIdx === pIdx;
                                               const isHoveredDropCell = Boolean(hoveredDropTarget && hoveredDropTarget.rowKey === rowKey && hoveredDropTarget.dIdx === absDIdx && hoveredDropTarget.pIdx === pIdx);
                                               const isRelevantRow = Boolean(
                                                 activeDragging && (
                                                   (activeDragging.source === 'timetable' && activeDragging.sourceEntity === rowKey) ||
                                                   (activeDragging.source === 'pool' && (
                                                     (previewType === 'teacher' && activeDragging.cardData?.teachers?.some((t: string) => t === rowKey || normalizeTeacherName(t, teachers, shortNames) === normalizeTeacherName(rowKey, teachers, shortNames))) ||
                                                     (previewType === 'class' && activeDragging.cardData?.classes?.includes(rowKey)) ||
                                                     (previewType === 'room' && (!activeDragging.cardData?.rooms?.length || activeDragging.cardData?.rooms?.includes(rowKey)))
                                                   ))
                                                 )
                                               );
                                               const compatStatus = isRelevantRow ? getCellCompatibility(rowKey, absDIdx, pIdx, blockSize, cellVal) : null;
                                               const dragCellClass = isHoveredDropCell
                                                 ? hoveredDropTarget?.evaluation.status === 'valid'
                                                   ? 'droppable-valid'
                                                   : hoveredDropTarget?.evaluation.status === 'swap'
                                                   ? (hoveredDropTarget?.evaluation.isPerfectSwap ? 'droppable-swap' : 'droppable-displace')
                                                   : 'droppable-invalid'
                                                 : compatStatus === 'source'
                                                 ? 'cell-compat-source'
                                                 : compatStatus === 'swap'
                                                 ? 'cell-compat-swap'
                                                 : compatStatus === 'invalid'
                                                 ? 'cell-compat-invalid'
                                                 : '';

                                               const cellSpec = getSubjectColorSpec(cData.subject, cData.isElectiveGroup, matrixPrefs);
                                               const displaySubject =
                                                 matrixPrefs.showShortNames && shortNames[cData.subject]
                                                   ? shortNames[cData.subject]
                                                   : cData.subject;
                                               if (previewType === 'teacher') bottomText = displaySubject;
                                               else if (previewType === 'class') topText = displaySubject;
                                               else if (previewType === 'room') subText = displaySubject;
                                               if (!matrixPrefs.showRoom && previewType !== 'room') subText = '';

                                               const isLastOfDay = pIdx + blockSize >= day.periods;

                                               cells.push(
                                                    <td key={`${rowKey}-${absDIdx}-${pIdx}`} colSpan={blockSize}
                                                        data-matrix-drop-zone="cell"
                                                        data-row-key={rowKey}
                                                        data-day-idx={absDIdx}
                                                        data-period-idx={pIdx}
                                                        data-block-size={blockSize}
                                                        className={`${isLastOfDay ? 'border-r border-[#CFCAC0] dark:border-[#37435C]' : 'border-r border-[#ECE9E2] dark:border-[#232B3D]'} p-[2px] relative transition-colors duration-150 ${dragCellClass}`}
                                                        style={heatmapOverlayActive && hColor ? { backgroundColor: hColor.bg } : {}}
                                                        onClick={(e) => handleCellClick(e, rowKey, absDIdx, pIdx, cellVal, blockSize, isClosed)}
                                                        onContextMenu={(e) => {
                                                          e.preventDefault();
                                                          e.stopPropagation();
                                                          const smartSlots = findSmartSlotsForLesson({
                                                            teachers: cData.teachers || [],
                                                            classes: cData.classes || [],
                                                            subject: cData.subject || '',
                                                            blockSize,
                                                            schedules,
                                                            classSchedules,
                                                            constraints,
                                                            schoolSettings,
                                                            excludeSlot: { dayIndex: absDIdx, periodIndex: pIdx },
                                                          });
                                                          setMatrixContextMenu({
                                                            x: e.clientX,
                                                            y: e.clientY,
                                                            rowEntity: rowKey,
                                                            dayIndex: absDIdx,
                                                            dayName: day.name,
                                                            periodIndex: pIdx,
                                                            isOccupied: true,
                                                            isLocked,
                                                            blockSize,
                                                            subject: cData.subject,
                                                            secondaryLabel: bottomText,
                                                            rawCell: cellVal,
                                                            smartSlots,
                                                            compatiblePoolCards: [],
                                                          });
                                                        }}
                                                        onMouseEnter={() => { if (heatmapOverlayActive) setHighlightedHeatmapPeriod({ dayId: absDIdx, pIdx }); }}>
                                                       <div
                                                            onPointerDown={(e) => {
                                                              if (previewType === 'subject') return;
                                                              startMatrixPointerDrag(e, {
                                                                source: 'timetable',
                                                                cardData: cData,
                                                                blockSize: blockSize || 1,
                                                                sourceEntity: rowKey,
                                                                dIdx: absDIdx,
                                                                pIdx,
                                                                targetValue: cellVal,
                                                              });
                                                            }}
                                                            title={conflictTooltip || (isLocked ? 'Kilitli ders' : 'Taşımak için sürükleyin')}
                                                            className={`h-full w-full ${densityConfig.cellMinH} ${densityConfig.cellPadding} flex flex-col justify-between items-center relative group/cell transition-all duration-150 select-none outline-none border rounded-lg ${cellSpec.cardClass} ${hasConflict ? "ring-1 ring-[#B91C1C]/80 border-[#DC2626]/75 bg-[#FEF2F2]" : ""} ${isLocked ? "ring-1 ring-[#B45309]/45 ring-inset cursor-not-allowed" : "cursor-grab active:cursor-grabbing"} ${isSelectedForSwap ? 'ring-2 ring-[#26356B] bg-[#EDF0FA]' : ''} hover:brightness-[0.975]`}>
                                                          
                                                          {/* Top Quiet Indicators + Direct 1-Click Unlock on Locked Cards */}
                                                           <div className="w-full flex items-center justify-between gap-1 leading-none px-0.5">
                                                              <div className="flex items-center gap-0.5 shrink-0">
                                                                 {hasConflict && (
                                                                    <span className="bg-[#B91C1C] text-white rounded-md p-0.5 flex items-center justify-center shrink-0 pointer-events-none" title={conflictTooltip}>
                                                                       <AlertTriangle className="w-2.5 h-2.5" />
                                                                    </span>
                                                                 )}
                                                                 {isLocked ? (
                                                                    <button
                                                                       type="button"
                                                                       onPointerDown={(e) => e.stopPropagation()}
                                                                       onClick={(e) => toggleLock(e, lockEntity, absDIdx, pIdx, blockSize, cData)}
                                                                       title="Kilitli Kart — Kilidi açmak için tıklayın"
                                                                       aria-label="Ders kilidini aç"
                                                                       className="w-4 h-4 rounded bg-[#FEF7EC] hover:bg-[#FDE6C4] border border-[#E7C697] text-[#92400E] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                                                    >
                                                                       <Lock className="w-2.5 h-2.5" />
                                                                    </button>
                                                                 ) : !hasConflict ? (
                                                                    <GripVertical className="w-2.5 h-2.5 opacity-0 group-hover/cell:opacity-45 transition-opacity shrink-0 pointer-events-none" />
                                                                 ) : null}
                                                              </div>

                                                              {blockSize >= 2 && (
                                                                 <span className={`font-mono font-bold rounded tracking-tight tabular-nums shrink-0 pointer-events-none ${densityConfig.badgeSize} ${cellSpec.metaChipClass}`}>
                                                                    {blockSize}s
                                                                 </span>
                                                              )}
                                                           </div>

                                                           {/* Sharp Subject & Class/Teacher Typography */}
                                                           <div className="w-full flex flex-col items-center justify-center my-auto text-center px-0.5 pointer-events-none">
                                                              <span className={`font-bold tracking-tight truncate w-full ${densityConfig.topText}`} title={topText}>
                                                                 {topText}
                                                              </span>
                                                              <span className={`font-medium mt-0.5 truncate w-full tracking-tight ${densityConfig.bottomText} ${cellSpec.subTextClass}`} title={bottomText}>
                                                                 {bottomText}
                                                              </span>
                                                           </div>

                                                           {/* Quiet Room Metadata */}
                                                           {subText && (
                                                              <div className="w-full flex justify-center mt-0.5 pointer-events-none">
                                                                 <span className={`font-medium opacity-75 truncate max-w-full ${densityConfig.subText}`}>
                                                                    {subText}
                                                                 </span>
                                                              </div>
                                                           )}
                                                           
                                                           {/* Compact Top-Right Corner Quick Actions (Pointer-isolated so clicks NEVER hijack drag) */}
                                                           <div className={`absolute top-0.5 right-0.5 flex items-center gap-0.5 bg-white/95 border border-[#E6E3DC] rounded-md p-0.5 shadow-xs z-20 transition-opacity ${activeDragging ? 'opacity-0 pointer-events-none' : 'opacity-0 group-hover/cell:opacity-100 focus-within:opacity-100'}`}>
                                                               <button type="button" onPointerDown={(e) => e.stopPropagation()} className="p-0.5 rounded text-[#5A6275] hover:text-[#26356B] hover:bg-[#EDF0FA] transition-colors cursor-pointer" title="Kartı Düzenle" onClick={(e) => { e.stopPropagation(); editPoolCard({...cData, hours: blockSize}); setPoolMenuOpen(true); }}><Edit2 className="w-2.5 h-2.5"/></button>
                                                               <button type="button" onPointerDown={(e) => e.stopPropagation()} className="p-0.5 rounded text-[#5A6275] hover:text-[#26356B] hover:bg-[#EDF0FA] transition-colors cursor-pointer" title="Takas Analizi" onClick={(e) => { e.stopPropagation(); setSwapSimulationModal({ isOpen: true, cardA: {...cData, hours: blockSize}, slotA: { entity: rowKey, dIdx: absDIdx, pIdx, hours: blockSize }, cardB: null, slotB: null as any, entityType: previewType as any }); }}><ArrowLeftRight className="w-2.5 h-2.5"/></button>
                                                               <button type="button" onPointerDown={(e) => e.stopPropagation()} className={`p-0.5 rounded ${isLocked ? "text-[#B45309] bg-[#FEF7EC] hover:text-[#141926]" : "text-[#5A6275] hover:text-[#B45309]"} hover:bg-[#FEF7EC] transition-colors cursor-pointer`} title={isLocked ? "Kilidi Aç" : "Kartı Kilitle"} onClick={(e) => { e.stopPropagation(); toggleLock(e, lockEntity, absDIdx, pIdx, blockSize, cData); }}>
                                                                  {isLocked ? <Unlock className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5"/>}
                                                               </button>
                                                           </div>
                                                        </div>
                                                    </td>
                                               );
                                               pIdx += blockSize;
                                           } else {
                                               const hData = heatmapOverlayActive ? getSlotHeatmapData(absDIdx, pIdx) : null;
                                               const hColor = hData ? getHeatmapColor(hData.activeIntensity, heatmapOverlayOpacity) : null;
                                               const isHoveredDropCell = Boolean(hoveredDropTarget && hoveredDropTarget.rowKey === rowKey && hoveredDropTarget.dIdx === absDIdx && hoveredDropTarget.pIdx === pIdx);
                                               const isRelevantRow = Boolean(
                                                 activeDragging && (
                                                   (activeDragging.source === 'timetable' && activeDragging.sourceEntity === rowKey) ||
                                                   (activeDragging.source === 'pool' && (
                                                     (previewType === 'teacher' && activeDragging.cardData?.teachers?.some((t: string) => t === rowKey || normalizeTeacherName(t, teachers, shortNames) === normalizeTeacherName(rowKey, teachers, shortNames))) ||
                                                     (previewType === 'class' && activeDragging.cardData?.classes?.includes(rowKey)) ||
                                                     (previewType === 'room' && (!activeDragging.cardData?.rooms?.length || activeDragging.cardData?.rooms?.includes(rowKey)))
                                                   ))
                                                 )
                                               );
                                               const compatStatus = isRelevantRow ? getCellCompatibility(rowKey, absDIdx, pIdx, 1, "") : null;
                                               const isLastEmptyOfDay = pIdx === day.periods - 1;
                                               const isSmartHighlighted = Boolean(
                                                 highlightedSmartSlots &&
                                                   highlightedSmartSlots.rowKey === rowKey &&
                                                   highlightedSmartSlots.slots.some(
                                                     (s) => s.dayIndex === absDIdx && pIdx >= s.periodIndex && pIdx < s.periodIndex + s.blockSize,
                                                   ),
                                               );
                                               const matchedSmartSlot = isSmartHighlighted
                                                 ? highlightedSmartSlots!.slots.find(
                                                     (s) => s.dayIndex === absDIdx && pIdx >= s.periodIndex && pIdx < s.periodIndex + s.blockSize,
                                                   )
                                                 : null;
                                               const emptyDragClass = isHoveredDropCell
                                                 ? hoveredDropTarget?.evaluation.status === 'valid'
                                                   ? 'droppable-valid'
                                                   : hoveredDropTarget?.evaluation.status === 'swap'
                                                   ? (hoveredDropTarget?.evaluation.isPerfectSwap ? 'droppable-swap' : 'droppable-displace')
                                                   : 'droppable-invalid'
                                                 : isSmartHighlighted
                                                 ? 'cell-smart-pick cursor-pointer'
                                                 : compatStatus === 'valid'
                                                 ? 'cell-compat-valid'
                                                 : compatStatus === 'swap'
                                                 ? 'cell-compat-swap'
                                                 : compatStatus === 'invalid'
                                                 ? 'cell-compat-invalid'
                                                 : isClosed
                                                 ? 'bg-[#FEF2F2]/80 dark:bg-[#2F161A]/75'
                                                 : 'bg-white dark:bg-[#111622] hover:bg-[#FAF9F6] dark:hover:bg-[#192030]';

                                               cells.push(
                                                    <td key={`${rowKey}-${absDIdx}-${pIdx}`}
                                                        data-matrix-drop-zone="cell"
                                                        data-row-key={rowKey}
                                                        data-day-idx={absDIdx}
                                                        data-period-idx={pIdx}
                                                        data-block-size={1}
                                                        className={`${isLastEmptyOfDay ? 'border-r border-[#CFCAC0] dark:border-[#37435C]' : 'border-r border-[#ECE9E2] dark:border-[#232B3D]'} p-0 relative transition-colors duration-150 ${emptyDragClass}`}
                                                        style={heatmapOverlayActive && !isClosed && !activeDragging && hColor ? { backgroundColor: hColor.bg } : {}}
                                                        onClick={(e) => {
                                                          if (matchedSmartSlot && highlightedSmartSlots) {
                                                            e.stopPropagation();
                                                            handleDropToTimetable(
                                                              { preventDefault: () => {} },
                                                              highlightedSmartSlots.rowKey,
                                                              matchedSmartSlot.dayIndex,
                                                              matchedSmartSlot.periodIndex,
                                                              highlightedSmartSlots.blockSize,
                                                              '',
                                                              undefined,
                                                              {
                                                                source: 'timetable',
                                                                sourceEntity: highlightedSmartSlots.rowKey,
                                                                dIdx: highlightedSmartSlots.sourceDIdx,
                                                                pIdx: highlightedSmartSlots.sourcePIdx,
                                                                blockSize: highlightedSmartSlots.blockSize,
                                                                targetValue: highlightedSmartSlots.targetValue,
                                                              },
                                                            );
                                                            showToast(`${matchedSmartSlot.dayName} ${matchedSmartSlot.periodIndex + 1}. derse taşındı.`);
                                                            setHighlightedSmartSlots(null);
                                                            return;
                                                          }
                                                          handleCellClick(e, rowKey, absDIdx, pIdx, "", 1, isClosed);
                                                        }}
                                                        onContextMenu={(e) => {
                                                          e.preventDefault();
                                                          e.stopPropagation();
                                                          const compatiblePoolCards =
                                                            previewType === 'teacher' || previewType === 'class'
                                                              ? findCompatiblePoolCardsForSlot({
                                                                  entityMode: previewType === 'teacher' ? 'teachers' : 'classes',
                                                                  rowEntity: rowKey,
                                                                  dayIndex: absDIdx,
                                                                  periodIndex: pIdx,
                                                                  unplacedCourses,
                                                                  schedules,
                                                                  classSchedules,
                                                                  constraints,
                                                                  maxPeriodsInDay: day.periods,
                                                                })
                                                              : [];
                                                          setMatrixContextMenu({
                                                            x: e.clientX,
                                                            y: e.clientY,
                                                            rowEntity: rowKey,
                                                            dayIndex: absDIdx,
                                                            dayName: day.name,
                                                            periodIndex: pIdx,
                                                            isOccupied: false,
                                                            isLocked: false,
                                                            blockSize: 1,
                                                            smartSlots: [],
                                                            compatiblePoolCards,
                                                          });
                                                        }}
                                                        onMouseEnter={() => { if (heatmapOverlayActive) setHighlightedHeatmapPeriod({ dayId: absDIdx, pIdx }); }}
                                                        onMouseLeave={() => {
                                                           if (heatmapOverlayActive) {
                                                              setHighlightedHeatmapPeriod(null);
                                                           }
                                                        }}>
                                                      <div className={`h-full w-full ${densityConfig.emptyMinH} flex flex-col items-center justify-center text-[#D5D0C5] dark:text-[#3A445C] relative group/empty pointer-events-none`}>
                                                          {isSmartHighlighted ? (
                                                            <span className="text-[10px] font-extrabold text-[#15694B] dark:text-[#6EE7B7] px-1 text-center leading-tight">
                                                              Öneri ({matchedSmartSlot?.score})
                                                            </span>
                                                          ) : isClosed ? (
                                                            <Ban className="w-3.5 h-3.5 text-[#DC2626]/45 dark:text-[#F87171]/60"/>
                                                          ) : compatStatus === 'valid' ? (
                                                            <span className="text-[10px] font-semibold text-[#15694B] dark:text-[#6EE7B7]">Uygun</span>
                                                          ) : compatStatus === 'swap' ? (
                                                            <span className="text-[9.5px] font-semibold text-[#B45309] dark:text-[#FCD34D]">Havuza Al</span>
                                                          ) : (
                                                            "·"
                                                          )}
                                                          {heatmapOverlayActive && !isClosed && hData && (
                                                             <div className="absolute top-0 right-0 p-0.5 opacity-60">
                                                                <span className={`text-[8px] font-mono font-bold ${hColor?.text}`}>{hData.activeIntensity}%</span>
                                                             </div>
                                                          )}
                                                      </div>
                                                   </td>
                                               );
                                               pIdx++;
                                           }
                                       }
                                       return cells;
                                    })}
                                 </tr>
                               );
                            });
                         })()}
                      </tbody>
                   </table>
                   {/* MOBILE VIEW */}
                   <div className="block md:hidden pb-28">
                       <div className="flex overflow-x-auto gap-1.5 pb-2 mb-3 snap-x hide-scrollbar py-0.5">
                           {schoolSettings.weekDays.filter(d => d.active).map(d => (
                               <button
                                   key={d.id}
                                   onClick={() => setMobileSelectedDay(d.id)}
                                   className={`snap-center shrink-0 min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm transition-colors touch-manipulation ${
                                       (mobileSelectedDay || schoolSettings.weekDays.filter(day => day.active)[0]?.id) === d.id
                                           ? 'bg-[#26356B] text-white'
                                           : 'bg-white text-[#4B5263] border border-[#E6E3DC] hover:bg-[#F7F6F2]'
                                   }`}
                               >
                                   {d.name}
                               </button>
                           ))}
                       </div>
                       <div className="flex flex-col gap-3">
                           {(() => {
                               const dataMaster = previewType === 'teacher' ? schedules : previewType === 'class' ? classSchedules : previewType === 'room' ? roomSchedules : subjectSchedules;
                               const rowKeys = previewType === 'teacher' ? teachers : previewType === 'class' ? classes : previewType === 'room' ? rooms : subjects;
                               const activeDays = schoolSettings.weekDays.filter(d => d.active);
                               const selectedDayObj = activeDays.find(d => d.id === (mobileSelectedDay || activeDays[0]?.id));
                               if (!selectedDayObj) return null;
                               const absDIdx = selectedDayObj.id - 1;

                               return rowKeys.map(rowKey => {
                                    const unplacedCount = unplacedCourses.filter(c => {
                                        if (previewType === 'teacher') return c.teachers?.some((t: string) => normalizeTeacherName(t, teachers, shortNames) === normalizeTeacherName(rowKey, teachers, shortNames));
                                        if (previewType === 'class') return c.classes?.includes(rowKey);
                                        if (previewType === 'room') return c.rooms?.includes(rowKey);
                                        if (previewType === 'subject') return normalizeSubjectName(c.subject, subjects, shortNames) === normalizeSubjectName(rowKey, subjects, shortNames);
                                        return false;
                                    }).length;
                                   
                                   const isHighlighted = highlightedEntity === rowKey;

                                   return (
                                       <div 
                                           key={rowKey} 
                                           className={`bg-white rounded-2xl border overflow-hidden flex flex-col transition-all mb-1 ${isHighlighted ? 'border-[#26356B] ring-2 ring-[#26356B]/30' : 'border-[#E6E3DC]'}`}
                                           onClick={() => { setConstraintTargets([]); setShowConstraintTargets(false); setConstraintModal({ type: previewType === 'subject' ? 'subjects' : previewType, name: rowKey }); setModalPoolForm({ editingBlock: null, teachers: previewType === 'teacher' ? [rowKey] : [], classes: previewType === 'class' ? [rowKey] : [], rooms: previewType === 'room' ? [rowKey] : [], subject: previewType === 'subject' ? rowKey : '', format: '2', editingId: null }); }}
                                       >
                                           <div className="bg-[#F7F6F2] border-b border-[#E6E3DC] px-3.5 py-2.5 flex justify-between items-center sticky top-0 z-10">
                                               <span className="font-bold text-[#141926] text-sm tracking-tight">{rowKey}</span>
                                               {unplacedCount > 0 && (
                                                   <span className="text-[#B91C1C] text-[11px] font-semibold tabular-nums">
                                                       {unplacedCount} bekleyen
                                                   </span>
                                               )}
                                           </div>
                                           <div className="flex flex-col divide-y divide-[#EFECE6]">
                                               {(() => {
                                                   let pIdx = 0;
                                                   const cells = [];
                                                   const totalDayPeriods = Math.max(selectedDayObj.periods || 0, 9);
													while (pIdx < totalDayPeriods) {
                                                       let cellVal = dataMaster[rowKey]?.[absDIdx]?.[pIdx];
                                                       if (!cellVal && previewType === 'teacher') {
                                                           const shortT = shortNames[rowKey];
                                                           if (shortT && schedules[shortT]?.[absDIdx]?.[pIdx]) {
                                                               cellVal = schedules[shortT][absDIdx][pIdx];
                                                           } else {
                                                               for (const cSched of Object.values(classSchedules || {})) {
                                                                   const cCell = cSched?.[absDIdx]?.[pIdx];
                                                                   if (cCell) {
                                                                       const cParsed = parseCellData(cCell);
                                                                       if (cParsed && cParsed.teachers?.some((t: string) => normalizeTeacherName(t, teachers, shortNames) === normalizeTeacherName(rowKey, teachers, shortNames))) {
                                                                           cellVal = cCell;
                                                                           break;
                                                                       }
                                                                   }
                                                               }
                                                           }
                                                       } else if (!cellVal && previewType === 'subject') {
                                                           const shortS = shortNames[rowKey];
                                                           if (shortS && subjectSchedules[shortS]?.[absDIdx]?.[pIdx]) {
                                                               cellVal = subjectSchedules[shortS][absDIdx][pIdx];
                                                           }
                                                       }
                                                       const cData = cellVal ? parseCellData(cellVal) : null;
                                                       
                                                       let isClosed = false;
                                                       if (previewType === "teacher") isClosed = constraints.teachers[rowKey]?.includes(`${absDIdx}-${pIdx}`);
                                                       else if (previewType === "class") isClosed = constraints.classes[rowKey]?.includes(`${absDIdx}-${pIdx}`);
                                                       else if (previewType === "room") isClosed = constraints.rooms[rowKey]?.includes(`${absDIdx}-${pIdx}`);
                                                       else if (previewType === "subject") isClosed = constraints.subjects[rowKey]?.includes(`${absDIdx}-${pIdx}`);

                                                       if (cData && cellVal !== "") {
                                                           let blockSize = 1;
                                                           while (pIdx + blockSize < totalDayPeriods && dataMaster[rowKey]?.[absDIdx]?.[pIdx + blockSize] === cellVal) {
                                                               blockSize++;
                                                           }

                                                           let topText = "";
                                                           let bottomText = "";
                                                           let subText = "";

                                                           if (previewType === "teacher") {
                                                               topText = cData.classes.join(", ");
                                                               bottomText = cData.subject;
                                                               subText = cData.rooms?.length > 0 ? cData.rooms.join(", ") : "";
                                                           } else if (previewType === "class") {
                                                               topText = cData.teachers.join(", ");
                                                               bottomText = cData.subject;
                                                               subText = cData.rooms?.length > 0 ? cData.rooms.join(", ") : "";
                                                           } else if (previewType === "room") {
                                                               topText = cData.teachers.join(", ");
                                                               bottomText = cData.classes.join(", ");
                                                               subText = cData.subject;
                                                           } else if (previewType === "subject") {
                                                               topText = cData.teachers.join(", ");
                                                               bottomText = cData.classes.join(", ");
                                                               subText = cData.rooms?.length > 0 ? cData.rooms.join(", ") : "";
                                                           }

                                                           const isSelectedForSwap = mobileSelectedForSwap && mobileSelectedForSwap.sourceEntity === rowKey && mobileSelectedForSwap.sourceDIdx === absDIdx && mobileSelectedForSwap.sourcePIdx === pIdx;
                                                           const isMobLocked = isCardBlockLocked(lockedCells, cData, absDIdx, pIdx, blockSize, rowKey);
                                                           const pastelSpec = getSubjectColorSpec(cData.subject, cData.isElectiveGroup, matrixPrefs);
                                                           cells.push(
                                                               <div key={pIdx} className={`flex min-h-[64px] cursor-pointer transition-colors active:bg-[#F7F6F2] touch-manipulation ${isSelectedForSwap ? 'bg-[#EDF0FA]/70' : ''}`} onClick={(e) => handleCellClick(e, rowKey, absDIdx, pIdx, cellVal, blockSize, isClosed)}>
                                                                   <div className="w-14 shrink-0 bg-[#F7F6F2] flex flex-col items-center justify-center text-[11px] font-bold text-[#717889] border-r border-[#EFECE6] py-2 gap-0.5 tabular-nums">
                                                                       <span className="bg-white px-1.5 rounded-md border border-[#E6E3DC] text-[#141926]">{pIdx+1}</span>
                                                                       {blockSize > 1 && <span className="text-[9px] text-[#717889]">-{pIdx+blockSize}</span>}
                                                                       <span className="text-[9px] font-normal mt-0.5 text-[#717889]">{schoolSettings.lessonTimes?.[pIdx]?.start || ""}</span>
                                                                   </div>
                                                                   <div className="flex-1 p-2 flex items-center gap-1.5">
                                                                       <div className={`flex-1 min-w-0 rounded-xl p-2.5 flex items-center justify-between gap-2 border transition-all ${pastelSpec.cardClass} ${isClosed ? 'ring-1 ring-[#B91C1C]' : ''} ${isMobLocked ? 'ring-1 ring-[#B45309]/50' : ''} ${isSelectedForSwap ? 'ring-2 ring-[#26356B] shadow-md' : ''}`}>
                                                                           <div className="min-w-0 flex-1">
                                                                               <div className="font-bold text-xs leading-tight mb-0.5 truncate">{topText}</div>
                                                                               <div className={`text-[11px] font-semibold truncate ${pastelSpec.subTextClass}`}>{bottomText}</div>
                                                                               {subText && <div className="text-[10px] opacity-75 mt-0.5 truncate">{subText}</div>}
                                                                           </div>
                                                                           <button
                                                                               type="button"
                                                                               onClick={(e) => {
                                                                                   e.stopPropagation();
                                                                                   toggleLock(e, rowKey, absDIdx, pIdx, blockSize, cData);
                                                                               }}
                                                                               className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 transition-colors touch-manipulation cursor-pointer ${
                                                                                   isMobLocked
                                                                                     ? 'bg-[#FEF7EC] border border-[#E7C697] text-[#B45309]'
                                                                                     : 'bg-white/70 border border-black/[0.06] text-[#5A6275] hover:text-[#B45309]'
                                                                               }`}
                                                                               aria-label={isMobLocked ? 'Kilidi Aç' : 'Kartı Kilitle'}
                                                                               title={isMobLocked ? 'Kilidi Aç' : 'Kartı Kilitle'}
                                                                           >
                                                                               {isMobLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4 opacity-70" />}
                                                                           </button>
                                                                       </div>
                                                                   </div>
                                                               </div>
                                                           );
                                                           pIdx += blockSize;
                                                       } else {
                                                           cells.push(
                                                               <div key={pIdx} className="flex min-h-[48px] cursor-pointer touch-manipulation" onClick={(e) => handleCellClick(e, rowKey, absDIdx, pIdx, "", 1, isClosed)}>
                                                                   <div className="w-14 shrink-0 bg-[#F7F6F2] flex flex-col items-center justify-center text-[11px] font-bold text-[#717889] border-r border-[#EFECE6] py-1 tabular-nums">
                                                                       <span>{pIdx+1}</span>
                                                                       <span className="text-[8px] font-normal text-[#717889]">{schoolSettings.lessonTimes[pIdx]?.start || ''}</span>
                                                                   </div>
                                                                   <div className="flex-1 p-1.5 flex items-center justify-center">
                                                                       {isClosed ? (
                                                                           <div className="w-full h-full min-h-[38px] rounded-xl border border-[#FECACA] bg-[#FEF2F2] flex items-center justify-center text-[#B91C1C] text-[10px] font-semibold">Kapalı (Kısıt)</div>
                                                                       ) : (
                                                                           <div className="w-full h-full min-h-[38px] rounded-xl border border-dashed border-[#E6E3DC] bg-[#F7F6F2]/50 flex items-center justify-center text-[#717889] text-[11px] font-medium hover:bg-[#EDF0FA]/50 transition-colors">Boş</div>
                                                                       )}
                                                                   </div>
                                                               </div>
                                                           );
                                                           pIdx++;
                                                       }
                                                   }
                                                   return cells;
                                               })()}
                                           </div>
                                       </div>
                                   );
                               });
                           })()}
                       </div>
                   </div>
                </div>
             </div>
          </div>
          </div>
        ) : mainTab === 'preview' ? (
          <div key={workspaceKey + '_prev'} className="h-full bg-white rounded-none sm:rounded-xl border-0 sm:border border-slate-200/90 flex flex-col overflow-hidden min-h-0">
             <Suspense
               fallback={
                 <div className="h-full w-full flex items-center justify-center text-xs font-semibold text-[#5A6275]">
                   Çarşaf liste ve baskı önizleme yükleniyor...
                 </div>
               }
             >
               <ExportReportingModal
                   isOpen={true}
                   isInline={true}
                   onClose={() => {}}
                   schedules={schedules}
                   classSchedules={classSchedules}
                   teachers={teachers}
                   classes={classes}
                   schoolInfo={schoolInfo}
                   schoolSettings={schoolSettings}
                   shortNames={shortNames}
               />
             </Suspense>
          </div>
        ) : mainTab === 'duty' ? (
          <div key={workspaceKey} className="h-full bg-[#F7F6F2] dark:bg-[#0F131C] sm:bg-white dark:sm:bg-[#161B26] rounded-none sm:rounded-xl border-0 sm:border border-[#E6E3DC] dark:border-[#283246] p-2 sm:p-3.5 md:p-4 flex flex-col overflow-hidden min-h-0">
             <Suspense
               fallback={
                 <div className="h-full w-full flex items-center justify-center text-xs font-semibold text-[#5A6275] dark:text-[#A9B4C9]">
                   Nöbet ve vekalet modülü yükleniyor...
                 </div>
               }
             >
               <DutyManager teachers={teachers} schedules={schedules} classes={classes} classSchedules={classSchedules} schoolSettings={schoolSettings} schoolInfo={schoolInfo} />
             </Suspense>
          </div>
        ) : (
          <SchoolSettingsStudio
            schoolInfo={schoolInfo}
            setSchoolInfo={setSchoolInfo}
            schoolSettings={schoolSettings}
            setSchoolSettings={setSchoolSettings}
            teachers={teachers}
            classes={classes}
            rooms={rooms}
            subjects={subjects}
            shortNames={shortNames}
            setShortNames={setShortNames}
            classTeachers={classTeachers}
            constraints={constraints}
            schedules={schedules}
            classSchedules={classSchedules}
            unplacedCourses={unplacedCourses}
            onAddItemsBulk={handleAddItemsBulk}
            onRenameItem={(type, oldName, newName) => handleRename(type, oldName, newName)}
            onDeleteItem={(type, name) => handleDeleteItem(type, name)}
            onOpenConstraintModal={(type, name) => {
              setConstraintTargets([]);
              setShowConstraintTargets(false);
              setConstraintModal({
                type: type === 'teacher' ? 'teachers' : type === 'class' ? 'classes' : type === 'room' ? 'rooms' : 'subjects',
                name,
              });
            }}
            onOpenClassTeacherPicker={(cls) => setTeacherSelectModal(cls)}
            onOpenMebWizard={() => setMebWizardOpen(true)}
            onUploadLogo={async (file) => {
              try {
                const dataUrl = await processUploadedLogoFile(file);
                setSchoolInfo((prev: any) => ({ ...prev, logo: dataUrl }));
                showToast('Okul logosu güncellendi.');
              } catch (err: any) {
                showToast(err?.message || 'Logo yüklenemedi.', 'error');
              }
            }}
            onResetLogo={() => {
              setSchoolInfo((prev: any) => ({ ...prev, logo: '' }));
              showToast('Varsayılan okul logosuna dönüldü.');
            }}
          />
        )}
        </AppShell>
      )}

      {/* MEB Official Weekly Curriculum Wizard */}
      <MebCurriculumWizardModal
        isOpen={mebWizardOpen}
        onClose={() => setMebWizardOpen(false)}
        classes={classes}
        teachers={teachers}
        existingCourses={unplacedCourses}
        onApplyTemplates={({ newCourses, newSubjects, summaryText }) => {
          if (newSubjects.length > 0) {
            setSubjects((prev) => {
              const merged = Array.from(new Set([...prev, ...newSubjects]));
              return merged.sort((a, b) => a.localeCompare(b, 'tr'));
            });
          }
          if (newCourses.length > 0) {
            setUnplacedCourses((prev) => [...prev, ...newCourses]);
          }
          showToast(summaryText);
        }}
      />

      {/* Right-Click Matrix Context Menu & Smart Empty Slot Mover */}
      <MatrixContextMenu
        menu={matrixContextMenu}
        onClose={() => setMatrixContextMenu(null)}
        onMoveToSmartSlot={(slot) => {
          if (!matrixContextMenu?.rawCell) return;
          handleDropToTimetable(
            { preventDefault: () => {} },
            matrixContextMenu.rowEntity,
            slot.dayIndex,
            slot.periodIndex,
            matrixContextMenu.blockSize,
            '',
            undefined,
            {
              source: 'timetable',
              sourceEntity: matrixContextMenu.rowEntity,
              dIdx: matrixContextMenu.dayIndex,
              pIdx: matrixContextMenu.periodIndex,
              blockSize: matrixContextMenu.blockSize,
              targetValue: matrixContextMenu.rawCell,
            }
          );
          showToast(`${slot.dayName} ${slot.periodIndex + 1}. derse taşındı.`);
        }}
        onHighlightSmartSlots={(slots) => {
          if (!matrixContextMenu?.rawCell) return;
          setHighlightedSmartSlots({
            rowKey: matrixContextMenu.rowEntity,
            sourceDIdx: matrixContextMenu.dayIndex,
            sourcePIdx: matrixContextMenu.periodIndex,
            blockSize: matrixContextMenu.blockSize,
            targetValue: matrixContextMenu.rawCell,
            slots,
          });
        }}
        onStartSwapSimulation={() => {
          if (!matrixContextMenu?.rawCell) return;
          const parsed = parseCellData(matrixContextMenu.rawCell);
          if (!parsed) return;
          setSwapSimulationModal({
            isOpen: true,
            cardA: { ...parsed, hours: matrixContextMenu.blockSize },
            slotA: {
              entity: matrixContextMenu.rowEntity,
              dIdx: matrixContextMenu.dayIndex,
              pIdx: matrixContextMenu.periodIndex,
              hours: matrixContextMenu.blockSize,
            },
            cardB: null,
            slotB: null as any,
            entityType: previewType as any,
          });
        }}
        onToggleLock={() => {
          if (!matrixContextMenu?.rawCell) return;
          const parsed = parseCellData(matrixContextMenu.rawCell);
          if (!parsed) return;
          const lockEnt =
            previewType === 'teacher'
              ? parsed.teachers[0] || matrixContextMenu.rowEntity
              : previewType === 'class'
                ? parsed.classes[0] || matrixContextMenu.rowEntity
                : matrixContextMenu.rowEntity;
          toggleLock(
            { stopPropagation: () => {} },
            lockEnt,
            matrixContextMenu.dayIndex,
            matrixContextMenu.periodIndex,
            matrixContextMenu.blockSize,
            parsed
          );
        }}
        onReturnToPool={() => {
          if (!matrixContextMenu?.rawCell) return;
          handleDropToPool(
            { preventDefault: () => {} },
            {
              source: 'timetable',
              sourceEntity: matrixContextMenu.rowEntity,
              dIdx: matrixContextMenu.dayIndex,
              pIdx: matrixContextMenu.periodIndex,
              blockSize: matrixContextMenu.blockSize,
              targetValue: matrixContextMenu.rawCell,
            }
          );
        }}
        onInspectEntity={() => {
          if (!matrixContextMenu) return;
          setConstraintTargets([]);
          setShowConstraintTargets(false);
          setConstraintModal({
            type:
              previewType === 'teacher'
                ? 'teachers'
                : previewType === 'class'
                  ? 'classes'
                  : previewType === 'room'
                    ? 'rooms'
                    : 'subjects',
            name: matrixContextMenu.rowEntity,
          });
        }}
        onEditCourse={() => {
          if (!matrixContextMenu?.rawCell) return;
          const parsed = parseCellData(matrixContextMenu.rawCell);
          if (!parsed) return;
          editPoolCard({ ...parsed, hours: matrixContextMenu.blockSize });
          setPoolMenuOpen(true);
        }}
        onPlacePoolCard={(card) => {
          if (!matrixContextMenu) return;
          handleDropToTimetable(
            { preventDefault: () => {} },
            matrixContextMenu.rowEntity,
            matrixContextMenu.dayIndex,
            matrixContextMenu.periodIndex,
            card.hours || 1,
            '',
            undefined,
            {
              source: 'pool',
              card,
            }
          );
          showToast(`${card.subject} (${card.targetClass}) yerleştirildi.`);
        }}
        onOpenNewCourseModal={() => {
          setPoolForm({
            teachers: previewType === 'teacher' && matrixContextMenu ? [matrixContextMenu.rowEntity] : [],
            classes: previewType === 'class' && matrixContextMenu ? [matrixContextMenu.rowEntity] : [],
            rooms: previewType === 'room' && matrixContextMenu ? [matrixContextMenu.rowEntity] : [],
            subject: '',
            format: '2',
            editingId: null,
          });
          setPoolMenuOpen(true);
        }}
      />

      {/* Mobile Quick Action Bottom Sheet */}
      <MobileQuickActionSheet
        target={mobileQuickActionTarget}
        onClose={() => setMobileQuickActionTarget(null)}
        onStartMove={(target) => {
          setMobileMovingCard(target);
          showToast(`${target.cardData.subject} için hedef saate dokunun.`);
        }}
        onToggleLock={(entity, dIdx, pIdx, blockSize, cardData) => handleMobileToggleLock(entity, dIdx, pIdx, blockSize, cardData)}
        onSendToPool={(target) => handleMobileSendToPool(target)}
        onInspect={(target) => {
          setConstraintTargets([]);
          setShowConstraintTargets(false);
          setConstraintModal({ 
            type: target.entityType === 'room' ? 'rooms' : target.entityType === 'class' ? 'classes' : 'teachers', 
            name: target.entityName 
          });
        }}
        onJumpToEntity={handleMobileJumpToEntity}
      />

      {/* PWA Offline Indicator */}
      <OfflineIndicator />

      {/* Swap Simulation & Conflict Guidance Modal */}
      {swapSimulationModal && swapSimulationModal.isOpen && (
        <SwapSimulationModal
          modalState={swapSimulationModal}
          onClose={() => setSwapSimulationModal(null)}
          onConfirmSwap={(slotA, slotB, cardA, cardB, mode) => {
            executeSimulatedSwap(
              cardA,
              { ...slotA, hours: slotA.hours || cardA.hours || 1 },
              cardB,
              { ...slotB, hours: slotB.hours || cardB.hours || 1 },
              mode || 'swap'
            );
          }}
          schoolSettings={schoolSettings}
          schedules={schedules}
          classSchedules={classSchedules}
          roomSchedules={roomSchedules}
          lockedCells={lockedCells}
          constraints={constraints as any}
          previewType={previewType as any}
          teachers={teachers}
          classes={classes}
          rooms={rooms}
        />
      )}

      {/* Commercial SaaS Modals */}
      <SchoolOnboardingWizardModal
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onComplete={handleWizardComplete}
      />

      <SchoolWorkspaceModal
        isOpen={isWorkspaceModalOpen}
        onClose={() => setIsWorkspaceModalOpen(false)}
        schools={schools}
        activeSchoolId={activeSchoolId}
        activeRole={activeRole}
        teacherCount={teachers.length}
        classCount={classes.length}
        onSelectSchool={handleSwitchSchool}
        onOpenWizard={() => setIsWizardOpen(true)}
        onDeleteSchool={handleDeleteSchool}
        onUpdateLicense={handleUpdateLicense}
        onChangeRole={handleChangeRole}
      />

      <QualityAndScenariosModal
        isOpen={qualityModalState.open}
        onClose={() => setQualityModalState((prev) => ({ ...prev, open: false }))}
        initialTab={qualityModalState.tab}
        teachers={teachers}
        classes={classes}
        rooms={rooms}
        schedules={schedules}
        classSchedules={classSchedules}
        roomSchedules={roomSchedules}
        unplacedCourses={unplacedCourses}
        lockedCells={lockedCells}
        constraints={constraints}
        schoolSettings={schoolSettings}
        softProfile={softProfile}
        onUpdateSoftProfile={handleUpdateSoftProfile}
        scenarios={scenarios}
        onSaveScenario={handleSaveScenario}
        onPublishScenario={handlePublishScenario}
        onDeleteScenario={handleDeleteScenario}
        onStartDistributeWithProfile={(profile) => {
          handleUpdateSoftProfile(profile);
          setMainTab('matrix');
          setTimeout(() => autoDistributePro(), 60);
        }}
        onFocusEntity={(entityType, entityName) => {
          setPreviewType(entityType);
          setMainTab('matrix');
          setConstraintModal({
            type: entityType === 'room' ? 'rooms' : entityType === 'class' ? 'classes' : 'teachers',
            name: entityName,
          });
        }}
      />

      {isImportHubOpen && (
        <Suspense fallback={null}>
          <DataImportHubModal
            isOpen={isImportHubOpen}
            onClose={() => setIsImportHubOpen(false)}
            schoolName={activeSchoolProfile?.name || schoolInfo?.name || 'Okul'}
            teachers={teachers}
            classes={classes}
            subjects={subjects}
            rooms={rooms}
            shortNames={shortNames}
            schedules={schedules}
            unplacedCourses={unplacedCourses}
            schoolSettings={schoolSettings}
            onApplyImportedWorkspace={handleApplyImportedWorkspace}
            showToast={showToast}
          />
        </Suspense>
      )}

      {isEkDersOpen && (
        <Suspense fallback={null}>
          <EkDersPuantajModal
            isOpen={isEkDersOpen}
            onClose={() => setIsEkDersOpen(false)}
            schoolName={activeSchoolProfile?.name || schoolInfo?.name || 'Okul'}
            principalName={schoolInfo?.principal || activeSchoolProfile?.principal || ''}
            vicePrincipalName={schoolInfo?.vicePrincipal || activeSchoolProfile?.vicePrincipal || ''}
            teachers={teachers}
            schedules={schedules}
            schoolSettings={schoolSettings}
            classTeachers={classTeachers}
            payrollSettings={payrollSettings}
            onUpdatePayrollSettings={handleUpdatePayrollSettings}
            coverAcknowledgements={coverAcknowledgements}
            showToast={showToast}
          />
        </Suspense>
      )}

      {healthVaultModalState.open && (
        <Suspense fallback={null}>
          <SystemHealthAndVaultModal
            isOpen={healthVaultModalState.open}
            onClose={() => setHealthVaultModalState((prev) => ({ ...prev, open: false }))}
            schoolId={activeSchoolId}
            schoolName={activeSchoolProfile?.name || schoolInfo?.name || 'Okul Çalışma Alanı'}
            initialTab={healthVaultModalState.tab}
            auditInput={(() => {
              const activeWeekDays = (schoolSettings?.weekDays || []).filter((d: any) => d.active);
              const dailyCount = Math.max(
                8,
                ...activeWeekDays.map((d: any) => Number(d?.periods || 0))
              );
              const periodsArr = Array.from({ length: dailyCount }, (_, i) => i + 1);
              const placedCourses: any[] = [];
              const seenCourseMap = new Map<string, any>();
              const seenSlotSigs = new Set<string>();

              // Build deduplicated placedCourses from teacher schedules grid
              Object.entries(schedules || {}).forEach(([tName, grid]: [string, any]) => {
                if (!Array.isArray(grid)) return;
                grid.forEach((dayRow: any, dIdx: number) => {
                  if (!Array.isArray(dayRow)) return;
                  dayRow.forEach((rawCell: any, pIdx: number) => {
                    if (!rawCell) return;
                    let parsed: any = null;
                    try {
                      parsed = typeof rawCell === 'string' ? JSON.parse(rawCell) : rawCell;
                    } catch {
                      parsed = { subject: String(rawCell) };
                    }
                    const cid = String(parsed?.id || `${tName}_${dIdx}_${pIdx}`);
                    const slotSig = `${cid}::${dIdx}::${pIdx}`;
                    if (seenSlotSigs.has(slotSig)) return;
                    seenSlotSigs.add(slotSig);

                    const slotTeachers =
                      Array.isArray(parsed?.teachers) && parsed.teachers.length > 0
                        ? parsed.teachers
                        : [tName];
                    const slotClasses = Array.isArray(parsed?.classes)
                      ? parsed.classes
                      : parsed?.className
                        ? [parsed.className]
                        : [];
                    const slotRooms = Array.isArray(parsed?.rooms)
                      ? parsed.rooms
                      : parsed?.room
                        ? [parsed.room]
                        : [];
                    placedCourses.push({
                      id: `${cid}::${dIdx}_${pIdx}`,
                      courseId: cid,
                      dayIdx: dIdx,
                      periodIdx: pIdx,
                      duration: 1,
                      teachers: slotTeachers,
                      classes: slotClasses,
                      rooms: slotRooms,
                      room: slotRooms[0] || '',
                      subject: parsed?.subject || '',
                    });
                    if (!seenCourseMap.has(cid)) {
                      seenCourseMap.set(cid, {
                        id: cid,
                        subject: parsed?.subject || '',
                        teachers: slotTeachers,
                        classes: slotClasses,
                        weeklyHours: 0,
                      });
                    }
                    seenCourseMap.get(cid).weeklyHours += 1;
                  });
                });
              });

              (unplacedCourses || []).forEach((u: any) => {
                const cid = String(u?.id || '');
                if (!cid) return;
                const hrs = Number(u?.hours || 1);
                if (!seenCourseMap.has(cid)) {
                  seenCourseMap.set(cid, {
                    id: cid,
                    subject: u?.subject || '',
                    teachers: Array.isArray(u?.teachers) ? u.teachers : [],
                    classes: Array.isArray(u?.classes) ? u.classes : [],
                    weeklyHours: hrs,
                  });
                } else {
                  seenCourseMap.get(cid).weeklyHours += hrs;
                }
              });

              let dutyLocations: string[] = [];
              let dutyAssignments: Record<string, string[]> = {};
              let exemptTeachers: string[] = [];
              try {
                dutyLocations = JSON.parse(localStorage.getItem('ataturk_duty_locations') || '[]');
                dutyAssignments = JSON.parse(localStorage.getItem('ataturk_duty_assignments') || '{}');
                exemptTeachers = JSON.parse(localStorage.getItem('ataturk_exempt_teachers') || '[]');
              } catch {
                // ignore malformed storage
              }

              const input: AuditInput = {
                teachers,
                classes,
                courses: Array.from(seenCourseMap.values()),
                days: activeWeekDays.length > 0 ? activeWeekDays : [{ id: 1, name: 'Pazartesi' }, { id: 2, name: 'Salı' }, { id: 3, name: 'Çarşamba' }, { id: 4, name: 'Perşembe' }, { id: 5, name: 'Cuma' }],
                periods: periodsArr,
                placedCourses,
                lockedCardIds: Object.entries(lockedCells || {})
                  .filter(([, v]) => Boolean(v))
                  .map(([k]) => k),
                schoolInfo,
                dutyLocations,
                dutyAssignments,
                exemptTeachers,
                principalName:
                  schoolInfo?.principal ||
                  localStorage.getItem('ataturk_principal_name') ||
                  activeSchoolProfile?.principal ||
                  '',
              };
              return input;
            })()}
            currentWorkspacePayload={getFullBackupData()}
            onApplyRepair={(result: RepairResult) => {
              const nextLockedMap: Record<string, boolean> = {};
              result.lockedCardIds.forEach((k) => {
                nextLockedMap[k] = true;
              });
              setLockedCells(nextLockedMap);
              try {
                localStorage.setItem(
                  'ataturk_duty_assignments',
                  JSON.stringify(result.dutyAssignments)
                );
                saveSchoolDutyStorageSnapshot(activeSchoolId, captureCurrentDutyStorage());
              } catch {
                // ignore storage write error
              }
              setWorkspaceKey((prev) => prev + 1);
              showToast(
                `${result.repairedItemsCount} veri tutarsızlığı güvenle onarıldı.`,
                'success'
              );
            }}
            onRestoreSnapshot={(payload: SnapshotPayload, label: string) => {
              applyFullBackupData(payload.workspace, true);
              DUTY_STORAGE_KEYS.forEach((k) => {
                try {
                  localStorage.removeItem(k);
                } catch {
                  // ignore
                }
              });
              Object.entries(payload.dutyStorage || {}).forEach(([k, v]) => {
                try {
                  localStorage.setItem(k, v);
                } catch {
                  // ignore
                }
              });
              saveSchoolWorkspaceSnapshot(activeSchoolId, payload.workspace);
              saveSchoolDutyStorageSnapshot(activeSchoolId, payload.dutyStorage || {});
              setWorkspaceKey((prev) => prev + 1);
              showToast(`"${label}" anlık yedeği geri yüklendi.`, 'success');
            }}
          />
        </Suspense>
      )}

      {isKioskBoardOpen && (
        <Suspense fallback={null}>
          <StaffroomKioskModal
            isOpen={isKioskBoardOpen}
            onClose={() => setIsKioskBoardOpen(false)}
            schoolId={activeSchoolId}
            schoolName={activeSchoolProfile?.name || schoolInfo?.name || 'Okul Çalışma Alanı'}
            schoolLogo={schoolInfo?.logo || activeSchoolProfile?.logo || ''}
            academicYear={schoolInfo?.year || activeSchoolProfile?.year || ''}
            principalName={schoolInfo?.principal || activeSchoolProfile?.principal || ''}
            totalTeachers={teachers.length}
            teachers={teachers}
            classes={classes}
            schoolSettings={schoolSettings}
            activeDays={(schoolSettings?.weekDays || []).filter((d: any) => d.active)}
            periods={(() => {
              const activeWd = (schoolSettings?.weekDays || []).filter((d: any) => d.active);
              const maxP = Math.max(
                8,
                ...activeWd.map((d: any) => Number(d?.periods || 0))
              );
              return Array.from({ length: maxP }, (_, i) => i + 1);
            })()}
            periodTimes={(() => {
              const map: Record<number, { start: string; end: string }> = {};
              const rawTimes = (schoolSettings as any)?.lessonTimes;
              if (Array.isArray(rawTimes)) {
                rawTimes.forEach((item: any, idx: number) => {
                  if (item?.start && item?.end) {
                    map[idx + 1] = { start: item.start, end: item.end };
                  }
                });
              }
              return map;
            })()}
            teacherSchedules={schedules}
            classSchedules={classSchedules}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;