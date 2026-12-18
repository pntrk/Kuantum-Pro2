import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  FileStack,
  Palette,
  Printer,
  RotateCcw,
  Stamp,
  Type,
  Users,
  BookOpen,
} from 'lucide-react';
import {
  PrintThemePreset,
  useAppPreferences,
} from '../hooks/useAppPreferences';

interface PrintStudioPanelProps {
  schoolInfo?: {
    principal?: string;
    vicePrincipal?: string;
  };
  teacherCount: number;
  classCount: number;
  onBulkPrintPackage: (scope: 'class' | 'teacher') => void;
  onClose?: () => void;
}

const PRINT_THEMES: Array<{
  id: PrintThemePreset;
  label: string;
  desc: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'corporate',
    label: 'Kurumsal Lacivert',
    desc: 'MEB resmi çıktı standardı',
    swatches: ['#1B2652', '#EDF0FA', '#475569'],
  },
  {
    id: 'bw',
    label: 'Siyah-Beyaz Ekonomik',
    desc: 'Toner dostu keskin çizgiler',
    swatches: ['#111827', '#F3F4F6', '#FFFFFF'],
  },
  {
    id: 'colorful',
    label: 'Renkli Branş',
    desc: 'Canlı ders renk vurguları',
    swatches: ['#26356B', '#DBEAFE', '#FEF3C7'],
  },
  {
    id: 'minimal',
    label: 'Minimal Gri',
    desc: 'İnce zarif taş tonları',
    swatches: ['#334155', '#F8FAFC', '#CBD5E1'],
  },
];

export const PrintStudioPanel: React.FC<PrintStudioPanelProps> = ({
  schoolInfo,
  teacherCount,
  classCount,
  onBulkPrintPackage,
}) => {
  const { printStudioPrefs, updatePrintStudioPrefs, resetPrintStudioPrefs } =
    useAppPreferences();

  return (
    <div className="px-3 py-3 md:px-5 bg-[#FAF9F6] dark:bg-[#101521] border-t border-[#E6E3DC] dark:border-[#242C3F] text-[#141926] dark:text-[#E8EDF7]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#EDF0FA] dark:bg-[#1E2A45] text-[#26356B] dark:text-[#9DB2F2] flex items-center justify-center shrink-0">
            <Palette className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-extrabold tracking-tight">
              Çarşaf Liste &amp; PDF Çıktı Tasarım Stüdyosu
            </h3>
            <p className="text-[11px] text-[#717889] dark:text-[#8E9AB2]">
              Değişiklikler canlı önizlemeye ve yazdır/PDF çıktılarına anında yansır.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={classCount === 0}
            onClick={() => onBulkPrintPackage('class')}
            className="h-8 px-2.5 rounded-lg bg-[#26356B] hover:bg-[#1B2652] disabled:opacity-45 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Tüm sınıfların haftalık ders programlarını tek seferde sayfa sonlu PDF/Yazdır paketi olarak aç"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Tüm Sınıflar Paketi ({classCount})</span>
          </button>
          <button
            type="button"
            disabled={teacherCount === 0}
            onClick={() => onBulkPrintPackage('teacher')}
            className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#182032] hover:bg-[#EDF0FA] dark:hover:bg-[#1E2A45] disabled:opacity-45 text-[#26356B] dark:text-[#B9CAFA] border border-[#D5D0C5] dark:border-[#2C364D] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Tüm öğretmenlerin haftalık ders programlarını tek seferde sayfa sonlu PDF/Yazdır paketi olarak aç"
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Tüm Öğretmenler Paketi ({teacherCount})</span>
          </button>
          <button
            type="button"
            onClick={resetPrintStudioPrefs}
            className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#182032] hover:bg-[#F3F2EE] dark:hover:bg-[#222B40] text-[#5A6275] dark:text-[#9AA5BE] border border-[#E6E3DC] dark:border-[#242C3F] text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
            title="Tasarım ayarlarını varsayılana sıfırla"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Sıfırla</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Column 1: Print Theme Selector */}
        <div className="p-3 rounded-xl bg-white dark:bg-[#141926] border border-[#E6E3DC] dark:border-[#242C3F] space-y-2">
          <div className="text-[11px] font-bold text-[#5A6275] dark:text-[#9AA5BE] flex items-center gap-1.5">
            <FileStack className="w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2]" />
            <span>Baskı Teması</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {PRINT_THEMES.map((t) => {
              const active = printStudioPrefs.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updatePrintStudioPrefs({ theme: t.id })}
                  className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EDF0FA] dark:bg-[#1E2A45] border-[#26356B] dark:border-[#5E7CE2]'
                      : 'bg-[#FAF9F6] dark:bg-[#101521] border-[#E6E3DC] dark:border-[#242C3F] hover:border-[#CFCAC0] dark:hover:border-[#37435C]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[11px] font-bold truncate">
                      {t.label}
                    </span>
                    <span className="flex items-center gap-0.5 shrink-0">
                      {t.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="w-2.5 h-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#717889] dark:text-[#8E9AB2] leading-tight truncate">
                    {t.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 2: Typography, Padding, Logo & Visibility */}
        <div className="p-3 rounded-xl bg-white dark:bg-[#141926] border border-[#E6E3DC] dark:border-[#242C3F] space-y-2.5">
          <div className="text-[11px] font-bold text-[#5A6275] dark:text-[#9AA5BE] flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2]" />
            <span>Tipografi, Dolgu ve Görünürlük</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="text-[10px] font-semibold text-[#717889] dark:text-[#8E9AB2] mb-1">
                Yazı Boyutu
              </div>
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-lg bg-[#F3F2EE] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F]">
                {(
                  [
                    { id: 'sm', label: 'Küçük' },
                    { id: 'md', label: 'Orta' },
                    { id: 'lg', label: 'Büyük' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePrintStudioPrefs({ fontScale: opt.id })}
                    className={`py-1 rounded-md text-[10.5px] font-semibold cursor-pointer transition-colors ${
                      printStudioPrefs.fontScale === opt.id
                        ? 'bg-white dark:bg-[#1E2A45] text-[#26356B] dark:text-[#DCE5FA] shadow-2xs'
                        : 'text-[#5A6275] dark:text-[#8E9AB2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-semibold text-[#717889] dark:text-[#8E9AB2] mb-1">
                Hücre Dolgusu
              </div>
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-lg bg-[#F3F2EE] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F]">
                {(
                  [
                    { id: 'tight', label: 'Sıkı' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'spacious', label: 'Ferah' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePrintStudioPrefs({ cellPadding: opt.id })}
                    className={`py-1 rounded-md text-[10.5px] font-semibold cursor-pointer transition-colors ${
                      printStudioPrefs.cellPadding === opt.id
                        ? 'bg-white dark:bg-[#1E2A45] text-[#26356B] dark:text-[#DCE5FA] shadow-2xs'
                        : 'text-[#5A6275] dark:text-[#8E9AB2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={printStudioPrefs.zebraStriping}
                onChange={(e) =>
                  updatePrintStudioPrefs({ zebraStriping: e.target.checked })
                }
                className="w-3.5 h-3.5 rounded accent-[#26356B]"
              />
              <span>Zebra Satır</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={printStudioPrefs.showBellTimes}
                onChange={(e) =>
                  updatePrintStudioPrefs({ showBellTimes: e.target.checked })
                }
                className="w-3.5 h-3.5 rounded accent-[#26356B]"
              />
              <span>Zil Saatleri</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={printStudioPrefs.showRoom}
                onChange={(e) =>
                  updatePrintStudioPrefs({ showRoom: e.target.checked })
                }
                className="w-3.5 h-3.5 rounded accent-[#26356B]"
              />
              <span>Derslikler</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={printStudioPrefs.showLogo}
                onChange={(e) =>
                  updatePrintStudioPrefs({ showLogo: e.target.checked })
                }
                className="w-3.5 h-3.5 rounded accent-[#26356B]"
              />
              <span>Okul Logosu</span>
            </label>
          </div>

          {printStudioPrefs.showLogo && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#ECE9E2] dark:border-[#242C3F]">
              <span className="text-[10.5px] font-semibold text-[#717889] dark:text-[#8E9AB2]">
                Logo Konumu
              </span>
              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F3F2EE] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F]">
                {(
                  [
                    { id: 'left', icon: AlignLeft, label: 'Sol' },
                    { id: 'center', icon: AlignCenter, label: 'Orta' },
                    { id: 'right', icon: AlignRight, label: 'Sağ' },
                  ] as const
                ).map((pos) => {
                  const Icon = pos.icon;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() =>
                        updatePrintStudioPrefs({ logoPosition: pos.id })
                      }
                      className={`px-2 py-1 rounded-md text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                        printStudioPrefs.logoPosition === pos.id
                          ? 'bg-white dark:bg-[#1E2A45] text-[#26356B] dark:text-[#DCE5FA] shadow-2xs'
                          : 'text-[#5A6275] dark:text-[#8E9AB2]'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{pos.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Column 3: Official Header Subtitle & Signature Block */}
        <div className="p-3 rounded-xl bg-white dark:bg-[#141926] border border-[#E6E3DC] dark:border-[#242C3F] space-y-2">
          <div className="text-[11px] font-bold text-[#5A6275] dark:text-[#9AA5BE] flex items-center gap-1.5">
            <Stamp className="w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2]" />
            <span>Alt Başlık &amp; Resmi İmza Bloğu</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={printStudioPrefs.customSubtitle}
              onChange={(e) =>
                updatePrintStudioPrefs({ customSubtitle: e.target.value })
              }
              placeholder="Özel alt başlık (örn. 2. Dönem)"
              className="h-7 px-2 rounded-lg text-[11px] bg-[#FAF9F6] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F] focus:outline-none focus:border-[#26356B]"
            />
            <input
              type="text"
              value={printStudioPrefs.approvalNote}
              onChange={(e) =>
                updatePrintStudioPrefs({ approvalNote: e.target.value })
              }
              placeholder="Onay notu (örn. Uygundur.)"
              className="h-7 px-2 rounded-lg text-[11px] bg-[#FAF9F6] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F] focus:outline-none focus:border-[#26356B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={printStudioPrefs.leftSignerTitle}
              onChange={(e) =>
                updatePrintStudioPrefs({ leftSignerTitle: e.target.value })
              }
              placeholder="Sol ünvan"
              className="h-7 px-2 rounded-lg text-[11px] font-semibold bg-[#FAF9F6] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F] focus:outline-none focus:border-[#26356B]"
            />
            <input
              type="text"
              value={printStudioPrefs.rightSignerTitle}
              onChange={(e) =>
                updatePrintStudioPrefs({ rightSignerTitle: e.target.value })
              }
              placeholder="Sağ ünvan"
              className="h-7 px-2 rounded-lg text-[11px] font-semibold bg-[#FAF9F6] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F] focus:outline-none focus:border-[#26356B]"
            />
            <input
              type="text"
              value={printStudioPrefs.leftSignerName}
              onChange={(e) =>
                updatePrintStudioPrefs({ leftSignerName: e.target.value })
              }
              placeholder={schoolInfo?.vicePrincipal || 'Müdür Yrd. Adı'}
              className="h-7 px-2 rounded-lg text-[11px] bg-[#FAF9F6] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F] focus:outline-none focus:border-[#26356B]"
            />
            <input
              type="text"
              value={printStudioPrefs.rightSignerName}
              onChange={(e) =>
                updatePrintStudioPrefs({ rightSignerName: e.target.value })
              }
              placeholder={schoolInfo?.principal || 'Okul Müdürü Adı'}
              className="h-7 px-2 rounded-lg text-[11px] bg-[#FAF9F6] dark:bg-[#0D111A] border border-[#E6E3DC] dark:border-[#242C3F] focus:outline-none focus:border-[#26356B]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
