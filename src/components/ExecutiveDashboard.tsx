import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  GitCompare,
  LayoutGrid,
  Megaphone,
  Plus,
  Printer,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CoverAcknowledgement,
  LICENSE_PLAN_DETAILS,
  SCHOOL_TYPE_LABELS,
  SchoolAnnouncement,
  SchoolProfile,
  SoftConstraintProfile,
  UserRole,
} from '../types/saas';
import { computeScheduleQualityReport } from '../utils/scheduleQualityUtils';
import { getDaysRemaining } from '../services/tenantService';
import { CourseCard, SchedulesMap, SchoolSettings } from '../types/workerMessages';

interface ExecutiveDashboardProps {
  activeSchool: SchoolProfile;
  activeRole: UserRole;
  teachers: string[];
  classes: string[];
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  schoolSettings: SchoolSettings;
  softProfile: SoftConstraintProfile;
  coverAcknowledgements: Record<string, CoverAcknowledgement>;
  announcements: SchoolAnnouncement[];
  onPublishAnnouncement: (item: Omit<SchoolAnnouncement, 'id' | 'createdAt' | 'readBy'>) => void;
  onDeleteAnnouncement: (id: string) => void;
  onNavigateMatrix: () => void;
  onNavigateDuty: () => void;
  onOpenQualityModal: (tab?: 'quality' | 'constraints' | 'scenarios') => void;
  onOpenImportHub: () => void;
  onOpenEkDers: () => void;
  onOpenExportModal: () => void;
  onOpenWizard: () => void;
  onOpenWorkspaceModal: () => void;
  onOpenTeacherPortal: () => void;
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  activeSchool,
  activeRole,
  teachers,
  classes,
  schedules,
  classSchedules,
  unplacedCourses,
  schoolSettings,
  softProfile,
  coverAcknowledgements,
  announcements,
  onPublishAnnouncement,
  onDeleteAnnouncement,
  onNavigateMatrix,
  onNavigateDuty,
  onOpenQualityModal,
  onOpenImportHub,
  onOpenEkDers,
  onOpenExportModal,
  onOpenWizard,
  onOpenWorkspaceModal,
  onOpenTeacherPortal,
}) => {
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'duty'>('all');
  const [annPriority, setAnnPriority] = useState<'normal' | 'urgent'>('normal');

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

  const todayDateKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const todayCovers = useMemo(() => {
    const coverMap = readLocalJson<Record<string, string>>('ataturk_cover_assignments', {});
    const list: {
      slotKey: string;
      absentTeacher: string;
      coverTeacher: string;
      period: number;
      acknowledgedAt?: string;
    }[] = [];

    Object.entries(coverMap).forEach(([slotKey, coverT]) => {
      if (!slotKey.startsWith(`${todayDateKey}_`) || typeof coverT !== 'string' || !coverT.trim()) return;
      const parts = slotKey.split('_');
      if (parts.length < 3) return;
      const period = Number(parts[parts.length - 1]);
      const absentTeacher = parts.slice(1, parts.length - 1).join('_');
      list.push({
        slotKey,
        absentTeacher,
        coverTeacher: coverT.trim(),
        period,
        acknowledgedAt: coverAcknowledgements?.[slotKey]?.acknowledgedAt,
      });
    });
    return list.sort((a, b) => a.period - b.period);
  }, [todayDateKey, coverAcknowledgements]);

  const confirmedCount = todayCovers.filter((c) => Boolean(c.acknowledgedAt)).length;
  const daysLeft = getDaysRemaining(activeSchool.license.validUntil);
  const isEmptySchool = teachers.length === 0 && classes.length === 0;

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    onPublishAnnouncement({
      title: annTitle.trim(),
      body: annBody.trim(),
      audience: annAudience,
      priority: annPriority,
      authorName: activeSchool.principal || 'Okul Yönetimi',
      authorRole: activeRole,
    });
    setAnnTitle('');
    setAnnBody('');
    setAnnPriority('normal');
  };

  return (
    <div className="h-full overflow-y-auto custom-scrollbar bg-slate-50/50 p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Clean Institutional Welcome Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-indigo-700">
              {SCHOOL_TYPE_LABELS[activeSchool.type]} • {activeSchool.academicYear || 'Eğitim Öğretim Yılı'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate mt-0.5">
              {activeSchool.name}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenWizard}
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-slate-500" />
              Yeni Okul / Şablon
            </button>
            <button
              type="button"
              onClick={onNavigateMatrix}
              className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Dağıtım Motoruna Geç</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Zero-State Onboarding Banner if empty */}
        {isEmptySchool && (
          <div className="p-5 sm:p-6 rounded-2xl bg-indigo-50/80 border border-indigo-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
                Hızlı Başlangıç
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                Okulunuzu 4 Adımlı Kurulum Sihirbazı ile Hazırlayın
              </h3>
              <p className="text-xs text-slate-600 max-w-xl leading-relaxed">
                İlkokul, Ortaokul veya Lise örnek şablonu yükleyerek tüm sistemi hemen inceleyebilir ya da aSc XML, Bilsa ve e-Okul Excel dosyalarınızı içeri aktarabilirsiniz.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenWizard}
                className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                Kurulum Sihirbazı
              </button>
              <button
                type="button"
                onClick={onOpenImportHub}
                className="h-10 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                Excel / aSc Aktar
              </button>
            </div>
          </div>
        )}

        {/* Top 4 Executive KPI Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={onNavigateMatrix}
            className="p-5 rounded-xl bg-white border border-slate-200/90 hover:border-indigo-300 text-left transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Program Yerleşimi</span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {quality.placedHours}/{quality.totalHours} sa
              </span>
            </div>
            <div className="mt-2.5 text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
              %{quality.placementRate}
            </div>
            <div className="mt-3.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all"
                style={{ width: `${quality.placementRate}%` }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenQualityModal('quality')}
            className="p-5 rounded-xl bg-white border border-slate-200/90 hover:border-indigo-300 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Program Kalite Puanı</span>
              <span className="text-xs font-bold text-indigo-700">{quality.gradeLabel}</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold text-indigo-700 font-mono tabular-nums">
                {quality.overallScore}
              </span>
              <span className="text-xs font-semibold text-slate-400 font-mono">/100</span>
            </div>
            <div className="mt-3 text-[11px] text-slate-500 tabular-nums">
              Ort. {quality.avgTeacherGaps} pencere • {quality.teachersWithFreeDay} öğretmende boş gün
            </div>
          </button>

          <button
            type="button"
            onClick={onNavigateDuty}
            className="p-5 rounded-xl bg-white border border-slate-200/90 hover:border-indigo-300 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Bugünkü Vekalet &amp; Tebliğ</span>
              <span className="text-xs font-semibold text-emerald-700">Canlı</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
                {confirmedCount}/{todayCovers.length}
              </span>
              <span className="text-xs text-slate-500">onaylandı</span>
            </div>
            <div className="mt-3 text-[11px] text-slate-500">
              {todayCovers.length === 0
                ? 'Bugün kayıtlı vekalet dersi yok'
                : `${todayCovers.length - confirmedCount} ders öğretmen onayı bekliyor`}
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenWorkspaceModal}
            className="p-5 rounded-xl bg-white border border-slate-200/90 hover:border-indigo-300 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Kadro &amp; Kurum</span>
              <span className="text-xs font-mono tabular-nums text-slate-500">{daysLeft} gün</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
                {teachers.length}
              </span>
              <span className="text-xs text-slate-500">öğretmen</span>
              <span className="text-slate-300">•</span>
              <span className="text-lg font-bold text-slate-800 font-mono tabular-nums">
                {classes.length}
              </span>
              <span className="text-xs text-slate-500">şube</span>
            </div>
            <div className="mt-3 text-[11px] text-slate-500 truncate">
              {LICENSE_PLAN_DETAILS[activeSchool.license.plan].name} • Çalışma alanını yönet
            </div>
          </button>
        </div>

        {/* Unified Clean Quick Operations Row */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Hızlı İşlemler
            </h3>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              Sık kullanılan okul modüllerine tek tıkla erişin
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              {
                label: 'Dağıtım Motoru',
                desc: 'Haftalık matris',
                icon: LayoutGrid,
                onClick: onNavigateMatrix,
                accent: 'text-indigo-700 bg-indigo-50',
              },
              {
                label: 'Kalite & Senaryo',
                desc: 'Kıyasla ve ölç',
                icon: GitCompare,
                onClick: () => onOpenQualityModal('scenarios'),
                accent: 'text-indigo-700 bg-indigo-50',
              },
              {
                label: 'Veri Aktarımı',
                desc: 'aSc / Bilsa / Excel',
                icon: FileSpreadsheet,
                onClick: onOpenImportHub,
                accent: 'text-emerald-700 bg-emerald-50',
              },
              {
                label: 'Ek Ders Puantajı',
                desc: 'MEB aylık cetvel',
                icon: Award,
                onClick: onOpenEkDers,
                accent: 'text-amber-700 bg-amber-50',
              },
              {
                label: 'Çarşaf Liste',
                desc: 'PDF / A3 Yazdır',
                icon: Printer,
                onClick: onOpenExportModal,
                accent: 'text-slate-700 bg-slate-100',
              },
              {
                label: 'Öğretmen Portalı',
                desc: 'Mobil tebliğ',
                icon: Smartphone,
                onClick: onOpenTeacherPortal,
                accent: 'text-emerald-700 bg-emerald-50',
              },
            ].map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.onClick}
                  className="p-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 hover:border-indigo-300 text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${btn.accent}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 leading-snug">{btn.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">{btn.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom 2-Column Live Operations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Live Cover Tebliğ Tracker */}
          <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">Bugünkü Vekalet Tebliğleri</h3>
              </div>
              <button
                type="button"
                onClick={onNavigateDuty}
                className="text-xs font-semibold text-indigo-700 hover:text-indigo-800 hover:underline cursor-pointer"
              >
                Nöbet &amp; Vekalet&apos;e Git
              </button>
            </div>
            <div className="p-4 flex-1">
              {todayCovers.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <div className="text-xs font-semibold text-slate-700">
                    Bugün ({todayDateKey}) için vekalet kaydı bulunmuyor
                  </div>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Nöbet &amp; Vekalet bölümünden devamsız öğretmen eklediğinizde tebliğ onayları burada anlık görünür.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {todayCovers.map((c) => (
                    <div key={c.slotKey} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          <span className="font-mono tabular-nums text-indigo-700 mr-1.5">{c.period}. Ders</span>
                          {c.coverTeacher}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          Devamsız: {c.absentTeacher}
                        </div>
                      </div>
                      {c.acknowledgedAt ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold shrink-0 font-mono tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {new Date(c.acknowledgedAt).toLocaleTimeString('tr-TR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold shrink-0">Onay Bekliyor</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* School Announcements Manager */}
          <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">Okul Duyuru Panosu</h3>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {announcements.length} kayıt
              </span>
            </div>

            <form onSubmit={handleCreateAnnouncement} className="p-4 bg-slate-50/70 border-b border-slate-100 space-y-2.5">
              <input
                type="text"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Duyuru başlığı (Örn: Zümre toplantısı saat 15:30)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none bg-white text-xs text-slate-900"
              />
              <textarea
                rows={2}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Öğretmen mobil portalında görünecek açıklama..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none bg-white text-xs text-slate-900 resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <select
                    value={annAudience}
                    onChange={(e) => setAnnAudience(e.target.value as 'all' | 'duty')}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
                  >
                    <option value="all">Tüm Öğretmenler</option>
                    <option value="duty">Sadece Nöbetçiler</option>
                  </select>
                  <select
                    value={annPriority}
                    onChange={(e) => setAnnPriority(e.target.value as 'normal' | 'urgent')}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Acil</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={!annTitle.trim() || !annBody.trim()}
                  className="h-8 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  Yayınla
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto custom-scrollbar p-2">
              {announcements.map((a) => (
                <div key={a.id} className="p-2.5 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {a.priority === 'urgent' && (
                        <span className="text-[10px] font-bold text-rose-700 uppercase">Acil</span>
                      )}
                      <span className="font-semibold text-slate-900 truncate">{a.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{a.body}</p>
                    <div className="text-[10px] text-slate-400 mt-1 tabular-nums">
                      {a.audience === 'duty' ? 'Nöbetçiler' : 'Tüm Öğretmenler'} •{' '}
                      {a.readBy.length}/{Math.max(1, teachers.length)} okudu
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAnnouncement(a.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0 transition-colors"
                    title="Duyuruyu Sil"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {announcements.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400">
                  Henüz yayınlanmış okul duyurusu yok.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quiet Footer Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" />
            <span>
              Aktif Kurum: <strong className="text-slate-600 font-semibold">{activeSchool.name}</strong>
            </span>
          </div>
          <span>Kuantum Pro • Okul Programı, Nöbet ve Vekalet Yönetimi</span>
        </div>
      </div>
    </div>
  );
};
