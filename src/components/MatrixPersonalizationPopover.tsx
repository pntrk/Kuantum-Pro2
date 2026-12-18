import React, { useState } from 'react';
import { Palette, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  MatrixDensity,
  MatrixFontSize,
  SubjectColorPreset,
  useAppPreferences,
} from '../hooks/useAppPreferences';
import { SUBJECT_COLOR_SWATCHES, resolveDefaultPaletteIndex } from '../utils/subjectColors';

interface MatrixPersonalizationPopoverProps {
  subjects: string[];
}

export const MatrixPersonalizationPopover: React.FC<MatrixPersonalizationPopoverProps> = ({
  subjects,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const { matrixPrefs, updateMatrixPrefs, setSubjectCustomColor, resetMatrixPrefs } =
    useAppPreferences();

  const activeSubject = selectedSubject || subjects[0] || '';
  const normSubj = activeSubject.toLocaleLowerCase('tr-TR').trim();
  const activeColorIdx =
    normSubj && typeof matrixPrefs.customSubjectColors[normSubj] === 'number'
      ? matrixPrefs.customSubjectColors[normSubj]
      : resolveDefaultPaletteIndex(activeSubject);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className={`h-8 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
          isOpen
            ? 'bg-[#26356B] text-white border-[#26356B]'
            : 'bg-white dark:bg-[#1D2433] hover:bg-[#F7F6F2] dark:hover:bg-[#232B3D] border-[#E6E3DC] dark:border-[#283246] text-[#353C4D] dark:text-[#D5DDEB]'
        }`}
        title="Tablo Görünümü, Yazı Boyutu ve Branş Renk Stüdyosu"
      >
        <Palette className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden xl:inline">Görünüm &amp; Renk</span>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-[210]" onClick={() => setIsOpen(false)} />
          <div className="fixed sm:absolute inset-x-3 bottom-3 sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 rounded-2xl bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] shadow-2xl z-[220] overflow-hidden text-[#141926] dark:text-[#F1F4F9]">
            <div className="px-4 py-3 border-b border-[#ECE9E2] dark:border-[#283246] bg-[#FCFBF9] dark:bg-[#1B2231] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#26356B] dark:text-[#8EA4F4]" />
                <span className="text-xs font-extrabold">Tablo Görünümü &amp; Renk Stüdyosu</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={resetMatrixPrefs}
                  className="p-1.5 rounded-lg text-[#717889] hover:text-[#141926] dark:hover:text-[#F1F4F9] hover:bg-[#ECE9E2] dark:hover:bg-[#232B3D] cursor-pointer"
                  title="Varsayılanlara Sıfırla"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg text-[#717889] hover:text-[#141926] dark:hover:text-[#F1F4F9] hover:bg-[#ECE9E2] dark:hover:bg-[#232B3D] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4 max-h-[70dvh] overflow-y-auto custom-scrollbar">
              {/* Density */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#4B5263] dark:text-[#B4BED2]">Tablo Yoğunluğu</div>
                <div className="grid grid-cols-3 gap-1 bg-[#F0EFEA] dark:bg-[#1D2433] p-1 rounded-xl">
                  {(
                    [
                      { id: 'compact' as MatrixDensity, label: 'Sıkı' },
                      { id: 'standard' as MatrixDensity, label: 'Standart' },
                      { id: 'comfortable' as MatrixDensity, label: 'Ferah' },
                    ]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateMatrixPrefs({ density: opt.id })}
                      className={`h-7 rounded-lg text-[11.5px] font-bold cursor-pointer transition-colors ${
                        matrixPrefs.density === opt.id
                          ? 'bg-white dark:bg-[#161B26] text-[#26356B] dark:text-[#8EA4F4] shadow-2xs'
                          : 'text-[#5A6275] dark:text-[#8290A8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Size */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#4B5263] dark:text-[#B4BED2]">Yazı Boyutu</div>
                <div className="grid grid-cols-3 gap-1 bg-[#F0EFEA] dark:bg-[#1D2433] p-1 rounded-xl">
                  {(
                    [
                      { id: 'sm' as MatrixFontSize, label: 'Küçük' },
                      { id: 'md' as MatrixFontSize, label: 'Orta' },
                      { id: 'lg' as MatrixFontSize, label: 'Büyük' },
                    ]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateMatrixPrefs({ fontSize: opt.id })}
                      className={`h-7 rounded-lg text-[11.5px] font-bold cursor-pointer transition-colors ${
                        matrixPrefs.fontSize === opt.id
                          ? 'bg-white dark:bg-[#161B26] text-[#26356B] dark:text-[#8EA4F4] shadow-2xs'
                          : 'text-[#5A6275] dark:text-[#8290A8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Preset */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#4B5263] dark:text-[#B4BED2]">Ders Renk Teması</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'pastel' as SubjectColorPreset, label: 'Harmonik Pastel' },
                      { id: 'corporate' as SubjectColorPreset, label: 'Kurumsal Lacivert' },
                      { id: 'contrast' as SubjectColorPreset, label: 'Yüksek Kontrast' },
                      { id: 'monochrome' as SubjectColorPreset, label: 'Monokrom Sade' },
                    ]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateMatrixPrefs({ colorPreset: opt.id })}
                      className={`h-8 px-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                        matrixPrefs.colorPreset === opt.id
                          ? 'bg-[#EDF0FA] dark:bg-[#1E2845] border-[#26356B] dark:border-[#8EA4F4] text-[#1D2A59] dark:text-[#DCE5FF]'
                          : 'bg-[#FCFBF9] dark:bg-[#1B2231] border-[#E6E3DC] dark:border-[#283246] text-[#4B5263] dark:text-[#B4BED2]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Per-Subject Custom Color Studio */}
              {subjects.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#ECE9E2] dark:border-[#283246]">
                  <div className="text-[11px] font-bold text-[#4B5263] dark:text-[#B4BED2]">
                    Branş Özel Rengi Ata
                  </div>
                  <select
                    value={activeSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] text-xs font-semibold text-[#141926] dark:text-[#F1F4F9]"
                  >
                    {subjects.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-6 gap-1.5">
                    {SUBJECT_COLOR_SWATCHES.map((sw) => {
                      const picked = activeColorIdx === sw.index;
                      return (
                        <button
                          key={sw.index}
                          type="button"
                          onClick={() => setSubjectCustomColor(activeSubject, sw.index)}
                          title={sw.label}
                          className={`h-7 rounded-lg border-2 flex items-center justify-center cursor-pointer transition-transform ${
                            picked ? 'border-[#141926] dark:border-white scale-105' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: sw.swatchHex }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Content Toggles */}
              <div className="space-y-2 pt-2 border-t border-[#ECE9E2] dark:border-[#283246]">
                <div className="text-[11px] font-bold text-[#4B5263] dark:text-[#B4BED2]">Hücre Gösterimi</div>
                {[
                  { key: 'showShortNames' as const, label: 'Kısa ders kodlarını kullan' },
                  { key: 'showRoom' as const, label: 'Derslik / mekan bilgisini göster' },
                  { key: 'showBellTimes' as const, label: 'Sütun başlığında zil saatini göster' },
                ].map((item) => (
                  <label key={item.key} className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                    <span className="text-[#353C4D] dark:text-[#D5DDEB]">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={matrixPrefs[item.key]}
                      onChange={(e) => updateMatrixPrefs({ [item.key]: e.target.checked })}
                      className="w-4 h-4 accent-[#26356B]"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
