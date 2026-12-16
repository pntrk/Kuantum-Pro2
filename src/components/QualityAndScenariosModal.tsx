import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  GitCompare,
  Layers,
  Play,
  Plus,
  ShieldCheck,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import {
  ScheduleScenario,
  SOFT_CONSTRAINT_PRESETS,
  SoftConstraintProfile,
} from '../types/saas';
import {
  computeScheduleQualityReport,
  FeasibilityIssue,
  runPreFlightFeasibilityAudit,
} from '../utils/scheduleQualityUtils';
import {
  ConstraintsMap,
  CourseCard,
  SchedulesMap,
  SchoolSettings,
} from '../types/workerMessages';

interface QualityAndScenariosModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'quality' | 'constraints' | 'scenarios';
  teachers: string[];
  classes: string[];
  rooms: string[];
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  roomSchedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  lockedCells: Record<string, boolean>;
  constraints: ConstraintsMap;
  schoolSettings: SchoolSettings;
  softProfile: SoftConstraintProfile;
  onUpdateSoftProfile: (profile: SoftConstraintProfile) => void;
  scenarios: ScheduleScenario[];
  onSaveScenario: (name: string, description: string) => void;
  onPublishScenario: (scenarioId: string) => void;
  onDeleteScenario: (scenarioId: string) => void;
  onStartDistributeWithProfile: (profile: SoftConstraintProfile) => void;
  onFocusEntity?: (entityType: 'teacher' | 'class' | 'room', entityName: string) => void;
}

export const QualityAndScenariosModal: React.FC<QualityAndScenariosModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'quality',
  teachers,
  classes,
  rooms,
  schedules,
  classSchedules,
  unplacedCourses,
  lockedCells,
  constraints,
  schoolSettings,
  softProfile,
  onUpdateSoftProfile,
  scenarios,
  onSaveScenario,
  onPublishScenario,
  onDeleteScenario,
  onStartDistributeWithProfile,
  onFocusEntity,
}) => {
  const [tab, setTab] = useState<'quality' | 'constraints' | 'scenarios'>(initialTab);
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioDesc, setScenarioDesc] = useState('');

  const quality = useMemo(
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

  const feasibilityIssues: FeasibilityIssue[] = useMemo(
    () =>
      runPreFlightFeasibilityAudit({
        teachers,
        classes,
        rooms,
        schedules,
        classSchedules,
        unplacedCourses,
        constraints,
        lockedCells,
        schoolSettings,
      }),
    [teachers, classes, rooms, schedules, classSchedules, unplacedCourses, constraints, lockedCells, schoolSettings]
  );

  if (!isOpen) return null;

  const criticalCount = feasibilityIssues.filter((i) => i.severity === 'critical').length;
  const warningCount = feasibilityIssues.filter((i) => i.severity === 'warning').length;

  const scoreTone =
    quality.overallScore >= 85
      ? 'text-emerald-700 border-emerald-300 bg-emerald-50'
      : quality.overallScore >= 70
        ? 'text-indigo-700 border-indigo-300 bg-indigo-50'
        : quality.overallScore >= 50
          ? 'text-amber-700 border-amber-300 bg-amber-50'
          : 'text-rose-700 border-rose-300 bg-rose-50';

  const handleSaveScenarioClick = () => {
    const cleanName =
      scenarioName.trim() ||
      `Senaryo ${scenarios.length + 1} (${SOFT_CONSTRAINT_PRESETS[softProfile.presetId === 'custom' ? 'balanced' : softProfile.presetId].label})`;
    onSaveScenario(cleanName, scenarioDesc.trim() || `Kalite Puanı: ${quality.overallScore}/100`);
    setScenarioName('');
    setScenarioDesc('');
  };

  return (
    <div
      className="fixed inset-0 z-[250] flex items-end sm:items-center justify-center bg-[#141926]/55 backdrop-blur-xs p-0 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="mobile-sheet-enter bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E6E3DC] w-full max-w-5xl max-h-[94dvh] sm:max-h-[92dvh] flex flex-col overflow-hidden"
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
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#141926] truncate">Dağıtım Kalite Karnesi ve Senaryolar</h2>
              <p className="text-xs text-[#717889] hidden sm:block truncate">
                Ön fizibilite denetimi, 0–100 pedagojik kalite puanı ve 3 senaryo karşılaştırma stüdyosu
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

        {/* Tabs */}
        <div className="px-4 sm:px-6 py-2 bg-[#F7F6F2] border-b border-[#E6E3DC] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: 'quality' as const, label: 'Kalite Karnesi', icon: ShieldCheck },
            { id: 'constraints' as const, label: 'Kısıt Profili', icon: Sliders },
            { id: 'scenarios' as const, label: `Senaryolar (${scenarios.length}/3)`, icon: GitCompare },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[40px] sm:min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#26356B] text-white'
                    : 'bg-white text-[#4B5263] border border-[#E6E3DC] hover:bg-[#F0EFEA]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 pb-safe-lg sm:pb-6 overflow-y-auto scroll-contain custom-scrollbar flex-1 space-y-5 sm:space-y-6">
          {tab === 'quality' && (
            <>
              {/* Top Score & Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className={`p-5 rounded-2xl border flex flex-col justify-between ${scoreTone}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider opacity-80">
                      Genel Program Kalite Puanı
                    </span>
                    <span className="text-xs font-extrabold">{quality.gradeLabel}</span>
                  </div>
                  <div className="my-3 flex items-baseline gap-2">
                    <span className="text-5xl font-black tabular-nums tracking-tight">
                      {quality.overallScore}
                    </span>
                    <span className="text-sm font-bold opacity-70">/ 100</span>
                  </div>
                  <div className="text-xs opacity-90 tabular-nums">
                    Yerleşim: <strong>%{quality.placementRate}</strong> ({quality.placedHours}/{quality.totalHours} saat)
                  </div>
                </div>

                <div className="lg:col-span-2 p-5 rounded-2xl border border-slate-200 bg-white space-y-3">
                  <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    5 Boyutlu Kalite Kırılımı
                  </div>
                  {[
                    {
                      label: 'Yerleşim Tamamlanma Oranı',
                      val: quality.subScores.placement,
                      meta: `${quality.unplacedHours} saat havuzda`,
                    },
                    {
                      label: 'Öğretmen Boş Saat (Pencere) Verimliliği',
                      val: quality.subScores.teacherGaps,
                      meta: `Ort. ${quality.avgTeacherGaps} pencere/öğretmen (${quality.totalTeacherGaps} toplam)`,
                    },
                    {
                      label: 'Sınıf Sıfır-Boşluk (Delik) Koruması',
                      val: quality.subScores.classCompactness,
                      meta: `${quality.classGapCount} sınıf içi boş saat`,
                    },
                    {
                      label: 'Günlük Yük Dengesi ve Boş Gün Oranı',
                      val: quality.subScores.loadBalance,
                      meta: `${quality.teachersWithFreeDay}/${quality.totalActiveTeachers} öğretmende boş gün • ${quality.dailyOverloadCount} üst sınır aşımı`,
                    },
                    {
                      label: 'Ağır Ders Sabah / Pedagojik Yerleşim',
                      val: quality.subScores.pedagogicalOrder,
                      meta: `${quality.heavySubjectLateCount} ağır ders son saatte`,
                    },
                  ].map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{row.label}</span>
                        <span className="text-slate-500 tabular-nums">
                          {row.meta} — <strong className="text-slate-900">{row.val}/100</strong>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            row.val >= 85
                              ? 'bg-emerald-500'
                              : row.val >= 65
                                ? 'bg-indigo-500'
                                : row.val >= 45
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                          }`}
                          style={{ width: `${row.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pre-Flight Feasibility Auditor */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {criticalCount > 0 ? (
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    )}
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Dağıtım Öncesi Fizibilite Denetçisi
                    </h3>
                  </div>
                  <div className="text-xs font-semibold tabular-nums text-slate-600">
                    {criticalCount} kritik • {warningCount} uyarı
                  </div>
                </div>
                {feasibilityIssues.length === 0 ? (
                  <div className="p-4 text-xs text-emerald-800 bg-emerald-50/50 font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    Tüm öğretmen, sınıf, derslik kapasiteleri ve kilitli hücreler matematiksel olarak tutarlı görünüyor.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                    {feasibilityIssues.map((issue) => (
                      <div
                        key={issue.id}
                        className="p-3.5 flex items-start justify-between gap-3 bg-white hover:bg-slate-50"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                issue.severity === 'critical'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {issue.severity === 'critical' ? 'Kritik' : 'Uyarı'}
                            </span>
                            <span className="text-xs font-bold text-slate-900">{issue.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-600">{issue.detail}</p>
                          <p className="text-[11px] text-indigo-700 font-medium">Öneri: {issue.suggestion}</p>
                        </div>
                        {onFocusEntity && issue.entityType !== 'general' && (
                          <button
                            type="button"
                            onClick={() => {
                              onFocusEntity(issue.entityType as 'teacher' | 'class' | 'room', issue.entityName);
                              onClose();
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 shrink-0 cursor-pointer"
                          >
                            Satıra Odaklan
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Teacher Gap Leaderboard */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Öğretmen Bazlı Pencere (Boş Saat) ve Yük Analizi
                  </h3>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {quality.teacherSummaries.length} aktif öğretmen
                  </span>
                </div>
                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-white sticky top-0 border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                      <tr>
                        <th className="py-2.5 px-4 font-bold">Öğretmen</th>
                        <th className="py-2.5 px-3 font-bold text-right">Haftalık Saat</th>
                        <th className="py-2.5 px-3 font-bold text-right">Boş Gün</th>
                        <th className="py-2.5 px-3 font-bold text-right">Pencere (Boş Saat)</th>
                        <th className="py-2.5 px-3 font-bold text-right">Max Günlük</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {quality.teacherSummaries.map((row) => (
                        <tr key={row.teacher} className="hover:bg-slate-50">
                          <td className="py-2 px-4 font-semibold text-slate-900">{row.teacher}</td>
                          <td className="py-2 px-3 text-right text-slate-700">{row.totalHours} s</td>
                          <td className="py-2 px-3 text-right">
                            <span
                              className={
                                row.freeDays > 0 ? 'font-bold text-emerald-700' : 'text-slate-400'
                              }
                            >
                              {row.freeDays} gün
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <span
                              className={`font-bold ${
                                row.gaps === 0
                                  ? 'text-emerald-700'
                                  : row.gaps <= 2
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                              }`}
                            >
                              {row.gaps} saat
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <span
                              className={
                                row.overloadDays > 0 ? 'font-bold text-rose-700' : 'text-slate-700'
                              }
                            >
                              {row.maxDailyHours} s
                            </span>
                          </td>
                        </tr>
                      ))}
                      {quality.teacherSummaries.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-400">
                            Henüz yerleştirilmiş ders bulunmuyor.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {tab === 'constraints' && (
            <div className="space-y-5">
              {/* Presets */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['zero_gaps', 'balanced', 'fast'] as const).map((key) => {
                  const preset = SOFT_CONSTRAINT_PRESETS[key];
                  const active = softProfile.presetId === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onUpdateSoftProfile({ ...preset.profile })}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500/30'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">{preset.label}</div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        {preset.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Custom Sliders */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      Öğretmen Günlük Azami Ders Sınırı
                    </label>
                    <span className="text-xs font-black text-indigo-700 tabular-nums">
                      {softProfile.maxDailyTeacherHours} Saat
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={9}
                    value={softProfile.maxDailyTeacherHours}
                    onChange={(e) =>
                      onUpdateSoftProfile({
                        ...softProfile,
                        presetId: 'custom',
                        maxDailyTeacherHours: Number(e.target.value),
                      })
                    }
                    className="w-full accent-indigo-600"
                  />
                  <p className="text-[11px] text-slate-500">
                    Bir öğretmene tek günde bu sınırın üstünde ders atanmasına ceza uygular.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      Öğretmen Boş Saat (Pencere) Ceza Ağırlığı
                    </label>
                    <span className="text-xs font-black text-indigo-700 tabular-nums">
                      %{softProfile.gapPenaltyWeight}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={softProfile.gapPenaltyWeight}
                    onChange={(e) =>
                      onUpdateSoftProfile({
                        ...softProfile,
                        presetId: 'custom',
                        minimizeTeacherGaps: Number(e.target.value) > 0,
                        gapPenaltyWeight: Number(e.target.value),
                      })
                    }
                    className="w-full accent-indigo-600"
                  />
                  <p className="text-[11px] text-slate-500">
                    Öğretmen derslerini ardışık saatlerde toplayarak boş saat oluşumunu azaltır.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      Sınıf İçi Boşluk (Delik) Engelleme Ağırlığı
                    </label>
                    <span className="text-xs font-black text-indigo-700 tabular-nums">
                      %{softProfile.classGapPenaltyWeight}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={softProfile.classGapPenaltyWeight}
                    onChange={(e) =>
                      onUpdateSoftProfile({
                        ...softProfile,
                        presetId: 'custom',
                        zeroClassGaps: Number(e.target.value) > 0,
                        classGapPenaltyWeight: Number(e.target.value),
                      })
                    }
                    className="w-full accent-indigo-600"
                  />
                  <p className="text-[11px] text-slate-500">
                    Öğrencilerin gün içinde boş ders saati yaşamasını engeller.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      Ağır Dersleri Sabah Saatlerine Önceliklendir
                    </label>
                    <span className="text-xs font-black text-indigo-700 tabular-nums">
                      %{softProfile.heavySubjectWeight}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={softProfile.heavySubjectWeight}
                    onChange={(e) =>
                      onUpdateSoftProfile({
                        ...softProfile,
                        presetId: 'custom',
                        heavySubjectsMorning: Number(e.target.value) > 0,
                        heavySubjectWeight: Number(e.target.value),
                      })
                    }
                    className="w-full accent-indigo-600"
                  />
                  <p className="text-[11px] text-slate-500">
                    Matematik, Türkçe, Fen/Fizik gibi dersleri son ders saatlerinden uzak tutar.
                  </p>
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center gap-6 pt-2 border-t border-slate-200">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={softProfile.preventSameDay}
                      onChange={(e) =>
                        onUpdateSoftProfile({
                          ...softProfile,
                          presetId: 'custom',
                          preventSameDay: e.target.checked,
                        })
                      }
                      className="rounded accent-indigo-600"
                    />
                    Aynı dersin iki bloğu aynı güne gelmesin
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={softProfile.preferFreeDay}
                      onChange={(e) =>
                        onUpdateSoftProfile({
                          ...softProfile,
                          presetId: 'custom',
                          preferFreeDay: e.target.checked,
                        })
                      }
                      className="rounded accent-indigo-600"
                    />
                    Öğretmenlere en az 1 boş gün açmaya çalış
                  </label>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartDistributeWithProfile(softProfile);
                  }}
                  className="btn-tactile px-5 py-2.5 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Play className="w-4 h-4" />
                  Bu Profille Dağıtım Motorunu Çalıştır
                </button>
              </div>
            </div>
          )}

          {tab === 'scenarios' && (
            <div className="space-y-5">
              {/* Save current as scenario */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mevcut Programı Senaryo Olarak Kaydet ({scenarios.length}/3)
                  </label>
                  <input
                    type="text"
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    placeholder="Örn: Sıfır Pencere Alternatifi"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kısa Not (İsteğe Bağlı)
                  </label>
                  <input
                    type="text"
                    value={scenarioDesc}
                    onChange={(e) => setScenarioDesc(e.target.value)}
                    placeholder="Örn: 8. sınıfların öğleden sonraları boş"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={scenarios.length >= 3}
                  onClick={handleSaveScenarioClick}
                  className="btn-tactile px-4 py-2 rounded-xl bg-[#26356B] hover:bg-[#1B2652] disabled:bg-[#D5D0C5] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Senaryo Kaydet
                </button>
              </div>

              {scenarios.length === 0 ? (
                <div className="p-10 text-center rounded-2xl border border-dashed border-[#D5D0C5] bg-[#F7F6F2]/50 space-y-2">
                  <Layers className="w-8 h-8 text-[#717889] mx-auto" />
                  <div className="text-sm font-bold text-[#141926]">Henüz kayıtlı senaryo yok</div>
                  <p className="text-xs text-[#717889] max-w-md mx-auto">
                    Farklı kısıt profilleriyle dağıtım yapıp en fazla 3 senaryoyu kaydedin, kalite puanlarını yan yana kıyaslayıp en iyisini tek tıkla yayınlayın.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {scenarios.map((sc) => {
                    const isBestScore =
                      scenarios.length > 1 &&
                      sc.qualityScore === Math.max(...scenarios.map((x) => x.qualityScore));
                    return (
                      <div
                        key={sc.id}
                        className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 ${
                          sc.published
                            ? 'border-[#15694B] bg-[#EDF6F0]/45'
                            : 'border-[#E6E3DC] bg-white'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#141926] truncate">{sc.name}</div>
                              <div className="text-[11px] text-[#717889] truncate">{sc.description}</div>
                            </div>
                            {sc.published ? (
                              <span className="px-2 py-0.5 rounded-md bg-[#15694B] text-white text-[10px] font-bold shrink-0">
                                Yayında
                              </span>
                            ) : isBestScore ? (
                              <span className="px-2 py-0.5 rounded-md bg-[#EDF0FA] text-[#26356B] text-[10px] font-bold shrink-0">
                                En Yüksek Puan
                              </span>
                            ) : null}
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                            <div className="p-2.5 rounded-xl bg-[#F7F6F2] border border-[#E6E3DC]">
                              <div className="text-[10px] text-[#717889]">Kalite Puanı</div>
                              <div className="text-lg font-extrabold text-[#26356B]">{sc.qualityScore}/100</div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-[#F7F6F2] border border-[#E6E3DC]">
                              <div className="text-[10px] text-[#717889]">Yerleşim</div>
                              <div className="text-lg font-extrabold text-[#141926]">%{sc.placementRate}</div>
                            </div>
                            <div className="p-2 rounded-xl bg-[#F7F6F2] border border-[#E6E3DC]">
                              <div className="text-[10px] text-[#717889]">Ort. Pencere</div>
                              <div className="font-bold text-[#141926]">{sc.avgTeacherGaps} s</div>
                            </div>
                            <div className="p-2 rounded-xl bg-[#F7F6F2] border border-[#E6E3DC]">
                              <div className="text-[10px] text-[#717889]">Boş Günlü Öğrt.</div>
                              <div className="font-bold text-[#15694B]">{sc.freeDayTeachers} kişi</div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-[#E6E3DC]">
                          <button
                            type="button"
                            onClick={() => onPublishScenario(sc.id)}
                            className="btn-tactile flex-1 py-2 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold cursor-pointer transition-colors"
                          >
                            {sc.published ? 'Yeniden Yükle' : 'Aktif Program Yayınla'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteScenario(sc.id)}
                            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Senaryoyu Sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
