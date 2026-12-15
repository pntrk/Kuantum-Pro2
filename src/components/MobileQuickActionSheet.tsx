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
  BookOpen,
  Layers
} from 'lucide-react';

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
  onToggleLock: (entityName: string, dayIdx: number, periodIdx: number) => void;
  onSendToPool: (target: MobileQuickActionTarget) => void;
  onInspect: (target: MobileQuickActionTarget) => void;
}

export const MobileQuickActionSheet: React.FC<MobileQuickActionSheetProps> = ({
  target,
  onClose,
  onStartMove,
  onToggleLock,
  onSendToPool,
  onInspect
}) => {
  return (
    <AnimatePresence>
      {target && (
        <div className="fixed inset-0 bg-slate-900/50 z-[250] flex items-end justify-center p-0 backdrop-blur-xs">
          <div className="absolute inset-0" onClick={onClose} />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative w-full max-w-lg bg-white rounded-t-2xl shadow-2xl border-t border-slate-200 overflow-hidden flex flex-col max-h-[88vh] z-10"
          >
            {/* Drag Handle */}
            <div
              className="w-full flex justify-center pt-2.5 pb-1 shrink-0 bg-white cursor-pointer touch-none"
              onClick={onClose}
            >
              <div className="w-10 h-1 bg-slate-300 rounded-full" />
            </div>

            {/* Header & Lesson Info */}
            <div className="px-4 py-3.5 bg-white border-b border-slate-200 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className="font-bold text-indigo-700 tabular-nums">
                      {target.dayName} • {target.periodNumber}. Ders
                      {target.periodTime ? ` (${target.periodTime})` : ''}
                    </span>
                    {target.isLocked && (
                      <span className="font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                        <Lock className="w-3 h-3" /> Kilitli
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-1 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span className="truncate">{target.cardData.subject || 'Ders'}</span>
                    {target.cardData.hours && target.cardData.hours > 1 && (
                      <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 tabular-nums shrink-0">
                        {target.cardData.hours} Saat
                      </span>
                    )}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors shrink-0"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                {target.cardData.teachers && target.cardData.teachers.length > 0 && (
                  <div className="bg-slate-50 px-2.5 py-2 rounded-lg border border-slate-200/80 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate font-semibold">{target.cardData.teachers.join(', ')}</span>
                  </div>
                )}
                {target.cardData.classes && target.cardData.classes.length > 0 && (
                  <div className="bg-slate-50 px-2.5 py-2 rounded-lg border border-slate-200/80 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate font-semibold">{target.cardData.classes.join(', ')}</span>
                  </div>
                )}
                {target.cardData.rooms && target.cardData.rooms.length > 0 && (
                  <div className="bg-slate-50 px-2.5 py-2 rounded-lg border border-slate-200/80 flex items-center gap-1.5 col-span-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate font-semibold">Derslik: {target.cardData.rooms.join(', ')}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Scroll-Safe Quick Actions */}
            <div className="p-4 space-y-2.5 overflow-y-auto">
              {/* 1. Move / Swap */}
              <button
                type="button"
                disabled={target.isLocked}
                onClick={() => {
                  onStartMove(target);
                  onClose();
                }}
                className="w-full p-3 rounded-xl bg-indigo-50/80 hover:bg-indigo-100/80 border border-indigo-200 text-indigo-950 font-semibold text-sm flex items-center justify-between gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed touch-manipulation"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-bold text-slate-900">Başka Saate Taşı / Takas Et</div>
                    <div className="text-xs text-slate-600 font-normal truncate">
                      {target.isLocked
                        ? 'Kilitli ders taşınamaz, önce kilidi açın'
                        : 'Uygun boş saatler yeşil, takaslar sarı görünür'}
                    </div>
                  </div>
                </div>
              </button>

              {/* 2. Lock / Unlock */}
              <button
                type="button"
                onClick={() => {
                  onToggleLock(target.entityName, target.dayIdx, target.periodIdx);
                  onClose();
                }}
                className={`w-full p-3 rounded-xl border font-semibold text-sm flex items-center justify-between gap-2 transition-colors touch-manipulation ${
                  target.isLocked
                    ? 'bg-amber-50 hover:bg-amber-100/80 border-amber-200 text-amber-950'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      target.isLocked ? 'bg-amber-500 text-white' : 'bg-slate-700 text-white'
                    }`}
                  >
                    {target.isLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-bold text-slate-900">
                      {target.isLocked ? 'Dersin Kilidini Aç' : 'Bu Dersi Kilitle / Sabitle'}
                    </div>
                    <div className="text-xs text-slate-500 font-normal truncate">
                      {target.isLocked
                        ? 'Otomatik dağıtım ve manuel taşıma tekrar açılır'
                        : 'Otomatik dağıtımda bu dersin yeri korunur'}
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
                className="w-full p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-900 font-semibold text-sm flex items-center justify-between gap-2 transition-colors touch-manipulation"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-slate-800 text-white flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-bold text-slate-900">Kısıt ve Program Detayı</div>
                    <div className="text-xs text-slate-500 font-normal truncate">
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
                className="w-full p-3 rounded-xl bg-rose-50/75 hover:bg-rose-100/80 border border-rose-200 text-rose-950 font-semibold text-sm flex items-center justify-between gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed touch-manipulation"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-bold text-rose-900">Havuza Geri Gönder</div>
                    <div className="text-xs text-rose-700/80 font-normal truncate">
                      {target.isLocked
                        ? 'Kilitli ders havuza gönderilemez'
                        : 'Dersi tablodan kaldırıp dağıtım havuzuna aktar'}
                    </div>
                  </div>
                </div>
              </button>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-slate-200/80 hover:bg-slate-300 font-bold text-slate-700 text-xs transition-colors"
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
