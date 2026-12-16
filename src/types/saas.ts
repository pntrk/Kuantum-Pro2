import { CourseCard, SchedulesMap, SchoolSettings } from './workerMessages';

export type SchoolType = 'ilkokul' | 'ortaokul' | 'lise' | 'imam_hatip' | 'ozel_kolej';

export type UserRole = 'principal' | 'vice_principal' | 'teacher';

export type LicensePlan = 'trial' | 'standard' | 'enterprise';

export type LicenseStatus = 'active' | 'trial' | 'expiring' | 'expired';

export interface SchoolLicenseInfo {
  plan: LicensePlan;
  status: LicenseStatus;
  validUntil: string; // YYYY-MM-DD
  maxTeachers: number;
  maxClasses: number;
  maxAdminUsers: number;
  licenseKey: string;
}

export interface SchoolProfile {
  id: string;
  name: string;
  mebCode: string;
  city: string;
  district: string;
  type: SchoolType;
  year: string;
  principal: string;
  vicePrincipal: string;
  logo: string;
  createdAt: string;
  updatedAt: string;
  license: SchoolLicenseInfo;
  activeScenarioId?: string;
}

export interface SoftConstraintProfile {
  presetId: 'zero_gaps' | 'balanced' | 'fast' | 'custom';
  preventSameDay: boolean;
  maxDailyTeacherHours: number; // e.g. 6 or 7
  minimizeTeacherGaps: boolean;
  gapPenaltyWeight: number; // 0..100
  preferFreeDay: boolean;
  freeDayBonusWeight: number; // 0..100
  zeroClassGaps: boolean;
  classGapPenaltyWeight: number; // 0..100
  heavySubjectsMorning: boolean;
  heavySubjectWeight: number; // 0..100
}

export const DEFAULT_SOFT_CONSTRAINT_PROFILE: SoftConstraintProfile = {
  presetId: 'balanced',
  preventSameDay: true,
  maxDailyTeacherHours: 6,
  minimizeTeacherGaps: true,
  gapPenaltyWeight: 70,
  preferFreeDay: true,
  freeDayBonusWeight: 55,
  zeroClassGaps: true,
  classGapPenaltyWeight: 90,
  heavySubjectsMorning: true,
  heavySubjectWeight: 45,
};

export const SOFT_CONSTRAINT_PRESETS: Record<
  Exclude<SoftConstraintProfile['presetId'], 'custom'>,
  { label: string; description: string; profile: SoftConstraintProfile }
> = {
  zero_gaps: {
    label: 'Sıfır Pencere Odaklı',
    description: 'Öğretmen boş saatlerini (pencere) ve sınıf içi boşlukları en agresif şekilde azaltır.',
    profile: {
      presetId: 'zero_gaps',
      preventSameDay: true,
      maxDailyTeacherHours: 6,
      minimizeTeacherGaps: true,
      gapPenaltyWeight: 100,
      preferFreeDay: true,
      freeDayBonusWeight: 75,
      zeroClassGaps: true,
      classGapPenaltyWeight: 100,
      heavySubjectsMorning: true,
      heavySubjectWeight: 35,
    },
  },
  balanced: {
    label: 'Dengeli MEB Standart',
    description: 'Pencere kontrolü, boş gün dengesi ve sabah ağır ders dağılımı arasında ideal denge kurar.',
    profile: { ...DEFAULT_SOFT_CONSTRAINT_PROFILE },
  },
  fast: {
    label: 'Hızlı Yerleşim',
    description: 'Sıkı kısıtlı okullarda önce %100 yerleşimi garanti etmek için yumuşak cezaları hafifletir.',
    profile: {
      presetId: 'fast',
      preventSameDay: true,
      maxDailyTeacherHours: 8,
      minimizeTeacherGaps: true,
      gapPenaltyWeight: 25,
      preferFreeDay: false,
      freeDayBonusWeight: 10,
      zeroClassGaps: true,
      classGapPenaltyWeight: 50,
      heavySubjectsMorning: false,
      heavySubjectWeight: 10,
    },
  },
};

export interface ScheduleScenario {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  published: boolean;
  qualityScore: number;
  placementRate: number;
  avgTeacherGaps: number;
  totalTeacherGaps: number;
  freeDayTeachers: number;
  classGapCount: number;
  softProfile: SoftConstraintProfile;
  snapshot: {
    schedules: SchedulesMap;
    classSchedules: SchedulesMap;
    roomSchedules: SchedulesMap;
    unplacedCourses: CourseCard[];
    lockedCells: Record<string, boolean>;
    schoolSettings: SchoolSettings;
  };
}

export interface CoverAcknowledgement {
  slotKey: string; // `${date}_${absentTeacher}_${period}`
  date: string; // YYYY-MM-DD
  absentTeacher: string;
  coverTeacher: string;
  period: number; // 1-based period
  subject: string;
  className: string;
  acknowledgedAt: string; // ISO string
  note?: string;
}

export interface SchoolAnnouncement {
  id: string;
  title: string;
  body: string;
  audience: 'all' | 'duty' | 'branch';
  targetBranch?: string;
  priority: 'normal' | 'urgent';
  authorName: string;
  authorRole: UserRole;
  createdAt: string;
  readBy: string[];
}

export interface TeacherLeaveRecord {
  id: string;
  teacher: string;
  date: string; // YYYY-MM-DD
  type: 'rapor' | 'izin' | 'gorevli';
  hoursDeducted?: number;
  note?: string;
}

export interface PayrollSettings {
  defaultBranchSalaryHours: number; // 15
  defaultClassTeacherSalaryHours: number; // 18
  dutyWeeklyHours: number; // 3
  includePrepPlanning: boolean; // 10'a 1
  includeGuidanceBonus: boolean; // +2 sınıf rehberliği
  classTeacherNames: string[]; // teachers with 18h base
  customDeductions: TeacherLeaveRecord[];
  manualCellOverrides: Record<string, number>; // `${yearMonth}_${teacher}_${day}` -> hours
}

export const DEFAULT_PAYROLL_SETTINGS: PayrollSettings = {
  defaultBranchSalaryHours: 15,
  defaultClassTeacherSalaryHours: 18,
  dutyWeeklyHours: 3,
  includePrepPlanning: true,
  includeGuidanceBonus: true,
  classTeacherNames: [],
  customDeductions: [],
  manualCellOverrides: {},
};

export const SCHOOL_TYPE_LABELS: Record<SchoolType, string> = {
  ilkokul: 'İlkokul (MEB)',
  ortaokul: 'Ortaokul (MEB)',
  lise: 'Anadolu / Fen Lisesi',
  imam_hatip: 'İmam Hatip Okulu',
  ozel_kolej: 'Özel Okul / Kolej',
};

export const USER_ROLE_LABELS: Record<UserRole, { label: string; shortLabel: string; description: string }> = {
  principal: {
    label: 'Okul Müdürü',
    shortLabel: 'Müdür',
    description: 'Tüm program, nöbet, vekalet, ek ders, okul yönetimi ve lisans ayarlarına tam yetki.',
  },
  vice_principal: {
    label: 'Müdür Yardımcısı',
    shortLabel: 'Md. Yrd.',
    description: 'Ders dağıtımı, nöbet, günlük vekalet atama, duyuru ve puantaj işlemlerini yürütür.',
  },
  teacher: {
    label: 'Öğretmen Portalı',
    shortLabel: 'Öğretmen',
    description: 'Kişisel günlük ders akışı, nöbet çizelgesi, tek dokunuşla vekalet tebliğ onayı ve duyurular.',
  },
};

export const LICENSE_PLAN_DETAILS: Record<
  LicensePlan,
  { name: string; priceLabel: string; maxTeachers: number; maxClasses: number; maxAdminUsers: number; features: string[] }
> = {
  trial: {
    name: '14 Günlük Kurumsal Deneme',
    priceLabel: 'Ücretsiz Deneme',
    maxTeachers: 60,
    maxClasses: 32,
    maxAdminUsers: 3,
    features: [
      'Tam dağıtım motoru ve 0-100 Kalite Karnesi',
      'aSc XML / Bilsa / e-Okul veri aktarımı',
      'Nöbet, günlük vekalet ve aylık ek ders puantajı',
    ],
  },
  standard: {
    name: 'MEB Okul Standart (Yıllık)',
    priceLabel: 'Yıllık Abonelik',
    maxTeachers: 100,
    maxClasses: 60,
    maxAdminUsers: 5,
    features: [
      '100 öğretmene kadar sınırsız senaryo ve dağıtım',
      'KBS uyumlu aylık ek ders ve vekalet tebliğ arşivi',
      'Çarşaf liste A3/A4 baskı, PDF, Excel ve QR paylaşımı',
    ],
  },
  enterprise: {
    name: 'Kurumsal Kolej / Kampüs (Yıllık)',
    priceLabel: 'Çoklu Okul Lisansı',
    maxTeachers: 350,
    maxClasses: 180,
    maxAdminUsers: 20,
    features: [
      'Çoklu şube ve kampüs çalışma alanı yönetimi',
      'Sınırsız öğretmen mobil portalı ve canlı duyuru akışı',
      'Öncelikli geçiş desteği ve kurum logolu resmi raporlar',
    ],
  },
};
