import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CourseCard, SchedulesMap } from '../types/workerMessages';

export interface PoolFormState {
  teachers: string[];
  classes: string[];
  rooms: string[];
  subject: string;
  format: string;
  editingId: string | null;
}

export interface CreatePoolCardOptions {
  splitByClass?: boolean;
  keepOpen?: boolean;
}

interface CourseCardEditorModalProps {
  isOpen: boolean;
  poolForm: PoolFormState;
  setPoolForm: React.Dispatch<React.SetStateAction<PoolFormState>>;
  onToggleMultiSelect: (type: 'teachers' | 'classes' | 'rooms', value: string) => void;
  onSubmit: (options?: CreatePoolCardOptions) => void;
  onDeleteCard?: (cardId: string) => void;
  onClose: () => void;
  teachers: string[];
  classes: string[];
  rooms: string[];
  subjects: string[];
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  dailyPeriods?: number;
}

const FORMAT_PRESETS = ['1', '2', '2+1', '2+2', '2+2+1', '2+2+2', '3', '3+2', '4', '2+1+1'];

const normalizeSearch = (val: string) =>
  val
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();

const extractGradeKey = (cls: string): string | null => {
  const match = cls.trim().match(/^(\d{1,2})/);
  return match ? match[1] : null;
};

const parseCellSubject = (valStr: string): string => {
  if (!valStr || typeof valStr !== 'string') return '';
  try {
    const parsed = JSON.parse(valStr);
    return typeof parsed?.subject === 'string' ? parsed.subject : '';
  } catch {
    const parts = valStr.split('::');
    return parts[1] || '';
  }
};

export const CourseCardEditorModal: React.FC<CourseCardEditorModalProps> = ({
  isOpen,
  poolForm,
  setPoolForm,
  onToggleMultiSelect,
  onSubmit,
  onDeleteCard,
  onClose,
  teachers,
  classes,
  rooms,
  subjects,
  schedules,
  classSchedules,
  unplacedCourses,
  dailyPeriods = 8,
}) => {
  const [teacherQuery, setTeacherQuery] = useState('');
  const [classQuery, setClassQuery] = useState('');
  const [subjectQuery, setSubjectQuery] = useState('');
  const [roomQuery, setRoomQuery] = useState('');
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<string>('all');
  const [splitByClass, setSplitByClass] = useState<boolean>(true);
  const [roomsExpanded, setRoomsExpanded] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  const isEditing = Boolean(poolForm.editingId);

  // Reset transient search/UI state when modal opens or switches between add/edit
  useEffect(() => {
    if (isOpen) {
      setTeacherQuery('');
      setClassQuery('');
      setSubjectQuery('');
      setRoomQuery('');
      setSelectedGradeFilter('all');
      setConfirmDelete(false);
      setRoomsExpanded(poolForm.rooms.length > 0);
      setSplitByClass(!poolForm.editingId);
    }
  }, [isOpen, poolForm.editingId]);

  // Parse format expression (e.g. "2+2+1") into individual block hours
  const parsedFormat = useMemo(() => {
    const raw = (poolForm.format || '').trim();
    if (!raw) return { parts: [] as number[], totalHours: 0, isValid: false, exceedsDaily: false };
    const tokens = raw
      .replace(/[,;.\s]+/g, '+')
      .split('+')
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return { parts: [] as number[], totalHours: 0, isValid: false, exceedsDaily: false };
    const numbers = tokens.map((t) => Number(t));
    if (numbers.some((n) => !Number.isInteger(n) || n <= 0 || n > 12)) {
      return { parts: [] as number[], totalHours: 0, isValid: false, exceedsDaily: false };
    }
    const totalHours = numbers.reduce((acc, n) => acc + n, 0);
    const exceedsDaily = numbers.some((n) => n > dailyPeriods);
    return { parts: numbers, totalHours, isValid: true, exceedsDaily };
  }, [poolForm.format, dailyPeriods]);

  const isFormValid =
    poolForm.teachers.length > 0 &&
    poolForm.classes.length > 0 &&
    Boolean(poolForm.subject.trim()) &&
    parsedFormat.isValid;

  const isPlacedOnBoard = useMemo(() => {
    if (!poolForm.editingId) return false;
    return !unplacedCourses.some((c) => c.id === poolForm.editingId);
  }, [poolForm.editingId, unplacedCourses]);

  // Compute current weekly hours per teacher & per class (placed + pool)
  const { teacherHoursMap, classHoursMap, teacherSubjectsMap } = useMemo(() => {
    const tHours: Record<string, number> = {};
    const cHours: Record<string, number> = {};
    const tSubj: Record<string, Map<string, number>> = {};

    const addSubj = (t: string, subj: string) => {
      if (!subj) return;
      if (!tSubj[t]) tSubj[t] = new Map();
      tSubj[t].set(subj, (tSubj[t].get(subj) || 0) + 1);
    };

    (Object.entries(schedules || {}) as [string, string[][]][]).forEach(([t, days]) => {
      let count = 0;
      (days || []).forEach((periods) => {
        (periods || []).forEach((val) => {
          if (val) {
            count += 1;
            addSubj(t, parseCellSubject(val));
          }
        });
      });
      tHours[t] = count;
    });

    (Object.entries(classSchedules || {}) as [string, string[][]][]).forEach(([c, days]) => {
      let count = 0;
      (days || []).forEach((periods) => {
        (periods || []).forEach((val) => {
          if (val) count += 1;
        });
      });
      cHours[c] = count;
    });

    (unplacedCourses || []).forEach((card) => {
      const h = card.hours || 1;
      (card.teachers || []).forEach((t) => {
        tHours[t] = (tHours[t] || 0) + h;
        addSubj(t, card.subject);
      });
      (card.classes || []).forEach((c) => {
        cHours[c] = (cHours[c] || 0) + h;
      });
    });

    return { teacherHoursMap: tHours, classHoursMap: cHours, teacherSubjectsMap: tSubj };
  }, [schedules, classSchedules, unplacedCourses]);

  // Infer suggested subjects for currently selected teachers
  const suggestedSubjects = useMemo(() => {
    if (poolForm.teachers.length === 0) return [] as string[];
    const freq = new Map<string, number>();
    poolForm.teachers.forEach((t) => {
      const m = teacherSubjectsMap[t];
      if (!m) return;
      m.forEach((cnt, subj) => {
        freq.set(subj, (freq.get(subj) || 0) + cnt);
      });
    });
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([subj]) => subj)
      .slice(0, 6);
  }, [poolForm.teachers, teacherSubjectsMap]);

  // Available grade tabs derived from class names (e.g. 5, 6, 7, 8 or 9, 10, 11, 12)
  const gradeGroups = useMemo(() => {
    const map = new Map<string, string[]>();
    classes.forEach((cls) => {
      const g = extractGradeKey(cls);
      if (g) {
        const list = map.get(g) || [];
        list.push(cls);
        map.set(g, list);
      }
    });
    return Array.from(map.entries()).sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [classes]);

  const filteredTeachers = useMemo(() => {
    const q = normalizeSearch(teacherQuery);
    const list = q ? teachers.filter((t) => normalizeSearch(t).includes(q)) : teachers;
    // Keep selected teachers easy to spot when not searching
    return [...list].sort((a, b) => {
      const aSel = poolForm.teachers.includes(a) ? 0 : 1;
      const bSel = poolForm.teachers.includes(b) ? 0 : 1;
      if (aSel !== bSel) return aSel - bSel;
      return a.localeCompare(b, 'tr-TR');
    });
  }, [teachers, teacherQuery, poolForm.teachers]);

  const filteredClasses = useMemo(() => {
    const q = normalizeSearch(classQuery);
    return classes.filter((cls) => {
      if (selectedGradeFilter !== 'all' && extractGradeKey(cls) !== selectedGradeFilter) {
        return false;
      }
      if (q && !normalizeSearch(cls).includes(q)) return false;
      return true;
    });
  }, [classes, classQuery, selectedGradeFilter]);

  const filteredSubjects = useMemo(() => {
    const q = normalizeSearch(subjectQuery);
    const allSubjects = Array.from(
      new Set([...(poolForm.subject ? [poolForm.subject] : []), ...suggestedSubjects, ...subjects])
    );
    if (!q) return allSubjects;
    return allSubjects.filter((s) => normalizeSearch(s).includes(q));
  }, [subjects, suggestedSubjects, subjectQuery, poolForm.subject]);

  const filteredRooms = useMemo(() => {
    const q = normalizeSearch(roomQuery);
    if (!q) return rooms;
    return rooms.filter((r) => normalizeSearch(r).includes(q));
  }, [rooms, roomQuery]);

  // Keyboard shortcuts: Escape to close, Ctrl/Cmd + Enter to submit
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        if (isFormValid) {
          onSubmit({ splitByClass: !isEditing && poolForm.classes.length > 1 && splitByClass, keepOpen: false });
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isFormValid, isEditing, poolForm.classes.length, splitByClass, onSubmit, onClose]);

  if (!isOpen) return null;

  const willSplitByClass = !isEditing && poolForm.classes.length > 1 && splitByClass;
  const totalCardsToCreate = parsedFormat.isValid
    ? parsedFormat.parts.length * (willSplitByClass ? poolForm.classes.length : 1)
    : 0;
  const totalAddedTeacherHours = parsedFormat.isValid
    ? parsedFormat.totalHours * (willSplitByClass ? poolForm.classes.length : 1)
    : 0;

  const handleSelectTeacher = (teacherName: string) => {
    const wasSelected = poolForm.teachers.includes(teacherName);
    onToggleMultiSelect('teachers', teacherName);
    // Smart convenience: if adding the first teacher and no subject chosen yet, auto-pick their primary subject
    if (!wasSelected && poolForm.teachers.length === 0 && !poolForm.subject) {
      const m = teacherSubjectsMap[teacherName];
      if (m && m.size > 0) {
        const topSubj = Array.from(m.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (topSubj) {
          setPoolForm((prev) => (prev.subject ? prev : { ...prev, subject: topSubj }));
        }
      }
    }
  };

  const handleToggleGradeClasses = (gradeClasses: string[]) => {
    const allSelected = gradeClasses.every((c) => poolForm.classes.includes(c));
    setPoolForm((prev) => {
      if (allSelected) {
        return { ...prev, classes: prev.classes.filter((c) => !gradeClasses.includes(c)) };
      }
      const next = Array.from(new Set([...prev.classes, ...gradeClasses]));
      return { ...prev, classes: next };
    });
  };

  const handlePrimarySubmit = (keepOpen: boolean) => {
    if (!isFormValid) return;
    onSubmit({
      splitByClass: willSplitByClass,
      keepOpen,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end md:items-center justify-center bg-[#141926]/55 backdrop-blur-xs p-0 md:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-card-editor-title"
    >
      <div
        className="mobile-sheet-enter bg-white rounded-t-3xl md:rounded-2xl shadow-2xl border border-[#E6E3DC] w-full max-w-3xl flex flex-col max-h-[94dvh] md:max-h-[92dvh] relative overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile bottom-sheet grabber */}
        <div className="w-full flex justify-center pt-2.5 pb-1 md:hidden shrink-0 touch-none bg-white" onClick={onClose}>
          <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-3.5 border-b border-[#E6E3DC] flex items-center justify-between gap-3 bg-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EDF0FA] border border-[#C7D0EE] text-[#26356B] flex items-center justify-center shrink-0">
              {isEditing ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h3
                id="course-card-editor-title"
                className="font-bold text-[#141926] text-sm sm:text-base tracking-tight leading-tight truncate"
              >
                {isEditing ? 'Ders Kartını Düzenle' : 'Yeni Ders Kartı Ekle'}
              </h3>
              <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                {isEditing
                  ? isPlacedOnBoard
                    ? 'Tahtadaki ders düzenleniyor · Kaydedildiğinde dağıtım havuzuna alınır'
                    : 'Havuzdaki ders kartının bilgilerini güncelleyin'
                  : 'Öğretmen, sınıf, ders ve haftalık saat dağılımını seçin'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center hover:bg-[#F0EFEA] rounded-xl text-[#717889] hover:text-[#141926] transition-colors cursor-pointer shrink-0"
            aria-label="Pencereyi kapat"
            title="Kapat (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 2-column body */}
        <div className="flex-1 overflow-y-auto scroll-contain custom-scrollbar grid grid-cols-1 md:grid-cols-12 min-h-0">
          {/* LEFT COLUMN: Teachers, Classes & Optional Rooms */}
          <div className="md:col-span-7 p-4 sm:p-5 space-y-5 bg-white">
            {/* 1. TEACHERS */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
                  <span className="text-xs font-bold text-[#141926]">Öğretmenler *</span>
                  <span className="text-[11px] text-[#717889] tabular-nums">
                    · {poolForm.teachers.length > 0 ? `${poolForm.teachers.length} seçili` : `${teachers.length} kayıtlı`}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-[11px] font-semibold">
                  {poolForm.teachers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPoolForm((prev) => ({ ...prev, teachers: [] }))}
                      className="text-[#717889] hover:text-[#141926] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Temizle
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPoolForm((prev) => ({ ...prev, teachers: [...teachers] }))}
                    className="text-[#26356B] hover:underline transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Tümü
                  </button>
                </div>
              </div>

              {teachers.length > 6 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8A91A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={teacherQuery}
                    onChange={(e) => setTeacherQuery(e.target.value)}
                    placeholder="Öğretmen ara..."
                    className="w-full h-9 pl-8 pr-8 rounded-xl border border-[#E6E3DC] bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] text-xs font-medium text-[#141926] placeholder:text-[#8A91A0] outline-none transition-colors"
                  />
                  {teacherQuery && (
                    <button
                      type="button"
                      onClick={() => setTeacherQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A91A0] hover:text-[#141926] cursor-pointer"
                      aria-label="Aramayı temizle"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <div className="max-h-40 overflow-y-auto custom-scrollbar border border-[#E6E3DC] rounded-xl bg-[#F7F6F2]/70 p-2">
                {filteredTeachers.length === 0 ? (
                  <p className="text-xs text-[#717889] text-center py-4">Eşleşen öğretmen bulunamadı</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {filteredTeachers.map((t) => {
                      const selected = poolForm.teachers.includes(t);
                      const hours = teacherHoursMap[t] || 0;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => handleSelectTeacher(t)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            selected
                              ? 'bg-[#26356B] text-white'
                              : 'bg-white border border-[#E6E3DC] text-[#353C4D] hover:border-[#26356B]/40 hover:bg-[#EDF0FA]/60'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3 shrink-0" />}
                          <span>{t}</span>
                          <span
                            className={`text-[10.5px] font-mono tabular-nums ${
                              selected ? 'text-white/75' : 'text-[#8A91A0]'
                            }`}
                          >
                            {hours}s
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* 2. CLASSES */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Layers className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
                  <span className="text-xs font-bold text-[#141926]">Sınıflar *</span>
                  <span className="text-[11px] text-[#717889] tabular-nums">
                    · {poolForm.classes.length > 0 ? `${poolForm.classes.length} seçili` : `${classes.length} şube`}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-[11px] font-semibold">
                  {poolForm.classes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPoolForm((prev) => ({ ...prev, classes: [] }))}
                      className="text-[#717889] hover:text-[#141926] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Temizle
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPoolForm((prev) => ({ ...prev, classes: [...classes] }))}
                    className="text-[#26356B] hover:underline transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Tümü
                  </button>
                </div>
              </div>

              {/* Grade-level quick filter + batch select bar */}
              {gradeGroups.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedGradeFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selectedGradeFilter === 'all'
                        ? 'bg-[#141926] text-white'
                        : 'bg-[#F0EFEA] text-[#4B5263] hover:bg-[#E6E3DC]'
                    }`}
                  >
                    Tümü
                  </button>
                  {gradeGroups.map(([grade, groupClasses]) => {
                    const isActive = selectedGradeFilter === grade;
                    const selectedInGroup = groupClasses.filter((c) => poolForm.classes.includes(c)).length;
                    return (
                      <div key={grade} className="inline-flex items-center rounded-lg overflow-hidden shrink-0 border border-[#E6E3DC]">
                        <button
                          type="button"
                          onClick={() => setSelectedGradeFilter(isActive ? 'all' : grade)}
                          className={`px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            isActive ? 'bg-[#141926] text-white' : 'bg-white text-[#4B5263] hover:bg-[#F7F6F2]'
                          }`}
                        >
                          {grade}. Sınıf
                          {selectedInGroup > 0 && (
                            <span className={`ml-1 font-mono tabular-nums ${isActive ? 'text-white/80' : 'text-[#26356B]'}`}>
                              ({selectedInGroup})
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleGradeClasses(groupClasses)}
                          title={`${grade}. sınıfların tamamını seç veya kaldır`}
                          className={`px-1.5 py-1 text-[10.5px] font-bold border-l border-[#E6E3DC] transition-colors cursor-pointer whitespace-nowrap ${
                            selectedInGroup === groupClasses.length
                              ? 'bg-[#26356B] text-white'
                              : 'bg-[#F7F6F2] text-[#26356B] hover:bg-[#EDF0FA]'
                          }`}
                        >
                          {selectedInGroup === groupClasses.length ? '−' : '+'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {classes.length > 10 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8A91A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={classQuery}
                    onChange={(e) => setClassQuery(e.target.value)}
                    placeholder="Şube ara (Örn: 6-A)..."
                    className="w-full h-9 pl-8 pr-8 rounded-xl border border-[#E6E3DC] bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] text-xs font-medium text-[#141926] placeholder:text-[#8A91A0] outline-none transition-colors"
                  />
                  {classQuery && (
                    <button
                      type="button"
                      onClick={() => setClassQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A91A0] hover:text-[#141926] cursor-pointer"
                      aria-label="Aramayı temizle"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <div className="max-h-36 overflow-y-auto custom-scrollbar border border-[#E6E3DC] rounded-xl bg-[#F7F6F2]/70 p-2">
                {filteredClasses.length === 0 ? (
                  <p className="text-xs text-[#717889] text-center py-4">Eşleşen şube bulunamadı</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {filteredClasses.map((c) => {
                      const selected = poolForm.classes.includes(c);
                      const hours = classHoursMap[c] || 0;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onToggleMultiSelect('classes', c)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            selected
                              ? 'bg-[#26356B] text-white'
                              : 'bg-white border border-[#E6E3DC] text-[#353C4D] hover:border-[#26356B]/40 hover:bg-[#EDF0FA]/60'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3 shrink-0" />}
                          <span>{c}</span>
                          <span
                            className={`text-[10.5px] font-mono tabular-nums ${
                              selected ? 'text-white/75' : 'text-[#8A91A0]'
                            }`}
                          >
                            {hours}s
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Multi-class creation mode (Split separately vs Combined shared class) */}
              {!isEditing && poolForm.classes.length > 1 && (
                <div className="rounded-xl border border-[#C7D0EE] bg-[#EDF0FA]/60 p-2.5 space-y-2">
                  <div className="flex items-center gap-1 p-0.5 bg-white/90 rounded-lg border border-[#D8DFEE]">
                    <button
                      type="button"
                      onClick={() => setSplitByClass(true)}
                      className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        splitByClass
                          ? 'bg-[#26356B] text-white'
                          : 'text-[#4B5263] hover:text-[#141926]'
                      }`}
                    >
                      Her Sınıfa Ayrı Kart
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitByClass(false)}
                      className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        !splitByClass
                          ? 'bg-[#26356B] text-white'
                          : 'text-[#4B5263] hover:text-[#141926]'
                      }`}
                    >
                      Ortak / Birleşik Ders
                    </button>
                  </div>
                  <p className="text-[11px] text-[#354476] leading-snug px-0.5">
                    {splitByClass
                      ? `Seçilen ${poolForm.classes.length} sınıfın her biri için ayrı ayrı ders kartı oluşturulur.`
                      : `Seçilen ${poolForm.classes.length} sınıf aynı saatte tek bir birleşik ders işler.`}
                  </p>
                </div>
              )}
            </section>

            {/* 3. OPTIONAL ROOMS (Collapsible to keep form uncluttered) */}
            <section className="border-t border-[#ECE9E2] pt-3.5">
              <button
                type="button"
                onClick={() => setRoomsExpanded((prev) => !prev)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-3.5 h-3.5 text-[#717889] group-hover:text-[#26356B] shrink-0" />
                  <span className="text-xs font-bold text-[#353C4D] group-hover:text-[#141926]">
                    Derslik / Atölye
                  </span>
                  <span className="text-[11px] text-[#717889] tabular-nums">
                    · {poolForm.rooms.length > 0 ? `${poolForm.rooms.length} seçili` : 'İsteğe bağlı'}
                  </span>
                </div>
                <span className="text-[#717889] group-hover:text-[#141926] shrink-0">
                  {roomsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </button>

              {roomsExpanded && (
                <div className="mt-2.5 space-y-2">
                  {rooms.length > 6 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#8A91A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={roomQuery}
                        onChange={(e) => setRoomQuery(e.target.value)}
                        placeholder="Derslik ara..."
                        className="w-full h-8 pl-8 pr-8 rounded-lg border border-[#E6E3DC] bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] text-xs font-medium text-[#141926] outline-none"
                      />
                    </div>
                  )}
                  <div className="max-h-28 overflow-y-auto custom-scrollbar border border-[#E6E3DC] rounded-xl bg-[#F7F6F2]/70 p-2">
                    {rooms.length === 0 ? (
                      <p className="text-xs text-[#717889] py-1 px-1">Tanımlı derslik bulunmuyor.</p>
                    ) : filteredRooms.length === 0 ? (
                      <p className="text-xs text-[#717889] py-1 px-1">Eşleşen derslik yok.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {filteredRooms.map((r) => {
                          const selected = poolForm.rooms.includes(r);
                          return (
                            <button
                              key={r}
                              type="button"
                              onClick={() => onToggleMultiSelect('rooms', r)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                selected
                                  ? 'bg-[#26356B] text-white'
                                  : 'bg-white border border-[#E6E3DC] text-[#353C4D] hover:border-[#26356B]/40'
                              }`}
                            >
                              {selected && <Check className="w-3 h-3 shrink-0" />}
                              <span>{r}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN: Subject, Format Presets & Live Preview */}
          <div className="md:col-span-5 p-4 sm:p-5 space-y-5 bg-[#F7F6F2] border-t md:border-t-0 md:border-l border-[#E6E3DC] flex flex-col">
            {/* 4. SUBJECT */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
                  <label htmlFor="card-subject-select" className="text-xs font-bold text-[#141926]">
                    Ders *
                  </label>
                </div>
                {suggestedSubjects.length > 0 && (
                  <span className="text-[11px] text-[#717889]">Öğretmenin dersleri</span>
                )}
              </div>

              {suggestedSubjects.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {suggestedSubjects.map((subj) => {
                    const active = poolForm.subject === subj;
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => setPoolForm((prev) => ({ ...prev, subject: subj }))}
                        className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#26356B] text-white'
                            : 'bg-white border border-[#D8DFEE] text-[#26356B] hover:bg-[#EDF0FA]'
                        }`}
                      >
                        {subj}
                      </button>
                    );
                  })}
                </div>
              )}

              {subjects.length > 10 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8A91A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={subjectQuery}
                    onChange={(e) => setSubjectQuery(e.target.value)}
                    placeholder="Ders listesini filtrele..."
                    className="w-full h-8 pl-8 pr-8 rounded-lg border border-[#E6E3DC] bg-white text-xs font-medium text-[#141926] placeholder:text-[#8A91A0] outline-none focus:border-[#26356B]"
                  />
                  {subjectQuery && (
                    <button
                      type="button"
                      onClick={() => setSubjectQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A91A0] hover:text-[#141926] cursor-pointer"
                      aria-label="Ders filtresini temizle"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <select
                id="card-subject-select"
                className="w-full h-10 border border-[#E6E3DC] rounded-xl px-3 text-sm font-semibold text-[#141926] outline-none focus:border-[#26356B] bg-white transition-colors"
                value={poolForm.subject}
                onChange={(e) => setPoolForm((prev) => ({ ...prev, subject: e.target.value }))}
              >
                <option value="">Ders seçiniz...</option>
                {filteredSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </section>

            {/* 5. FORMAT & QUICK PRESETS */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
                  <label htmlFor="card-format-input" className="text-xs font-bold text-[#141926]">
                    Haftalık Saat Dağılımı *
                  </label>
                </div>
                {parsedFormat.isValid && (
                  <span className="text-[11px] font-mono tabular-nums font-bold text-[#26356B]">
                    {parsedFormat.totalHours} saat · {parsedFormat.parts.length} blok
                  </span>
                )}
              </div>

              <input
                id="card-format-input"
                type="text"
                value={poolForm.format}
                onChange={(e) => setPoolForm((prev) => ({ ...prev, format: e.target.value }))}
                placeholder="Örn: 2+2+1"
                className={`w-full h-10 border rounded-xl px-3 text-sm font-bold font-mono tabular-nums text-[#141926] outline-none bg-white transition-colors ${
                  poolForm.format && !parsedFormat.isValid
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-[#E6E3DC] focus:border-[#26356B]'
                }`}
              />

              {/* 1-click quick presets */}
              <div className="grid grid-cols-5 gap-1.5">
                {FORMAT_PRESETS.map((preset) => {
                  const active = poolForm.format.trim() === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPoolForm((prev) => ({ ...prev, format: preset }))}
                      className={`h-8 rounded-lg text-[11px] font-mono tabular-nums font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#26356B] text-white'
                          : 'bg-white border border-[#E6E3DC] text-[#353C4D] hover:border-[#26356B]/50 hover:text-[#26356B]'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>

              {poolForm.format && !parsedFormat.isValid && (
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Saatleri + ile ayırarak girin (Örn: 2+1, 2+2, 3)</span>
                </div>
              )}

              {parsedFormat.isValid && parsedFormat.exceedsDaily && (
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Tek blok günlük ders saatini ({dailyPeriods}) aşıyor.</span>
                </div>
              )}
            </section>

            {/* 6. LIVE CARD PREVIEW */}
            <section className="mt-auto pt-3 border-t border-[#E6E3DC]">
              <div className="text-[11px] font-bold text-[#717889] mb-2">Canlı Önizleme</div>
              <div className="bg-white rounded-xl border border-[#E6E3DC] p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#141926] truncate">
                      {poolForm.subject || 'Ders seçilmedi'}
                    </div>
                    <div className="text-xs text-[#5A6275] mt-0.5 truncate">
                      {poolForm.teachers.length > 0
                        ? poolForm.teachers.join(', ')
                        : 'Öğretmen seçilmedi'}
                    </div>
                  </div>
                  {parsedFormat.isValid && (
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono tabular-nums font-bold text-[#26356B]">
                        {totalCardsToCreate} kart
                      </div>
                      <div className="text-[10.5px] font-mono tabular-nums text-[#717889]">
                        {totalAddedTeacherHours} sa toplam
                      </div>
                    </div>
                  )}
                </div>

                <div className="text-xs text-[#4B5263] leading-relaxed border-t border-[#F0EFEA] pt-2 space-y-1">
                  <div className="truncate">
                    <span className="text-[#717889]">Sınıf: </span>
                    <span className="font-semibold text-[#141926]">
                      {poolForm.classes.length > 0
                        ? willSplitByClass
                          ? `${poolForm.classes.join(', ')} (ayrı ayrı)`
                          : poolForm.classes.join(' + ')
                        : 'Seçilmedi'}
                    </span>
                  </div>
                  {poolForm.rooms.length > 0 && (
                    <div className="truncate">
                      <span className="text-[#717889]">Derslik: </span>
                      <span className="font-semibold text-[#141926]">{poolForm.rooms.join(', ')}</span>
                    </div>
                  )}
                  {parsedFormat.isValid && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span className="text-[#717889]">Bloklar:</span>
                      <span className="font-mono tabular-nums font-semibold text-[#141926]">
                        {parsedFormat.parts.map((h) => `${h} sa`).join(' · ')}
                      </span>
                    </div>
                  )}
                </div>

                {/* Teacher workload impact preview for single-teacher selection */}
                {poolForm.teachers.length === 1 && parsedFormat.isValid && !isEditing && (
                  <div className="text-[11px] text-[#5A6275] border-t border-[#F0EFEA] pt-2 flex items-center justify-between gap-2 tabular-nums">
                    <span className="truncate">{poolForm.teachers[0]} yükü</span>
                    <span className="font-mono font-semibold text-[#141926] shrink-0">
                      {teacherHoursMap[poolForm.teachers[0]] || 0} sa →{' '}
                      {(teacherHoursMap[poolForm.teachers[0]] || 0) + totalAddedTeacherHours} sa
                    </span>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[#E6E3DC] bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0 pb-safe md:pb-3.5">
          {/* Delete action (only when editing) */}
          <div className="flex items-center gap-2">
            {isEditing && onDeleteCard && poolForm.editingId && (
              confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onDeleteCard(poolForm.editingId!)}
                    className="h-10 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Silmeyi Onayla
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-10 px-2.5 rounded-xl text-xs font-semibold text-[#5A6275] hover:bg-[#F0EFEA] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Vazgeç
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="h-10 px-3 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Kartı Sil</span>
                </button>
              )
            )}
            {!isEditing && (
              <span className="hidden sm:inline text-[11px] text-[#8A91A0]">
                Ctrl + Enter ile hızlı kaydet
              </span>
            )}
          </div>

          {/* Primary / Secondary actions */}
          <div className="flex items-center gap-2 ml-auto w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-11 sm:h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold text-[#4B5263] bg-white hover:bg-[#F7F6F2] border border-[#E6E3DC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              İptal
            </button>

            {!isEditing && (
              <button
                type="button"
                disabled={!isFormValid}
                onClick={() => handlePrimarySubmit(true)}
                className="h-11 sm:h-10 px-3.5 rounded-xl text-xs sm:text-sm font-semibold text-[#26356B] bg-[#EDF0FA] hover:bg-[#DFE6F7] border border-[#C7D0EE] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Kartı ekle ve yeni sınıf seçmek için pencereyi açık tut"
              >
                Kaydet + Yeni
              </button>
            )}

            <button
              type="button"
              disabled={!isFormValid}
              onClick={() => handlePrimarySubmit(false)}
              className="btn-tactile h-11 sm:h-10 px-5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#26356B] hover:bg-[#1B2652] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 flex-1 sm:flex-initial"
            >
              <span>
                {isEditing
                  ? 'Değişiklikleri Kaydet'
                  : totalCardsToCreate > 1
                    ? `Kaydet (${totalCardsToCreate} Kart)`
                    : 'Karta Çevir'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
