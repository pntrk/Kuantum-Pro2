import React, { useMemo, useState } from 'react';
import {
  Ban,
  BookOpen,
  Building2,
  Check,
  Clock,
  Edit2,
  GraduationCap,
  MapPin,
  Monitor,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { CourseCard, SchedulesMap, SchoolSettings } from '../types/workerMessages';
import { useAppPreferences, ThemeMode } from '../hooks/useAppPreferences';
import { BellPeriodSlot, getBellSchedule, saveBellSchedule } from '../utils/liveSchoolRadarUtils';
import { resolveSchoolLogoUrl } from '../utils/schoolLogoUtils';
import { getSubjectColorSpec } from '../utils/subjectColors';

type EntityTypeSingular = 'teacher' | 'class' | 'room' | 'subject';

interface SchoolSettingsStudioProps {
  schoolInfo: {
    name: string;
    year: string;
    principal: string;
    vicePrincipal: string;
    logo?: string;
  };
  setSchoolInfo: React.Dispatch<React.SetStateAction<any>>;
  schoolSettings: SchoolSettings;
  setSchoolSettings: React.Dispatch<React.SetStateAction<SchoolSettings>>;
  teachers: string[];
  classes: string[];
  rooms: string[];
  subjects: string[];
  shortNames: Record<string, string>;
  setShortNames: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  classTeachers: Record<string, string>;
  constraints: Record<string, Record<string, string[]>>;
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  onAddItemsBulk: (type: EntityTypeSingular, names: string[]) => void;
  onRenameItem: (type: EntityTypeSingular, oldName: string, newName: string) => void;
  onDeleteItem: (type: EntityTypeSingular, name: string) => void;
  onOpenConstraintModal: (type: EntityTypeSingular, name: string) => void;
  onOpenClassTeacherPicker: (className: string) => void;
  onOpenMebWizard: () => void;
  onUploadLogo: (file: File) => void;
  onResetLogo: () => void;
}

type StudioTab = 'info' | 'time' | 'teachers' | 'classes' | 'catalog';

export const SchoolSettingsStudio: React.FC<SchoolSettingsStudioProps> = ({
  schoolInfo,
  setSchoolInfo,
  schoolSettings,
  setSchoolSettings,
  teachers,
  classes,
  rooms,
  subjects,
  shortNames,
  setShortNames,
  classTeachers,
  constraints,
  schedules,
  classSchedules,
  unplacedCourses,
  onAddItemsBulk,
  onRenameItem,
  onDeleteItem,
  onOpenConstraintModal,
  onOpenClassTeacherPicker,
  onOpenMebWizard,
  onUploadLogo,
  onResetLogo,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('info');
  const [catalogSubTab, setCatalogSubTab] = useState<'subjects' | 'rooms'>('subjects');
  const [searchQuery, setSearchQuery] = useState('');
  const [singleInput, setSingleInput] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [seriesGrade, setSeriesGrade] = useState('5');
  const [seriesCount, setSeriesCount] = useState(4);
  const [bellSlots, setBellSlots] = useState<BellPeriodSlot[]>(() => getBellSchedule(schoolSettings));
  const [bellSavedToast, setBellSavedToast] = useState(false);

  const { themeMode, setThemeMode, matrixPrefs } = useAppPreferences();

  // Compute weekly total hours for teachers & classes
  const teacherHoursMap = useMemo(() => {
    const map: Record<string, number> = {};
    teachers.forEach((t) => {
      let placed = 0;
      (schedules?.[t] || []).forEach((day) => {
        (day || []).forEach((cell) => {
          if (cell && cell.trim()) placed += 1;
        });
      });
      const pool = unplacedCourses
        .filter((c) => c.teacher === t || c.teachers?.includes(t))
        .reduce((acc, c) => acc + (c.hours || 0), 0);
      map[t] = placed + pool;
    });
    return map;
  }, [teachers, schedules, unplacedCourses]);

  const classHoursMap = useMemo(() => {
    const map: Record<string, number> = {};
    classes.forEach((cls) => {
      let placed = 0;
      (classSchedules?.[cls] || []).forEach((day) => {
        (day || []).forEach((cell) => {
          if (cell && cell.trim()) placed += 1;
        });
      });
      const pool = unplacedCourses
        .filter((c) => c.targetClass === cls || c.classes?.includes(cls))
        .reduce((acc, c) => acc + (c.hours || 0), 0);
      map[cls] = placed + pool;
    });
    return map;
  }, [classes, classSchedules, unplacedCourses]);

  const maxWeeklySlots = useMemo(() => {
    const active = schoolSettings?.weekDays?.filter((d) => d.active) || [];
    if (active.length === 0) return 35;
    return active.reduce((acc, d) => acc + (d.periods || 7), 0);
  }, [schoolSettings]);

  const handleSaveBellSlots = (next: BellPeriodSlot[]) => {
    setBellSlots(next);
    saveBellSchedule(next);
    setBellSavedToast(true);
    window.setTimeout(() => setBellSavedToast(false), 1800);
  };

  const applyBellPreset = (startHour: number, startMin: number, lessonDur: number, breakDur: number, lunchAfter?: number, lunchDur?: number) => {
    const count = Math.max(8, ...(schoolSettings?.weekDays?.filter((d) => d.active).map((d) => d.periods || 8) || [8]));
    let cur = startHour * 60 + startMin;
    const fmt = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const slots: BellPeriodSlot[] = [];
    for (let i = 0; i < count; i++) {
      const s = cur;
      const e = cur + lessonDur;
      slots.push({ periodNumber: i + 1, start: fmt(s), end: fmt(e) });
      cur = e + (lunchAfter && i + 1 === lunchAfter ? (lunchDur || 45) : breakDur);
    }
    handleSaveBellSlots(slots);
  };

  const handleBulkSubmit = (type: EntityTypeSingular) => {
    const rawItems = bulkMode
      ? bulkText.split(/[\n,;]+/)
      : [singleInput];
    const clean = rawItems
      .map((s) => s.trim().toLocaleUpperCase('tr-TR'))
      .filter(Boolean);
    if (clean.length === 0) return;
    onAddItemsBulk(type, clean);
    setSingleInput('');
    setBulkText('');
    setBulkMode(false);
  };

  const handleSeriesCreateClasses = () => {
    const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    const count = Math.max(1, Math.min(letters.length, seriesCount));
    const list = Array.from({ length: count }, (_, idx) => `${seriesGrade.trim()}-${letters[idx]}`);
    onAddItemsBulk('class', list);
  };

  const navItems: Array<{ id: StudioTab; label: string; count?: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'info', label: 'Okul & Tema', icon: Building2 },
    { id: 'time', label: 'Günler & Zil Çizelgesi', icon: Clock },
    { id: 'teachers', label: 'Öğretmenler', count: teachers.length, icon: Users },
    { id: 'classes', label: 'Sınıflar & MEB', count: classes.length, icon: GraduationCap },
    { id: 'catalog', label: 'Dersler & Derslikler', count: subjects.length + rooms.length, icon: BookOpen },
  ];

  const filterList = (items: string[]) => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return items;
    return items.filter((item) => item.toLocaleLowerCase('tr-TR').includes(q));
  };

  return (
    <div className="h-full bg-white dark:bg-[#161B26] rounded-none sm:rounded-2xl border-0 sm:border border-[#E6E3DC] dark:border-[#283246] flex flex-col md:flex-row overflow-hidden transition-colors">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex w-60 bg-[#FCFBF9] dark:bg-[#121722] border-r border-[#E6E3DC] dark:border-[#283246] flex-col p-3 gap-1 shrink-0">
        <div className="px-2.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#717889] dark:text-[#8290A8]">
          Veri ve Okul Stüdyosu
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setSearchQuery('');
                setEditingKey(null);
              }}
              className={`h-9 px-3 rounded-lg flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#EDF0FA] dark:bg-[#1E2845] text-[#1D2A59] dark:text-[#DCE5FF] font-bold'
                  : 'text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#F0EFEA] dark:hover:bg-[#1D2433]'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#26356B] dark:text-[#8EA4F4]' : 'text-[#717889] dark:text-[#8290A8]'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span className="text-[11px] font-mono tabular-nums opacity-75">{item.count}</span>
              )}
            </button>
          );
        })}

        <div className="mt-auto pt-3 border-t border-[#ECE9E2] dark:border-[#283246]">
          <button
            type="button"
            onClick={onOpenMebWizard}
            className="w-full p-3 rounded-xl bg-[#EDF6F0] dark:bg-[#0F2922] hover:bg-[#E1F0E6] dark:hover:bg-[#14372D] border border-[#CAE4D4] dark:border-[#1E4F40] text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#14432E] dark:text-[#6EE7B7]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>MEB Müfredat Şablonu</span>
            </div>
            <p className="text-[10.5px] text-[#2B5E46] dark:text-[#A7F3D0]/80 mt-1 leading-snug">
              1–12. sınıf resmi ders saatlerini tek tıkla şubelere dağıtın.
            </p>
          </button>
        </div>
      </aside>

      {/* Mobile Horizontal Scrollable Tab Bar */}
      <div className="md:hidden bg-[#FCFBF9] dark:bg-[#121722] border-b border-[#E6E3DC] dark:border-[#283246] px-2.5 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setSearchQuery('');
                setEditingKey(null);
              }}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors cursor-pointer touch-manipulation ${
                active
                  ? 'bg-[#26356B] text-white font-bold'
                  : 'bg-white dark:bg-[#161B26] text-[#4B5263] dark:text-[#B4BED2] border border-[#E6E3DC] dark:border-[#283246]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto custom-scrollbar scroll-contain p-4 sm:p-6">
        {/* TAB 1: SCHOOL INFO & THEME */}
        {activeTab === 'info' && (
          <div className="max-w-3xl space-y-6">
            <div className="border-b border-[#ECE9E2] dark:border-[#283246] pb-3">
              <h2 className="text-base sm:text-lg font-extrabold text-[#141926] dark:text-[#F1F4F9]">
                Okul Kimliği ve Görünüm Tercihi
              </h2>
              <p className="text-xs text-[#717889] dark:text-[#8290A8] mt-0.5">
                Kurum adı, yöneticiler, resmi okul logosu ve uygulama tema seçimi
              </p>
            </div>

            {/* Theme Selector Card */}
            <div className="p-4 rounded-2xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9]">Uygulama Teması</div>
                  <div className="text-[11px] text-[#717889] dark:text-[#8290A8]">
                    Sıcak kurumsal açık tema veya göz yormayan Gece Çini koyu tema
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'light' as ThemeMode, label: 'Açık Tema', icon: Sun },
                    { id: 'dark' as ThemeMode, label: 'Koyu Tema', icon: Moon },
                    { id: 'system' as ThemeMode, label: 'Sistem', icon: Monitor },
                  ]
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = themeMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setThemeMode(opt.id)}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer touch-manipulation ${
                        active
                          ? 'bg-[#26356B] text-white border-[#26356B]'
                          : 'bg-white dark:bg-[#161B26] text-[#353C4D] dark:text-[#D5DDEB] border-[#E6E3DC] dark:border-[#283246]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Institutional Info Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#4B5263] dark:text-[#B4BED2]">Okul Adı</label>
                <input
                  type="text"
                  value={schoolInfo.name || ''}
                  onChange={(e) => setSchoolInfo({ ...schoolInfo, name: e.target.value })}
                  placeholder="Örn: Atatürk Ortaokulu"
                  className="h-10 px-3 rounded-xl border border-[#E6E3DC] dark:border-[#283246] bg-white dark:bg-[#121722] text-sm font-semibold text-[#141926] dark:text-[#F1F4F9] outline-none focus:border-[#26356B] dark:focus:border-[#8EA4F4]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#4B5263] dark:text-[#B4BED2]">Eğitim Öğretim Yılı</label>
                <input
                  type="text"
                  value={schoolInfo.year || ''}
                  onChange={(e) => setSchoolInfo({ ...schoolInfo, year: e.target.value })}
                  placeholder="2025-2026"
                  className="h-10 px-3 rounded-xl border border-[#E6E3DC] dark:border-[#283246] bg-white dark:bg-[#121722] text-sm font-mono font-semibold text-[#141926] dark:text-[#F1F4F9] outline-none focus:border-[#26356B] dark:focus:border-[#8EA4F4]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#4B5263] dark:text-[#B4BED2]">Okul Müdürü</label>
                <input
                  type="text"
                  value={schoolInfo.principal || ''}
                  onChange={(e) => setSchoolInfo({ ...schoolInfo, principal: e.target.value })}
                  placeholder="MÜDÜR ADI SOYADI"
                  className="h-10 px-3 rounded-xl border border-[#E6E3DC] dark:border-[#283246] bg-white dark:bg-[#121722] text-sm font-semibold uppercase text-[#141926] dark:text-[#F1F4F9] outline-none focus:border-[#26356B] dark:focus:border-[#8EA4F4]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#4B5263] dark:text-[#B4BED2]">Müdür Yardımcısı</label>
                <input
                  type="text"
                  value={schoolInfo.vicePrincipal || ''}
                  onChange={(e) => setSchoolInfo({ ...schoolInfo, vicePrincipal: e.target.value })}
                  placeholder="MÜDÜR YARDIMCISI ADI SOYADI"
                  className="h-10 px-3 rounded-xl border border-[#E6E3DC] dark:border-[#283246] bg-white dark:bg-[#121722] text-sm font-semibold uppercase text-[#141926] dark:text-[#F1F4F9] outline-none focus:border-[#26356B] dark:focus:border-[#8EA4F4]"
                />
              </div>
            </div>

            {/* Logo Card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-20 h-20 rounded-xl bg-white border border-[#E6E3DC] flex items-center justify-center p-2 shrink-0 overflow-hidden">
                <img
                  src={resolveSchoolLogoUrl(schoolInfo.logo)}
                  alt="Okul Logosu"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="text-sm font-bold text-[#141926] dark:text-[#F1F4F9]">Resmi Okul Logosu</div>
                <p className="text-xs text-[#717889] dark:text-[#8290A8] leading-relaxed">
                  Tüm çarşaf listelerde, PDF çıktılarında, nöbet çizelgelerinde ve dijital panoda otomatik görünür.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="min-h-[38px] px-3.5 rounded-lg bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Logo Yükle</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadLogo(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {schoolInfo.logo && (
                    <button
                      type="button"
                      onClick={onResetLogo}
                      className="min-h-[38px] px-3 rounded-lg border border-[#E6E3DC] dark:border-[#283246] text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2D1619] cursor-pointer"
                    >
                      Varsayılana Dön
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: WEEK DAYS & LIVE BELL SCHEDULE */}
        {activeTab === 'time' && (
          <div className="max-w-3xl space-y-6">
            <div className="border-b border-[#ECE9E2] dark:border-[#283246] pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#141926] dark:text-[#F1F4F9]">
                  Haftalık Günler ve Canlı Zil Çizelgesi
                </h2>
                <p className="text-xs text-[#717889] dark:text-[#8290A8] mt-0.5">
                  Buradaki ders saatleri hem program tablosunu hem de Canlı Okul Radarını besler
                </p>
              </div>
              {bellSavedToast && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#15694B] dark:text-[#34D399]">
                  <Check className="w-3.5 h-3.5" /> Kaydedildi
                </span>
              )}
            </div>

            {/* Active Days & Period Counts */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4B5263] dark:text-[#B4BED2]">Haftanın Çalışma Günleri</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(schoolSettings?.weekDays || []).map((day) => (
                  <div
                    key={day.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                      day.active
                        ? 'bg-[#FCFBF9] dark:bg-[#1B2231] border-[#E6E3DC] dark:border-[#283246]'
                        : 'bg-[#F7F6F2]/60 dark:bg-[#121722] border-transparent opacity-60'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={day.active}
                        onChange={(e) => {
                          setSchoolSettings((prev) => ({
                            ...prev,
                            weekDays: prev.weekDays.map((d) =>
                              d.id === day.id ? { ...d, active: e.target.checked } : d
                            ),
                          }));
                        }}
                        className="w-4 h-4 accent-[#26356B]"
                      />
                      <span className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9]">{day.name}</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[#717889] dark:text-[#8290A8]">Ders:</span>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        disabled={!day.active}
                        value={day.periods}
                        onChange={(e) => {
                          const p = Math.max(1, Math.min(12, Number(e.target.value) || 7));
                          setSchoolSettings((prev) => ({
                            ...prev,
                            weekDays: prev.weekDays.map((d) => (d.id === day.id ? { ...d, periods: p } : d)),
                          }));
                        }}
                        className="w-16 h-8 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-mono font-bold text-center text-[#141926] dark:text-[#F1F4F9]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bell Schedule Timeline */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#4B5263] dark:text-[#B4BED2]">Zil Saatleri (Başlangıç – Bitiş)</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyBellPreset(8, 30, 40, 10, 5, 50)}
                    className="h-7 px-2.5 rounded-lg bg-[#EDF0FA] dark:bg-[#1E2845] text-[#26356B] dark:text-[#8EA4F4] text-[11px] font-semibold cursor-pointer"
                  >
                    Tam Gün (08:30 + Öğle Arası)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBellPreset(8, 0, 40, 10)}
                    className="h-7 px-2.5 rounded-lg bg-[#F0EFEA] dark:bg-[#1D2433] text-[#353C4D] dark:text-[#D5DDEB] text-[11px] font-semibold cursor-pointer"
                  >
                    Sabahçı (08:00 · 40+10)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBellPreset(13, 0, 40, 10)}
                    className="h-7 px-2.5 rounded-lg bg-[#F0EFEA] dark:bg-[#1D2433] text-[#353C4D] dark:text-[#D5DDEB] text-[11px] font-semibold cursor-pointer"
                  >
                    Öğlenci (13:00 · 40+10)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {bellSlots.map((slot, idx) => (
                  <div
                    key={slot.periodNumber}
                    className="p-2.5 rounded-xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-extrabold font-mono text-[#26356B] dark:text-[#8EA4F4] w-16 shrink-0">
                      {slot.periodNumber}. Ders
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        value={slot.start}
                        onChange={(e) => {
                          const next = bellSlots.map((s, i) => (i === idx ? { ...s, start: e.target.value } : s));
                          handleSaveBellSlots(next);
                        }}
                        className="h-8 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-mono text-[#141926] dark:text-[#F1F4F9]"
                      />
                      <span className="text-[#717889]">–</span>
                      <input
                        type="time"
                        value={slot.end}
                        onChange={(e) => {
                          const next = bellSlots.map((s, i) => (i === idx ? { ...s, end: e.target.value } : s));
                          handleSaveBellSlots(next);
                        }}
                        className="h-8 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-mono text-[#141926] dark:text-[#F1F4F9]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: TEACHERS */}
        {activeTab === 'teachers' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#ECE9E2] dark:border-[#283246] pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#141926] dark:text-[#F1F4F9]">
                  Öğretmen Kadrosu ({teachers.length})
                </h2>
                <p className="text-xs text-[#717889] dark:text-[#8290A8]">
                  Toplu ekleyin, haftalık ders yükünü görün ve kapalı saat kısıtlarını tek tıkla yönetin
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkMode((v) => !v)}
                className="min-h-[38px] px-3 rounded-xl bg-[#EDF0FA] dark:bg-[#1E2845] text-[#26356B] dark:text-[#8EA4F4] text-xs font-bold cursor-pointer self-start sm:self-auto"
              >
                {bulkMode ? 'Tekli Girişe Dön' : 'Toplu Liste Yapıştır'}
              </button>
            </div>

            {/* Add bar */}
            {bulkMode ? (
              <div className="p-3.5 rounded-2xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] space-y-2.5">
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder="Her satıra bir öğretmen adı yazın veya Excel'den kopyalayıp yapıştırın..."
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs text-[#141926] dark:text-[#F1F4F9]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkMode(false)}
                    className="h-9 px-3 rounded-lg text-xs font-semibold text-[#717889] cursor-pointer"
                  >
                    İptal
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkSubmit('teacher')}
                    className="h-9 px-4 rounded-lg bg-[#26356B] text-white text-xs font-bold cursor-pointer"
                  >
                    Toplu Ekle
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 flex gap-2">
                  <input
                    type="text"
                    value={singleInput}
                    onChange={(e) => setSingleInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleBulkSubmit('teacher');
                      }
                    }}
                    placeholder="Yeni öğretmen adı soyadı..."
                    className="flex-1 h-10 px-3 rounded-xl bg-white dark:bg-[#121722] border border-[#E6E3DC] dark:border-[#283246] text-xs font-semibold text-[#141926] dark:text-[#F1F4F9]"
                  />
                  <button
                    type="button"
                    onClick={() => handleBulkSubmit('teacher')}
                    className="h-10 px-4 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" /> Ekle
                  </button>
                </div>
                <div className="relative sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#717889] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Öğretmen ara..."
                    className="w-full h-10 pl-8 pr-3 rounded-xl bg-[#F7F6F2] dark:bg-[#1D2433] border border-[#E6E3DC] dark:border-[#283246] text-xs text-[#141926] dark:text-[#F1F4F9]"
                  />
                </div>
              </div>
            )}

            {/* Teacher List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filterList(teachers).map((t) => {
                const hrs = teacherHoursMap[t] || 0;
                const hasConst = (constraints?.teachers?.[t] || []).length > 0;
                const isEditing = editingKey === `teacher:${t}`;
                return (
                  <div
                    key={t}
                    className="p-3 rounded-xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] flex items-center justify-between gap-2"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              onRenameItem('teacher', t, editDraft);
                              setEditingKey(null);
                            } else if (e.key === 'Escape') {
                              setEditingKey(null);
                            }
                          }}
                          className="flex-1 h-8 px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#26356B] text-xs font-bold uppercase text-[#141926] dark:text-[#F1F4F9]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onRenameItem('teacher', t, editDraft);
                            setEditingKey(null);
                          }}
                          className="w-8 h-8 rounded-lg bg-[#15694B] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingKey(null)}
                          className="w-8 h-8 rounded-lg bg-[#F0EFEA] dark:bg-[#232B3D] text-[#4B5263] dark:text-[#B4BED2] flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9] truncate">{t}</div>
                          <div className="text-[11px] text-[#717889] dark:text-[#8290A8] font-mono tabular-nums mt-0.5">
                            {hrs} saat/hafta {hasConst ? `· ${constraints.teachers[t].length} kapalı saat` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenConstraintModal('teacher', t)}
                            className={`h-8 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                              hasConst
                                ? 'bg-[#FEF2F2] dark:bg-[#2D1619] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#F5C6C6] dark:border-[#6B262E]'
                                : 'bg-white dark:bg-[#161B26] text-[#4B5263] dark:text-[#B4BED2] border border-[#E6E3DC] dark:border-[#283246]'
                            }`}
                            title="Müsaitlik / Kapalı Saat Koşulları"
                          >
                            <Ban className="w-3 h-3" />
                            <span>{hasConst ? 'Kısıtlı' : 'Koşul'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingKey(`teacher:${t}`);
                              setEditDraft(t);
                            }}
                            className="w-8 h-8 rounded-lg text-[#4B5263] dark:text-[#B4BED2] hover:bg-[#EDF0FA] dark:hover:bg-[#1E2845] flex items-center justify-center cursor-pointer"
                            title="Yeniden Adlandır"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem('teacher', t)}
                            className="w-8 h-8 rounded-lg text-[#717889] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#2D1619] flex items-center justify-center cursor-pointer"
                            title="Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: CLASSES & MEB CURRICULUM */}
        {activeTab === 'classes' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#ECE9E2] dark:border-[#283246] pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#141926] dark:text-[#F1F4F9]">
                  Sınıflar ve MEB Müfredat Dağıtımı ({classes.length})
                </h2>
                <p className="text-xs text-[#717889] dark:text-[#8290A8]">
                  Seri şube oluşturun, sınıf öğretmeni atayın ve tek tıkla MEB ders çizelgesini uygulayın
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenMebWizard}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#15694B] hover:bg-[#10533B] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>MEB Şablonu Uygula</span>
              </button>
            </div>

            {/* Batch Series Creator */}
            <div className="p-3.5 rounded-2xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-bold text-[#4B5263] dark:text-[#B4BED2]">Seri Şube Oluştur:</span>
              <select
                value={seriesGrade}
                onChange={(e) => setSeriesGrade(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-bold text-[#141926] dark:text-[#F1F4F9]"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                  <option key={g} value={String(g)}>
                    {g}. Sınıf
                  </option>
                ))}
              </select>
              <select
                value={seriesCount}
                onChange={(e) => setSeriesCount(Number(e.target.value))}
                className="h-9 px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-bold text-[#141926] dark:text-[#F1F4F9]"
              >
                {[2, 3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} Şube ({seriesGrade}-A …)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleSeriesCreateClasses}
                className="h-9 px-3.5 rounded-lg bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-bold cursor-pointer"
              >
                Şubeleri Oluştur
              </button>

              <div className="flex-1 min-w-[160px] flex gap-1.5 sm:ml-auto">
                <input
                  type="text"
                  value={singleInput}
                  onChange={(e) => setSingleInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleBulkSubmit('class');
                    }
                  }}
                  placeholder="Tek şube ekle (Örn: 8-G)"
                  className="flex-1 h-9 px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs text-[#141926] dark:text-[#F1F4F9]"
                />
                <button
                  type="button"
                  onClick={() => handleBulkSubmit('class')}
                  className="h-9 px-3 rounded-lg bg-[#F0EFEA] dark:bg-[#232B3D] text-[#141926] dark:text-[#F1F4F9] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Classes Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filterList(classes).map((cls) => {
                const hrs = classHoursMap[cls] || 0;
                const fillPct = Math.min(100, Math.round((hrs / Math.max(1, maxWeeklySlots)) * 100));
                const hasConst = (constraints?.classes?.[cls] || []).length > 0;
                return (
                  <div
                    key={cls}
                    className="p-3.5 rounded-xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#141926] dark:text-[#F1F4F9]">{cls}</span>
                      <span className="text-[11px] font-mono tabular-nums font-bold text-[#26356B] dark:text-[#8EA4F4]">
                        {hrs}/{maxWeeklySlots} sa
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#ECE9E2] dark:bg-[#283246] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          hrs > maxWeeklySlots ? 'bg-[#B91C1C]' : 'bg-[#26356B] dark:bg-[#8EA4F4]'
                        }`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenClassTeacherPicker(cls)}
                      className="w-full h-8 px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-[11px] font-semibold text-[#4B5263] dark:text-[#B4BED2] flex items-center justify-between gap-1 cursor-pointer"
                    >
                      <span className="truncate">Sınıf Öğr: {classTeachers[cls] || 'Atanmadı'}</span>
                      <Edit2 className="w-3 h-3 shrink-0 opacity-60" />
                    </button>
                    <div className="flex items-center justify-between gap-1 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenConstraintModal('class', cls)}
                        className={`flex-1 h-8 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          hasConst
                            ? 'bg-[#FEF2F2] dark:bg-[#2D1619] text-[#B91C1C] dark:text-[#FCA5A5]'
                            : 'bg-[#F0EFEA] dark:bg-[#232B3D] text-[#4B5263] dark:text-[#B4BED2]'
                        }`}
                      >
                        <Ban className="w-3 h-3" /> {hasConst ? 'Kısıtlı' : 'Koşul'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem('class', cls)}
                        className="w-8 h-8 rounded-lg text-[#717889] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#2D1619] flex items-center justify-center cursor-pointer"
                        title="Şubeyi Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 5: SUBJECTS (WITH SHORT NAMES) & ROOMS */}
        {activeTab === 'catalog' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE9E2] dark:border-[#283246] pb-3">
              <div className="flex items-center gap-1 bg-[#F0EFEA] dark:bg-[#1D2433] p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setCatalogSubTab('subjects')}
                  className={`h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    catalogSubTab === 'subjects'
                      ? 'bg-white dark:bg-[#161B26] text-[#141926] dark:text-[#F1F4F9]'
                      : 'text-[#5A6275] dark:text-[#8290A8]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" /> Dersler ({subjects.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogSubTab('rooms')}
                  className={`h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    catalogSubTab === 'rooms'
                      ? 'bg-white dark:bg-[#161B26] text-[#141926] dark:text-[#F1F4F9]'
                      : 'text-[#5A6275] dark:text-[#8290A8]'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" /> Derslikler ({rooms.length})
                </button>
              </div>

              <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                <input
                  type="text"
                  value={singleInput}
                  onChange={(e) => setSingleInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleBulkSubmit(catalogSubTab === 'subjects' ? 'subject' : 'room');
                    }
                  }}
                  placeholder={catalogSubTab === 'subjects' ? 'Yeni ders adı...' : 'Yeni derslik / lab...'}
                  className="flex-1 sm:w-52 h-9 px-3 rounded-xl bg-white dark:bg-[#121722] border border-[#E6E3DC] dark:border-[#283246] text-xs text-[#141926] dark:text-[#F1F4F9]"
                />
                <button
                  type="button"
                  onClick={() => handleBulkSubmit(catalogSubTab === 'subjects' ? 'subject' : 'room')}
                  className="h-9 px-3.5 rounded-xl bg-[#26356B] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Ekle
                </button>
              </div>
            </div>

            {catalogSubTab === 'subjects' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filterList(subjects).map((subj) => {
                  const spec = getSubjectColorSpec(subj, false, matrixPrefs);
                  return (
                    <div
                      key={subj}
                      className="p-3 rounded-xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${spec.dotClass}`} />
                        <span className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9] truncate">{subj}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="text"
                          maxLength={8}
                          value={shortNames[subj] || ''}
                          onChange={(e) =>
                            setShortNames((prev) => ({
                              ...prev,
                              [subj]: e.target.value.toLocaleUpperCase('tr-TR'),
                            }))
                          }
                          placeholder="Kısa"
                          className="w-16 h-7 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-[11px] font-mono text-center text-[#141926] dark:text-[#F1F4F9]"
                          title="Çarşaf liste ve tablo kısaltması"
                        />
                        <button
                          type="button"
                          onClick={() => onDeleteItem('subject', subj)}
                          className="w-7 h-7 rounded-lg text-[#717889] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#2D1619] flex items-center justify-center cursor-pointer"
                          title="Dersi Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {filterList(rooms).map((rm) => {
                  const hasConst = (constraints?.rooms?.[rm] || []).length > 0;
                  return (
                    <div
                      key={rm}
                      className="p-3 rounded-xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9] truncate">{rm}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenConstraintModal('room', rm)}
                          className={`h-7 px-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                            hasConst
                              ? 'bg-[#FEF2F2] dark:bg-[#2D1619] text-[#B91C1C] dark:text-[#FCA5A5]'
                              : 'bg-[#F0EFEA] dark:bg-[#232B3D] text-[#4B5263] dark:text-[#B4BED2]'
                          }`}
                        >
                          {hasConst ? 'Kısıtlı' : 'Koşul'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem('room', rm)}
                          className="w-7 h-7 rounded-lg text-[#717889] hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
  );
};
