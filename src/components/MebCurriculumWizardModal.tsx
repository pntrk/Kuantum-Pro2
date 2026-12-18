import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  GraduationCap,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  defaultSplitForHours,
  MEB_CURRICULUM_TEMPLATES,
  MEB_LEVEL_META,
  MebSchoolLevel,
  MebSubjectRow,
} from '../data/mebCurriculumTemplates';
import { CourseCard } from '../types/workerMessages';

interface MebCurriculumWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  classes: string[];
  teachers: string[];
  existingCourses: CourseCard[];
  onApplyTemplates: (payload: {
    newCourses: CourseCard[];
    newSubjects: string[];
    summaryText: string;
  }) => void;
}

interface EditableRow extends MebSubjectRow {
  enabled: boolean;
  teacher: string;
}

export const MebCurriculumWizardModal: React.FC<MebCurriculumWizardModalProps> = ({
  isOpen,
  onClose,
  classes,
  teachers,
  existingCourses,
  onApplyTemplates,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [level, setLevel] = useState<MebSchoolLevel>('ortaokul');
  const [grade, setGrade] = useState<number>(5);
  const [rows, setRows] = useState<EditableRow[]>(() => {
    const tpl = MEB_CURRICULUM_TEMPLATES.find((t) => t.level === 'ortaokul' && t.grade === 5);
    return (tpl?.courses || []).map((c) => ({ ...c, enabled: true, teacher: '' }));
  });
  const [selectedClasses, setSelectedClasses] = useState<string[]>(() =>
    classes.filter((c) => c.trim().startsWith('5'))
  );
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [newRowName, setNewRowName] = useState('');
  const [newRowHours, setNewRowHours] = useState(2);

  const selectTemplate = (nextLevel: MebSchoolLevel, nextGrade: number) => {
    setLevel(nextLevel);
    setGrade(nextGrade);
    const tpl = MEB_CURRICULUM_TEMPLATES.find((t) => t.level === nextLevel && t.grade === nextGrade);
    if (tpl) {
      setRows(tpl.courses.map((c) => ({ ...c, enabled: true, teacher: '' })));
    }
    const matchingClasses = classes.filter((c) => {
      const m = c.trim().match(/^(\d+)/);
      return m ? Number(m[1]) === nextGrade : false;
    });
    setSelectedClasses(matchingClasses.length > 0 ? matchingClasses : classes.slice(0, 1));
  };

  const enabledRows = useMemo(() => rows.filter((r) => r.enabled && r.subject.trim() && r.hours > 0), [rows]);
  const totalSelectedHours = useMemo(() => enabledRows.reduce((s, r) => s + r.hours, 0), [enabledRows]);

  const previewCounts = useMemo(() => {
    let created = 0;
    let skipped = 0;
    selectedClasses.forEach((cls) => {
      enabledRows.forEach((row) => {
        const dup = existingCourses.some(
          (ec) =>
            ec.classes?.includes(cls) &&
            ec.subject.toLocaleLowerCase('tr-TR').trim() === row.subject.toLocaleLowerCase('tr-TR').trim()
        );
        if (dup && skipDuplicates) {
          skipped += 1;
        } else {
          created += 1;
        }
      });
    });
    return { created, skipped };
  }, [selectedClasses, enabledRows, existingCourses, skipDuplicates]);

  if (!isOpen) return null;

  const handleAddCustomRow = () => {
    const clean = newRowName.trim().toLocaleUpperCase('tr-TR');
    if (!clean) return;
    const hrs = Math.max(1, Math.min(12, newRowHours || 2));
    setRows((prev) => [
      ...prev,
      {
        subject: clean,
        hours: hrs,
        split: defaultSplitForHours(hrs),
        category: 'secmeli',
        enabled: true,
        teacher: '',
      },
    ]);
    setNewRowName('');
    setNewRowHours(2);
  };

  const handleApply = () => {
    if (selectedClasses.length === 0 || enabledRows.length === 0) return;

    const newCourses: CourseCard[] = [];
    const newSubjectsSet = new Set<string>();
    const ts = Date.now();
    let seq = 0;

    selectedClasses.forEach((cls) => {
      enabledRows.forEach((row) => {
        const subjectClean = row.subject.trim().toLocaleUpperCase('tr-TR');
        const dup = existingCourses.some(
          (ec) =>
            ec.classes?.includes(cls) &&
            ec.subject.toLocaleLowerCase('tr-TR').trim() === subjectClean.toLocaleLowerCase('tr-TR')
        );
        if (dup && skipDuplicates) return;

        newSubjectsSet.add(subjectClean);
        const blocks = (row.split || defaultSplitForHours(row.hours))
          .split('+')
          .map((n) => parseInt(n.trim(), 10))
          .filter((n) => !Number.isNaN(n) && n > 0);
        const splitBlocks = blocks.length > 0 ? blocks : [row.hours];

        splitBlocks.forEach((blockLen, bIdx) => {
          seq += 1;
          newCourses.push({
            id: `meb-${ts}-${seq}-${bIdx}`,
            teachers: row.teacher ? [row.teacher] : teachers[0] ? [teachers[0]] : ['ATANMAMIŞ'],
            classes: [cls],
            rooms: [],
            subject: subjectClean,
            hours: blockLen,
            span: blockLen,
            format: row.split || defaultSplitForHours(row.hours),
          });
        });
      });
    });

    onApplyTemplates({
      newCourses,
      newSubjects: Array.from(newSubjectsSet),
      summaryText: `${selectedClasses.length} şube için ${newCourses.length} ders bloğu (MEB ${MEB_LEVEL_META[level].label} ${grade}. Sınıf) havuza eklendi.`,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[260] bg-[#141926]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-3xl max-h-[92dvh] bg-white dark:bg-[#161B26] rounded-t-3xl sm:rounded-2xl border border-[#E6E3DC] dark:border-[#283246] shadow-2xl flex flex-col overflow-hidden mobile-sheet-enter"
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#D5D0C5] dark:bg-[#37435C]" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#ECE9E2] dark:border-[#283246] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EDF0FA] dark:bg-[#1E2845] text-[#26356B] dark:text-[#8EA4F4] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#141926] dark:text-[#F1F4F9] truncate">
                MEB Hazır Müfredat Şablonu Sihirbazı
              </h2>
              <p className="text-[11px] text-[#717889] dark:text-[#8290A8] truncate">
                Adım {step}/3 · Resmi haftalık ders çizelgesini tek tıkla şubelere dağıtın
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg bg-[#F7F6F2] dark:bg-[#1D2433] hover:bg-[#ECE9E2] dark:hover:bg-[#232B3D] text-[#4B5263] dark:text-[#B4BED2] flex items-center justify-center cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#FCFBF9] dark:bg-[#121722] border-b border-[#ECE9E2] dark:border-[#283246] grid grid-cols-3 gap-2 shrink-0">
          {[
            { num: 1 as const, label: 'Kademe & Sınıf' },
            { num: 2 as const, label: 'Dersler & Saatler' },
            { num: 3 as const, label: 'Şubeler & Aktar' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                step === s.num
                  ? 'bg-[#26356B] text-white'
                  : step > s.num
                    ? 'bg-[#EDF6F0] dark:bg-[#0F2922] text-[#15694B] dark:text-[#34D399]'
                    : 'bg-[#F0EFEA] dark:bg-[#1D2433] text-[#717889] dark:text-[#8290A8]'
              }`}
            >
              <span className="font-mono text-[11px]">{step > s.num ? '✓' : s.num}</span>
              <span className="truncate">{s.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar scroll-contain p-4 sm:p-6 space-y-4">
          {step === 1 && (
            <>
              <div>
                <div className="text-xs font-bold text-[#4B5263] dark:text-[#B4BED2] mb-2">1. Okul Türü Seçin</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(Object.keys(MEB_LEVEL_META) as MebSchoolLevel[]).map((lvl) => {
                    const meta = MEB_LEVEL_META[lvl];
                    const active = level === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => selectTemplate(lvl, meta.grades[0])}
                        className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#EDF0FA] dark:bg-[#1E2845] border-[#26356B] dark:border-[#8EA4F4]'
                            : 'bg-white dark:bg-[#1B2231] border-[#E6E3DC] dark:border-[#283246] hover:border-[#C7D0EE]'
                        }`}
                      >
                        <div className="text-sm font-bold text-[#141926] dark:text-[#F1F4F9]">{meta.label}</div>
                        <div className="text-[11px] text-[#717889] dark:text-[#8290A8] mt-0.5">{meta.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[#4B5263] dark:text-[#B4BED2] mb-2">2. Sınıf Düzeyi Seçin</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MEB_LEVEL_META[level].grades.map((g) => {
                    const active = grade === g;
                    const tpl = MEB_CURRICULUM_TEMPLATES.find((t) => t.level === level && t.grade === g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => selectTemplate(level, g)}
                        className={`p-3 rounded-xl border text-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#26356B] text-white border-[#26356B]'
                            : 'bg-[#FCFBF9] dark:bg-[#1B2231] text-[#141926] dark:text-[#F1F4F9] border-[#E6E3DC] dark:border-[#283246] hover:border-[#C7D0EE]'
                        }`}
                      >
                        <div className="text-base font-extrabold">{g}. Sınıf</div>
                        <div className={`text-[11px] mt-0.5 tabular-nums ${active ? 'text-white/80' : 'text-[#717889] dark:text-[#8290A8]'}`}>
                          {tpl?.courses.length || 0} ders · {tpl?.totalRecommendedHours || 0} sa
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ECE9E2] dark:border-[#283246]">
                <div className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9]">
                  {MEB_LEVEL_META[level].label} — {grade}. Sınıf Haftalık Ders Çizelgesi
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#EDF0FA] dark:bg-[#1E2845] text-[#26356B] dark:text-[#8EA4F4] text-xs font-mono font-bold tabular-nums">
                  Toplam: {totalSelectedHours} saat ({enabledRows.length} ders)
                </span>
              </div>

              <div className="space-y-1.5">
                {rows.map((row, idx) => (
                  <div
                    key={`${row.subject}-${idx}`}
                    className={`p-2.5 rounded-xl border flex flex-wrap sm:flex-nowrap items-center gap-2 transition-colors ${
                      row.enabled
                        ? 'bg-[#FCFBF9] dark:bg-[#1B2231] border-[#E6E3DC] dark:border-[#283246]'
                        : 'bg-[#F7F6F2]/60 dark:bg-[#121722] border-transparent opacity-55'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={row.enabled}
                      onChange={(e) =>
                        setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, enabled: e.target.checked } : r)))
                      }
                      className="w-4 h-4 accent-[#26356B] shrink-0 cursor-pointer"
                    />
                    <div className="flex-1 min-w-[140px]">
                      <div className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9] flex items-center gap-1.5">
                        <span className="truncate">{row.subject}</span>
                        {row.category === 'secmeli' && (
                          <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[#FEF7EC] dark:bg-[#2B2110] text-[#B45309] dark:text-[#FBBF24] font-bold shrink-0">
                            Seçmeli
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={row.hours}
                        onChange={(e) => {
                          const h = Math.max(1, Math.min(12, Number(e.target.value) || 1));
                          setRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, hours: h, split: defaultSplitForHours(h) } : r))
                          );
                        }}
                        className="w-14 h-8 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-mono font-bold text-center text-[#141926] dark:text-[#F1F4F9]"
                        title="Haftalık Saat"
                      />
                      <input
                        type="text"
                        value={row.split}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, split: e.target.value } : r)))
                        }
                        className="w-20 h-8 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-mono text-center text-[#4B5263] dark:text-[#B4BED2]"
                        title="Blok Bölünmesi (Örn: 2+2+1)"
                      />
                      {teachers.length > 0 && (
                        <select
                          value={row.teacher}
                          onChange={(e) =>
                            setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, teacher: e.target.value } : r)))
                          }
                          className="h-8 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-[11px] text-[#141926] dark:text-[#F1F4F9] max-w-[130px]"
                          title="Varsayılan Öğretmen (İsteğe bağlı)"
                        >
                          <option value="">Öğretmen (Ops.)</option>
                          {teachers.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                        className="w-7 h-7 rounded-lg text-[#717889] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#2D1619] flex items-center justify-center cursor-pointer"
                        title="Satırı Kaldır"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add extra elective row */}
              <div className="p-3 rounded-xl bg-[#F7F6F2] dark:bg-[#121722] border border-dashed border-[#D5D0C5] dark:border-[#37435C] flex flex-wrap items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#717889] shrink-0" />
                <input
                  type="text"
                  value={newRowName}
                  onChange={(e) => setNewRowName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomRow();
                    }
                  }}
                  placeholder="Ek seçmeli / özel ders ekle (Örn: SEÇMELİ SPOR)..."
                  className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs text-[#141926] dark:text-[#F1F4F9]"
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={newRowHours}
                  onChange={(e) => setNewRowHours(Number(e.target.value) || 2)}
                  className="w-16 h-8 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-mono text-center text-[#141926] dark:text-[#F1F4F9]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomRow}
                  className="h-8 px-3 rounded-lg bg-[#26356B] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ekle
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9]">
                    Hedef Şubeleri Seçin ({selectedClasses.length} seçili)
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedClasses(classes)}
                      className="text-[#26356B] dark:text-[#8EA4F4] font-semibold hover:underline cursor-pointer"
                    >
                      Tümünü Seç
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedClasses([])}
                      className="text-[#717889] hover:underline cursor-pointer"
                    >
                      Temizle
                    </button>
                  </div>
                </div>

                {classes.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#FEF7EC] dark:bg-[#2B2110] border border-[#E7C697] dark:border-[#785322] text-xs text-[#92400E] dark:text-[#FDE68A]">
                    Henüz tanımlı sınıf bulunmuyor. Önce Sınıflar sekmesinden şubelerinizi oluşturun.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {classes.map((cls) => {
                      const picked = selectedClasses.includes(cls);
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() =>
                            setSelectedClasses((prev) =>
                              prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
                            )
                          }
                          className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            picked
                              ? 'bg-[#26356B] text-white border-[#26356B]'
                              : 'bg-[#FCFBF9] dark:bg-[#1B2231] text-[#353C4D] dark:text-[#D5DDEB] border-[#E6E3DC] dark:border-[#283246]'
                          }`}
                        >
                          {picked && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span className="truncate">{cls}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F7F6F2] dark:bg-[#121722] border border-[#E6E3DC] dark:border-[#283246] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="w-4 h-4 accent-[#26356B]"
                />
                <div className="text-xs text-[#353C4D] dark:text-[#D5DDEB]">
                  <strong className="font-bold">Mükerrer Koruma:</strong> Şubede aynı ders zaten havuzda varsa tekrar ekleme
                </div>
              </label>

              <div className="p-4 rounded-xl bg-[#EDF6F0] dark:bg-[#0F2922] border border-[#CAE4D4] dark:border-[#1E4F40] flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#15694B] dark:text-[#34D399] shrink-0 mt-0.5" />
                <div className="text-xs text-[#14432E] dark:text-[#A7F3D0] space-y-1">
                  <div className="font-bold">Aktarım Özeti</div>
                  <p>
                    <strong>{selectedClasses.length}</strong> şube × <strong>{enabledRows.length}</strong> ders üzerinden{' '}
                    <strong className="font-mono">{previewCounts.created}</strong> ders tanımı otomatik bloklara bölünerek ders havuzuna eklenecek.
                    {previewCounts.skipped > 0 && ` (${previewCounts.skipped} mevcut ders atlandı)`}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[#ECE9E2] dark:border-[#283246] bg-[#FCFBF9] dark:bg-[#121722] flex items-center justify-between gap-2 pb-safe shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl sm:rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-semibold text-[#353C4D] dark:text-[#D5DDEB] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Geri
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl sm:rounded-lg text-xs font-semibold text-[#717889] hover:text-[#141926] dark:hover:text-[#F1F4F9] cursor-pointer"
            >
              Vazgeç
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-xl sm:rounded-lg bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              Devam Et
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={selectedClasses.length === 0 || enabledRows.length === 0}
              onClick={handleApply}
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-xl sm:rounded-lg bg-[#15694B] hover:bg-[#10533B] disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ders Havuzuna Aktar</span>
              <Layers className="w-3.5 h-3.5 opacity-80" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
