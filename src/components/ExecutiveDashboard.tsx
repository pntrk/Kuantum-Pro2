import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Crown,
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

  // Today's cover stats & live tebliğ tracking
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
      if (!slotKey.startsWith(`${todayDateKey}_`) || !coverT?.trim()) return;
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
    <div className="h-full overflow-y-auto bg-slate-50/70 p-4 sm:p-6 space-y-6">
      {/* Zero-State Onboarding Banner if empty */}
      {isEmptySchool && (
        <div className="p-6 rounded-2xl bg-indigo-950 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
              Hızlı Başlangıç
            </div>
            <h2 className="text-lg font-extrabold">
              Okulunuzu 4 Adımlı Kurulum Sihirbazı ile Saniyeler İçinde Hazırlayın
            </h2>
            <p className="text-xs text-indigo-200 max-w-xl">
              İlkokul, Ortaokul veya Lise örnek verisi yükleyerek tüm sistemi hemen test edin ya da aSc XML / Bilsa / e-Okul Excel dosyalarınızı içeri aktarın.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenWizard}
              className="px-4 py-2.5 rounded-xl bg-white text-indigo-950 hover:bg-indigo-50 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Kurulum Sihirbazını Aç
            </button>
            <button
              type="button"
              onClick={onOpenImportHub}
              className="px-4 py-2.5 rounded-xl bg-indigo-800 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Excel / aSc İçe Aktar
            </button>
          </div>
        </div>
      )}

      {/* Top 4 Executive KPI Cards (Real Data Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={onNavigateMatrix}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 text-left transition-colors cursor-pointer"
        >
          <div className="text-xs font-bold text-slate-500">Program Yerleşim Oranı</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-black text-slate-900 tabular-nums">
              %{quality.placementRate}
            </span>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {quality.placedHours}/{quality.totalHours} saat
            </span>
          </div>
          <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full"
              style={{ width: `${quality.placementRate}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenQualityModal('quality')}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Program Kalite Puanı</span>
            <span className="text-xs font-extrabold text-indigo-700">{quality.gradeLabel}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-black text-indigo-700 tabular-nums">
              {quality.overallScore}
              <span className="text-sm font-bold text-slate-400">/100</span>
            </span>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              Ort. {quality.avgTeacherGaps} pencere
            </span>
          </div>
          <div className="mt-3 text-[11px] text-slate-500 tabular-nums">
            {quality.teachersWithFreeDay} öğretmende boş gün • {quality.classGapCount} sınıf boşluğu
          </div>
        </button>

        <button
          type="button"
          onClick={onNavigateDuty}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 text-left transition-colors cursor-pointer"
        >
          <div className="text-xs font-bold text-slate-500">Bugünkü Vekalet & Tebliğ</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-black text-slate-900 tabular-nums">
              {confirmedCount}/{todayCovers.length}
            </span>
            <span className="text-xs font-semibold text-emerald-700">Onaylanan</span>
          </div>
          <div className="mt-3 text-[11px] text-slate-500">
            {todayCovers.length === 0
              ? 'Bugün atanmış vekalet dersi yok'
              : `${todayCovers.length - confirmedCount} ders öğretmen onayı bekliyor`}
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenWorkspaceModal}
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Okul & SaaS Lisansı</span>
            <Crown className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-base font-extrabold text-slate-900 truncate">
            {activeSchool.name}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {LICENSE_PLAN_DETAILS[activeSchool.license.plan].name} • {daysLeft} gün
          </div>
          <div className="mt-2 text-[11px] text-slate-500 tabular-nums">
            {teachers.length} öğretmen • {classes.length} şube • {SCHOOL_TYPE_LABELS[activeSchool.type]}
          </div>
        </button>
      </div>

      {/* Quick Action Launchpad */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Operasyon Hızlı Eylemleri
          </h3>
          <button
            type="button"
            onClick={onOpenWizard}
            className="text-xs font-bold text-indigo-700 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni Okul / Örnek Şablon
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: 'Dağıtıma Devam Et', icon: LayoutGrid, onClick: onNavigateMatrix, tone: 'bg-indigo-600 text-white hover:bg-indigo-700' },
            { label: 'Kalite & Senaryolar', icon: GitCompare, onClick: () => onOpenQualityModal('scenarios'), tone: 'bg-slate-900 text-white hover:bg-slate-800' },
            { label: 'aSc / Bilsa / Excel', icon: FileSpreadsheet, onClick: onOpenImportHub, tone: 'bg-white text-slate-800 border border-slate-200 hover:bg-slate-50' },
            { label: 'MEB Ek Ders Puantajı', icon: Award, onClick: onOpenEkDers, tone: 'bg-white text-slate-800 border border-slate-200 hover:bg-slate-50' },
            { label: 'Çarşaf Liste Yazdır', icon: Printer, onClick: onOpenExportModal, tone: 'bg-white text-slate-800 border border-slate-200 hover:bg-slate-50' },
            { label: 'Öğretmen Mobil Portalı', icon: Smartphone, onClick: onOpenTeacherPortal, tone: 'bg-emerald-600 text-white hover:bg-emerald-700' },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.label}
                type="button"
                onClick={btn.onClick}
                className={`p-3 rounded-xl text-xs font-bold flex flex-col items-start justify-between gap-2.5 min-h-[78px] transition-all cursor-pointer ${btn.tone}`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-left leading-snug">{btn.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom 2-Column Live Operations: Tebliğ Tracker + Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Live Cover Tebliğ Tracker */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">Canlı Vekalet Tebliğ Takibi (Bugün)</h3>
            </div>
            <button
              type="button"
              onClick={onNavigateDuty}
              className="text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
            >
              Vekalet Ata
            </button>
          </div>
          <div className="p-4 flex-1">
            {todayCovers.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Bugün ({todayDateKey}) için kayıtlı vekalet ataması bulunmuyor. Nöbet Asistanı sekmesinden devamsız öğretmen eklediğinizde onay takibi burada canlı güncellenir.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {todayCovers.map((c) => (
                  <div key={c.slotKey} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {c.period}. Ders → {c.coverTeacher}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Devamsız: {c.absentTeacher}
                      </div>
                    </div>
                    {c.acknowledgedAt ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold shrink-0 tabular-nums">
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
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">Okul Duyuru Panosu</h3>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">{announcements.length} duyuru</span>
          </div>

          <form onSubmit={handleCreateAnnouncement} className="p-4 bg-slate-50/70 border-b border-slate-100 space-y-2.5">
            <input
              type="text"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Duyuru başlığı (Örn: Zümre toplantısı saat 15:30'da)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
            />
            <textarea
              rows={2}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Öğretmen mobil portalında görünecek duyuru metni..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  value={annAudience}
                  onChange={(e) => setAnnAudience(e.target.value as 'all' | 'duty')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  <option value="all">Tüm Öğretmenler</option>
                  <option value="duty">Sadece Nöbetçi Öğretmenler</option>
                </select>
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as 'normal' | 'urgent')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  <option value="normal">Normal</option>
                  <option value="urgent">Acil Duyuru</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={!annTitle.trim() || !annBody.trim()}
                className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Yayınla
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto p-2">
            {announcements.map((a) => (
              <div key={a.id} className="p-2.5 flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {a.priority === 'urgent' && (
                      <span className="text-[10px] font-bold text-rose-700 uppercase">ACİL</span>
                    )}
                    <span className="font-bold text-slate-900 truncate">{a.title}</span>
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
                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                  title="Duyuruyu Sil"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {announcements.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-400">
                Henüz yayınlanmış okul duyurusu yok.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Info Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
        <div className="flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5" />
          <span>
            Aktif Kurum: <strong className="text-slate-700">{activeSchool.name}</strong>
          </span>
        </div>
        <span>Tüm okul verileri seçili kurum kimliği altında izole olarak saklanır.</span>
      </div>
    </div>
  );
};
