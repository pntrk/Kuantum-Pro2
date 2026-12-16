import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  X,
  Clock,
  User,
  Users,
  HelpCircle,
  ShieldAlert,
  Search,
  MapPin,
  Lock
} from 'lucide-react';
import { CourseCard, SchoolSettings, SchedulesMap, ConstraintsMap } from '../types/workerMessages';

const parseCellData = (valStr: string) => {
  if (!valStr || typeof valStr !== 'string') return null;
  try {
    const parsed = JSON.parse(valStr);
    return {
      id: parsed.id || '',
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : parsed.teacher ? [parsed.teacher] : [],
      classes: Array.isArray(parsed.classes) ? parsed.classes : parsed.cls ? [parsed.cls] : [],
      rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
      subject: parsed.subject || '',
      span: parsed.span || parsed.hours || 1
    };
  } catch {
    const parts = valStr.split('::');
    const entity1 = parts[0] || '';
    const subj = parts[1] || '';
    return {
      id: '',
      teachers: [entity1],
      classes: [entity1],
      rooms: [],
      subject: subj,
      span: 1
    };
  }
};

interface ConflictInspectorModalProps {
  card: CourseCard | null;
  onClose: () => void;
  schoolSettings: SchoolSettings;
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  roomSchedules?: SchedulesMap;
  lockedCells: Record<string, boolean>;
  constraints?: ConstraintsMap;
  onSelectSlot?: (dayIdx: number, periodIdx: number) => void;
}

export const ConflictInspectorModal: React.FC<ConflictInspectorModalProps> = ({
  card,
  onClose,
  schoolSettings,
  schedules,
  classSchedules,
  roomSchedules,
  lockedCells,
  constraints,
  onSelectSlot
}) => {
  const [slotFilter, setSlotFilter] = useState<'all' | 'available' | 'blocked'>('all');

  useEffect(() => {
    setSlotFilter('all');
  }, [card?.id, card?.subject]);

  const cardHours = card ? card.hours || card.span || 1 : 1;
  const activeDays = useMemo(
    () => (schoolSettings?.weekDays || []).filter((d) => d.active),
    [schoolSettings]
  );

  // Analyze every possible slot in the week for this card (teachers, classes, rooms, subjects & locks)
  const slotAnalysis = useMemo(() => {
    if (!card) {
      return {
        results: [] as {
          dayId: number;
          dayName: string;
          dayIdx: number;
          periodIdx: number;
          timeStr: string;
          isAvailable: boolean;
          reasons: string[];
          severity: 'ok' | 'warning' | 'conflict' | 'locked';
        }[],
        totalPossibleSlots: 0,
        availableSlots: 0,
        bottleneckRating: 'NORMAL' as 'CRITICAL' | 'HIGH' | 'NORMAL'
      };
    }

    const results: {
      dayId: number;
      dayName: string;
      dayIdx: number;
      periodIdx: number;
      timeStr: string;
      isAvailable: boolean;
      reasons: string[];
      severity: 'ok' | 'warning' | 'conflict' | 'locked';
    }[] = [];

    let totalPossibleSlots = 0;
    let availableSlots = 0;

    activeDays.forEach((day) => {
      const dayIdx = day.id - 1;
      const maxPeriods = day.periods || 9;
      const maxStart = maxPeriods - cardHours;

      for (let p = 0; p <= maxStart; p++) {
        totalPossibleSlots++;
        const reasons: string[] = [];
        let isAvailable = true;
        let severity: 'ok' | 'warning' | 'conflict' | 'locked' = 'ok';
        const markConflict = () => {
          if (severity !== 'locked') severity = 'conflict';
        };

        const startTime = schoolSettings.lessonTimes?.[p]?.start || `${p + 1}. Saat`;
        const endTime = schoolSettings.lessonTimes?.[p + cardHours - 1]?.end || '';
        const timeStr = endTime ? `${startTime} - ${endTime}` : startTime;

        // 1. Check Locked Cells (teachers, classes, and rooms — atomic & legacy keys)
        for (let h = 0; h < cardHours; h++) {
          const checkP = p + h;
          card.teachers?.forEach((t) => {
            if (lockedCells[`${t}-${dayIdx}-${checkP}`] || lockedCells[`${t}_${dayIdx}_${checkP}`]) {
              reasons.push(`${t} öğretmeni ${checkP + 1}. saatte kilitli derse sahip.`);
              isAvailable = false;
              severity = 'locked';
            }
          });
          card.classes?.forEach((c) => {
            if (lockedCells[`${c}-${dayIdx}-${checkP}`] || lockedCells[`${c}_${dayIdx}_${checkP}`]) {
              reasons.push(`${c} sınıfı ${checkP + 1}. saatte kilitli derse sahip.`);
              isAvailable = false;
              severity = 'locked';
            }
          });
          card.rooms?.forEach((r) => {
            if (lockedCells[`${r}-${dayIdx}-${checkP}`] || lockedCells[`${r}_${dayIdx}_${checkP}`]) {
              reasons.push(`${r} dersliği ${checkP + 1}. saatte kilitli.`);
              isAvailable = false;
              severity = 'locked';
            }
          });
        }

        // 2. Check Teacher Clashes
        for (let h = 0; h < cardHours; h++) {
          const checkP = p + h;
          card.teachers?.forEach((t) => {
            const cellVal = schedules[t]?.[dayIdx]?.[checkP];
            if (cellVal && cellVal !== '') {
              const existing = parseCellData(cellVal);
              reasons.push(
                `${t} öğretmeninin ${checkP + 1}. saatte ${existing?.classes?.join(', ') || ''} sınıfında "${existing?.subject || 'Ders'}" dersi var.`
              );
              isAvailable = false;
              markConflict();
            }
          });
        }

        // 3. Check Class Clashes
        for (let h = 0; h < cardHours; h++) {
          const checkP = p + h;
          card.classes?.forEach((c) => {
            const cellVal = classSchedules[c]?.[dayIdx]?.[checkP];
            if (cellVal && cellVal !== '') {
              const existing = parseCellData(cellVal);
              reasons.push(
                `${c} sınıfının ${checkP + 1}. saatte ${existing?.teachers?.join(', ') || ''} ile "${existing?.subject || 'Ders'}" dersi var.`
              );
              isAvailable = false;
              markConflict();
            }
          });
        }

        // 4. Check Room Clashes (if assigned)
        if (roomSchedules && card.rooms && card.rooms.length > 0) {
          for (let h = 0; h < cardHours; h++) {
            const checkP = p + h;
            card.rooms.forEach((r) => {
              const cellVal = roomSchedules[r]?.[dayIdx]?.[checkP];
              if (cellVal && cellVal !== '') {
                const existing = parseCellData(cellVal);
                reasons.push(`${r} dersliği ${checkP + 1}. saatte ${existing?.classes?.join(', ') || ''} tarafından kullanımda.`);
                isAvailable = false;
                markConflict();
              }
            });
          }
        }

        // 5. Check Off-Hour Constraints across ALL entity types (teachers, classes, rooms, subjects)
        for (let h = 0; h < cardHours; h++) {
          const checkP = p + h;
          const key = `${dayIdx}-${checkP}`;

          card.teachers?.forEach((t) => {
            if (constraints?.teachers?.[t]?.includes(key)) {
              reasons.push(`${t} öğretmeni ${checkP + 1}. saatte kapalı (kısıtlı).`);
              isAvailable = false;
              markConflict();
            }
          });

          card.classes?.forEach((c) => {
            if (constraints?.classes?.[c]?.includes(key)) {
              reasons.push(`${c} sınıfı ${checkP + 1}. saatte kapalı (kısıtlı).`);
              isAvailable = false;
              markConflict();
            }
          });

          card.rooms?.forEach((r) => {
            if (constraints?.rooms?.[r]?.includes(key)) {
              reasons.push(`${r} dersliği ${checkP + 1}. saatte kapalı (kısıtlı).`);
              isAvailable = false;
              markConflict();
            }
          });

          if (card.subject && constraints?.subjects?.[card.subject]?.includes(key)) {
            reasons.push(`${card.subject} dersi ${checkP + 1}. saatte kapalı (kısıtlı).`);
            isAvailable = false;
            markConflict();
          }
        }

        if (isAvailable) {
          availableSlots++;
        }

        results.push({
          dayId: day.id,
          dayName: day.name,
          dayIdx,
          periodIdx: p,
          timeStr,
          isAvailable,
          reasons: Array.from(new Set(reasons)),
          severity
        });
      }
    });

    return {
      results,
      totalPossibleSlots,
      availableSlots,
      bottleneckRating: (availableSlots === 0 ? 'CRITICAL' : availableSlots <= 3 ? 'HIGH' : 'NORMAL') as
        | 'CRITICAL'
        | 'HIGH'
        | 'NORMAL'
    };
  }, [card, cardHours, activeDays, schedules, classSchedules, roomSchedules, lockedCells, constraints, schoolSettings]);

  if (!card) return null;

  const visibleResults = slotAnalysis.results.filter((slot) => {
    if (slotFilter === 'available') return slot.isAvailable;
    if (slotFilter === 'blocked') return !slot.isAvailable;
    return true;
  });

  const blockedCount = slotAnalysis.totalPossibleSlots - slotAnalysis.availableSlots;

  return (
    <div
      className="fixed inset-0 bg-[#141926]/55 z-[280] flex items-end sm:items-center justify-center sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="mobile-sheet-enter w-full max-w-3xl max-h-[94dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E6E3DC] relative pb-safe sm:pb-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex justify-center pt-2.5 pb-1 sm:hidden shrink-0 touch-none bg-white" onClick={onClose}>
          <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
        </div>

        {/* Unified Light Institutional Header */}
        <div className="px-4 sm:px-5 py-3 sm:py-4 bg-white flex items-center justify-between gap-2.5 border-b border-[#E6E3DC] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#EDF0FA] border border-[#C7D0EE] flex items-center justify-center shrink-0">
              <Search className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#26356B]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base tracking-tight text-[#141926] truncate">
                Çakışma ve Müsaitlik Denetçisi
              </h3>
              <p className="text-xs text-[#717889] hidden sm:block truncate mt-0.5">
                Öğretmen, sınıf, derslik, kilit ve kapalı saat analiz raporu
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] text-[#717889] hover:text-[#141926] rounded-xl hover:bg-[#F0EFEA] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected Card Summary & Filter Controls */}
        <div className="px-5 py-3.5 bg-[#F7F6F2] border-b border-[#E6E3DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="px-2.5 py-1.5 bg-[#26356B] text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shrink-0 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {cardHours} Saat
            </div>
            <div className="min-w-0">
              <div className="font-bold text-[#141926] text-sm truncate">{card.subject}</div>
              <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 text-xs text-[#4B5263] font-medium mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <User className="w-3 h-3 text-slate-400" />
                  {card.teachers?.join(', ') || 'Öğretmen yok'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3 text-slate-400" />
                  {card.classes?.join(', ') || 'Sınıf yok'}
                </span>
                {card.rooms && card.rooms.length > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {card.rooms.join(', ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <div
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 tabular-nums ${
                slotAnalysis.bottleneckRating === 'CRITICAL'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : slotAnalysis.bottleneckRating === 'HIGH'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {slotAnalysis.bottleneckRating === 'CRITICAL' ? (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                  0 Müsait Yuva
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {slotAnalysis.availableSlots} / {slotAnalysis.totalPossibleSlots} Müsait
                </>
              )}
            </div>

            <div className="inline-flex bg-slate-200/70 p-0.5 rounded-lg text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setSlotFilter('all')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer tabular-nums ${
                  slotFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tümü ({slotAnalysis.totalPossibleSlots})
              </button>
              <button
                type="button"
                onClick={() => setSlotFilter('available')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer tabular-nums ${
                  slotFilter === 'available' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Uygun ({slotAnalysis.availableSlots})
              </button>
              <button
                type="button"
                onClick={() => setSlotFilter('blocked')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer tabular-nums ${
                  slotFilter === 'blocked' ? 'bg-white text-rose-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Engelli ({blockedCount})
              </button>
            </div>
          </div>
        </div>

        {/* Diagnostic Results List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 custom-scrollbar min-h-0">
          {slotAnalysis.availableSlots === 0 && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-950 space-y-1">
                <div className="font-bold text-sm">Bu kart için haftada boş yuva kalmadı</div>
                <p className="leading-relaxed text-rose-800">
                  Öğretmen, sınıf, derslik dersleri, kilitler veya kapalı saat kısıtları tüm olasılıkları dolduruyor.
                  Aşağıdaki nedenleri inceleyip ilgili saatlerdeki dersleri sürükleyerek yer açabilirsiniz.
                </p>
              </div>
            </div>
          )}

          {visibleResults.length === 0 ? (
            <div className="py-10 text-center text-xs font-medium text-slate-500">
              Seçili filtreye uygun saat bulunmuyor.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {visibleResults.map((slot) => {
                const periodRange =
                  cardHours > 1
                    ? `${slot.periodIdx + 1}-${slot.periodIdx + cardHours}. Saat`
                    : `${slot.periodIdx + 1}. Saat`;

                return (
                  <div
                    key={`${slot.dayIdx}-${slot.periodIdx}`}
                    className={`p-3 rounded-xl border transition-colors text-xs flex flex-col justify-between gap-2 ${
                      slot.isAvailable
                        ? 'bg-emerald-50/55 border-emerald-200 hover:border-emerald-400'
                        : slot.severity === 'locked'
                          ? 'bg-amber-50/50 border-amber-200'
                          : 'bg-slate-50/80 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-black/5 pb-1.5">
                      <div className="font-bold text-slate-800 flex items-center gap-1.5 min-w-0 tabular-nums">
                        <span className="text-indigo-700">{slot.dayName}</span>
                        <span className="text-slate-300">•</span>
                        <span>{periodRange}</span>
                        <span className="text-[10px] text-slate-500 font-medium truncate">
                          ({slot.timeStr})
                        </span>
                      </div>

                      {slot.isAvailable ? (
                        <span className="text-emerald-700 text-[11px] font-bold inline-flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Uygun
                        </span>
                      ) : (
                        <span
                          className={`text-[11px] font-bold inline-flex items-center gap-1 shrink-0 ${
                            slot.severity === 'locked' ? 'text-amber-700' : 'text-rose-700'
                          }`}
                        >
                          {slot.severity === 'locked' ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {slot.severity === 'locked' ? 'Kilitli' : 'Engelli'}
                        </span>
                      )}
                    </div>

                    {slot.isAvailable ? (
                      <div className="text-[11px] text-emerald-900 font-medium flex items-center justify-between gap-2 pt-0.5">
                        <span>Öğretmen, sınıf ve derslik müsait.</span>
                        {onSelectSlot && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSlot(slot.dayIdx, slot.periodIdx);
                              onClose();
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[11px] transition-colors shrink-0 cursor-pointer"
                          >
                            Bu Saate Yerleştir
                          </button>
                        )}
                      </div>
                    ) : (
                      <ul className="space-y-1 text-[11px] text-slate-700">
                        {slot.reasons.map((reason, rIdx) => (
                          <li key={rIdx} className="flex items-start gap-1.5 leading-snug">
                            <span className="text-rose-500 font-bold shrink-0">•</span>
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#F7F6F2] border-t border-[#E6E3DC] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-[#717889] shrink-0">
          <div className="flex items-center gap-1.5 font-medium">
            <HelpCircle className="w-4 h-4 text-[#717889] shrink-0" />
            <span>
              {onSelectSlot && slotAnalysis.availableSlots > 0
                ? 'Yeşil uygun saatlerden birini seçerek kartı tek tıkla yerleştirebilirsiniz.'
                : 'Engelli saatlerde yer açmak için ilgili dersleri programda sürükleyerek kaydırabilirsiniz.'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile w-full sm:w-auto px-4 py-2 bg-[#26356B] hover:bg-[#1B2652] text-white font-semibold rounded-xl transition-colors text-xs shrink-0 cursor-pointer"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
