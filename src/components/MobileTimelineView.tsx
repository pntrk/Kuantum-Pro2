import React, { useState, useMemo, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  Clock,
  User,
  Layers,
  MapPin,
  Lock,
  Unlock,
  ArrowLeftRight,
  ChevronDown,
  Search,
  MoreVertical,
  Ban,
  AlertCircle,
  CheckCircle2,
  Check,
  LayoutList,
  Wand2,
  X,
} from 'lucide-react';
import { MobileQuickActionTarget } from './MobileQuickActionSheet';
import { getSubjectColorSpec } from '../utils/subjectColors';
import { isCardBlockLocked } from '../utils/cardLockUtils';

interface MobileTimelineViewProps {
  previewType: 'teacher' | 'class' | 'room';
  setPreviewType: (type: 'teacher' | 'class' | 'room') => void;
  selectedEntity?: string;
  onSelectEntity?: (name: string) => void;
  teachers: string[];
  classes: string[];
  rooms: string[];
  schedules: Record<string, any>;
  classSchedules: Record<string, any>;
  roomSchedules: Record<string, any>;
  schoolSettings: any;
  lockedCells: Record<string, boolean>;
  unplacedCourses?: any[];
  isDistributing?: boolean;
  onAutoDistribute?: () => void;
  constraints?: {
    teachers?: Record<string, string[]>;
    classes?: Record<string, string[]>;
    rooms?: Record<string, string[]>;
    subjects?: Record<string, string[]>;
  };
  evaluateDropTarget?: (
    dragInfo: any,
    destEntity: string,
    targetDIdx: number,
    targetPIdx: number,
    existingValue?: any,
    overrideEntityType?: 'teacher' | 'class' | 'room' | 'subject'
  ) => { status: 'valid' | 'swap' | 'invalid'; isSwap: boolean; reason?: string; isPerfectSwap?: boolean };
  onToggleLock: (entity: string, dIdx: number, pIdx: number, blockSize?: number, cardData?: any) => void;
  onOpenQuickAction: (target: MobileQuickActionTarget) => void;
  movingCard: MobileQuickActionTarget | null;
  onCancelMove: () => void;
  onExecuteMoveToSlot: (targetDayIdx: number, targetPeriodIdx: number) => void;
}

export const MobileTimelineView: React.FC<MobileTimelineViewProps> = ({
  previewType,
  setPreviewType,
  selectedEntity: propSelectedEntity,
  onSelectEntity,
  teachers = [],
  classes = [],
  rooms = [],
  schedules = {},
  classSchedules = {},
  roomSchedules = {},
  schoolSettings,
  lockedCells = {},
  unplacedCourses = [],
  isDistributing = false,
  onAutoDistribute,
  constraints = {},
  evaluateDropTarget,
  onToggleLock,
  onOpenQuickAction,
  movingCard,
  onCancelMove,
  onExecuteMoveToSlot,
}) => {
  const [internalSelectedEntity, setInternalSelectedEntity] = useState<string>('');
  const selectedEntity = propSelectedEntity || internalSelectedEntity;
  const setSelectedEntity = (val: string) => {
    setInternalSelectedEntity(val);
    onSelectEntity?.(val);
  };
  const [selectedDayListIdx, setSelectedDayListIdx] = useState<number>(0);
  const [entitySheetOpen, setEntitySheetOpen] = useState(false);
  const [poolSheetOpen, setPoolSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const entityList = useMemo(() => {
    if (previewType === 'teacher') return teachers;
    if (previewType === 'class') return classes;
    return rooms;
  }, [previewType, teachers, classes, rooms]);

  const activeMasterMap = useMemo(() => {
    if (previewType === 'teacher') return schedules;
    if (previewType === 'class') return classSchedules;
    return roomSchedules;
  }, [previewType, schedules, classSchedules, roomSchedules]);

  useEffect(() => {
    if (propSelectedEntity && entityList.includes(propSelectedEntity)) {
      setInternalSelectedEntity(propSelectedEntity);
    }
  }, [propSelectedEntity, entityList]);

  useEffect(() => {
    if (!selectedEntity || !entityList.includes(selectedEntity)) {
      if (entityList.length > 0) {
        setSelectedEntity(entityList[0]);
      }
    }
  }, [previewType, entityList, selectedEntity]);

  const filteredEntities = useMemo(() => {
    if (!searchQuery.trim()) return entityList;
    const q = searchQuery.toLocaleLowerCase('tr-TR');
    return entityList.filter((e) => e.toLocaleLowerCase('tr-TR').includes(q));
  }, [entityList, searchQuery]);

  const activeDays = useMemo(() => {
    const rawDays =
      schoolSettings?.weekDays || [
        { id: 1, name: 'Pazartesi', active: true, periods: 8 },
        { id: 2, name: 'Salı', active: true, periods: 8 },
        { id: 3, name: 'Çarşamba', active: true, periods: 8 },
        { id: 4, name: 'Perşembe', active: true, periods: 8 },
        { id: 5, name: 'Cuma', active: true, periods: 8 },
      ];
    return rawDays.filter((d: any) => d.active);
  }, [schoolSettings]);

  useEffect(() => {
    if (selectedDayListIdx >= activeDays.length && activeDays.length > 0) {
      setSelectedDayListIdx(0);
    }
  }, [activeDays.length, selectedDayListIdx]);

  const currentSchedule = useMemo(() => {
    if (!selectedEntity) return null;
    return activeMasterMap?.[selectedEntity] || null;
  }, [activeMasterMap, selectedEntity]);

  const countEntityWeeklyHours = (ent: string) => {
    const sched = activeMasterMap?.[ent];
    if (!sched) return 0;
    let total = 0;
    activeDays.forEach((d: any, idx: number) => {
      const dAbs = d.id ? d.id - 1 : idx;
      const pCount = d.periods || schoolSettings?.periodsPerDay || 8;
      for (let p = 0; p < pCount; p++) {
        if (sched[dAbs]?.[p]) total++;
      }
    });
    return total;
  };

  const selectedEntityWeeklyHours = useMemo(
    () => (selectedEntity ? countEntityWeeklyHours(selectedEntity) : 0),
    [selectedEntity, activeMasterMap, activeDays]
  );

  const selectedDayObj = activeDays[selectedDayListIdx] || activeDays[0];
  const absDayIdx = selectedDayObj ? (selectedDayObj.id ? selectedDayObj.id - 1 : selectedDayListIdx) : 0;
  const periodsCount = selectedDayObj?.periods || schoolSettings?.periodsPerDay || 8;
  const lessonTimes = schoolSettings?.lessonTimes || schoolSettings?.periodTimes || [];

  const parseCell = (cellStr: string | null | undefined) => {
    if (!cellStr || typeof cellStr !== 'string') return null;
    try {
      if (cellStr.startsWith('{')) {
        const parsed = JSON.parse(cellStr);
        const h = parsed.hours || parsed.span || 1;
        return {
          id: parsed.id,
          subject: parsed.subject || '',
          teachers: Array.isArray(parsed.teachers) ? parsed.teachers : parsed.teacher ? [parsed.teacher] : [],
          classes: Array.isArray(parsed.classes) ? parsed.classes : parsed.cls ? [parsed.cls] : [],
          rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
          isElective: Boolean(parsed.isElective),
          hours: h,
          span: h,
        };
      }
      if (cellStr.includes('::')) {
        const parts = cellStr.split('::');
        return {
          subject: parts[1] || parts[0] || '',
          teachers: parts[0] ? [parts[0]] : [],
          classes: parts[0] ? [parts[0]] : [],
          rooms: [],
          isElective: false,
          hours: 1,
          span: 1,
        };
      }
      const parts = cellStr.split('|');
      return {
        subject: parts[0] || '',
        teachers: parts[1] ? [parts[1]] : [],
        classes: parts[2] ? [parts[2]] : [],
        rooms: parts[3] ? [parts[3]] : [],
        isElective: false,
        hours: 1,
        span: 1,
      };
    } catch {
      return { subject: cellStr, teachers: [], classes: [], rooms: [], isElective: false, hours: 1, span: 1 };
    }
  };

  const dayStats = useMemo(() => {
    if (!currentSchedule) return { filled: 0, total: periodsCount };
    let filled = 0;
    for (let p = 0; p < periodsCount; p++) {
      if (currentSchedule[absDayIdx]?.[p]) filled++;
    }
    return { filled, total: periodsCount };
  }, [currentSchedule, absDayIdx, periodsCount]);

  const entityClosedKeys = useMemo(() => {
    const typeKey = previewType === 'class' ? 'classes' : previewType === 'room' ? 'rooms' : 'teachers';
    return new Set(constraints?.[typeKey]?.[selectedEntity] || []);
  }, [constraints, previewType, selectedEntity]);

  const getMoveEvaluation = (pIdx: number, cellStr: string | null | undefined) => {
    if (!movingCard) return null;
    if (movingCard.entityName !== selectedEntity || movingCard.entityType !== previewType) {
      return { status: 'invalid' as const, isSwap: false, reason: 'Yalnızca aynı satırda taşınabilir' };
    }
    if (!evaluateDropTarget) {
      return { status: (cellStr ? 'swap' : 'valid') as 'valid' | 'swap', isSwap: Boolean(cellStr) };
    }
    const movingHours = movingCard.cardData?.hours || 1;
    const dragInfo = {
      source: 'timetable' as const,
      sourceEntity: movingCard.entityName,
      dIdx: movingCard.dayIdx,
      pIdx: movingCard.periodIdx,
      blockSize: movingHours,
      targetValue: movingCard.cardStr,
      cardData: { ...movingCard.cardData, hours: movingHours, span: movingHours },
    };
    return evaluateDropTarget(dragInfo, selectedEntity, absDayIdx, pIdx, cellStr || '', previewType);
  };

  const entityLabel = previewType === 'teacher' ? 'Öğretmen' : previewType === 'class' ? 'Sınıf' : 'Derslik';

  return (
    <div className="flex flex-col h-full bg-[#F7F6F2] text-[#141926] overflow-hidden relative">
      {/* Top Controls: Warm Porcelain Mobile Header */}
      <div className="bg-white px-3 py-2.5 shrink-0 border-b border-[#E6E3DC] space-y-2.5">
        {/* Segmented Entity Type Switcher */}
        <div className="grid grid-cols-3 bg-[#F0EFEA] p-1 rounded-xl border border-[#E6E3DC] gap-1">
          {(
            [
              { id: 'teacher', label: 'Öğretmenler' },
              { id: 'class', label: 'Sınıflar' },
              { id: 'room', label: 'Derslikler' },
            ] as const
          ).map((seg) => {
            const active = previewType === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => {
                  setPreviewType(seg.id);
                  setSearchQuery('');
                  if (movingCard) onCancelMove();
                }}
                className={`min-h-[36px] px-2 rounded-lg text-xs transition-colors text-center touch-manipulation cursor-pointer ${
                  active
                    ? 'bg-[#26356B] text-white font-bold shadow-2xs'
                    : 'text-[#5A6275] hover:text-[#141926] font-medium'
                }`}
              >
                {seg.label}
              </button>
            );
          })}
        </div>

        {/* Entity Picker Sheet Trigger + Mobile Pool Sheet Trigger */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setEntitySheetOpen(true);
            }}
            className="btn-tactile flex-1 min-h-[44px] bg-[#F7F6F2] hover:bg-[#F0EFEA] border border-[#E2DED5] rounded-xl px-3 flex items-center justify-between gap-2 text-left cursor-pointer touch-manipulation min-w-0"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-[#717889] leading-none">{entityLabel}</div>
              <div className="text-xs sm:text-sm font-bold text-[#141926] truncate mt-0.5">
                {selectedEntity || `${entityLabel} seçin`}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-mono tabular-nums font-semibold text-[#26356B]">
                {selectedEntityWeeklyHours}s
              </span>
              <ChevronDown className="w-4 h-4 text-[#717889]" />
            </div>
          </button>

          {unplacedCourses.length > 0 && (
            <button
              type="button"
              onClick={() => setPoolSheetOpen(true)}
              className="btn-tactile min-h-[44px] px-3 rounded-xl bg-[#FEF7EC] hover:bg-[#FDEFD9] border border-[#E7C697] text-[#78350F] text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation whitespace-nowrap"
              title="Dağıtım Havuzundaki Bekleyen Dersler"
            >
              <LayoutList className="w-4 h-4 text-[#B45309]" />
              <span>Havuz</span>
              <span className="font-mono tabular-nums font-bold">{unplacedCourses.length}</span>
            </button>
          )}
        </div>

        {/* Horizontal Day Selector Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 hide-scrollbar touch-pan-x">
          {activeDays.map((d: any, listIdx: number) => {
            const dAbsIdx = d.id ? d.id - 1 : listIdx;
            const dPeriods = d.periods || schoolSettings?.periodsPerDay || 8;
            let dayLessonCount = 0;
            if (currentSchedule) {
              for (let p = 0; p < dPeriods; p++) {
                if (currentSchedule[dAbsIdx]?.[p]) dayLessonCount++;
              }
            }
            const isSelected = selectedDayListIdx === listIdx;

            return (
              <button
                type="button"
                key={d.id || listIdx}
                onClick={() => setSelectedDayListIdx(listIdx)}
                className={`min-h-[38px] px-3 rounded-xl text-xs flex items-center gap-1.5 shrink-0 transition-colors touch-manipulation tabular-nums cursor-pointer ${
                  isSelected
                    ? 'bg-[#26356B] text-white font-bold shadow-2xs'
                    : 'bg-[#F7F6F2] hover:bg-[#F0EFEA] text-[#4B5263] border border-[#E6E3DC] font-medium'
                }`}
              >
                <span>{d.name?.substring(0, 3)}</span>
                <span
                  className={`text-[10.5px] font-mono font-semibold ${
                    isSelected ? 'text-white/80' : 'text-[#717889]'
                  }`}
                >
                  {dayLessonCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Progress Summary Strip */}
      <div className="px-3.5 py-2 bg-[#F7F6F2] border-b border-[#E6E3DC] flex items-center justify-between text-xs text-[#4B5263] shrink-0">
        <div className="font-bold text-[#141926] flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#26356B]" />
          <span>{selectedDayObj?.name || 'Gün'} Ders Akışı</span>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          <span className="font-mono font-semibold text-[#5A6275] text-[11px]">
            {dayStats.filled}/{dayStats.total} Ders
          </span>
          <div className="w-16 h-1.5 bg-[#E6E3DC] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#26356B] rounded-full transition-all duration-200"
              style={{ width: `${dayStats.total > 0 ? (dayStats.filled / dayStats.total) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Scroll-Safe Vertical Daily Pastel Cards */}
      <div className={`flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar ${movingCard ? 'pb-24' : 'pb-6'}`}>
        {Array.from({ length: periodsCount }).map((_, pIdx) => {
          const periodNum = pIdx + 1;
          const timeSlot = lessonTimes[pIdx]
            ? `${lessonTimes[pIdx].start || ''}${lessonTimes[pIdx].end ? ` - ${lessonTimes[pIdx].end}` : ''}`
            : '';
          const cellStr = currentSchedule?.[absDayIdx]?.[pIdx];
          const cardData = parseCell(cellStr);
          const isClosed = entityClosedKeys.has(`${absDayIdx}-${pIdx}`);

          let blockStartP = pIdx;
          let blockSize = cardData?.hours || 1;
          if (cellStr && currentSchedule?.[absDayIdx]) {
            while (blockStartP > 0 && currentSchedule[absDayIdx][blockStartP - 1] === cellStr) {
              blockStartP--;
            }
            let count = 1;
            while (blockStartP + count < periodsCount && currentSchedule[absDayIdx][blockStartP + count] === cellStr) {
              count++;
            }
            blockSize = count;
          }

          const isLocked = cardData
            ? isCardBlockLocked(lockedCells, cardData, absDayIdx, blockStartP, blockSize, selectedEntity)
            : Boolean(
                lockedCells[`${selectedEntity}-${absDayIdx}-${pIdx}`] ||
                  lockedCells[`${selectedEntity}_${absDayIdx}_${pIdx}`]
              );

          const isCurrentlyMovingThis = Boolean(
            movingCard &&
              movingCard.entityName === selectedEntity &&
              movingCard.dayIdx === absDayIdx &&
              pIdx >= movingCard.periodIdx &&
              pIdx < movingCard.periodIdx + (movingCard.cardData?.hours || 1)
          );

          const moveEval = movingCard && !isCurrentlyMovingThis ? getMoveEvaluation(pIdx, cellStr) : null;

          if (cardData) {
            const isInvalidTarget = Boolean(moveEval && moveEval.status === 'invalid');
            const isSwapTarget = Boolean(moveEval && moveEval.status === 'swap');
            const pastel = getSubjectColorSpec(cardData.subject, cardData.isElective);

            return (
              <div
                key={pIdx}
                onClick={() => {
                  if (movingCard) {
                    if (isCurrentlyMovingThis) {
                      onCancelMove();
                      return;
                    }
                    if (!isInvalidTarget) {
                      onExecuteMoveToSlot(absDayIdx, blockStartP);
                    }
                  } else {
                    onOpenQuickAction({
                      entityType: previewType,
                      entityName: selectedEntity,
                      dayIdx: absDayIdx,
                      dayName: selectedDayObj?.name || '',
                      periodIdx: blockStartP,
                      periodNumber: blockStartP + 1,
                      periodTime: timeSlot,
                      cardStr: cellStr,
                      cardData: { ...cardData, hours: blockSize, span: blockSize },
                      isLocked,
                    });
                  }
                }}
                className={`relative rounded-2xl p-3.5 border transition-all duration-150 touch-manipulation ${
                  isCurrentlyMovingThis
                    ? 'border-[#26356B] ring-2 ring-[#C7D0EE] bg-[#EDF0FA]'
                    : isSwapTarget
                      ? 'border-[#D99B43] bg-[#FEF7EC] cursor-pointer'
                      : isInvalidTarget
                        ? 'border-[#F0D3D7] bg-[#FEF2F2]/40 opacity-55 cursor-not-allowed'
                        : `${pastel.cardClass} cursor-pointer active:scale-[0.99]`
                } ${isLocked && !isCurrentlyMovingThis ? 'ring-1 ring-[#B45309]/40 ring-inset' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-white/85 border border-black/[0.06] text-[#141926] font-mono font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                      {periodNum}
                    </span>
                    {timeSlot && (
                      <span className="text-[11px] font-mono opacity-75 flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {timeSlot}
                      </span>
                    )}
                    {isLocked && (
                      <span className="text-[10.5px] font-semibold text-[#92400E] inline-flex items-center gap-0.5">
                        · <Lock className="w-3 h-3" /> Kilitli
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {moveEval ? (
                      moveEval.status === 'swap' ? (
                        <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg bg-[#B45309] text-white">
                          {moveEval.isPerfectSwap === false ? 'Taşı (Havuza Al)' : 'Takas Et'}
                        </span>
                      ) : (
                        <span className="text-[10.5px] font-semibold text-[#B91C1C] inline-flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> Uygun Değil
                        </span>
                      )
                    ) : isCurrentlyMovingThis ? (
                      <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg bg-[#26356B] text-white">
                        Taşınıyor
                      </span>
                    ) : (
                      <div className="flex items-center gap-1 -mr-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLock(selectedEntity, absDayIdx, blockStartP, blockSize, {
                              ...cardData,
                              hours: blockSize,
                              span: blockSize,
                            });
                          }}
                          className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors touch-manipulation cursor-pointer ${
                            isLocked
                              ? 'bg-[#FEF7EC] border border-[#E7C697] text-[#B45309] hover:bg-[#FDEFD9]'
                              : 'bg-white/65 border border-black/[0.06] text-[#5A6275] hover:text-[#B45309] hover:bg-[#FEF7EC]'
                          }`}
                          aria-label={isLocked ? 'Ders bloğu kilidini aç' : 'Ders bloğunu kilitle'}
                          title={isLocked ? 'Kilidi Aç' : 'Kartı Kilitle'}
                        >
                          {isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4 opacity-75" />}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenQuickAction({
                              entityType: previewType,
                              entityName: selectedEntity,
                              dayIdx: absDayIdx,
                              dayName: selectedDayObj?.name || '',
                              periodIdx: blockStartP,
                              periodNumber: blockStartP + 1,
                              periodTime: timeSlot,
                              cardStr: cellStr,
                              cardData: { ...cardData, hours: blockSize, span: blockSize },
                              isLocked,
                            });
                          }}
                          className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/[0.05] flex items-center justify-center opacity-75 hover:opacity-100 transition-opacity touch-manipulation cursor-pointer"
                          aria-label="Hızlı işlemler"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-2">
                  <div className="text-[14.5px] font-bold flex items-center justify-between gap-2">
                    <span className="truncate">{cardData.subject || 'Ders'}</span>
                    {blockSize > 1 && (
                      <span className={`text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${pastel.metaChipClass}`}>
                        {blockSize}s
                      </span>
                    )}
                  </div>

                  <div className={`mt-1 flex items-center gap-2 flex-wrap text-xs font-medium ${pastel.subTextClass}`}>
                    {previewType !== 'teacher' && cardData.teachers?.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3 h-3 opacity-70" />
                        {cardData.teachers.join(', ')}
                      </span>
                    )}
                    {previewType !== 'class' && cardData.classes?.length > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Layers className="w-3 h-3 opacity-70" />
                        {cardData.classes.join(', ')}
                      </span>
                    )}
                    {cardData.rooms?.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        · <MapPin className="w-3 h-3 opacity-70" />
                        {cardData.rooms.join(', ')}
                      </span>
                    )}
                  </div>

                  {isInvalidTarget && moveEval?.reason && (
                    <div className="mt-2 text-[11px] font-medium text-[#B91C1C] bg-white/80 border border-[#F0D3D7] rounded-lg px-2.5 py-1">
                      {moveEval.reason}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          // EMPTY OR CLOSED SLOT
          const isValidEmptyTarget = Boolean(moveEval && moveEval.status === 'valid');
          const isInvalidEmptyTarget = Boolean(moveEval && moveEval.status === 'invalid');

          return (
            <div
              key={pIdx}
              onClick={() => {
                if (movingCard && !isInvalidEmptyTarget) {
                  onExecuteMoveToSlot(absDayIdx, pIdx);
                }
              }}
              className={`rounded-2xl p-3 border transition-colors touch-manipulation flex items-center justify-between gap-2 min-h-[56px] ${
                isValidEmptyTarget
                  ? 'border-[#15694B] bg-[#EDF6F0] cursor-pointer ring-1 ring-[#A6D4B8]'
                  : isInvalidEmptyTarget
                    ? 'border-[#F0D3D7] bg-[#FEF2F2]/40 text-[#991B1B] opacity-60 cursor-not-allowed'
                    : isClosed
                      ? 'border-[#F0D3D7] bg-[#FEF2F2]/60 text-[#991B1B]'
                      : 'border-dashed border-[#D5D0C5] bg-white/75 text-[#717889]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-lg font-mono font-bold text-xs flex items-center justify-center shrink-0 tabular-nums ${
                    isValidEmptyTarget
                      ? 'bg-[#15694B] text-white'
                      : isClosed
                        ? 'bg-[#FBF0F1] text-[#B91C1C]'
                        : 'bg-[#F0EFEA] text-[#5A6275]'
                  }`}
                >
                  {periodNum}
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold truncate ${
                      isValidEmptyTarget
                        ? 'text-[#14432E]'
                        : isClosed
                          ? 'text-[#991B1B]'
                          : 'text-[#5A6275]'
                    }`}
                  >
                    {isValidEmptyTarget
                      ? 'Bu boş saate yerleştir'
                      : isInvalidEmptyTarget
                        ? moveEval?.reason || 'Bu saate taşınamaz'
                        : isClosed
                          ? `${periodNum}. Ders Kapalı (Kısıtlı)`
                          : `${periodNum}. Ders Boş`}
                  </div>
                  {timeSlot && <div className="text-[10.5px] font-mono text-[#8B91A1] tabular-nums">{timeSlot}</div>}
                </div>
              </div>

              {isValidEmptyTarget ? (
                <span className="px-3 py-1.5 rounded-xl bg-[#15694B] text-white font-semibold text-xs shrink-0 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Yerleştir
                </span>
              ) : isClosed ? (
                <span className="text-[11px] font-semibold text-[#B91C1C] inline-flex items-center gap-1 shrink-0">
                  <Ban className="w-3.5 h-3.5" /> Kapalı
                </span>
              ) : (
                <span className="text-[11px] font-medium text-[#949BAA] shrink-0">Boş</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Thumb-Zone Floating Move Bar (anchored at bottom natural reach zone) */}
      <AnimatePresence>
        {movingCard && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-2.5 left-3 right-3 z-30 bg-[#141926] text-white px-3.5 py-2.5 rounded-2xl shadow-xl border border-white/10 flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#26356B] text-white flex items-center justify-center shrink-0">
                <ArrowLeftRight className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  {movingCard.cardData.subject}{' '}
                  <span className="font-mono text-white/70">({movingCard.cardData.hours || 1}s)</span>
                </div>
                <div className="text-[10.5px] text-white/70 truncate">
                  Yeşil boş saate veya kehribar takasa dokunun
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelMove}
              className="min-h-[38px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs shrink-0 transition-colors cursor-pointer"
            >
              İptal
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Searchable Entity Picker Bottom Sheet */}
      <AnimatePresence>
        {entitySheetOpen && (
          <div className="fixed inset-0 z-[260] flex items-end justify-center bg-[#141926]/45 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setEntitySheetOpen(false)} />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-lg bg-white rounded-t-3xl shadow-2xl border-t border-[#E6E3DC] overflow-hidden flex flex-col max-h-[82vh] z-10"
            >
              <div className="w-10 h-1 bg-[#D5D0C5] rounded-full mx-auto mt-2.5 mb-1 shrink-0" />
              <div className="px-4 py-3 border-b border-[#ECE9E2] flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#141926]">{entityLabel} Seçin</h3>
                <button
                  type="button"
                  onClick={() => setEntitySheetOpen(false)}
                  className="w-9 h-9 rounded-xl hover:bg-[#F7F6F2] text-[#717889] flex items-center justify-center cursor-pointer"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 bg-[#F7F6F2] border-b border-[#ECE9E2]">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#717889] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`${entityLabel} ara...`}
                    autoFocus
                    className="w-full h-11 pl-9 pr-9 rounded-xl bg-white border border-[#E2DED5] focus:border-[#26356B] outline-none text-xs text-[#141926]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#717889]"
                      aria-label="Temizle"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-[#F0EFEA] pb-safe">
                {filteredEntities.map((ent) => {
                  const isSel = ent === selectedEntity;
                  const hrs = countEntityWeeklyHours(ent);
                  return (
                    <button
                      key={ent}
                      type="button"
                      onClick={() => {
                        setSelectedEntity(ent);
                        if (movingCard && ent !== movingCard.entityName) {
                          onCancelMove();
                        }
                        setEntitySheetOpen(false);
                      }}
                      className={`w-full min-h-[48px] px-4 py-2.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSel ? 'bg-[#EDF0FA] text-[#26356B] font-bold' : 'text-[#141926] hover:bg-[#F7F6F2] font-medium'
                      }`}
                    >
                      <span className="truncate">{ent}</span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono tabular-nums text-[#717889]">{hrs}s</span>
                        {isSel && <Check className="w-4 h-4 text-[#26356B]" />}
                      </span>
                    </button>
                  );
                })}
                {filteredEntities.length === 0 && (
                  <div className="py-10 text-center text-xs text-[#717889]">Sonuç bulunamadı.</div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Unplaced Pool Drawer */}
      <AnimatePresence>
        {poolSheetOpen && (
          <div className="fixed inset-0 z-[260] flex items-end justify-center bg-[#141926]/45 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setPoolSheetOpen(false)} />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-lg bg-white rounded-t-3xl shadow-2xl border-t border-[#E6E3DC] overflow-hidden flex flex-col max-h-[82vh] z-10"
            >
              <div className="w-10 h-1 bg-[#D5D0C5] rounded-full mx-auto mt-2.5 mb-1 shrink-0" />
              <div className="px-4 py-3 border-b border-[#ECE9E2] flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#141926]">
                    Dağıtım Havuzu <span className="font-mono text-[#26356B]">({unplacedCourses.length})</span>
                  </h3>
                  <p className="text-[11px] text-[#717889]">Yerleşmeyi bekleyen ders blokları</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPoolSheetOpen(false)}
                  className="w-9 h-9 rounded-xl hover:bg-[#F7F6F2] text-[#717889] flex items-center justify-center cursor-pointer"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2 bg-[#F7F6F2]">
                {unplacedCourses.map((card: any) => {
                  const spec = getSubjectColorSpec(card.subject, card.isElective);
                  return (
                    <div key={card.id} className={`rounded-2xl border p-3 ${spec.cardClass}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate">{card.subject}</span>
                        <span className={`text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${spec.metaChipClass}`}>
                          {card.hours || 1}s
                        </span>
                      </div>
                      <div className={`text-[11px] mt-1 font-medium ${spec.subTextClass}`}>
                        {(card.teachers || []).join(', ') || 'Öğretmen yok'} · {(card.classes || []).join(', ') || 'Sınıf yok'}
                      </div>
                    </div>
                  );
                })}
              </div>
              {onAutoDistribute && unplacedCourses.length > 0 && (
                <div className="p-3 bg-white border-t border-[#ECE9E2] pb-safe">
                  <button
                    type="button"
                    disabled={isDistributing}
                    onClick={() => {
                      setPoolSheetOpen(false);
                      onAutoDistribute();
                    }}
                    className="btn-tactile w-full min-h-[46px] rounded-xl bg-[#26356B] hover:bg-[#1B2652] disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Wand2 className={`w-4 h-4 ${isDistributing ? 'animate-spin' : ''}`} />
                    <span>{isDistributing ? 'Dağıtılıyor...' : 'Otomatik Dağıtımı Başlat'}</span>
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
