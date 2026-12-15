import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  Clock,
  User,
  Layers,
  MapPin,
  Lock,
  ArrowLeftRight,
  ChevronRight,
  Search,
  BookOpen,
  MoreVertical,
  Ban,
  AlertCircle,
  CheckCircle2,
  X
} from 'lucide-react';
import { MobileQuickActionTarget } from './MobileQuickActionSheet';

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
  onToggleLock: (entity: string, dIdx: number, pIdx: number) => void;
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
  constraints = {},
  evaluateDropTarget,
  onOpenQuickAction,
  movingCard,
  onCancelMove,
  onExecuteMoveToSlot
}) => {
  const [internalSelectedEntity, setInternalSelectedEntity] = useState<string>('');
  const selectedEntity = propSelectedEntity || internalSelectedEntity;
  const setSelectedEntity = (val: string) => {
    setInternalSelectedEntity(val);
    onSelectEntity?.(val);
  };
  const [selectedDayListIdx, setSelectedDayListIdx] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const entityList = useMemo(() => {
    if (previewType === 'teacher') return teachers;
    if (previewType === 'class') return classes;
    return rooms;
  }, [previewType, teachers, classes, rooms]);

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
        { id: 5, name: 'Cuma', active: true, periods: 8 }
      ];
    return rawDays.filter((d: any) => d.active);
  }, [schoolSettings]);

  // Clamp selectedDayListIdx if activeDays changes
  useEffect(() => {
    if (selectedDayListIdx >= activeDays.length && activeDays.length > 0) {
      setSelectedDayListIdx(0);
    }
  }, [activeDays.length, selectedDayListIdx]);

  const currentSchedule = useMemo(() => {
    if (!selectedEntity) return null;
    if (previewType === 'teacher') return schedules[selectedEntity];
    if (previewType === 'class') return classSchedules[selectedEntity];
    return roomSchedules[selectedEntity];
  }, [previewType, selectedEntity, schedules, classSchedules, roomSchedules]);

  const selectedDayObj = activeDays[selectedDayListIdx] || activeDays[0];
  // Use TRUE absolute day index (day.id - 1) so schedules match even when earlier days are inactive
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
          hours: h,
          span: h
        };
      }
      if (cellStr.includes('::')) {
        const parts = cellStr.split('::');
        return {
          subject: parts[1] || parts[0] || '',
          teachers: parts[0] ? [parts[0]] : [],
          classes: parts[0] ? [parts[0]] : [],
          rooms: [],
          hours: 1,
          span: 1
        };
      }
      const parts = cellStr.split('|');
      return {
        subject: parts[0] || '',
        teachers: parts[1] ? [parts[1]] : [],
        classes: parts[2] ? [parts[2]] : [],
        rooms: parts[3] ? [parts[3]] : [],
        hours: 1,
        span: 1
      };
    } catch {
      return { subject: cellStr, teachers: [], classes: [], rooms: [], hours: 1, span: 1 };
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

  // Pre-build constraint lookup for selected entity
  const entityClosedKeys = useMemo(() => {
    const typeKey = previewType === 'class' ? 'classes' : previewType === 'room' ? 'rooms' : 'teachers';
    return new Set(constraints?.[typeKey]?.[selectedEntity] || []);
  }, [constraints, previewType, selectedEntity]);

  // Evaluate moving card against a given target period when move mode is active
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
      cardData: { ...movingCard.cardData, hours: movingHours, span: movingHours }
    };
    return evaluateDropTarget(dragInfo, selectedEntity, absDayIdx, pIdx, cellStr || '', previewType);
  };

  return (
    <div className="flex flex-col h-full bg-slate-100 overflow-hidden">
      {/* Top Controls: Clean Light Institutional Mobile Header */}
      <div className="bg-white text-slate-900 p-3 shrink-0 border-b border-slate-200 space-y-2.5 shadow-2xs">
        {/* Entity Type Switcher */}
        <div className="grid grid-cols-3 bg-slate-100 p-1 rounded-xl border border-slate-200/80 gap-1">
          <button
            type="button"
            onClick={() => {
              setPreviewType('teacher');
              setSearchQuery('');
              if (movingCard) onCancelMove();
            }}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-colors text-center touch-manipulation ${
              previewType === 'teacher' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Öğretmenler
          </button>
          <button
            type="button"
            onClick={() => {
              setPreviewType('class');
              setSearchQuery('');
              if (movingCard) onCancelMove();
            }}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-colors text-center touch-manipulation ${
              previewType === 'class' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sınıflar
          </button>
          <button
            type="button"
            onClick={() => {
              setPreviewType('room');
              setSearchQuery('');
              if (movingCard) onCancelMove();
            }}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-colors text-center touch-manipulation ${
              previewType === 'room' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Derslikler
          </button>
        </div>

        {/* Entity Selector Dropdown & Quick Search */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <select
              value={selectedEntity}
              onChange={(e) => {
                setSelectedEntity(e.target.value);
                if (movingCard && e.target.value !== movingCard.entityName) {
                  onCancelMove();
                }
              }}
              className="w-full bg-slate-50 border border-slate-300 hover:border-indigo-400 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 appearance-none"
            >
              {filteredEntities.map((ent) => (
                <option key={ent} value={ent}>
                  {ent}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
              <ChevronRight className="w-4 h-4 rotate-90" />
            </div>
          </div>

          <div className="relative w-28 sm:w-36">
            <input
              type="text"
              placeholder="Filtrele..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-7 pr-6 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Day Selector Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scrollbar touch-pan-x">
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
                className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shrink-0 transition-colors touch-manipulation tabular-nums ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border border-slate-200/80'
                }`}
              >
                <span>{d.name?.substring(0, 3)}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-white text-slate-500 border border-slate-200/80'
                  }`}
                >
                  {dayLessonCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Move Mode Guidance Bar */}
      {movingCard && (
        <div className="bg-slate-900 text-white px-3.5 py-2.5 shadow-md flex items-center justify-between gap-2 shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-2 overflow-hidden">
            <ArrowLeftRight className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="text-xs truncate">
              <span className="font-bold">{movingCard.cardData.subject}</span>
              <span className="text-slate-300"> ({movingCard.cardData.hours || 1}s) — hedef saate dokunun</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelMove}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs shrink-0 transition-colors"
          >
            İptal
          </button>
        </div>
      )}

      {/* Daily Progress Summary */}
      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600 shrink-0">
        <div className="font-bold text-slate-800 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-indigo-600" />
          <span>{selectedDayObj?.name || 'Gün'} Ders Akışı</span>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          <span className="font-semibold text-slate-600">
            {dayStats.filled} / {dayStats.total} Ders
          </span>
          <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all"
              style={{ width: `${dayStats.total > 0 ? (dayStats.filled / dayStats.total) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Scroll-Safe Vertical Timeline List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
        {Array.from({ length: periodsCount }).map((_, pIdx) => {
          const periodNum = pIdx + 1;
          const timeSlot = lessonTimes[pIdx]
            ? `${lessonTimes[pIdx].start || ''}${lessonTimes[pIdx].end ? ` - ${lessonTimes[pIdx].end}` : ''}`
            : '';
          const cellStr = currentSchedule?.[absDayIdx]?.[pIdx];
          const cardData = parseCell(cellStr);
          const isClosed = entityClosedKeys.has(`${absDayIdx}-${pIdx}`);

          // Check lock using canonical hyphen key plus legacy underscore key and card entities
          const isLocked = Boolean(
            lockedCells[`${selectedEntity}-${absDayIdx}-${pIdx}`] ||
              lockedCells[`${selectedEntity}_${absDayIdx}_${pIdx}`] ||
              cardData?.teachers?.some((t: string) => lockedCells[`${t}-${absDayIdx}-${pIdx}`]) ||
              cardData?.classes?.some((c: string) => lockedCells[`${c}-${absDayIdx}-${pIdx}`]) ||
              cardData?.rooms?.some((r: string) => lockedCells[`${r}-${absDayIdx}-${pIdx}`])
          );

          const isCurrentlyMovingThis = Boolean(
            movingCard &&
              movingCard.entityName === selectedEntity &&
              movingCard.dayIdx === absDayIdx &&
              pIdx >= movingCard.periodIdx &&
              pIdx < movingCard.periodIdx + (movingCard.cardData?.hours || 1)
          );

          const moveEval = movingCard && !isCurrentlyMovingThis ? getMoveEvaluation(pIdx, cellStr) : null;

          // Compute real block span for quick action payload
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

          if (cardData) {
            const isInvalidTarget = Boolean(moveEval && moveEval.status === 'invalid');
            const isSwapTarget = Boolean(moveEval && moveEval.status === 'swap');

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
                      isLocked
                    });
                  }
                }}
                className={`relative bg-white rounded-xl p-3.5 border transition-colors touch-manipulation ${
                  isCurrentlyMovingThis
                    ? 'border-indigo-500 ring-2 ring-indigo-300 bg-indigo-50/40'
                    : isSwapTarget
                      ? 'border-amber-400 bg-amber-50/60 cursor-pointer'
                      : isInvalidTarget
                        ? 'border-rose-200 bg-rose-50/30 opacity-65 cursor-not-allowed'
                        : isLocked
                          ? 'border-amber-300 bg-amber-50/25 cursor-pointer'
                          : 'border-slate-200 hover:border-indigo-300 cursor-pointer'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                      {periodNum}
                    </span>
                    {timeSlot && (
                      <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {timeSlot}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isLocked && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200 inline-flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" /> Kilitli
                      </span>
                    )}

                    {moveEval ? (
                      moveEval.status === 'swap' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-600 text-white">
                          {moveEval.isPerfectSwap === false ? 'Taşı (Havuza Al)' : 'Takas Et'}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 inline-flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> Uygun Değil
                        </span>
                      )
                    ) : isCurrentlyMovingThis ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-600 text-white">
                        Taşınıyor
                      </span>
                    ) : (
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
                            isLocked
                          });
                        }}
                        className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors"
                        aria-label="Hızlı işlemler"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2">
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span className="truncate">{cardData.subject || 'Ders'}</span>
                    {blockSize > 1 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/70 tabular-nums shrink-0">
                        {blockSize}s
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center gap-2 flex-wrap text-xs text-slate-600 font-medium">
                    {previewType !== 'teacher' && cardData.teachers?.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3 h-3 text-slate-400" />
                        {cardData.teachers.join(', ')}
                      </span>
                    )}
                    {previewType !== 'class' && cardData.classes?.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Layers className="w-3 h-3 text-slate-400" />
                        {cardData.classes.join(', ')}
                      </span>
                    )}
                    {cardData.rooms?.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {cardData.rooms.join(', ')}
                      </span>
                    )}
                  </div>

                  {isInvalidTarget && moveEval?.reason && (
                    <div className="mt-2 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200/80 rounded-lg px-2 py-1">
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
              className={`rounded-xl p-3 border transition-colors touch-manipulation flex items-center justify-between gap-2 ${
                isValidEmptyTarget
                  ? 'border-emerald-400 bg-emerald-50/75 hover:bg-emerald-50 cursor-pointer ring-1 ring-emerald-300'
                  : isInvalidEmptyTarget
                    ? 'border-rose-200 bg-rose-50/40 text-rose-700 opacity-70 cursor-not-allowed'
                    : isClosed
                      ? 'border-rose-200/80 bg-rose-50/40 text-rose-700'
                      : 'border-dashed border-slate-300 bg-white/70 text-slate-500'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center shrink-0 tabular-nums ${
                    isValidEmptyTarget
                      ? 'bg-emerald-600 text-white'
                      : isClosed
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {periodNum}
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-bold truncate ${
                      isValidEmptyTarget
                        ? 'text-emerald-900'
                        : isClosed
                          ? 'text-rose-800'
                          : 'text-slate-600'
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
                  {timeSlot && <div className="text-[10px] text-slate-400 tabular-nums">{timeSlot}</div>}
                </div>
              </div>

              {isValidEmptyTarget ? (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-xs shrink-0 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Yerleştir
                </span>
              ) : isClosed ? (
                <span className="text-[11px] font-semibold text-rose-600 inline-flex items-center gap-1 shrink-0">
                  <Ban className="w-3.5 h-3.5" /> Kapalı
                </span>
              ) : (
                <span className="text-[11px] font-medium text-slate-400 shrink-0">Boş</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
