import React, { useEffect, useRef } from 'react';
import {
  ArrowRightLeft,
  Edit3,
  Eye,
  Lock,
  Plus,
  Sparkles,
  Undo2,
  Unlock,
  X,
} from 'lucide-react';
import { CourseCard } from '../types/workerMessages';
import { SmartSlotCandidate } from '../utils/smartSlotFinder';

export interface MatrixContextMenuState {
  x: number;
  y: number;
  rowEntity: string;
  dayIndex: number;
  dayName: string;
  periodIndex: number;
  isOccupied: boolean;
  isLocked: boolean;
  blockSize: number;
  subject?: string;
  secondaryLabel?: string;
  rawCell?: string;
  smartSlots: SmartSlotCandidate[];
  compatiblePoolCards: CourseCard[];
}

interface MatrixContextMenuProps {
  menu: MatrixContextMenuState | null;
  onClose: () => void;
  onMoveToSmartSlot: (slot: SmartSlotCandidate) => void;
  onHighlightSmartSlots: (slots: SmartSlotCandidate[]) => void;
  onStartSwapSimulation: () => void;
  onToggleLock: () => void;
  onReturnToPool: () => void;
  onInspectEntity: () => void;
  onEditCourse: () => void;
  onPlacePoolCard: (card: CourseCard) => void;
  onOpenNewCourseModal: () => void;
}

export const MatrixContextMenu: React.FC<MatrixContextMenuProps> = ({
  menu,
  onClose,
  onMoveToSmartSlot,
  onHighlightSmartSlots,
  onStartSwapSimulation,
  onToggleLock,
  onReturnToPool,
  onInspectEntity,
  onEditCourse,
  onPlacePoolCard,
  onOpenNewCourseModal,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu, onClose]);

  if (!menu) return null;

  const clampedLeft =
    typeof window !== 'undefined' ? Math.min(menu.x, window.innerWidth - 292) : menu.x;
  const clampedTop =
    typeof window !== 'undefined' ? Math.min(menu.y, window.innerHeight - 360) : menu.y;

  return (
    <div
      className="fixed inset-0 z-[270]"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={menuRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          left: `${Math.max(12, clampedLeft)}px`,
          top: `${Math.max(12, clampedTop)}px`,
        }}
        className="fixed w-[276px] max-w-[calc(100vw-24px)] rounded-2xl bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] shadow-2xl overflow-hidden text-[#141926] dark:text-[#F1F4F9]"
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 bg-[#FCFBF9] dark:bg-[#1B2231] border-b border-[#ECE9E2] dark:border-[#283246] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold truncate">
              {menu.isOccupied ? menu.subject || 'Ders Bloğu' : 'Boş Ders Slotu'}
            </div>
            <div className="text-[10.5px] text-[#717889] dark:text-[#8290A8] truncate tabular-nums">
              {menu.rowEntity} · {menu.dayName} {menu.periodIndex + 1}. Ders
              {menu.isOccupied && menu.blockSize > 1 ? ` (${menu.blockSize} sa)` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-6 h-6 rounded-lg text-[#717889] hover:bg-[#ECE9E2] dark:hover:bg-[#232B3D] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {menu.isOccupied ? (
          <div className="p-1.5 space-y-1">
            {/* Smart Empty Slot Recommendations */}
            <div className="px-2 pt-1 pb-1.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#15694B] dark:text-[#34D399] flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> En İyi Boş Slotlar
                </span>
                {menu.smartSlots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onHighlightSmartSlots(menu.smartSlots);
                      onClose();
                    }}
                    className="text-[10px] font-semibold text-[#26356B] dark:text-[#8EA4F4] hover:underline cursor-pointer"
                  >
                    Tabloda Vurgula
                  </button>
                )}
              </div>

              {menu.smartSlots.length === 0 ? (
                <div className="text-[11px] text-[#717889] dark:text-[#8290A8] py-1">
                  Boşta uygun alternatif slot yok — takas deneyin.
                </div>
              ) : (
                <div className="space-y-1">
                  {menu.smartSlots.slice(0, 3).map((slot, idx) => (
                    <button
                      key={`${slot.dayIndex}-${slot.periodIndex}`}
                      type="button"
                      onClick={() => {
                        onMoveToSmartSlot(slot);
                        onClose();
                      }}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#EDF6F0] dark:bg-[#0F2922] hover:bg-[#DFF0E5] dark:hover:bg-[#14372D] border border-[#CAE4D4] dark:border-[#1E4F40] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-bold text-[#14432E] dark:text-[#A7F3D0] truncate tabular-nums">
                          {idx === 0 ? '★ ' : ''}
                          {slot.dayName} · {slot.periodIndex + 1}. Ders
                        </div>
                        <div className="text-[10px] text-[#2B5E46] dark:text-[#6EE7B7]/85 truncate">
                          {slot.tags.join(' · ')}
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-[#15694B] dark:text-[#34D399] shrink-0">
                        Taşı →
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-[#F0EFEA] dark:border-[#283246] pt-1 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onStartSwapSimulation();
                  onClose();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold text-left hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] flex items-center gap-2 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-[#26356B] dark:text-[#8EA4F4]" />
                <span>Takas / Yer Değiştir</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleLock();
                  onClose();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold text-left hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] flex items-center gap-2 cursor-pointer"
              >
                {menu.isLocked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24]" />
                    <span>Blok Kilidini Aç</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24]" />
                    <span>Bu Saate Kilitle (Dağıtımda Korunur)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onInspectEntity();
                  onClose();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold text-left hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] flex items-center gap-2 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#4B5263] dark:text-[#B4BED2]" />
                <span>Haftalık Programını Gör</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onEditCourse();
                  onClose();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold text-left hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] flex items-center gap-2 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#4B5263] dark:text-[#B4BED2]" />
                <span>Ders Kartı Düzenle</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onReturnToPool();
                  onClose();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold text-left text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2D1619] flex items-center gap-2 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Havuza Geri Al</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-2 space-y-2">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#15694B] dark:text-[#34D399] px-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Bu Saate Uygun Havuz Dersleri
            </div>
            {menu.compatiblePoolCards.length === 0 ? (
              <div className="px-2 py-2 text-[11px] text-[#717889] dark:text-[#8290A8]">
                Bu satır ve saat için havuzda bekleyen uyumlu ders yok.
              </div>
            ) : (
              <div className="space-y-1 max-h-48 overflow-y-auto custom-scrollbar">
                {menu.compatiblePoolCards.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      onPlacePoolCard(card);
                      onClose();
                    }}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#EDF0FA] dark:bg-[#1E2845] hover:bg-[#DFE4F7] dark:hover:bg-[#27345A] text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1D2A59] dark:text-[#DCE5FF] truncate">
                        {card.subject}
                      </div>
                      <div className="text-[10.5px] text-[#4B5263] dark:text-[#A9B4C9] truncate">
                        {card.targetClass} · {card.teacher} ({card.hours} sa)
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-[#26356B] dark:text-[#8EA4F4] shrink-0">
                      Yerleştir
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="border-t border-[#F0EFEA] dark:border-[#283246] pt-1.5">
              <button
                type="button"
                onClick={() => {
                  onOpenNewCourseModal();
                  onClose();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold text-left hover:bg-[#F7F6F2] dark:hover:bg-[#1D2433] flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#26356B] dark:text-[#8EA4F4]" />
                <span>Yeni Ders Kartı Ekle</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
