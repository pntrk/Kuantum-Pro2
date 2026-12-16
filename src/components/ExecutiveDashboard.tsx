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
    <div className="h-full overflow-y-auto custom-scrollbar bg-[#F7F6F2] p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Editorial Institutional Welcome Strip */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6E3DC]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#26356B] flex items-center gap-1.5 flex-wrap">
              <span>{SCHOOL_TYPE_LABELS[activeSchool.type]}</span>
              <span className="text-[#C7D0EE]" aria-hidden="true">·</span>
              <span>{activeSchool.academicYear || 'Eğitim Öğretim Yılı'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#141926] tracking-tight truncate mt-1">
              {activeSchool.name}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenWizard}
              className="btn-tactile min-h-[44px] sm:min-h-0 sm:h-9 px-3 sm:px-3.5 rounded-xl sm:rounded-lg bg-white hover:bg-[#F0EFEA] border border-[#E6E3DC] hover:border-[#D5D0C5] text-[#353C4D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#717889] shrink-0" />
              <span className="truncate">Yeni Okul / Şablon</span>
            </button>
            <button
              type="button"
              onClick={onNavigateMatrix}
              className="btn-tactile min-h-[44px] sm:min-h-0 sm:h-9 px-3 sm:px-4 rounded-xl sm:rounded-lg bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap"
            >
              <span className="truncate">Dağıtım Motoru</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Zero-State Onboarding Banner if empty */}
        {isEmptySchool && (
          <div className="p-5 sm:p-6 rounded-2xl bg-[#EDF0FA]/90 border border-[#C7D0EE] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#26356B]">Hızlı Başlangıç</div>
              <h3 className="text-base sm:text-lg font-bold text-[#141926]">
                Okulunuzu 4 Adımlı Kurulum Sihirbazı ile Hazırlayın
              </h3>
              <p className="text-xs text-[#4B5263] max-w-xl leading-relaxed">
                İlkokul, Ortaokul veya Lise örnek şablonu yükleyerek tüm sistemi hemen inceleyebilir ya da aSc XML, Bilsa ve e-Okul Excel dosyalarınızı içeri aktarabilirsiniz.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenWizard}
                className="btn-tactile h-10 px-4 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>Kurulum Sihirbazı</span>
              </button>
              <button
                type="button"
                onClick={onOpenImportHub}
                className="btn-tactile h-10 px-4 rounded-xl bg-white hover:bg-[#F7F6F2] border border-[#D5D0C5] text-[#141926] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#15694B]" />
                <span>Excel / aSc Aktar</span>
              </button>
            </div>
          </div>
        )}

        {/* Top 4 Executive KPI Metrics (2x2 scannable grid on mobile, 4-col on desktop) */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={onNavigateMatrix}
            className="btn-tactile p-3.5 sm:p-5 rounded-2xl bg-white border border-[#E6E3DC] hover:border-[#C7D0EE] text-left cursor-pointer touch-manipulation group"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-semibold text-[#5A6275] truncate">Program Yerleşimi</span>
              <span className="hidden sm:inline text-xs font-mono tabular-nums text-[#717889] shrink-0">
                {quality.placedHours}/{quality.totalHours} sa
              </span>
            </div>
            <div className="mt-2 sm:mt-2.5 text-2xl sm:text-3xl font-extrabold text-[#141926] font-mono tabular-nums tracking-tight">
              %{quality.placementRate}
            </div>
            <div className="mt-2.5 sm:mt-3.5 h-1.5 rounded-full bg-[#F0EFEA] overflow-hidden">
              <div
                className="h-full bg-[#26356B] rounded-full transition-all duration-300"
                style={{ width: `${quality.placementRate}%` }}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenQualityModal('quality')}
            className="btn-tactile p-3.5 sm:p-5 rounded-2xl bg-white border border-[#E6E3DC] hover:border-[#C7D0EE] text-left cursor-pointer touch-manipulation"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-semibold text-[#5A6275] truncate">Kalite Puanı</span>
              <span className="text-[11px] sm:text-xs font-semibold text-[#26356B] shrink-0">{quality.gradeLabel}</span>
            </div>
            <div className="mt-2 sm:mt-2.5 flex items-baseline gap-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#26356B] font-mono tabular-nums tracking-tight">
                {quality.overallScore}
              </span>
              <span className="text-xs font-semibold text-[#949BAA] font-mono">/100</span>
            </div>
            <div className="mt-2 sm:mt-3 text-[10.5px] sm:text-[11.5px] text-[#717889] tabular-nums truncate">
              Ort. {quality.avgTeacherGaps} pencere · {quality.teachersWithFreeDay} boş gün
            </div>
          </button>

          <button
            type="button"
            onClick={onNavigateDuty}
            className="btn-tactile p-3.5 sm:p-5 rounded-2xl bg-white border border-[#E6E3DC] hover:border-[#C7D0EE] text-left cursor-pointer touch-manipulation"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-semibold text-[#5A6275] truncate">Vekalet &amp; Tebliğ</span>
              <span className="hidden sm:inline text-xs font-semibold text-[#15694B] shrink-0">Anlık Takip</span>
            </div>
            <div className="mt-2 sm:mt-2.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#141926] font-mono tabular-nums tracking-tight">
                {confirmedCount}/{todayCovers.length}
              </span>
              <span className="text-[11px] sm:text-xs text-[#717889]">onaylı</span>
            </div>
            <div className="mt-2 sm:mt-3 text-[10.5px] sm:text-[11.5px] text-[#717889] truncate">
              {todayCovers.length === 0
                ? 'Bugün vekalet yok'
                : `${todayCovers.length - confirmedCount} onay bekliyor`}
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenWorkspaceModal}
            className="btn-tactile p-3.5 sm:p-5 rounded-2xl bg-white border border-[#E6E3DC] hover:border-[#C7D0EE] text-left cursor-pointer touch-manipulation"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-semibold text-[#5A6275] truncate">Kadro &amp; Kurum</span>
              <span className="text-[11px] sm:text-xs font-mono tabular-nums text-[#717889] shrink-0">{daysLeft} gün</span>
            </div>
            <div className="mt-2 sm:mt-2.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#141926] font-mono tabular-nums tracking-tight">
                {teachers.length}
              </span>
              <span className="text-[11px] sm:text-xs text-[#717889]">öğr</span>
              <span className="text-[#D5D0C5]" aria-hidden="true">·</span>
              <span className="text-base sm:text-lg font-bold text-[#353C4D] font-mono tabular-nums">
                {classes.length}
              </span>
              <span className="text-[11px] sm:text-xs text-[#717889]">şube</span>
            </div>
            <div className="mt-2 sm:mt-3 text-[10.5px] sm:text-[11.5px] text-[#717889] truncate">
              {LICENSE_PLAN_DETAILS[activeSchool.license.plan].name}
            </div>
          </button>
        </div>

        {/* Unified Clean Quick Operations Row */}
        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#4B5263]">Hızlı İşlemler</h3>
            <span className="text-[11.5px] text-[#717889] hidden sm:inline">
              Sık kullanılan okul modüllerine tek dokunuşla erişin
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              {
                label: 'Dağıtım Motoru',
                desc: 'Haftalık matris',
                icon: LayoutGrid,
                onClick: onNavigateMatrix,
                accent: 'text-[#26356B] bg-[#EDF0FA]',
              },
              {
                label: 'Kalite & Senaryo',
                desc: 'Kıyasla ve ölç',
                icon: GitCompare,
                onClick: () => onOpenQualityModal('scenarios'),
                accent: 'text-[#26356B] bg-[#EDF0FA]',
              },
              {
                label: 'Veri Aktarımı',
                desc: 'aSc / Bilsa / Excel',
                icon: FileSpreadsheet,
                onClick: onOpenImportHub,
                accent: 'text-[#15694B] bg-[#EDF6F0]',
              },
              {
                label: 'Ek Ders Puantajı',
                desc: 'MEB aylık cetvel',
                icon: Award,
                onClick: onOpenEkDers,
                accent: 'text-[#B45309] bg-[#FBF4E8]',
              },
              {
                label: 'Çarşaf Liste',
                desc: 'PDF / A3 Yazdır',
                icon: Printer,
                onClick: onOpenExportModal,
                accent: 'text-[#353C4D] bg-[#F0EFEA]',
              },
              {
                label: 'Öğretmen Portalı',
                desc: 'Mobil tebliğ',
                icon: Smartphone,
                onClick: onOpenTeacherPortal,
                accent: 'text-[#15694B] bg-[#EDF6F0]',
              },
            ].map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.onClick}
                  className="btn-tactile p-3.5 rounded-xl bg-[#FCFBF9] hover:bg-[#F7F6F2] border border-[#EAE7DF] hover:border-[#C7D0EE] text-left flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${btn.accent}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#141926] leading-snug">{btn.label}</div>
                    <div className="text-[11px] text-[#717889] mt-0.5 truncate">{btn.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom 2-Column Live Operations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Live Cover Tebliğ Tracker */}
          <div className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#F0EFEA] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#26356B]" />
                <h3 className="text-sm font-bold text-[#141926]">Bugünkü Vekalet Tebliğleri</h3>
              </div>
              <button
                type="button"
                onClick={onNavigateDuty}
                className="text-xs font-semibold text-[#26356B] hover:text-[#1B2652] hover:underline cursor-pointer whitespace-nowrap"
              >
                Nöbet &amp; Vekalet&apos;e Git
              </button>
            </div>
            <div className="p-4 flex-1">
              {todayCovers.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <div className="text-xs font-semibold text-[#353C4D]">
                    Bugün ({todayDateKey}) için vekalet kaydı bulunmuyor
                  </div>
                  <p className="text-xs text-[#717889] max-w-sm mx-auto leading-relaxed">
                    Nöbet &amp; Vekalet bölümünden devamsız öğretmen eklediğinizde tebliğ onayları burada anlık görünür.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#F0EFEA]">
                  {todayCovers.map((c) => (
                    <div key={c.slotKey} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#141926] truncate">
                          <span className="font-mono tabular-nums text-[#26356B] mr-1.5">{c.period}. Ders</span>
                          {c.coverTeacher}
                        </div>
                        <div className="text-[11px] text-[#717889] truncate mt-0.5">
                          Devamsız: {c.absentTeacher}
                        </div>
                      </div>
                      {c.acknowledgedAt ? (
                        <span className="inline-flex items-center gap-1 text-[#15694B] font-semibold shrink-0 font-mono tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {new Date(c.acknowledgedAt).toLocaleTimeString('tr-TR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      ) : (
                        <span className="text-[#B45309] font-semibold shrink-0">Onay Bekliyor</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* School Announcements Manager */}
          <div className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#F0EFEA] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#26356B]" />
                <h3 className="text-sm font-bold text-[#141926]">Okul Duyuru Panosu</h3>
              </div>
              <span className="text-xs text-[#717889] font-mono tabular-nums">
                {announcements.length} kayıt
              </span>
            </div>

            <form onSubmit={handleCreateAnnouncement} className="p-4 bg-[#F7F6F2]/75 border-b border-[#ECE9E2] space-y-2.5">
              <input
                type="text"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Duyuru başlığı (Örn: Zümre toplantısı saat 15:30)"
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl border border-[#E2DED5] focus:border-[#26356B] outline-none bg-white text-[16px] sm:text-xs text-[#141926] placeholder-[#949BAA]"
              />
              <textarea
                rows={2}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Öğretmen mobil portalında görünecek açıklama..."
                className="w-full px-3 py-2 rounded-xl border border-[#E2DED5] focus:border-[#26356B] outline-none bg-white text-[16px] sm:text-xs text-[#141926] placeholder-[#949BAA] resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <select
                    value={annAudience}
                    onChange={(e) => setAnnAudience(e.target.value as 'all' | 'duty')}
                    className="min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl sm:rounded-lg border border-[#E2DED5] bg-white text-[14px] sm:text-xs font-medium text-[#353C4D] outline-none focus:border-[#26356B]"
                  >
                    <option value="all">Tüm Öğretmenler</option>
                    <option value="duty">Sadece Nöbetçiler</option>
                  </select>
                  <select
                    value={annPriority}
                    onChange={(e) => setAnnPriority(e.target.value as 'normal' | 'urgent')}
                    className="min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl sm:rounded-lg border border-[#E2DED5] bg-white text-[14px] sm:text-xs font-medium text-[#353C4D] outline-none focus:border-[#26356B]"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Acil</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={!annTitle.trim() || !annBody.trim()}
                  className="btn-tactile min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-xl sm:rounded-lg bg-[#26356B] hover:bg-[#1B2652] disabled:bg-[#C9C5BC] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Yayınla</span>
                </button>
              </div>
            </form>

            <div className="divide-y divide-[#F0EFEA] max-h-56 overflow-y-auto custom-scrollbar scroll-contain p-2">
              {announcements.map((a) => (
                <div key={a.id} className="p-2.5 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {a.priority === 'urgent' && (
                        <span className="text-[10.5px] font-bold text-[#B91C1C]">Acil ·</span>
                      )}
                      <span className="font-semibold text-[#141926] truncate">{a.title}</span>
                    </div>
                    <p className="text-[11.5px] text-[#4B5263] line-clamp-2 mt-0.5 leading-relaxed">{a.body}</p>
                    <div className="text-[10.5px] text-[#717889] mt-1 tabular-nums">
                      {a.audience === 'duty' ? 'Nöbetçiler' : 'Tüm Öğretmenler'} ·{' '}
                      {a.readBy.length}/{Math.max(1, teachers.length)} okudu
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAnnouncement(a.id)}
                    className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:p-1.5 rounded-xl sm:rounded-lg text-[#717889] hover:text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer shrink-0 transition-colors touch-manipulation"
                    title="Duyuruyu Sil"
                    aria-label="Duyuruyu Sil"
                  >
                    <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
              ))}
              {announcements.length === 0 && (
                <div className="py-8 text-center text-xs text-[#717889]">
                  Henüz yayınlanmış okul duyurusu yok.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quiet Footer Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#717889] pt-1">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#949BAA]" />
            <span>
              Aktif Kurum: <strong className="text-[#4B5263] font-semibold">{activeSchool.name}</strong>
            </span>
          </div>
          <span>Kuantum Pro · Okul Programı, Nöbet ve Vekalet Yönetimi</span>
        </div>
      </div>
    </div>
  );
};
