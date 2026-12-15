import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeftRight,
  X,
  Clock,
  User,
  GraduationCap,
  ShieldCheck,
  AlertCircle,
  MapPin,
  Inbox,
  Lock
} from 'lucide-react';

export interface CardData {
  id?: string;
  subject: string;
  teachers: string[];
  classes: string[];
  rooms: string[];
  hours?: number;
  span?: number;
  fixed?: boolean;
}

export interface SlotCoordinates {
  entity: string;
  dIdx: number;
  pIdx: number;
  hours?: number;
}

export interface SwapSimulationModalState {
  isOpen: boolean;
  cardA: CardData | null;
  slotA: SlotCoordinates | null;
  cardB: CardData | null;
  slotB: SlotCoordinates | null;
  entityType?: 'teacher' | 'class' | 'room' | 'subject';
}

export interface SchoolSettings {
  weekDays: { id: number; name: string; active: boolean; periods: number }[];
  lessonTimes?: { start?: string; end?: string }[];
  [key: string]: any;
}

export interface ConstraintsMapLite {
  teachers?: Record<string, string[]>;
  classes?: Record<string, string[]>;
  rooms?: Record<string, string[]>;
  subjects?: Record<string, string[]>;
}

interface SwapSimulationModalProps {
  modalState: SwapSimulationModalState | null;
  onClose: () => void;
  onConfirmSwap: (
    slotA: SlotCoordinates,
    slotB: SlotCoordinates,
    cardA: CardData,
    cardB: CardData,
    mode?: 'swap' | 'displace'
  ) => void;
  schoolSettings: SchoolSettings;
  schedules: Record<string, string[][]>;
  classSchedules?: Record<string, string[][]>;
  roomSchedules?: Record<string, string[][]>;
  lockedCells?: Record<string, boolean>;
  constraints?: ConstraintsMapLite;
  previewType?: 'teacher' | 'class' | 'room' | 'subject';
  teachers: string[];
  classes: string[];
  rooms: string[];
}

const parseRawCard = (raw: string | undefined | null): CardData | null => {
  if (!raw || typeof raw !== 'string' || raw.startsWith('CLOSED_') || raw.startsWith('BLOCKED_')) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    const hours = parsed.hours || parsed.span || 1;
    return {
      id: parsed.id,
      subject: parsed.subject || '',
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : parsed.teacher ? [parsed.teacher] : [],
      classes: Array.isArray(parsed.classes) ? parsed.classes : parsed.cls ? [parsed.cls] : [],
      rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
      hours,
      span: hours,
      fixed: parsed.fixed
    };
  } catch {
    return null;
  }
};

const isSameCardIdentity = (a: CardData | null, b: CardData | null): boolean => {
  if (!a || !b) return false;
  if (a.id && b.id) return a.id === b.id;
  return (
    a.subject === b.subject &&
    JSON.stringify([...(a.teachers || [])].sort()) === JSON.stringify([...(b.teachers || [])].sort()) &&
    JSON.stringify([...(a.classes || [])].sort()) === JSON.stringify([...(b.classes || [])].sort())
  );
};

export const SwapSimulationModal: React.FC<SwapSimulationModalProps> = ({
  modalState,
  onClose,
  onConfirmSwap,
  schoolSettings,
  schedules,
  classSchedules = {},
  roomSchedules = {},
  lockedCells = {},
  constraints = {} as ConstraintsMapLite,
  previewType = 'teacher',
  teachers,
  classes
}) => {
  const isOpen = Boolean(modalState && modalState.isOpen && modalState.cardA && modalState.slotA);
  const cardA = modalState?.cardA || null;
  const slotA = modalState?.slotA || null;

  // Determine active row ownership scope (same teacher row or same class row)
  const resolvedScope = useMemo<'teacher' | 'class' | 'room'>(() => {
    if (modalState?.entityType === 'class' || modalState?.entityType === 'teacher' || modalState?.entityType === 'room') {
      return modalState.entityType;
    }
    if (previewType === 'class' && slotA && classes.includes(slotA.entity)) return 'class';
    if (previewType === 'room' && slotA) return 'room';
    if (slotA && !teachers.includes(slotA.entity) && classes.includes(slotA.entity)) return 'class';
    return 'teacher';
  }, [modalState?.entityType, previewType, slotA, teachers, classes]);

  const ownerEntity = useMemo(() => {
    if (!slotA) return '';
    if (resolvedScope === 'class') return slotA.entity;
    if (resolvedScope === 'room') return slotA.entity;
    return teachers.includes(slotA.entity) ? slotA.entity : (cardA?.teachers?.[0] || slotA.entity);
  }, [slotA, resolvedScope, teachers, cardA]);

  // Collect candidate target lessons ONLY within the same owner row (enforces strict same-row ownership)
  const sameRowScheduledSlots = useMemo(() => {
    if (!isOpen || !slotA || !ownerEntity) return [];
    const list: { slot: SlotCoordinates; card: CardData; label: string; isLocked: boolean }[] = [];
    const activeDays = (schoolSettings?.weekDays || []).filter((d) => d.active);
    const ownerGrid =
      resolvedScope === 'class'
        ? classSchedules[ownerEntity]
        : resolvedScope === 'room'
          ? roomSchedules[ownerEntity]
          : schedules[ownerEntity];

    if (!ownerGrid) return list;

    activeDays.forEach((day) => {
      const dIdx = day.id - 1;
      const periods = day.periods || 8;
      let pIdx = 0;

      while (pIdx < periods) {
        const raw = ownerGrid[dIdx]?.[pIdx];
        const parsed = parseRawCard(raw);
        if (parsed && raw) {
          let blockSize = 1;
          while (pIdx + blockSize < periods && ownerGrid[dIdx]?.[pIdx + blockSize] === raw) {
            blockSize++;
          }

          if (!(slotA.dIdx === dIdx && slotA.pIdx === pIdx)) {
            let targetLocked = false;
            for (let i = 0; i < blockSize; i++) {
              const curP = pIdx + i;
              if (
                parsed.teachers.some((t) => lockedCells[`${t}-${dIdx}-${curP}`]) ||
                parsed.classes.some((c) => lockedCells[`${c}-${dIdx}-${curP}`]) ||
                parsed.rooms.some((r) => lockedCells[`${r}-${dIdx}-${curP}`])
              ) {
                targetLocked = true;
                break;
              }
            }

            const partnerText =
              resolvedScope === 'teacher'
                ? parsed.classes.join(', ')
                : parsed.teachers.join(', ');
            const rangeText =
              blockSize > 1 ? `${pIdx + 1}-${pIdx + blockSize}. Saat` : `${pIdx + 1}. Saat`;

            list.push({
              slot: { entity: ownerEntity, dIdx, pIdx, hours: blockSize },
              card: { ...parsed, hours: blockSize, span: blockSize },
              label: `${day.name} ${rangeText} — ${parsed.subject}${partnerText ? ` (${partnerText})` : ''}${targetLocked ? ' [Kilitli]' : ''}`,
              isLocked: targetLocked
            });
          }
          pIdx += blockSize;
        } else {
          pIdx++;
        }
      }
    });

    return list;
  }, [isOpen, slotA, ownerEntity, resolvedScope, schoolSettings, schedules, classSchedules, roomSchedules, lockedCells]);

  const [selectedTargetIndex, setSelectedTargetIndex] = useState<number>(0);

  // Reset target selection whenever source slot or predefined target changes
  useEffect(() => {
    if (!isOpen) return;
    if (modalState?.slotB) {
      const idx = sameRowScheduledSlots.findIndex(
        (s) =>
          s.slot.dIdx === modalState.slotB?.dIdx &&
          s.slot.pIdx === modalState.slotB?.pIdx
      );
      setSelectedTargetIndex(idx >= 0 ? idx : 0);
    } else {
      setSelectedTargetIndex(0);
    }
  }, [isOpen, slotA?.entity, slotA?.dIdx, slotA?.pIdx, modalState?.slotB?.dIdx, modalState?.slotB?.pIdx, sameRowScheduledSlots]);

  const currentTarget = sameRowScheduledSlots[selectedTargetIndex] || null;
  const cardB = modalState?.cardB || currentTarget?.card || null;
  const slotB = modalState?.slotB || currentTarget?.slot || null;

  // Complete multi-hour, lock, closed-hour, bounds, and class/teacher/room conflict simulation
  const simulationResults = useMemo(() => {
    if (!isOpen || !cardA || !slotA || !cardB || !slotB) return null;

    const hoursA = slotA.hours || cardA.hours || cardA.span || 1;
    const hoursB = slotB.hours || cardB.hours || cardB.span || 1;

    const conflictsAtoB: string[] = [];
    const conflictsBtoA: string[] = [];
    const hardBlocksAtoB: string[] = [];

    const dayObjA = schoolSettings?.weekDays?.[slotA.dIdx];
    const dayObjB = schoolSettings?.weekDays?.[slotB.dIdx];
    const dayNameA = dayObjA?.name || `Gün ${slotA.dIdx + 1}`;
    const dayNameB = dayObjB?.name || `Gün ${slotB.dIdx + 1}`;
    const maxPeriodsA = dayObjA?.periods || 15;
    const maxPeriodsB = dayObjB?.periods || 15;

    // Helper: check if cell (d, p) is occupied by cardA or cardB at their original slots
    const isOrigSlotA = (d: number, p: number) =>
      d === slotA.dIdx && p >= slotA.pIdx && p < slotA.pIdx + hoursA;
    const isOrigSlotB = (d: number, p: number) =>
      d === slotB.dIdx && p >= slotB.pIdx && p < slotB.pIdx + hoursB;

    // 1. Check locks on source (cardA) and target (cardB)
    for (let i = 0; i < hoursA; i++) {
      const p = slotA.pIdx + i;
      const locked =
        cardA.teachers?.some((t) => lockedCells[`${t}-${slotA.dIdx}-${p}`]) ||
        cardA.classes?.some((c) => lockedCells[`${c}-${slotA.dIdx}-${p}`]) ||
        cardA.rooms?.some((r) => lockedCells[`${r}-${slotA.dIdx}-${p}`]);
      if (locked) {
        hardBlocksAtoB.push(`Kaynak ders (${cardA.subject}) ${dayNameA} ${p + 1}. saatte kilitli olduğu için taşınamaz.`);
        break;
      }
    }

    for (let i = 0; i < hoursB; i++) {
      const p = slotB.pIdx + i;
      const locked =
        cardB.teachers?.some((t) => lockedCells[`${t}-${slotB.dIdx}-${p}`]) ||
        cardB.classes?.some((c) => lockedCells[`${c}-${slotB.dIdx}-${p}`]) ||
        cardB.rooms?.some((r) => lockedCells[`${r}-${slotB.dIdx}-${p}`]);
      if (locked) {
        hardBlocksAtoB.push(`Hedef ders (${cardB.subject}) ${dayNameB} ${p + 1}. saatte kilitli olduğu için yeri değiştirilemez.`);
        break;
      }
    }

    // 2. Same-row ownership check (defensive guard if slotB was passed externally)
    const sharesTeacher = (cardA.teachers || []).some((t) => (cardB.teachers || []).includes(t));
    const sharesClass = (cardA.classes || []).some((c) => (cardB.classes || []).includes(c));
    if (resolvedScope === 'teacher' && !sharesTeacher) {
      hardBlocksAtoB.push('Farklı öğretmenlerin dersleri arasında takas yapılamaz.');
    } else if (resolvedScope === 'class' && !sharesClass) {
      hardBlocksAtoB.push('Farklı sınıfların dersleri arasında takas yapılamaz.');
    }

    // 3. Check day bounds for A -> B
    if (slotB.pIdx + hoursA > maxPeriodsB) {
      hardBlocksAtoB.push(`${cardA.subject} (${hoursA} saat) ${dayNameB} gün sonunu aşıyor.`);
    } else {
      // Check all periods of cardA at slotB
      for (let i = 0; i < hoursA; i++) {
        const p = slotB.pIdx + i;
        const cKey = `${slotB.dIdx}-${p}`;

        // Closed hour checks for cardA
        (cardA.teachers || []).forEach((t) => {
          if (constraints.teachers?.[t]?.includes(cKey)) {
            hardBlocksAtoB.push(`${t} öğretmeni ${dayNameB} ${p + 1}. saatte kapalı.`);
          }
        });
        (cardA.classes || []).forEach((c) => {
          if (constraints.classes?.[c]?.includes(cKey)) {
            hardBlocksAtoB.push(`${c} sınıfı ${dayNameB} ${p + 1}. saatte kapalı.`);
          }
        });
        (cardA.rooms || []).forEach((r) => {
          if (constraints.rooms?.[r]?.includes(cKey)) {
            hardBlocksAtoB.push(`${r} dersliği ${dayNameB} ${p + 1}. saatte kapalı.`);
          }
        });
        if (cardA.subject && constraints.subjects?.[cardA.subject]?.includes(cKey)) {
          hardBlocksAtoB.push(`${cardA.subject} dersi ${dayNameB} ${p + 1}. saatte kapalı.`);
        }

        // Check locks on any extra period overlapped by cardA when hoursA > hoursB
        if (!isOrigSlotA(slotB.dIdx, p) && !isOrigSlotB(slotB.dIdx, p)) {
          const extraLocked =
            (cardA.teachers || []).some((t) => lockedCells[`${t}-${slotB.dIdx}-${p}`]) ||
            (cardA.classes || []).some((c) => lockedCells[`${c}-${slotB.dIdx}-${p}`]) ||
            (cardA.rooms || []).some((r) => lockedCells[`${r}-${slotB.dIdx}-${p}`]);
          if (extraLocked) {
            hardBlocksAtoB.push(`${dayNameB} ${p + 1}. saatte kilitli başka bir ders bulunuyor.`);
          }
        }

        // Occupancy checks for cardA at (slotB.dIdx, p)
        (cardA.teachers || []).forEach((t) => {
          const raw = schedules[t]?.[slotB.dIdx]?.[p];
          const parsed = parseRawCard(raw);
          if (parsed && !isSameCardIdentity(parsed, cardA) && !isSameCardIdentity(parsed, cardB)) {
            hardBlocksAtoB.push(`${t} öğretmeni ${dayNameB} ${p + 1}. saatte "${parsed.subject}" dersinde.`);
          }
        });

        (cardA.classes || []).forEach((c) => {
          const raw = classSchedules[c]?.[slotB.dIdx]?.[p];
          const parsed = parseRawCard(raw);
          if (parsed && !isSameCardIdentity(parsed, cardA) && !isSameCardIdentity(parsed, cardB)) {
            hardBlocksAtoB.push(`${c} sınıfı ${dayNameB} ${p + 1}. saatte "${parsed.subject}" dersinde.`);
          }
        });

        (cardA.rooms || []).forEach((r) => {
          const raw = roomSchedules[r]?.[slotB.dIdx]?.[p];
          const parsed = parseRawCard(raw);
          if (parsed && !isSameCardIdentity(parsed, cardA) && !isSameCardIdentity(parsed, cardB)) {
            hardBlocksAtoB.push(`${r} dersliği ${dayNameB} ${p + 1}. saatte "${parsed.subject}" için kullanımda.`);
          }
        });
      }
    }

    // 4. Check if cardB can safely move to slotA (for full bidirectional swap)
    // Also detect self-overlap when same day and ranges collide after swapping
    const rangesOverlapOnSameDay =
      slotA.dIdx === slotB.dIdx &&
      slotA.pIdx < slotB.pIdx + hoursA &&
      slotB.pIdx < slotA.pIdx + hoursB;

    if (rangesOverlapOnSameDay) {
      conflictsBtoA.push('İki blok aynı günde çakıştığı için doğrudan yer değiştiremez.');
    }

    if (slotA.pIdx + hoursB > maxPeriodsA) {
      conflictsBtoA.push(`${cardB.subject} (${hoursB} saat) ${dayNameA} gün sonunu aşıyor.`);
    } else {
      for (let i = 0; i < hoursB; i++) {
        const p = slotA.pIdx + i;
        const cKey = `${slotA.dIdx}-${p}`;

        // Closed hour checks for cardB
        (cardB.teachers || []).forEach((t) => {
          if (constraints.teachers?.[t]?.includes(cKey)) {
            conflictsBtoA.push(`${t} öğretmeni ${dayNameA} ${p + 1}. saatte kapalı.`);
          }
        });
        (cardB.classes || []).forEach((c) => {
          if (constraints.classes?.[c]?.includes(cKey)) {
            conflictsBtoA.push(`${c} sınıfı ${dayNameA} ${p + 1}. saatte kapalı.`);
          }
        });
        (cardB.rooms || []).forEach((r) => {
          if (constraints.rooms?.[r]?.includes(cKey)) {
            conflictsBtoA.push(`${r} dersliği ${dayNameA} ${p + 1}. saatte kapalı.`);
          }
        });
        if (cardB.subject && constraints.subjects?.[cardB.subject]?.includes(cKey)) {
          conflictsBtoA.push(`${cardB.subject} dersi ${dayNameA} ${p + 1}. saatte kapalı.`);
        }

        // Occupancy checks for cardB at (slotA.dIdx, p)
        (cardB.teachers || []).forEach((t) => {
          const raw = schedules[t]?.[slotA.dIdx]?.[p];
          const parsed = parseRawCard(raw);
          if (parsed && !isSameCardIdentity(parsed, cardA) && !isSameCardIdentity(parsed, cardB)) {
            conflictsBtoA.push(`${t} öğretmeni ${dayNameA} ${p + 1}. saatte "${parsed.subject}" dersinde.`);
          }
        });

        (cardB.classes || []).forEach((c) => {
          const raw = classSchedules[c]?.[slotA.dIdx]?.[p];
          const parsed = parseRawCard(raw);
          if (parsed && !isSameCardIdentity(parsed, cardA) && !isSameCardIdentity(parsed, cardB)) {
            conflictsBtoA.push(`${c} sınıfı ${dayNameA} ${p + 1}. saatte "${parsed.subject}" dersinde.`);
          }
        });

        (cardB.rooms || []).forEach((r) => {
          const raw = roomSchedules[r]?.[slotA.dIdx]?.[p];
          const parsed = parseRawCard(raw);
          if (parsed && !isSameCardIdentity(parsed, cardA) && !isSameCardIdentity(parsed, cardB)) {
            conflictsBtoA.push(`${r} dersliği ${dayNameA} ${p + 1}. saatte "${parsed.subject}" için kullanımda.`);
          }
        });
      }
    }

    const dedupHard = Array.from(new Set([...hardBlocksAtoB, ...conflictsAtoB]));
    const dedupBtoA = Array.from(new Set(conflictsBtoA));
    const isAtoBValid = dedupHard.length === 0;
    const isBtoAValid = dedupBtoA.length === 0;

    return {
      conflictsAtoB: dedupHard,
      conflictsBtoA: dedupBtoA,
      isAtoBValid,
      isBtoAValid,
      canSwapSafely: isAtoBValid && isBtoAValid,
      canDisplaceToPool: isAtoBValid && !isBtoAValid,
      hoursA,
      hoursB
    };
  }, [
    isOpen,
    cardA,
    slotA,
    cardB,
    slotB,
    schoolSettings,
    schedules,
    classSchedules,
    roomSchedules,
    lockedCells,
    constraints,
    resolvedScope
  ]);

  if (!isOpen || !cardA || !slotA) return null;

  const handleApply = () => {
    if (!slotA || !slotB || !cardA || !cardB || !simulationResults) return;
    if (!simulationResults.canSwapSafely && !simulationResults.canDisplaceToPool) return;
    const mode: 'swap' | 'displace' = simulationResults.canSwapSafely ? 'swap' : 'displace';
    onConfirmSwap(
      { ...slotA, hours: simulationResults.hoursA },
      { ...slotB, hours: simulationResults.hoursB },
      { ...cardA, hours: simulationResults.hoursA },
      { ...cardB, hours: simulationResults.hoursB },
      mode
    );
    onClose();
  };

  const dayAName = schoolSettings.weekDays[slotA.dIdx]?.name || `Gün ${slotA.dIdx + 1}`;
  const dayBName = slotB ? schoolSettings.weekDays[slotB.dIdx]?.name || `Gün ${slotB.dIdx + 1}` : '';
  const hoursA = simulationResults?.hoursA || slotA.hours || cardA.hours || 1;
  const hoursB = simulationResults?.hoursB || slotB?.hours || cardB?.hours || 1;
  const formatPeriodRange = (p: number, h: number) => (h > 1 ? `${p + 1}-${p + h}. Saat` : `${p + 1}. Saat`);

  const scopeLabel =
    resolvedScope === 'class' ? 'Sınıf satırı' : resolvedScope === 'room' ? 'Derslik satırı' : 'Öğretmen satırı';

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-[9999]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Unified Light Institutional Modal Header */}
        <div className="bg-white px-5 py-4 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/80 flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-base tracking-tight text-slate-900 truncate">
                Takas ve Yer Değiştirme Analizi
              </h3>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {ownerEntity} ({scopeLabel}) içindeki derslerin çakışma ve kural kontrolü
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-slate-800 text-xs custom-scrollbar flex-1">
          {/* Same-row target lesson selector */}
          {sameRowScheduledSlots.length > 0 ? (
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5">
              <label className="font-bold text-slate-700 flex items-center justify-between text-xs">
                <span>Aynı Satırdan Hedef Ders Seçin</span>
                <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                  {sameRowScheduledSlots.length} aday ders
                </span>
              </label>
              <select
                value={selectedTargetIndex}
                onChange={(e) => setSelectedTargetIndex(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none"
              >
                {sameRowScheduledSlots.map((item, idx) => (
                  <option key={`${item.slot.dIdx}-${item.slot.pIdx}-${idx}`} value={idx}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Bu satırda yer değiştirilebilecek başka bir yerleşik ders bulunmuyor.</span>
            </div>
          )}

          {/* Cards Comparison Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Card A */}
            <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/35 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-indigo-200/60 pb-2">
                  <span className="font-bold text-indigo-950 text-xs">1. Kaynak Ders</span>
                  <span className="bg-white text-indigo-700 border border-indigo-200 font-bold px-2 py-0.5 rounded-md text-[11px] tabular-nums">
                    {hoursA} Saat
                  </span>
                </div>

                <div className="font-bold text-sm text-slate-900">{cardA.subject}</div>

                <div className="space-y-1.5 text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-semibold text-slate-700">Sınıf:</span>
                    <span className="truncate">{cardA.classes.join(', ') || '—'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-semibold text-slate-700">Öğretmen:</span>
                    <span className="truncate">{cardA.teachers.join(', ') || '—'}</span>
                  </div>
                  {cardA.rooms?.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold text-slate-700">Derslik:</span>
                      <span className="truncate">{cardA.rooms.join(', ')}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-semibold text-slate-700">Mevcut:</span>
                    <span className="text-indigo-700 font-semibold tabular-nums">
                      {dayAName} {formatPeriodRange(slotA.pIdx, hoursA)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-indigo-200/60 text-[11px] font-semibold text-indigo-800 flex items-center justify-between gap-2">
                <span>Yeni konumu:</span>
                <span className="bg-white px-2 py-0.5 rounded-md border border-indigo-200 tabular-nums">
                  {slotB ? `${dayBName} ${formatPeriodRange(slotB.pIdx, hoursA)}` : '—'}
                </span>
              </div>
            </div>

            {/* Card B */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    2. Hedef Ders
                    {currentTarget?.isLocked && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                        <Lock className="w-2.5 h-2.5" /> Kilitli
                      </span>
                    )}
                  </span>
                  <span className="bg-white text-slate-700 border border-slate-200 font-bold px-2 py-0.5 rounded-md text-[11px] tabular-nums">
                    {cardB ? `${hoursB} Saat` : '—'}
                  </span>
                </div>

                <div className="font-bold text-sm text-slate-900">
                  {cardB ? cardB.subject : 'Seçilmedi'}
                </div>

                {cardB && (
                  <div className="space-y-1.5 text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold text-slate-700">Sınıf:</span>
                      <span className="truncate">{cardB.classes.join(', ') || '—'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold text-slate-700">Öğretmen:</span>
                      <span className="truncate">{cardB.teachers.join(', ') || '—'}</span>
                    </div>
                    {cardB.rooms?.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-semibold text-slate-700">Derslik:</span>
                        <span className="truncate">{cardB.rooms.join(', ')}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold text-slate-700">Mevcut:</span>
                      <span className="text-slate-800 font-semibold tabular-nums">
                        {dayBName} {formatPeriodRange(slotB?.pIdx ?? 0, hoursB)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200 text-[11px] font-semibold text-slate-700 flex items-center justify-between gap-2">
                <span>Sonuç:</span>
                <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200 tabular-nums">
                  {simulationResults?.canDisplaceToPool
                    ? 'Dağıtım havuzuna alınır'
                    : `${dayAName} ${formatPeriodRange(slotA.pIdx, hoursB)}`}
                </span>
              </div>
            </div>
          </div>

          {/* Conflict Analysis Feedback Box */}
          {simulationResults && (
            <div
              className={`p-4 rounded-xl border ${
                simulationResults.canSwapSafely
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                  : simulationResults.canDisplaceToPool
                    ? 'bg-amber-50/85 border-amber-200 text-amber-950'
                    : 'bg-rose-50/85 border-rose-200 text-rose-950'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {simulationResults.canSwapSafely ? (
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : simulationResults.canDisplaceToPool ? (
                  <Inbox className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1.5 flex-1">
                  <div className="font-bold text-sm">
                    {simulationResults.canSwapSafely
                      ? 'Karşılıklı takas tamamen uygun'
                      : simulationResults.canDisplaceToPool
                        ? 'Doğrudan takas yapılamıyor — hedef ders havuza alınarak taşınabilir'
                        : 'Bu işlem kural veya çakışma nedeniyle engellendi'}
                  </div>

                  {simulationResults.canSwapSafely && (
                    <p className="text-emerald-800 text-xs leading-relaxed">
                      Her iki ders de tüm blok saatleri boyunca öğretmen, sınıf, derslik, kilit ve kapalı saat kurallarını karşılıyor.
                    </p>
                  )}

                  {simulationResults.canDisplaceToPool && (
                    <div className="space-y-1 text-xs text-amber-900">
                      <p className="leading-relaxed">
                        <strong>{cardA.subject}</strong> dersi hedef saate güvenle yerleşebilir.{' '}
                        <strong>{cardB?.subject}</strong> dersi kaynak saate dönemediği için dağıtım bekleyen havuz kartına dönüştürülür:
                      </p>
                      <ul className="space-y-1 pt-1">
                        {simulationResults.conflictsBtoA.map((c, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-amber-600 font-bold">•</span>
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {!simulationResults.canSwapSafely && !simulationResults.canDisplaceToPool && (
                    <ul className="space-y-1 text-xs text-rose-800">
                      {simulationResults.conflictsAtoB.map((c, i) => (
                        <li key={`a-${i}`} className="flex items-start gap-1.5">
                          <span className="text-rose-500 font-bold">•</span>
                          <span>{c}</span>
                        </li>
                      ))}
                      {simulationResults.conflictsBtoA.map((c, i) => (
                        <li key={`b-${i}`} className="flex items-start gap-1.5">
                          <span className="text-rose-400 font-bold">•</span>
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-5 py-3.5 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-700 hover:bg-slate-200/80 font-semibold text-xs transition-colors cursor-pointer"
          >
            Vazgeç
          </button>

          <button
            type="button"
            onClick={handleApply}
            disabled={
              !cardB ||
              !slotB ||
              !simulationResults ||
              (!simulationResults.canSwapSafely && !simulationResults.canDisplaceToPool)
            }
            className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-xs active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
              simulationResults?.canSwapSafely
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : simulationResults?.canDisplaceToPool
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-slate-300 text-slate-600'
            }`}
          >
            {simulationResults?.canDisplaceToPool ? (
              <Inbox className="w-4 h-4" />
            ) : (
              <ArrowLeftRight className="w-4 h-4" />
            )}
            <span>
              {simulationResults?.canSwapSafely
                ? 'Takası Uygula'
                : simulationResults?.canDisplaceToPool
                  ? 'Taşı ve Hedef Dersi Havuza Al'
                  : 'Takas Uygun Değil'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
