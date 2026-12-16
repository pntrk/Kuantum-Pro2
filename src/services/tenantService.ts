import {
  CoverAcknowledgement,
  DEFAULT_PAYROLL_SETTINGS,
  DEFAULT_SOFT_CONSTRAINT_PROFILE,
  LicensePlan,
  LICENSE_PLAN_DETAILS,
  PayrollSettings,
  ScheduleScenario,
  SchoolAnnouncement,
  SchoolProfile,
  SchoolType,
  SoftConstraintProfile,
  UserRole,
} from '../types/saas';

const SCHOOLS_REGISTRY_KEY = 'kuantum_saas_schools_v1';
const ACTIVE_SCHOOL_ID_KEY = 'kuantum_saas_active_school_v1';
const ACTIVE_ROLE_KEY = 'kuantum_saas_active_role_v1';
const ACTIVE_TEACHER_KEY = 'kuantum_saas_active_teacher_v1';
const ONBOARDING_COMPLETED_KEY = 'kuantum_saas_onboarding_done_v1';
const LEGACY_WORKSPACE_KEY = 'kuantum_pro_local_workspace_state';

// All duty-related localStorage keys (formerly single-school 'ataturk_*')
export const DUTY_STORAGE_KEYS = [
  'ataturk_duty_locations',
  'ataturk_duty_assignments',
  'ataturk_duty_locked_assignments',
  'ataturk_exempt_teachers',
  'ataturk_duty_admins',
  'ataturk_admin_schedule',
  'ataturk_admin_roles',
  'ataturk_general_rules',
  'ataturk_attention_rules',
  'ataturk_principal_name',
  'ataturk_principal_title',
  'ataturk_duty_rotate_teachers',
  'ataturk_duty_alternate_admins',
  'ataturk_duty_mark_holidays',
  'ataturk_duty_user_holidays',
  'ataturk_duty_excluded_holidays',
  'ataturk_duty_academic_start_date',
  'ataturk_duty_print_fontsize',
  'ataturk_duty_print_orientation',
  'ataturk_duty_print_pagesize',
  'ataturk_duty_print_margin',
  'ataturk_duty_print_rows_per_page',
  'ataturk_duty_print_start',
  'ataturk_duty_print_end',
  'ataturk_duty_show_weekends',
  'ataturk_teacher_statuses',
  'ataturk_cover_assignments',
  'ataturk_cover_locked_keys',
  'ataturk_cover_batches',
  'ataturk_duty_backup_json',
] as const;

export const SAAS_LIVE_EVENTS = {
  COVER_ACK_UPDATED: 'kuantum_saas_cover_ack_updated',
  ANNOUNCEMENTS_UPDATED: 'kuantum_saas_announcements_updated',
  SCHOOL_SWITCHED: 'kuantum_saas_school_switched',
} as const;

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function generateSchoolId(): string {
  return `sch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultLicense(plan: LicensePlan = 'trial'): SchoolProfile['license'] {
  const details = LICENSE_PLAN_DETAILS[plan];
  const validDate = new Date();
  validDate.setDate(validDate.getDate() + (plan === 'trial' ? 14 : 365));
  const y = validDate.getFullYear();
  const m = String(validDate.getMonth() + 1).padStart(2, '0');
  const d = String(validDate.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return {
    plan,
    status: plan === 'trial' ? 'trial' : 'active',
    validUntil: `${y}-${m}-${d}`,
    maxTeachers: details.maxTeachers,
    maxClasses: details.maxClasses,
    maxAdminUsers: details.maxAdminUsers,
    licenseKey: `KNT-${plan.slice(0, 3).toUpperCase()}-${y}-${rand}`,
  };
}

export function getDaysRemaining(validUntil: string): number {
  const target = new Date(`${validUntil}T23:59:59`);
  const diff = target.getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export function createSchoolProfile(partial: {
  id?: string;
  name: string;
  mebCode?: string;
  city?: string;
  district?: string;
  type?: SchoolType;
  year?: string;
  principal?: string;
  vicePrincipal?: string;
  logo?: string;
  plan?: LicensePlan;
}): SchoolProfile {
  const now = new Date().toISOString();
  return {
    id: partial.id || generateSchoolId(),
    name: partial.name.trim() || 'Yeni Okul',
    mebCode: partial.mebCode?.trim() || '',
    city: partial.city?.trim() || '',
    district: partial.district?.trim() || '',
    type: partial.type || 'ortaokul',
    year: partial.year?.trim() || '2025-2026',
    principal: partial.principal?.trim() || '',
    vicePrincipal: partial.vicePrincipal?.trim() || '',
    logo: partial.logo || '',
    createdAt: now,
    updatedAt: now,
    license: createDefaultLicense(partial.plan || 'trial'),
  };
}

/**
 * Ensures at least one school exists in registry and seamlessly migrates any pre-existing
 * single-school localStorage workspace into that default school without data loss.
 */
export function ensureTenantRegistry(): { schools: SchoolProfile[]; activeSchoolId: string } {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    const fallback = createSchoolProfile({ id: 'sch_default', name: 'Okul Çalışma Alanı' });
    return { schools: [fallback], activeSchoolId: fallback.id };
  }

  let schools = safeParseJson<SchoolProfile[]>(localStorage.getItem(SCHOOLS_REGISTRY_KEY), []);
  let activeSchoolId = localStorage.getItem(ACTIVE_SCHOOL_ID_KEY) || '';

  if (schools.length === 0) {
    const legacyWs = safeParseJson<any>(localStorage.getItem(LEGACY_WORKSPACE_KEY), null);
    const legacyName =
      legacyWs?.schoolInfo?.name && legacyWs.schoolInfo.name !== 'Belirtilmedi'
        ? legacyWs.schoolInfo.name
        : 'Varsayılan Okul';
    const legacyPrincipal =
      legacyWs?.schoolInfo?.principal || localStorage.getItem('ataturk_principal_name') || '';

    const defaultSchool = createSchoolProfile({
      id: 'sch_default',
      name: legacyName,
      year: legacyWs?.schoolInfo?.year || '2025-2026',
      principal: legacyPrincipal,
      vicePrincipal: legacyWs?.schoolInfo?.vicePrincipal || '',
      logo: legacyWs?.schoolInfo?.logo || '',
      plan: 'standard',
    });

    schools = [defaultSchool];
    activeSchoolId = defaultSchool.id;
    localStorage.setItem(SCHOOLS_REGISTRY_KEY, JSON.stringify(schools));
    localStorage.setItem(ACTIVE_SCHOOL_ID_KEY, activeSchoolId);

    // Mirror existing legacy workspace & duty data under this school's scoped snapshot
    if (legacyWs) {
      saveSchoolWorkspaceSnapshot(defaultSchool.id, legacyWs);
    }
    saveSchoolDutyStorageSnapshot(defaultSchool.id, captureCurrentDutyStorage());
  }

  if (!activeSchoolId || !schools.some((s) => s.id === activeSchoolId)) {
    activeSchoolId = schools[0].id;
    localStorage.setItem(ACTIVE_SCHOOL_ID_KEY, activeSchoolId);
  }

  return { schools, activeSchoolId };
}

export function getSchoolsRegistry(): SchoolProfile[] {
  return ensureTenantRegistry().schools;
}

export function saveSchoolsRegistry(schools: SchoolProfile[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(SCHOOLS_REGISTRY_KEY, JSON.stringify(schools));
}

export function getActiveSchoolId(): string {
  return ensureTenantRegistry().activeSchoolId;
}

export function setActiveSchoolId(schoolId: string): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(ACTIVE_SCHOOL_ID_KEY, schoolId);
}

export function upsertSchoolProfile(profile: SchoolProfile): SchoolProfile[] {
  const schools = getSchoolsRegistry();
  const idx = schools.findIndex((s) => s.id === profile.id);
  const updated: SchoolProfile = { ...profile, updatedAt: new Date().toISOString() };
  const next = idx >= 0 ? schools.map((s, i) => (i === idx ? updated : s)) : [...schools, updated];
  saveSchoolsRegistry(next);
  return next;
}

export function deleteSchoolProfile(schoolId: string): { schools: SchoolProfile[]; nextActiveId: string } {
  const schools = getSchoolsRegistry();
  if (schools.length <= 1) {
    return { schools, nextActiveId: schools[0].id };
  }
  const next = schools.filter((s) => s.id !== schoolId);
  saveSchoolsRegistry(next);
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(`kuantum_ws_${schoolId}`);
    localStorage.removeItem(`kuantum_duty_${schoolId}`);
    localStorage.removeItem(`kuantum_scenarios_${schoolId}`);
    localStorage.removeItem(`kuantum_announcements_${schoolId}`);
    localStorage.removeItem(`kuantum_cover_acks_${schoolId}`);
    localStorage.removeItem(`kuantum_soft_profile_${schoolId}`);
    localStorage.removeItem(`kuantum_payroll_${schoolId}`);
  }
  const currentActive = getActiveSchoolId();
  const nextActiveId = currentActive === schoolId ? next[0].id : currentActive;
  setActiveSchoolId(nextActiveId);
  return { schools: next, nextActiveId };
}

// ---- Scoped Workspace & Duty Snapshots ----

export function saveSchoolWorkspaceSnapshot(schoolId: string, data: any): void {
  if (typeof localStorage === 'undefined' || !schoolId) return;
  try {
    localStorage.setItem(`kuantum_ws_${schoolId}`, JSON.stringify(data));
  } catch (e) {
    console.warn('Workspace snapshot storage limit reached:', e);
  }
}

export function loadSchoolWorkspaceSnapshot(schoolId: string): any | null {
  if (typeof localStorage === 'undefined' || !schoolId) return null;
  return safeParseJson<any | null>(localStorage.getItem(`kuantum_ws_${schoolId}`), null);
}

export function captureCurrentDutyStorage(): Record<string, string> {
  const snap: Record<string, string> = {};
  if (typeof localStorage === 'undefined') return snap;
  DUTY_STORAGE_KEYS.forEach((key) => {
    const val = localStorage.getItem(key);
    if (val !== null) snap[key] = val;
  });
  return snap;
}

export function saveSchoolDutyStorageSnapshot(schoolId: string, snap: Record<string, string>): void {
  if (typeof localStorage === 'undefined' || !schoolId) return;
  try {
    localStorage.setItem(`kuantum_duty_${schoolId}`, JSON.stringify(snap));
  } catch (e) {
    console.warn('Duty snapshot storage error:', e);
  }
}

export function restoreSchoolDutyStorageSnapshot(schoolId: string): void {
  if (typeof localStorage === 'undefined' || !schoolId) return;
  const snap = safeParseJson<Record<string, string> | null>(
    localStorage.getItem(`kuantum_duty_${schoolId}`),
    null
  );
  DUTY_STORAGE_KEYS.forEach((key) => {
    localStorage.removeItem(key);
  });
  if (snap) {
    Object.entries(snap).forEach(([k, v]) => {
      try {
        localStorage.setItem(k, v);
      } catch {
        // ignore quota errors per key
      }
    });
  }
}

// ---- Role & Teacher Portal Preferences ----

export function getActiveUserRole(): UserRole {
  if (typeof localStorage === 'undefined') return 'principal';
  const raw = localStorage.getItem(ACTIVE_ROLE_KEY);
  if (raw === 'principal' || raw === 'vice_principal' || raw === 'teacher') return raw;
  return 'principal';
}

export function setActiveUserRole(role: UserRole): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(ACTIVE_ROLE_KEY, role);
}

export function getActivePortalTeacher(): string {
  if (typeof localStorage === 'undefined') return '';
  return localStorage.getItem(ACTIVE_TEACHER_KEY) || '';
}

export function setActivePortalTeacher(name: string): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(ACTIVE_TEACHER_KEY, name);
}

export function isOnboardingCompleted(): boolean {
  if (typeof localStorage === 'undefined') return true;
  return localStorage.getItem(ONBOARDING_COMPLETED_KEY) === 'true';
}

export function markOnboardingCompleted(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
}

// ---- Soft Constraint Profiles ----

export function loadSoftConstraintProfile(schoolId: string): SoftConstraintProfile {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SOFT_CONSTRAINT_PROFILE };
  const saved = safeParseJson<Partial<SoftConstraintProfile> | null>(
    localStorage.getItem(`kuantum_soft_profile_${schoolId}`),
    null
  );
  return { ...DEFAULT_SOFT_CONSTRAINT_PROFILE, ...(saved || {}) };
}

export function saveSoftConstraintProfile(schoolId: string, profile: SoftConstraintProfile): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(`kuantum_soft_profile_${schoolId}`, JSON.stringify(profile));
}

// ---- Scenarios (Max 3) ----

export function loadScenarios(schoolId: string): ScheduleScenario[] {
  if (typeof localStorage === 'undefined') return [];
  return safeParseJson<ScheduleScenario[]>(localStorage.getItem(`kuantum_scenarios_${schoolId}`), []);
}

export function saveScenarios(schoolId: string, scenarios: ScheduleScenario[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`kuantum_scenarios_${schoolId}`, JSON.stringify(scenarios.slice(0, 3)));
  } catch (e) {
    console.warn('Scenarios save quota error:', e);
  }
}

// ---- Live Cover Acknowledgements (Tebliğ Aldım) ----

export function loadCoverAcknowledgements(schoolId: string): Record<string, CoverAcknowledgement> {
  if (typeof localStorage === 'undefined') return {};
  return safeParseJson<Record<string, CoverAcknowledgement>>(
    localStorage.getItem(`kuantum_cover_acks_${schoolId}`),
    {}
  );
}

export function acknowledgeCoverAssignment(
  schoolId: string,
  ack: Omit<CoverAcknowledgement, 'acknowledgedAt'>
): Record<string, CoverAcknowledgement> {
  const existing = loadCoverAcknowledgements(schoolId);
  const updated: Record<string, CoverAcknowledgement> = {
    ...existing,
    [ack.slotKey]: {
      ...ack,
      acknowledgedAt: new Date().toISOString(),
    },
  };
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(`kuantum_cover_acks_${schoolId}`, JSON.stringify(updated));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SAAS_LIVE_EVENTS.COVER_ACK_UPDATED, { detail: updated }));
  }
  return updated;
}

// ---- School Announcements ----

export function loadAnnouncements(schoolId: string): SchoolAnnouncement[] {
  if (typeof localStorage === 'undefined') return [];
  return safeParseJson<SchoolAnnouncement[]>(
    localStorage.getItem(`kuantum_announcements_${schoolId}`),
    []
  );
}

export function saveAnnouncements(schoolId: string, items: SchoolAnnouncement[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(`kuantum_announcements_${schoolId}`, JSON.stringify(items));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SAAS_LIVE_EVENTS.ANNOUNCEMENTS_UPDATED, { detail: items }));
  }
}

export function addAnnouncement(
  schoolId: string,
  item: Omit<SchoolAnnouncement, 'id' | 'createdAt' | 'readBy'>
): SchoolAnnouncement[] {
  const existing = loadAnnouncements(schoolId);
  const created: SchoolAnnouncement = {
    ...item,
    id: `ann_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    readBy: [],
  };
  const next = [created, ...existing].slice(0, 50);
  saveAnnouncements(schoolId, next);
  return next;
}

export function markAnnouncementRead(
  schoolId: string,
  announcementId: string,
  teacherName: string
): SchoolAnnouncement[] {
  const existing = loadAnnouncements(schoolId);
  const next = existing.map((a) => {
    if (a.id !== announcementId) return a;
    if (a.readBy.includes(teacherName)) return a;
    return { ...a, readBy: [...a.readBy, teacherName] };
  });
  saveAnnouncements(schoolId, next);
  return next;
}

export function deleteAnnouncement(schoolId: string, announcementId: string): SchoolAnnouncement[] {
  const existing = loadAnnouncements(schoolId);
  const next = existing.filter((a) => a.id !== announcementId);
  saveAnnouncements(schoolId, next);
  return next;
}

// ---- MEB Ek Ders Payroll Settings ----

export function loadPayrollSettings(schoolId: string): PayrollSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_PAYROLL_SETTINGS };
  const saved = safeParseJson<Partial<PayrollSettings> | null>(
    localStorage.getItem(`kuantum_payroll_${schoolId}`),
    null
  );
  return {
    ...DEFAULT_PAYROLL_SETTINGS,
    ...(saved || {}),
    classTeacherNames: Array.isArray(saved?.classTeacherNames) ? saved.classTeacherNames : [],
    customDeductions: Array.isArray(saved?.customDeductions) ? saved.customDeductions : [],
    manualCellOverrides: saved?.manualCellOverrides || {},
  };
}

export function savePayrollSettings(schoolId: string, settings: PayrollSettings): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(`kuantum_payroll_${schoolId}`, JSON.stringify(settings));
}
