import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  buildWorkspaceFromValidatedExcel,
  downloadBilsaEokulTemplateExcel,
  ExcelColumnMapping,
  ExcelPreviewSheet,
  exportAscTimetablesXml,
  exportEokulBilsaExcelWorkbook,
  parseAscTimetablesXml,
  ParsedExternalWorkspace,
  parseExcelWorkbookForPreview,
  validateMappedExcelRows,
} from '../utils/externalFormatUtils';
import { CourseCard, SchedulesMap, SchoolSettings } from '../types/workerMessages';

interface DataImportHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolName: string;
  teachers: string[];
  classes: string[];
  subjects: string[];
  rooms: string[];
  shortNames: Record<string, string>;
  schedules: SchedulesMap;
  unplacedCourses: CourseCard[];
  schoolSettings: SchoolSettings;
  onApplyImportedWorkspace: (data: ParsedExternalWorkspace, mode: 'replace' | 'merge') => void;
  showToast: (msg: string, type?: string) => void;
}

export const DataImportHubModal: React.FC<DataImportHubModalProps> = ({
  isOpen,
  onClose,
  schoolName,
  teachers,
  classes,
  subjects,
  rooms,
  shortNames,
  schedules,
  unplacedCourses,
  schoolSettings,
  onApplyImportedWorkspace,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'excel' | 'asc' | 'export'>('excel');
  const [excelPreview, setExcelPreview] = useState<ExcelPreviewSheet | null>(null);
  const [mapping, setMapping] = useState<ExcelColumnMapping | null>(null);
  const [ascResult, setAscResult] = useState<ParsedExternalWorkspace | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [fileName, setFileName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const excelInputRef = useRef<HTMLInputElement>(null);
  const ascInputRef = useRef<HTMLInputElement>(null);

  const validatedExcelRows = useMemo(() => {
    if (!excelPreview || !mapping) return [];
    return validateMappedExcelRows(excelPreview.rows, mapping);
  }, [excelPreview, mapping]);

  if (!isOpen) return null;

  const validExcelCount = validatedExcelRows.filter((r) => !r.error).length;
  const invalidExcelCount = validatedExcelRows.filter((r) => Boolean(r.error)).length;

  const handleExcelFile = async (file: File) => {
    setErrorMsg('');
    setFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const preview = parseExcelWorkbookForPreview(buf);
      if (preview.headers.length === 0) {
        setErrorMsg('Excel dosyasında okunabilir başlık satırı bulunamadı.');
        return;
      }
      setExcelPreview(preview);
      setMapping(preview.suggestedMapping);
    } catch {
      setErrorMsg('Excel dosyası okunamadı. Lütfen geçerli bir .xlsx veya .xls dosyası seçin.');
    }
  };

  const handleAscFile = async (file: File) => {
    setErrorMsg('');
    setFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parseAscTimetablesXml(text);
      if (parsed.warnings.length > 0 && parsed.teachers.length === 0) {
        setErrorMsg(parsed.warnings[0]);
        return;
      }
      setAscResult(parsed);
    } catch {
      setErrorMsg('aSc XML dosyası ayrıştırılamadı.');
    }
  };

  const handleDownloadAscXml = () => {
    const xml = exportAscTimetablesXml({
      teachers,
      classes,
      subjects,
      rooms,
      shortNames,
      schedules,
      unplacedCourses,
      schoolSettings,
    });
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(schoolName || 'Okul').replace(/\s+/g, '_')}_aSc_Timetables.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('aSc Timetables XML dosyası indirildi.', 'success');
  };

  return (
    <div
      className="fixed inset-0 z-[255] flex items-end sm:items-center justify-center bg-[#141926]/55 backdrop-blur-xs p-0 sm:p-5"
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
            <div className="w-9 h-9 rounded-xl bg-[#EDF6F0] border border-[#CFE7D8] flex items-center justify-center text-[#15694B] shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#141926] truncate">
                e-Okul, Bilsa, aSc ve Excel Aktarım
              </h2>
              <p className="text-xs text-[#717889] hidden sm:block truncate">
                Sütun eşleştirme ve doğrulama ön izlemesiyle hatasız içe/dışa aktarım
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
            { id: 'excel' as const, label: 'Bilsa / e-Okul Excel', icon: FileSpreadsheet },
            { id: 'asc' as const, label: 'aSc XML İçe Aktar', icon: FileCode2 },
            { id: 'export' as const, label: 'Dışa Aktarım', icon: Download },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setErrorMsg('');
                }}
                className={`min-h-[40px] sm:min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 shrink-0 whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === t.id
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

        <div className="p-4 sm:p-6 pb-safe-lg sm:pb-6 overflow-y-auto scroll-contain custom-scrollbar flex-1 space-y-4 sm:space-y-5">
          {errorMsg && (
            <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          {activeTab === 'excel' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">
                    Excel Ders Yükü veya Hazır Program Tablosu Yükle (.xlsx / .xls)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    Bilsa veya e-Okul Excel listenizi yükleyin; sütunlar otomatik eşleştirilir ve hatalı satırlar aktarım öncesi işaretlenir.
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadBilsaEokulTemplateExcel()}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    Örnek Şablon İndir
                  </button>
                  <button
                    type="button"
                    onClick={() => excelInputRef.current?.click()}
                    className="btn-tactile min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    Excel Dosyası Seç
                  </button>
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleExcelFile(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              {excelPreview && mapping && (
                <>
                  {/* Column Mapping Controls */}
                  <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        Sütun Eşleştirme ({fileName} — {excelPreview.sheetName})
                      </span>
                      <span className="text-xs font-semibold tabular-nums">
                        <span className="text-emerald-700">{validExcelCount} geçerli</span>
                        {invalidExcelCount > 0 && (
                          <span className="text-rose-700 ml-2">{invalidExcelCount} hatalı</span>
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(
                        [
                          ['teacherCol', 'Öğretmen *'],
                          ['classCol', 'Sınıf / Şube *'],
                          ['subjectCol', 'Ders Adı *'],
                          ['hoursCol', 'Haftalık Saat'],
                          ['blocksCol', 'Blok (Örn: 2+2+1)'],
                          ['roomCol', 'Derslik'],
                          ['dayCol', 'Gün (Varsa)'],
                          ['periodCol', 'Ders Saati (Varsa)'],
                        ] as [keyof ExcelColumnMapping, string][]
                      ).map(([field, label]) => (
                        <div key={field}>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            {label}
                          </label>
                          <select
                            value={mapping[field]}
                            onChange={(e) =>
                              setMapping({ ...mapping, [field]: Number(e.target.value) })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          >
                            <option value={-1}>— Eşleştirme Yok —</option>
                            {excelPreview.headers.map((h, i) => (
                              <option key={i} value={i}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Preview Table */}
                  <div className="rounded-2xl border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto max-h-64 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-[11px] text-slate-600">
                          <tr>
                            <th className="py-2 px-3">Satır</th>
                            <th className="py-2 px-3">Öğretmen</th>
                            <th className="py-2 px-3">Sınıf</th>
                            <th className="py-2 px-3">Ders</th>
                            <th className="py-2 px-3">Saat / Blok</th>
                            <th className="py-2 px-3">Durum</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 tabular-nums">
                          {validatedExcelRows.slice(0, 60).map((r) => (
                            <tr
                              key={r.rowIndex}
                              className={r.error ? 'bg-rose-50/70' : 'bg-white'}
                            >
                              <td className="py-1.5 px-3 text-slate-500">#{r.rowIndex}</td>
                              <td className="py-1.5 px-3 font-semibold text-slate-900">{r.teacher || '—'}</td>
                              <td className="py-1.5 px-3">{r.cls || '—'}</td>
                              <td className="py-1.5 px-3">{r.subject || '—'}</td>
                              <td className="py-1.5 px-3">
                                {r.hours}s ({r.blocks.join('+')})
                              </td>
                              <td className="py-1.5 px-3">
                                {r.error ? (
                                  <span className="text-rose-700 font-bold">{r.error}</span>
                                ) : (
                                  <span className="text-emerald-700 font-bold">Hazır</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Apply Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={importMode === 'replace'}
                          onChange={() => setImportMode('replace')}
                        />
                        Mevcut verinin yerine yükle
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={importMode === 'merge'}
                          onChange={() => setImportMode('merge')}
                        />
                        Mevcut havuza ekle
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={validExcelCount === 0}
                      onClick={() => {
                        const built = buildWorkspaceFromValidatedExcel(validatedExcelRows);
                        onApplyImportedWorkspace(built, importMode);
                        showToast(`${validExcelCount} ders satırı başarıyla içe aktarıldı.`, 'success');
                        onClose();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
                    >
                      {validExcelCount} Geçerli Satırı Aktar
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'asc' && (
            <div className="space-y-4">
              <div className="p-6 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-center space-y-3">
                <FileCode2 className="w-10 h-10 text-indigo-600 mx-auto" />
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    aSc Timetables XML Dosyası Yükle
                  </div>
                  <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
                    aSc Timetables programından &ldquo;Dosya → Dışa Aktar → aSc Timetables XML&rdquo; ile aldığınız dosyayı seçin. Öğretmenler, şubeler, dersler, derslikler ve yerleşik kartlar otomatik dönüştürülür.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => ascInputRef.current?.click()}
                  className="btn-tactile px-5 py-2.5 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  aSc XML Dosyası Seç
                </button>
                <input
                  ref={ascInputRef}
                  type="file"
                  accept=".xml"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAscFile(f);
                    e.target.value = '';
                  }}
                />
              </div>

              {ascResult && (
                <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-4">
                  <div className="flex items-center gap-2 text-emerald-800 text-sm font-bold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    {fileName} başarıyla çözümlendi
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs tabular-nums">
                    {[
                      ['Öğretmen', ascResult.stats.teachersCount],
                      ['Sınıf / Şube', ascResult.stats.classesCount],
                      ['Ders', ascResult.stats.subjectsCount],
                      ['Yerleşik Blok', ascResult.stats.placedBlocks],
                      ['Havuz Bloğu', ascResult.stats.unplacedBlocks],
                    ].map(([lbl, val]) => (
                      <div key={String(lbl)} className="p-3 rounded-xl bg-white border border-emerald-200">
                        <div className="text-[10px] text-slate-500">{lbl}</div>
                        <div className="text-lg font-black text-slate-900">{val}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyImportedWorkspace(ascResult, 'replace');
                        showToast('aSc Timetables programı çalışma alanına aktarıldı.', 'success');
                        onClose();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      aSc Programını Çalışma Alanına Uygula
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'export' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl border border-slate-200 bg-white flex flex-col justify-between gap-4">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    e-Okul & Bilsa Uyumlu Excel Dışa Aktar (.xlsx)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Tüm öğretmen–sınıf–ders saat yükü tablosunu ve günlük öğretmen ders saati özetini iki ayrı resmi çalışma sayfasında indirir.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await exportEokulBilsaExcelWorkbook({
                      schoolName,
                      teachers,
                      classes,
                      schedules,
                      unplacedCourses,
                      schoolSettings,
                    });
                    showToast('e-Okul / Bilsa Excel dosyası indirildi.', 'success');
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  e-Okul / Bilsa Excel İndir
                </button>
              </div>

              <div className="p-5 rounded-2xl border border-slate-200 bg-white flex flex-col justify-between gap-4">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center mb-3">
                    <FileCode2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    aSc Timetables XML Dışa Aktar (.xml)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Mevcut ders programını standart aSc Timetables XML şemasında dışa aktararak diğer okul yazılımlarıyla tam uyumluluk sağlar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadAscXml}
                  className="btn-tactile w-full py-2.5 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Download className="w-4 h-4" />
                  aSc Timetables XML İndir
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
