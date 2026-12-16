import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeftRight,
  Lock,
  Unlock,
  Trash2,
  Info,
  X,
  MapPin,
  User,
  Layers,
} from 'lucide-react';
import { getSubjectColorSpec } from '../utils/subjectColors';

export interface MobileQuickActionTarget {
  entityType: 'teacher' | 'class' | 'room';
  entityName: string;
  dayIdx: number;
  dayName: string;
  periodIdx: number;
  periodNumber: number;
  periodTime?: string;
  cardStr: string;
  cardData: {
    id?: string;
    subject?: string;
    teachers?: string[];
    classes?: string[];
    rooms?: string[];
    isElective?: boolean;
    hours?: number;
    span?: number;
    [key: string]: any;
  };
  isLocked: boolean;
}

interface MobileQuickActionSheetProps {
  target: MobileQuickActionTarget | null;
  onClose: () => void;
  onStartMove: (target: MobileQuickActionTarget) => void;
  onToggleLock: (entityName: string, dayIdx: number, periodIdx: number, blockSize?: number, cardData?: any) => void;
  onSendToPool: (target: MobileQuickActionTarget) => void;
  onInspect: (target: MobileQuickActionTarget) => void;
}

export const MobileQuickActionSheet: React.FC<MobileQuickActionSheetProps> = ({
  target,
  onClose,
  onStartMove,
  onToggleLock,
  onSendToPool,
  onInspect,
}) => {
  const pastel = getSubjectColorSpec(target?.cardData?.subject, target?.cardData?.isElective);

  return (
    <AnimatePresence>
      {target && (
        <div className="fixed inset-0 bg-[#141926]/45 z-[250] flex items-end justify-center p-0 backdrop-blur-xs">
          <div className="absolute inset-0" onClick={onClose} />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-lg bg-white rounded-t-3xl shadow-2xl border-t border-[#E6E3DC] overflow-hidden flex flex-col max-h-[88vh] z-10"
          >
            {/* Drag Handle */}
            <div
              className="w-full flex justify-center pt-2.5 pb-1 shrink-0 bg-white cursor-pointer touch-none"
              onClick={onClose}
            >
              <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
            </div>

            {/* Header & Pastel Lesson Summary */}
            <div className="px-4 py-3.5 bg-white border-b border-[#ECE9E2] shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap text-xs text-[#26356B] font-semibold tabular-nums">
                    <span>
                      {target.dayName} · {target.periodNumber}. Ders
                      {target.periodTime ? ` (${target.periodTime})` : ''}
                    </span>
                    {target.isLocked && (
                      <span className="text-[#92400E] inline-flex items-center gap-0.5">
                        · <Lock className="w-3 h-3" /> Kilitli
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${pastel.dotClass}`} aria-hidden="true" />
                    <h3 className="text-base font-bold text-[#141926] truncate">
                      {target.cardData.subject || 'Ders'}
                    </h3>
                    {target.cardData.hours && target.cardData.hours > 1 && (
                      <span className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${pastel.metaChipClass}`}>
                        {target.cardData.hours}s
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F7F6F2] hover:bg-[#F0EFEA] flex items-center justify-center text-[#5A6275] transition-colors shrink-0 cursor-pointer"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#353C4D]">
                {target.cardData.teachers && target.cardData.teachers.length > 0 && (
                  <div className="bg-[#F7F6F2] px-2.5 py-2 rounded-xl border border-[#EAE7DF] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#717889] shrink-0" />
                    <span className="truncate font-semibold">{target.cardData.teachers.join(', ')}</span>
                  </div>
                )}
                {target.cardData.classes && target.cardData.classes.length > 0 && (
                  <div className="bg-[#F7F6F2] px-2.5 py-2 rounded-xl border border-[#EAE7DF] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#717889] shrink-0" />
                    <span className="truncate font-semibold">{target.cardData.classes.join(', ')}</span>
                  </div>
                )}
                {target.cardData.rooms && target.cardData.rooms.length > 0 && (
                  <div className="bg-[#F7F6F2] px-2.5 py-2 rounded-xl border border-[#EAE7DF] flex items-center gap-1.5 col-span-2">
                    <MapPin className="w-3.5 h-3.5 text-[#717889] shrink-0" />
                    <span className="truncate font-semibold">Derslik: {target.cardData.rooms.join(', ')}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Scroll-Safe Thumb-Friendly Actions */}
            <div className="p-4 space-y-2.5 overflow-y-auto">
              {/* 1. Move / Swap */}
              <button
                type="button"
                disabled={target.isLocked}
                onClick={() => {
                  onStartMove(target);
                  onClose();
                }}
                className="btn-tactile w-full min-h-[58px] p-3 rounded-2xl bg-[#EDF0FA] hover:bg-[#DFE4F7] border border-[#C7D0EE] text-[#141926] flex items-center justify-between gap-2 disabled:opacity-45 disabled:cursor-not-allowed touch-manipulation cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#26356B] text-white flex items-center justify-center shrink-0">
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-bold text-[#141926]">Başka Saate Taşı / Takas Et</div>
                    <div className="text-xs text-[#4B5263] font-normal truncate">
                      {target.isLocked
                        ? 'Kilitli ders taşınamaz, önce kilidi açın'
                        : 'Uygun boş saatler yeşil, takaslar kehribar görünür'}
                    </div>
                  </div>
                </div>
              </button>

              {/* 2. Lock / Unlock */}
              <button
                type="button"
                onClick={() => {
                  onToggleLock(
                    target.entityName,
                    target.dayIdx,
                    target.periodIdx,
                    target.cardData?.hours || 1,
                    target.cardData
                  );
                  onClose();
                }}
                className={`btn-tactile w-full min-h-[58px] p-3 rounded-2xl border flex items-center justify-between gap-2 touch-manipulation cursor-pointer ${
                  target.isLocked
                    ? 'bg-[#FEF7EC] hover:bg-[#FDEFD9] border-[#E7C697] text-[#78350F]'
                    : 'bg-[#F7F6F2] hover:bg-[#F0EFEA] border-[#E6E3DC] text-[#141926]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      target.isLocked ? 'bg-[#B45309] text-white' : 'bg-[#353C4D] text-white'
                    }`}
                  >
                    {target.isLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-bold text-[#141926]">
                      {target.isLocked ? 'Dersin Kilidini Aç' : 'Bu Dersi Kilitle / Sabitle'}
                    </div>
                    <div className="text-xs text-[#5A6275] font-normal truncate">
                      {target.isLocked
                        ? 'Öğretmen, sınıf ve derslik kilidi birlikte açılır'
                        : 'Öğretmen, sınıf ve derslik bloğu birlikte sabitlenir'}
                    </div>
                  </div>
                </div>
              </button>

              {/* 3. Inspect Constraints */}
              <button
                type="button"
                onClick={() => {
                  onInspect(target);
                  onClose();
                }}
                className="btn-tactile w-full min-h-[58px] p-3 rounded-2xl bg-[#F7F6F2] hover:bg-[#F0EFEA] border border-[#E6E3DC] text-[#141926] flex items-center justify-between gap-2 touch-manipulation cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#26356B]/90 text-white flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-bold text-[#141926]">Kısıt ve Program Detayı</div>
                    <div className="text-xs text-[#5A6275] font-normal truncate">
                      Kapalı saatleri ve haftalık tabloyu görüntüle
                    </div>
                  </div>
                </div>
              </button>

              {/* 4. Send to Pool */}
              <button
                type="button"
                disabled={target.isLocked}
                onClick={() => {
                  onSendToPool(target);
                  onClose();
                }}
                className="btn-tactile w-full min-h-[58px] p-3 rounded-2xl bg-[#FEF2F2] hover:bg-[#FBE4E4] border border-[#F0D3D7] text-[#991B1B] flex items-center justify-between gap-2 disabled:opacity-45 disabled:cursor-not-allowed touch-manipulation cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#B91C1C] text-white flex items-center justify-center shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-bold text-[#7F1D1D]">Havuza Geri Gönder</div>
                    <div className="text-xs text-[#991B1B]/80 font-normal truncate">
                      {target.isLocked
                        ? 'Kilitli ders havuza gönderilemez'
                        : 'Dersi tablodan kaldırıp dağıtım havuzuna aktar'}
                    </div>
                  </div>
                </div>
              </button>
            </div>

            <div className="p-3 bg-[#F7F6F2] border-t border-[#ECE9E2] shrink-0 pb-safe">
              <button
                type="button"
                onClick={onClose}
                className="btn-tactile w-full min-h-[44px] rounded-xl bg-white hover:bg-[#F0EFEA] border border-[#E6E3DC] font-semibold text-[#353C4D] text-xs cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
