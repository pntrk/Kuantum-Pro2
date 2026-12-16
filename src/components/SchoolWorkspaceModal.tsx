import React, { useState } from 'react';
import {
  Building2,
  Check,
  Crown,
  Plus,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  LicensePlan,
  LICENSE_PLAN_DETAILS,
  SCHOOL_TYPE_LABELS,
  SchoolProfile,
  USER_ROLE_LABELS,
  UserRole,
} from '../types/saas';
import { createDefaultLicense, getDaysRemaining } from '../services/tenantService';

interface SchoolWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  schools: SchoolProfile[];
  activeSchoolId: string;
  activeRole: UserRole;
  teacherCount: number;
  classCount: number;
  onSelectSchool: (schoolId: string) => void;
  onOpenWizard: () => void;
  onDeleteSchool: (schoolId: string) => void;
  onUpdateLicense: (schoolId: string, plan: LicensePlan) => void;
  onChangeRole: (role: UserRole) => void;
}

export const SchoolWorkspaceModal: React.FC<SchoolWorkspaceModalProps> = ({
  isOpen,
  onClose,
  schools,
  activeSchoolId,
  activeRole,
  teacherCount,
  classCount,
  onSelectSchool,
  onOpenWizard,
  onDeleteSchool,
  onUpdateLicense,
  onChangeRole,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeSchool = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const daysLeft = activeSchool ? getDaysRemaining(activeSchool.license.validUntil) : 0;

  return (
    <div
      className="fixed inset-0 z-[255] flex items-end sm:items-center justify-center bg-[#141926]/55 backdrop-blur-xs p-0 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="mobile-sheet-enter bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E6E3DC] w-full max-w-4xl max-h-[94dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="w-full flex justify-center pt-2.5 pb-1 sm:hidden shrink-0 touch-none bg-white" onClick={onClose}>
          <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-white border-b border-[#E6E3DC] text-[#141926] flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EDF0FA] border border-[#C7D0EE] flex items-center justify-center text-[#26356B] shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#141926] truncate">Okul Çalışma Alanları & Roller</h2>
              <p className="text-xs text-[#717889] hidden sm:block truncate">
                Çoklu okul geçişi, yönetici/öğretmen yetki simülasyonu ve yıllık abonelik kotaları
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl text-[#717889] hover:text-[#141926] hover:bg-[#F0EFEA] flex items-center justify-center cursor-pointer transition-colors shrink-0"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 pb-safe-lg sm:pb-6 overflow-y-auto scroll-contain custom-scrollbar flex-1 space-y-5 sm:space-y-6">
          {/* Active Role / RBAC Control */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                Aktif Kullanıcı Rolü
              </h3>
              <span className="text-[11px] text-slate-500 hidden sm:inline">
                Rol değişikliği yetkileri ve arayüz görünümünü anında günceller
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['principal', 'vice_principal', 'teacher'] as UserRole[]).map((role) => {
                const info = USER_ROLE_LABELS[role];
                const active = activeRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => onChangeRole(role)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500/30'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">{info.label}</span>
                      {active && <Check className="w-4 h-4 text-indigo-600" />}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{info.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Schools List */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                Kayıtlı Okullar ({schools.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWizard();
                }}
                className="btn-tactile px-3.5 py-2 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Yeni Okul Ekle (Sihirbaz)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {schools.map((sch) => {
                const isCurrent = sch.id === activeSchoolId;
                const schDays = getDaysRemaining(sch.license.validUntil);
                return (
                  <div
                    key={sch.id}
                    className={`p-4 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                      isCurrent
                        ? 'border-[#26356B] bg-[#EDF0FA]/50'
                        : 'border-[#E6E3DC] bg-white hover:border-[#D5D0C5]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#141926] truncate">{sch.name}</div>
                        <div className="text-[11px] text-[#717889] mt-0.5">
                          {SCHOOL_TYPE_LABELS[sch.type]} · {sch.year}
                          {sch.mebCode ? ` · Kod: ${sch.mebCode}` : ''}
                        </div>
                        <div className="text-[11px] text-[#717889] mt-1 tabular-nums">
                          {LICENSE_PLAN_DETAILS[sch.license.plan].name} · {schDays} gün kaldı
                        </div>
                      </div>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-md bg-[#26356B] text-white text-[10px] font-bold shrink-0">
                          Aktif
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E6E3DC]">
                      {isCurrent ? (
                        <span className="text-[11px] font-semibold text-[#15694B]">
                          Şu an bu okulda çalışıyorsunuz
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSchool(sch.id);
                            onClose();
                          }}
                          className="btn-tactile px-3 py-1.5 rounded-lg bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold cursor-pointer transition-colors"
                        >
                          Bu Okula Geç
                        </button>
                      )}

                      {schools.length > 1 && activeRole === 'principal' && (
                        confirmDeleteId === sch.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSchool(sch.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Silmeyi Onayla
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold cursor-pointer"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(sch.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Okulu Sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* License & Quota Panel */}
          {activeSchool && (
            <section className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-600" />
                    Aktif Okul Lisansı: {LICENSE_PLAN_DETAILS[activeSchool.license.plan].name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Lisans Anahtarı: <span className="font-mono font-bold text-slate-700">{activeSchool.license.licenseKey}</span> •
                    Bitiş: <span className="font-bold text-slate-700">{activeSchool.license.validUntil}</span> ({daysLeft} gün)
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs tabular-nums">
                  <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-200">
                    <span className="text-slate-500">Öğretmen Kotası: </span>
                    <strong className="text-slate-900">
                      {teacherCount} / {activeSchool.license.maxTeachers}
                    </strong>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-200">
                    <span className="text-slate-500">Şube Kotası: </span>
                    <strong className="text-slate-900">
                      {classCount} / {activeSchool.license.maxClasses}
                    </strong>
                  </div>
                </div>
              </div>

              {activeRole === 'principal' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['trial', 'standard', 'enterprise'] as LicensePlan[]).map((planKey) => {
                    const info = LICENSE_PLAN_DETAILS[planKey];
                    const selected = activeSchool.license.plan === planKey;
                    return (
                      <div
                        key={planKey}
                        className={`p-3.5 rounded-xl border bg-white flex flex-col justify-between gap-2 ${
                          selected ? 'border-indigo-600 ring-1 ring-indigo-500/20' : 'border-slate-200'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold text-slate-900">{info.name}</div>
                          <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                            {info.features.map((f) => (
                              <li key={f} className="flex items-start gap-1.5">
                                <Check className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                                <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <button
                          type="button"
                          disabled={selected}
                          onClick={() => onUpdateLicense(activeSchool.id, planKey)}
                          className={`mt-2 w-full py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            selected
                              ? 'bg-[#EDF6F0] text-[#15694B] border border-[#CFE7D8] cursor-default'
                              : 'btn-tactile bg-[#26356B] hover:bg-[#1B2652] text-white cursor-pointer'
                          }`}
                        >
                          {selected ? 'Aktif Plan' : 'Bu Plana Geç'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Lisans planı değişiklikleri yalnızca Okul Müdürü yetkisiyle yapılabilir.
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export { createDefaultLicense };
