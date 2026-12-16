import React, { useState, useMemo, useEffect, useRef } from 'react';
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
  ChevronLeft,
  ChevronRight,
  Search,
  MoreVertical,
  Ban,
  AlertCircle,
  CheckCircle2,
  Check,
  LayoutList,
  LayoutGrid,
  Wand2,
  Undo2,
  Eye,
  EyeOff,
  PlusCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import { MobileQuickActionTarget } from './MobileQuickActionSheet';
import { getSubjectColorSpec } from '../utils/subjectColors';
import { isCardBlockLocked } from '../utils/cardLockUtils';
import { SOFT_CONSTRAINT_PRESETS, SoftConstraintProfile } from '../types/saas';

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
  onRedistributeUnlocked?: () => void;
  softProfile?: SoftConstraintProfile;
  onUpdateSoftProfile?: (profile: SoftConstraintProfile) => void;
  canUndo?: boolean;
  onUndo?: () => void;
  onStartPlacePoolCard?: (card: any) => void;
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

interface DayTimelineBlock {
  startP: number;
  endP: number;
  blockSize: number;
  cellStr: string | null;
  cardData: any | null;
  isClosed: boolean;
}

function parseCell(cellStr: string | null | undefined) {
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
        isElective: Boolean(parsed.isElective || parsed.isElectiveGroup),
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
  onRedistributeUnlocked,
  softProfile,
  onUpdateSoftProfile,
  canUndo = false,
  onUndo,
  onStartPlacePoolCard,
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
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [hideEmptySlots, setHideEmptySlots] = useState<boolean>(false);
  const [entitySheetOpen, setEntitySheetOpen] = useState(false);
  const [poolSheetOpen, setPoolSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [poolSearchQuery, setPoolSearchQuery] = useState<string>('');

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const sheetTouchYRef = useRef<number | null>(null);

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

  // If moving/placing a card, automatically switch to Day view and show empty slots so green targets are visible
  useEffect(() => {
    if (movingCard) {
      setViewMode('day');
      setHideEmptySlots(false);
    }
  }, [movingCard]);

  const filteredEntities = useMemo(() => {
    if (!searchQuery.trim()) return entityList;
    const q = searchQuery.toLocaleLowerCase('tr-TR');
    return entityList.filter((e) => e.toLocaleLowerCase('tr-TR').includes(q));
  }, [entityList, searchQuery]);

  const filteredPoolCourses = useMemo(() => {
    if (!poolSearchQuery.trim()) return unplacedCourses;
    const q = poolSearchQuery.toLocaleLowerCase('tr-TR');
    return unplacedCourses.filter((c: any) => {
      const hay = `${c.subject || ''} ${(c.teachers || []).join(' ')} ${(c.classes || []).join(' ')} ${(c.rooms || []).join(' ')}`.toLocaleLowerCase('tr-TR');
      return hay.includes(q);
    });
  }, [unplacedCourses, poolSearchQuery]);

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

  const currentEntityIndex = entityList.indexOf(selectedEntity);
  const handleStepEntity = (delta: number) => {
    if (entityList.length <= 1) return;
    const nextIdx = (currentEntityIndex + delta + entityList.length) % entityList.length;
    const nextEnt = entityList[nextIdx];
    if (nextEnt) {
      setSelectedEntity(nextEnt);
      if (movingCard && nextEnt !== movingCard.entityName) {
        onCancelMove();
      }
    }
  };

  const selectedDayObj = activeDays[selectedDayListIdx] || activeDays[0];
  const absDayIdx = selectedDayObj ? (selectedDayObj.id ? selectedDayObj.id - 1 : selectedDayListIdx) : 0;
  const periodsCount = selectedDayObj?.periods || schoolSettings?.periodsPerDay || 8;
  const lessonTimes = schoolSettings?.lessonTimes || schoolSettings?.periodTimes || [];

  const maxWeekPeriods = useMemo(
    () => activeDays.reduce((m: number, d: any) => Math.max(m, d.periods || schoolSettings?.periodsPerDay || 8), 7),
    [activeDays, schoolSettings]
  );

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

  // Collapse contiguous identical periods into unified block cards (eliminates duplicate cards on 2h/3h blocks)
  const dayBlocks = useMemo<DayTimelineBlock[]>(() => {
    const items: DayTimelineBlock[] = [];
    let p = 0;
    while (p < periodsCount) {
      const cellStr = currentSchedule?.[absDayIdx]?.[p] || null;
      const cardData = parseCell(cellStr);
      if (cellStr && cardData) {
        let count = 1;
        while (p + count < periodsCount && currentSchedule?.[absDayIdx]?.[p + count] === cellStr) {
          count++;
        }
        items.push({
          startP: p,
          endP: p + count - 1,
          blockSize: count,
          cellStr,
          cardData: { ...cardData, hours: count, span: count },
          isClosed: false,
        });
        p += count;
      } else {
        items.push({
          startP: p,
          endP: p,
          blockSize: 1,
          cellStr: null,
          cardData: null,
          isClosed: entityClosedKeys.has(`${absDayIdx}-${p}`),
        });
        p += 1;
      }
    }
    return items;
  }, [currentSchedule, absDayIdx, periodsCount, entityClosedKeys]);

  const visibleDayBlocks = useMemo(() => {
    if (!hideEmptySlots || movingCard) return dayBlocks;
    return dayBlocks.filter((b) => Boolean(b.cardData));
  }, [dayBlocks, hideEmptySlots, movingCard]);

  const getFormatTimeRange = (startP: number, endP: number) => {
    const startSlot = lessonTimes[startP];
    const endSlot = lessonTimes[endP];
    if (!startSlot && !endSlot) return '';
    const s = startSlot?.start || '';
    const e = endSlot?.end || startSlot?.end || '';
    if (s && e) return `${s} – ${e}`;
    return s || e;
  };

  const getMoveEvaluation = (pIdx: number, cellStr: string | null | undefined) => {
    if (!movingCard) return null;
    if (movingCard.entityName !== selectedEntity || movingCard.entityType !== previewType) {
      return { status: 'invalid' as const, isSwap: false, reason: 'Yalnızca ilgili satırda yerleştirilebilir' };
    }
    if (!evaluateDropTarget) {
      return { status: (cellStr ? 'swap' : 'valid') as 'valid' | 'swap', isSwap: Boolean(cellStr) };
    }
    const movingHours = movingCard.cardData?.hours || 1;
    const dragInfo =
      movingCard.source === 'pool'
        ? {
            source: 'pool' as const,
            blockSize: movingHours,
            cardData: { ...movingCard.cardData, hours: movingHours, span: movingHours },
          }
        : {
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

  const handleTimelineTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTimelineTouchEnd = (e: React.TouchEvent) => {
    if (!swipeStartRef.current || activeDays.length <= 1) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - swipeStartRef.current.x;
    const dy = t.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    // Intentional horizontal swipe without interfering with vertical scroll
    if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && selectedDayListIdx < activeDays.length - 1) {
        setSelectedDayListIdx((prev) => prev + 1);
      } else if (dx > 0 && selectedDayListIdx > 0) {
        setSelectedDayListIdx((prev) => prev - 1);
      }
    }
  };

  const entityLabel = previewType === 'teacher' ? 'Öğretmen' : previewType === 'class' ? 'Sınıf' : 'Derslik';
  const lockedOnThisDay = useMemo(() => {
    return dayBlocks.filter(
      (b) => b.cardData && isCardBlockLocked(lockedCells, b.cardData, absDayIdx, b.startP, b.blockSize, selectedEntity)
    ).length;
  }, [dayBlocks, lockedCells, absDayIdx, selectedEntity]);

  return (
    <div className="flex flex-col h-full bg-[#F7F6F2] text-[#141926] overflow-hidden relative">
      {/* Compact Warm Porcelain Control Bar (slim height to keep 80%+ viewport for schedule cards) */}
      <div className="bg-white px-3 pt-2 pb-2 shrink-0 border-b border-[#E6E3DC] space-y-2">
        {/* Row 1: Entity Type Segment + Day/Week View Toggle */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 grid grid-cols-3 bg-[#F0EFEA] p-0.5 rounded-xl border border-[#E6E3DC] gap-0.5">
            {(
              [
                { id: 'teacher', label: 'Öğretmen' },
                { id: 'class', label: 'Sınıf' },
                { id: 'room', label: 'Derslik' },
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
                  className={`min-h-[36px] px-1.5 rounded-[10px] text-[11.5px] transition-colors text-center touch-manipulation cursor-pointer truncate ${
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

          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'day' ? 'week' : 'day'))}
            className={`min-w-[44px] min-h-[38px] px-2.5 rounded-xl border text-[11.5px] font-semibold flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer touch-manipulation ${
              viewMode === 'week'
                ? 'bg-[#EDF0FA] border-[#C7D0EE] text-[#26356B]'
                : 'bg-[#F7F6F2] border-[#E2DED5] text-[#4B5263]'
            }`}
            title={viewMode === 'day' ? 'Haftalık 5 Günlük Özete Geç' : 'Günlük Kart Görünümüne Dön'}
            aria-label={viewMode === 'day' ? 'Haftalık Özet' : 'Günlük Görünüm'}
          >
            {viewMode === 'day' ? (
              <>
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Hafta</span>
              </>
            ) : (
              <>
                <Calendar className="w-3.5 h-3.5" />
                <span>Gün</span>
              </>
            )}
          </button>
        </div>

        {/* Row 2: Prev/Next 1-Tap Stepper + Searchable Entity Picker + Pool Button */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={entityList.length <= 1}
            onClick={() => handleStepEntity(-1)}
            className="btn-tactile min-w-[40px] min-h-[44px] rounded-xl bg-[#F7F6F2] hover:bg-[#F0EFEA] disabled:opacity-35 border border-[#E2DED5] text-[#353C4D] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
            aria-label={`Önceki ${entityLabel}`}
            title={`Önceki ${entityLabel}`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setEntitySheetOpen(true);
            }}
            className="btn-tactile flex-1 min-h-[44px] bg-[#F7F6F2] hover:bg-[#F0EFEA] border border-[#E2DED5] rounded-xl px-3 flex items-center justify-between gap-2 text-left cursor-pointer touch-manipulation min-w-0"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-[#717889] leading-none flex items-center gap-1 tabular-nums">
                <span>{entityLabel}</span>
                {entityList.length > 0 && currentEntityIndex >= 0 && (
                  <span>· {currentEntityIndex + 1}/{entityList.length}</span>
                )}
              </div>
              <div className="text-[13px] font-bold text-[#141926] truncate mt-0.5">
                {selectedEntity || `${entityLabel} seçin`}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[11px] font-mono tabular-nums font-bold text-[#26356B]">
                {selectedEntityWeeklyHours}s
              </span>
              <ChevronDown className="w-4 h-4 text-[#717889]" />
            </div>
          </button>

          <button
            type="button"
            disabled={entityList.length <= 1}
            onClick={() => handleStepEntity(1)}
            className="btn-tactile min-w-[40px] min-h-[44px] rounded-xl bg-[#F7F6F2] hover:bg-[#F0EFEA] disabled:opacity-35 border border-[#E2DED5] text-[#353C4D] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
            aria-label={`Sonraki ${entityLabel}`}
            title={`Sonraki ${entityLabel}`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {unplacedCourses.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPoolSearchQuery('');
                setPoolSheetOpen(true);
              }}
              className="btn-tactile min-h-[44px] px-2.5 rounded-xl bg-[#FEF7EC] hover:bg-[#FDEFD9] border border-[#E7C697] text-[#78350F] text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer touch-manipulation whitespace-nowrap"
              title="Dağıtım Havuzundaki Bekleyen Dersler"
              aria-label={`Dağıtım Havuzu (${unplacedCourses.length} ders)`}
            >
              <LayoutList className="w-4 h-4 text-[#B45309]" />
              <span className="font-mono tabular-nums font-bold">{unplacedCourses.length}</span>
            </button>
          )}
        </div>

        {/* Row 3 (Day view only): Swipeable Day Tabs */}
        {viewMode === 'day' && (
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
                  className={`flex-1 min-w-[60px] min-h-[38px] px-2 rounded-xl text-xs flex items-center justify-center gap-1 shrink-0 transition-colors touch-manipulation tabular-nums cursor-pointer ${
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
        )}
      </div>

      {/* Main Content Area: Weekly Compact Matrix OR Daily Unified Block Cards */}
      {viewMode === 'week' ? (
        <div className="flex-1 overflow-y-auto p-3 pb-6 space-y-3 custom-scrollbar scroll-contain">
          <div className="flex items-center justify-between text-xs text-[#5A6275] px-0.5">
            <span className="font-bold text-[#141926]">Haftalık Özet · {selectedEntity}</span>
            <span className="text-[11px] text-[#717889]">Detay için güne dokunun</span>
          </div>

          <div className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
            <div
              className="grid border-b border-[#ECE9E2] bg-[#F7F6F2]"
              style={{ gridTemplateColumns: `28px repeat(${activeDays.length}, minmax(0, 1fr))` }}
            >
              <div className="py-2 text-center text-[10px] font-mono font-bold text-[#717889]">#</div>
              {activeDays.map((d: any, listIdx: number) => (
                <button
                  key={d.id || listIdx}
                  type="button"
                  onClick={() => {
                    setSelectedDayListIdx(listIdx);
                    setViewMode('day');
                  }}
                  className={`py-2 text-center text-[11px] font-bold transition-colors cursor-pointer touch-manipulation ${
                    listIdx === selectedDayListIdx
                      ? 'bg-[#EDF0FA] text-[#26356B]'
                      : 'text-[#353C4D] hover:bg-[#F0EFEA]'
                  }`}
                >
                  {d.name?.substring(0, 3)}
                </button>
              ))}
            </div>

            {Array.from({ length: maxWeekPeriods }).map((_, pIdx) => (
              <div
                key={pIdx}
                className="grid border-b last:border-b-0 border-[#F0EFEA]"
                style={{ gridTemplateColumns: `28px repeat(${activeDays.length}, minmax(0, 1fr))` }}
              >
                <div className="py-2.5 flex items-center justify-center text-[10.5px] font-mono font-bold text-[#717889] bg-[#FCFBF9] border-r border-[#F0EFEA] tabular-nums">
                  {pIdx + 1}
                </div>
                {activeDays.map((d: any, listIdx: number) => {
                  const dAbs = d.id ? d.id - 1 : listIdx;
                  const dPeriods = d.periods || schoolSettings?.periodsPerDay || 8;
                  if (pIdx >= dPeriods) {
                    return <div key={d.id || listIdx} className="bg-[#F7F6F2]/70 border-r last:border-r-0 border-[#F0EFEA]" />;
                  }
                  const cellStr = currentSchedule?.[dAbs]?.[pIdx];
                  const parsed = parseCell(cellStr);
                  const isClosed = entityClosedKeys.has(`${dAbs}-${pIdx}`);

                  if (parsed) {
                    const pastel = getSubjectColorSpec(parsed.subject, parsed.isElective);
                    const locked = isCardBlockLocked(lockedCells, parsed, dAbs, pIdx, 1, selectedEntity);
                    const secondary =
                      previewType === 'teacher'
                        ? parsed.classes?.[0] || ''
                        : parsed.teachers?.[0]?.split(' ')[0] || '';
                    return (
                      <button
                        key={d.id || listIdx}
                        type="button"
                        onClick={() => {
                          setSelectedDayListIdx(listIdx);
                          setViewMode('day');
                        }}
                        className={`p-1.5 border-r last:border-r-0 border-[#F0EFEA] text-left flex flex-col justify-between min-h-[48px] transition-opacity active:opacity-80 cursor-pointer touch-manipulation ${pastel.cardClass}`}
                      >
                        <div className="flex items-start justify-between gap-0.5">
                          <span className="text-[10px] font-bold leading-tight line-clamp-2 break-words">
                            {parsed.subject}
                          </span>
                          {locked && <Lock className="w-2.5 h-2.5 text-[#B45309] shrink-0 mt-0.5" />}
                        </div>
                        {secondary && (
                          <span className={`text-[9.5px] font-semibold truncate mt-0.5 ${pastel.subTextClass}`}>
                            {secondary}
                          </span>
                        )}
                      </button>
                    );
                  }

                  return (
                    <button
                      key={d.id || listIdx}
                      type="button"
                      onClick={() => {
                        setSelectedDayListIdx(listIdx);
                        setViewMode('day');
                      }}
                      className={`min-h-[48px] border-r last:border-r-0 border-[#F0EFEA] flex items-center justify-center cursor-pointer touch-manipulation ${
                        isClosed ? 'bg-[#FEF2F2]/60 text-[#B91C1C]' : 'bg-white hover:bg-[#F7F6F2]'
                      }`}
                    >
                      {isClosed ? <Ban className="w-3 h-3 opacity-60" /> : <span className="text-[10px] text-[#D5D0C5]">·</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Scroll-Safe Vertical Daily Unified Block Cards (with horizontal day-swipe gesture) */
        <div
          onTouchStart={handleTimelineTouchStart}
          onTouchEnd={handleTimelineTouchEnd}
          className={`flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar scroll-contain ${movingCard ? 'pb-24' : 'pb-6'}`}
        >
          {/* Scrollable Daily Summary & Quick Utility Strip (doesn't eat sticky chrome!) */}
          <div className="flex items-center justify-between gap-2 px-1 pb-0.5">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#141926] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
                <span>{selectedDayObj?.name || 'Gün'}</span>
                <span className="text-[#949BAA] font-normal">·</span>
                <span className="font-mono tabular-nums text-[#5A6275] font-semibold">
                  {dayStats.filled}/{dayStats.total} saat
                </span>
                {lockedOnThisDay > 0 && (
                  <span className="text-[10.5px] font-semibold text-[#92400E] inline-flex items-center gap-0.5 tabular-nums">
                    · <Lock className="w-3 h-3" /> {lockedOnThisDay}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {canUndo && onUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  className="btn-tactile min-h-[34px] px-2.5 rounded-lg bg-white hover:bg-[#F0EFEA] border border-[#E2DED5] text-[#26356B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                  title="Son değişikliği geri al"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Geri Al</span>
                </button>
              )}

              {!movingCard && (
                <button
                  type="button"
                  onClick={() => setHideEmptySlots((v) => !v)}
                  className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer touch-manipulation ${
                    hideEmptySlots
                      ? 'bg-[#EDF0FA] border-[#C7D0EE] text-[#26356B]'
                      : 'bg-white border-[#E2DED5] text-[#5A6275]'
                  }`}
                  title={hideEmptySlots ? 'Boş saatleri göster' : 'Yalnızca ders olan saatleri göster'}
                >
                  {hideEmptySlots ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{hideEmptySlots ? 'Tümü' : 'Sadece Dolu'}</span>
                </button>
              )}
            </div>
          </div>

          {visibleDayBlocks.length === 0 && (
            <div className="rounded-2xl bg-white border border-[#E6E3DC] p-8 text-center space-y-2">
              <div className="text-xs font-bold text-[#353C4D]">
                {selectedDayObj?.name} günü için yerleşmiş ders yok
              </div>
              <p className="text-[11.5px] text-[#717889]">
                Başka bir güne geçmek için sola/sağa kaydırabilir veya boş saatleri gösterebilirsiniz.
              </p>
              {hideEmptySlots && (
                <button
                  type="button"
                  onClick={() => setHideEmptySlots(false)}
                  className="btn-tactile mt-1 min-h-[40px] px-4 rounded-xl bg-[#F7F6F2] border border-[#E2DED5] text-[#26356B] text-xs font-semibold cursor-pointer"
                >
                  Boş Saatleri Göster
                </button>
              )}
            </div>
          )}

          {visibleDayBlocks.map((block) => {
            const { startP, endP, blockSize, cellStr, cardData, isClosed } = block;
            const periodLabel = blockSize > 1 ? `${startP + 1}–${endP + 1}` : `${startP + 1}`;
            const timeSlot = getFormatTimeRange(startP, endP);

            const isLocked = cardData
              ? isCardBlockLocked(lockedCells, cardData, absDayIdx, startP, blockSize, selectedEntity)
              : Boolean(
                  lockedCells[`${selectedEntity}-${absDayIdx}-${startP}`] ||
                    lockedCells[`${selectedEntity}_${absDayIdx}_${startP}`]
                );

            const isCurrentlyMovingThis = Boolean(
              movingCard &&
                movingCard.source !== 'pool' &&
                movingCard.entityName === selectedEntity &&
                movingCard.dayIdx === absDayIdx &&
                startP >= movingCard.periodIdx &&
                startP < movingCard.periodIdx + (movingCard.cardData?.hours || 1)
            );

            const moveEval = movingCard && !isCurrentlyMovingThis ? getMoveEvaluation(startP, cellStr) : null;

            if (cardData && cellStr) {
              const isInvalidTarget = Boolean(moveEval && moveEval.status === 'invalid');
              const isSwapTarget = Boolean(moveEval && moveEval.status === 'swap');
              const pastel = getSubjectColorSpec(cardData.subject, cardData.isElective);

              return (
                <div
                  key={`${absDayIdx}-${startP}`}
                  onClick={() => {
                    if (movingCard) {
                      if (isCurrentlyMovingThis) {
                        onCancelMove();
                        return;
                      }
                      if (!isInvalidTarget) {
                        onExecuteMoveToSlot(absDayIdx, startP);
                      }
                    } else {
                      onOpenQuickAction({
                        source: 'timetable',
                        entityType: previewType,
                        entityName: selectedEntity,
                        dayIdx: absDayIdx,
                        dayName: selectedDayObj?.name || '',
                        periodIdx: startP,
                        periodNumber: startP + 1,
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
                      <span className="min-w-[30px] h-7 px-1.5 rounded-lg bg-white/90 border border-black/[0.06] text-[#141926] font-mono font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                        {periodLabel}
                      </span>
                      {timeSlot && (
                        <span className="text-[11px] font-mono opacity-80 flex items-center gap-1 tabular-nums truncate">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span className="truncate">{timeSlot}</span>
                        </span>
                      )}
                      {isLocked && (
                        <span className="text-[10.5px] font-semibold text-[#92400E] inline-flex items-center gap-0.5 shrink-0">
                          · <Lock className="w-3 h-3" /> Kilitli
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {moveEval ? (
                        moveEval.status === 'swap' ? (
                          <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg bg-[#B45309] text-white">
                            {moveEval.isPerfectSwap === false ? 'Havuza Al' : 'Takas Et'}
                          </span>
                        ) : (
                          <span className="text-[10.5px] font-semibold text-[#B91C1C] inline-flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" /> Uygun Değil
                          </span>
                        )
                      ) : isCurrentlyMovingThis ? (
                        <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg bg-[#26356B] text-white">
                          Seçili
                        </span>
                      ) : (
                        <div className="flex items-center gap-1 -mr-1.5 -my-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleLock(selectedEntity, absDayIdx, startP, blockSize, {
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
                                source: 'timetable',
                                entityType: previewType,
                                entityName: selectedEntity,
                                dayIdx: absDayIdx,
                                dayName: selectedDayObj?.name || '',
                                periodIdx: startP,
                                periodNumber: startP + 1,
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
                    <div className="text-[15px] font-bold flex items-center justify-between gap-2">
                      <span className="truncate">{cardData.subject || 'Ders'}</span>
                      {blockSize > 1 && (
                        <span className={`text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${pastel.metaChipClass}`}>
                          {blockSize}s Blok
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
                      <div className="mt-2 text-[11px] font-medium text-[#B91C1C] bg-white/85 border border-[#F0D3D7] rounded-lg px-2.5 py-1">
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
                key={`${absDayIdx}-${startP}`}
                onClick={() => {
                  if (movingCard && !isInvalidEmptyTarget) {
                    onExecuteMoveToSlot(absDayIdx, startP);
                  }
                }}
                className={`rounded-2xl px-3.5 py-2.5 border transition-colors touch-manipulation flex items-center justify-between gap-2 min-h-[54px] ${
                  isValidEmptyTarget
                    ? 'border-[#15694B] bg-[#EDF6F0] cursor-pointer ring-1 ring-[#A6D4B8] active:scale-[0.99]'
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
                    {startP + 1}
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
                            ? `${startP + 1}. Ders Kapalı (Kısıtlı)`
                            : `${startP + 1}. Ders Boş`}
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
      )}

      {/* Thumb-Zone Floating Move / Place Bar */}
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
              <div className="w-9 h-9 rounded-xl bg-[#26356B] text-white flex items-center justify-center shrink-0">
                {movingCard.source === 'pool' ? <PlusCircle className="w-4 h-4" /> : <ArrowLeftRight className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  {movingCard.cardData.subject}{' '}
                  <span className="font-mono text-white/70">({movingCard.cardData.hours || 1}s)</span>
                </div>
                <div className="text-[10.5px] text-white/75 truncate">
                  {movingCard.source === 'pool'
                    ? 'Havuzdan yerleşim · Yeşil boş saate dokunun'
                    : 'Yeşil boş saate veya kehribar takasa dokunun'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelMove}
              className="min-h-[44px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs shrink-0 transition-colors cursor-pointer touch-manipulation"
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
              <div
                className="w-full flex justify-center pt-3 pb-1.5 shrink-0 cursor-pointer touch-none"
                onClick={() => setEntitySheetOpen(false)}
                onTouchStart={(e) => {
                  sheetTouchYRef.current = e.touches[0]?.clientY ?? null;
                }}
                onTouchEnd={(e) => {
                  if (sheetTouchYRef.current === null) return;
                  const dy = (e.changedTouches[0]?.clientY ?? 0) - sheetTouchYRef.current;
                  sheetTouchYRef.current = null;
                  if (dy > 55) setEntitySheetOpen(false);
                }}
              >
                <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
              </div>
              <div className="px-4 py-2.5 border-b border-[#ECE9E2] flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#141926]">
                  {entityLabel} Seçin <span className="font-mono text-[#717889] font-semibold">({entityList.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setEntitySheetOpen(false)}
                  className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#F7F6F2] text-[#717889] flex items-center justify-center cursor-pointer touch-manipulation"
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
                    className="w-full h-11 pl-9 pr-10 rounded-xl bg-white border border-[#E2DED5] focus:border-[#26356B] outline-none text-[16px] sm:text-xs text-[#141926]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#717889]"
                      aria-label="Temizle"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar scroll-contain divide-y divide-[#F0EFEA] pb-safe">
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
                      className={`w-full min-h-[50px] px-4 py-2.5 text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation ${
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

      {/* Interactive Mobile Unplaced Pool Drawer (with 1-Tap Place on Schedule + Search + Auto-Distribute) */}
      <AnimatePresence>
        {poolSheetOpen && (
          <div className="fixed inset-0 z-[260] flex items-end justify-center bg-[#141926]/45 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setPoolSheetOpen(false)} />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-lg bg-white rounded-t-3xl shadow-2xl border-t border-[#E6E3DC] overflow-hidden flex flex-col max-h-[84vh] z-10"
            >
              <div
                className="w-full flex justify-center pt-3 pb-1.5 shrink-0 cursor-pointer touch-none"
                onClick={() => setPoolSheetOpen(false)}
                onTouchStart={(e) => {
                  sheetTouchYRef.current = e.touches[0]?.clientY ?? null;
                }}
                onTouchEnd={(e) => {
                  if (sheetTouchYRef.current === null) return;
                  const dy = (e.changedTouches[0]?.clientY ?? 0) - sheetTouchYRef.current;
                  sheetTouchYRef.current = null;
                  if (dy > 55) setPoolSheetOpen(false);
                }}
              >
                <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
              </div>
              <div className="px-4 py-2.5 border-b border-[#ECE9E2] flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#141926]">
                    Dağıtım Havuzu <span className="font-mono text-[#26356B]">({unplacedCourses.length})</span>
                  </h3>
                  <p className="text-[11px] text-[#717889]">
                    {onStartPlacePoolCard
                      ? 'Elle yerleştirmek için bir ders kartına dokunun'
                      : 'Yerleşmeyi bekleyen ders blokları'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPoolSheetOpen(false)}
                  className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#F7F6F2] text-[#717889] flex items-center justify-center cursor-pointer touch-manipulation"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {unplacedCourses.length > 4 && (
                <div className="p-3 bg-[#F7F6F2] border-b border-[#ECE9E2]">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#717889] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={poolSearchQuery}
                      onChange={(e) => setPoolSearchQuery(e.target.value)}
                      placeholder="Ders, öğretmen veya sınıf ara..."
                      className="w-full h-11 pl-9 pr-10 rounded-xl bg-white border border-[#E2DED5] focus:border-[#26356B] outline-none text-[16px] sm:text-xs text-[#141926]"
                    />
                    {poolSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setPoolSearchQuery('')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#717889]"
                        aria-label="Temizle"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto custom-scrollbar scroll-contain p-3 space-y-2 bg-[#F7F6F2]">
                {filteredPoolCourses.map((card: any) => {
                  const spec = getSubjectColorSpec(card.subject, card.isElective);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        if (onStartPlacePoolCard) {
                          setPoolSheetOpen(false);
                          onStartPlacePoolCard(card);
                        }
                      }}
                      className={`btn-tactile w-full text-left rounded-2xl border p-3.5 transition-all cursor-pointer touch-manipulation ${spec.cardClass}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-bold truncate">{card.subject}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded-md tabular-nums ${spec.metaChipClass}`}>
                            {card.hours || 1}s
                          </span>
                          {onStartPlacePoolCard && (
                            <span className="text-[10.5px] font-bold text-[#26356B] bg-white/90 border border-[#C7D0EE] px-2 py-0.5 rounded-lg inline-flex items-center gap-1">
                              <PlusCircle className="w-3 h-3" /> Yerleştir
                            </span>
                          )}
                        </div>
                      </div>
                      <div className={`text-[11.5px] mt-1 font-medium ${spec.subTextClass}`}>
                        {(card.teachers || []).join(', ') || 'Öğretmen yok'} · {(card.classes || []).join(', ') || 'Sınıf yok'}
                      </div>
                    </button>
                  );
                })}
                {filteredPoolCourses.length === 0 && (
                  <div className="py-10 text-center text-xs text-[#717889]">Eşleşen ders bulunamadı.</div>
                )}
              </div>

              {(onAutoDistribute || onRedistributeUnlocked) && (
                <div className="p-3 bg-white border-t border-[#ECE9E2] pb-safe space-y-2.5">
                  {softProfile && onUpdateSoftProfile && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-[#5A6275]">Dağıtım Modu</div>
                      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-[#F3F2EE] border border-[#E6E3DC]">
                        {(
                          [
                            { id: 'fast', label: 'Hızlı' },
                            { id: 'balanced', label: 'Dengeli' },
                            { id: 'zero_gaps', label: 'Sıfır Pencere' },
                          ] as const
                        ).map((opt) => {
                          const active = softProfile.presetId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                onUpdateSoftProfile({
                                  ...SOFT_CONSTRAINT_PRESETS[opt.id].profile,
                                })
                              }
                              className={`min-h-[36px] rounded-lg text-xs cursor-pointer transition-colors touch-manipulation ${
                                active
                                  ? 'bg-white text-[#26356B] font-bold shadow-2xs'
                                  : 'text-[#5A6275] font-medium'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {onAutoDistribute && unplacedCourses.length > 0 && (
                    <button
                      type="button"
                      disabled={isDistributing}
                      onClick={() => {
                        setPoolSheetOpen(false);
                        onAutoDistribute();
                      }}
                      className="btn-tactile w-full min-h-[46px] rounded-xl bg-[#26356B] hover:bg-[#1B2652] disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                    >
                      <Wand2 className={`w-4 h-4 ${isDistributing ? 'animate-spin' : ''}`} />
                      <span>
                        {isDistributing
                          ? 'Dağıtılıyor...'
                          : `Otomatik Dağıtımı Başlat (${unplacedCourses.length} Kart)`}
                      </span>
                    </button>
                  )}
                  {onRedistributeUnlocked && (
                    <button
                      type="button"
                      disabled={isDistributing}
                      onClick={() => {
                        setPoolSheetOpen(false);
                        onRedistributeUnlocked();
                      }}
                      className="btn-tactile w-full min-h-[44px] rounded-xl bg-[#F7F6F2] hover:bg-[#F0EFEA] border border-[#E2DED5] disabled:opacity-50 text-[#26356B] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isDistributing ? 'animate-spin' : ''}`} />
                      <span>Kilitlileri Koru, Açıkları Yeniden Dağıt</span>
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
