import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Book,
  LayoutList,
  ArrowRightLeft,
  ArrowLeftRight,
  Trash2,
  Lock,
  Unlock,
  Undo2,
  GripVertical,
  Paintbrush,
  Move,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Edit2,
  Ban,
  ArrowDown,
} from 'lucide-react';
import EditableText from './EditableText';
import { isCardBlockLocked } from '../utils/cardLockUtils';

export interface EntityScheduleModalProps {
  modal: { type: string; name: string } | null;
  onClose: () => void;
  onSwitchEntity: (nextName: string) => void;
  onRename: (type: string, oldName: string, newName: string) => void;
  schoolSettings: any;
  teachers: string[];
  classes: string[];
  rooms: string[];
  subjects: string[];
  schedules: Record<string, string[][]>;
  classSchedules: Record<string, string[][]>;
  roomSchedules: Record<string, string[][]>;
  constraints: {
    teachers: Record<string, string[]>;
    classes: Record<string, string[]>;
    rooms: Record<string, string[]>;
    subjects: Record<string, string[]>;
  };
  lockedCells: Record<string, boolean>;
  unplacedCourses: any[];
  parseCellData: (val: any) => any;
  getColorForSubject: (subject: string, isElective?: boolean) => string;
  calculateSafeTotalWorkload: (type: string, name: string) => number;
  checkCellConflict: (
    cData: any,
    absDIdx: number,
    pIdx: number,
    blockSize: number
  ) => { hasConflict: boolean; reasons: string[] };
  evaluateDropTarget: (
    currentDrag: any,
    targetRowKey: string,
    targetDIdx: number,
    targetPIdx: number,
    existingCellVal?: any,
    overrideEntityType?: 'teacher' | 'class' | 'room' | 'subject'
  ) => {
    status: 'valid' | 'swap' | 'invalid';
    isSwap: boolean;
    reason?: string;
    isPerfectSwap?: boolean;
  };
  onDropToTimetable: (
    e: any,
    destEntity: string,
    targetDIdx: number,
    targetPIdx: number,
    targetBlockSize: number,
    existingValue: any,
    overrideEntityType?: 'teacher' | 'class' | 'room' | 'subject',
    fallbackPayload?: any
  ) => void;
  onDropToPool: (e: any, fallbackPayload?: any) => void;
  onToggleLock: (
    e: any,
    entity: string,
    dIdx: number,
    pIdx: number,
    blockSize?: number,
    explicitCardData?: any
  ) => void;
  onEjectCell: (
    typeKey: string,
    entityName: string,
    dIdx: number,
    pIdx: number
  ) => void;
  onOpenSwapSimulator?: (
    cardA: any,
    slotA: { entity: string; dIdx: number; pIdx: number; hours: number }
  ) => void;
  onToggleSpecificConstraint: (
    typeKey: string,
    targets: string[],
    absDIdx: number,
    pIdx: number,
    forceClosedState: boolean
  ) => void;
  onToggleDayConstraints: (
    typeKey: string,
    targets: string[],
    absDIdx: number,
    periods: number,
    targetState: boolean
  ) => void;
  onTogglePeriodConstraints: (
    typeKey: string,
    targets: string[],
    activeDays: any[],
    pIdx: number,
    targetState: boolean
  ) => void;
  constraintTargets: string[];
  setConstraintTargets: (targets: string[]) => void;
  modalPoolForm: any;
  setModalPoolForm: React.Dispatch<React.SetStateAction<any>>;
  toggleMultiSelectModal: (field: string, val: string) => void;
  handleModalCreatePoolCard: () => void;
  editModalPoolCard: (card: any) => void;
  handleDeletePoolCard: (id: string) => void;
  canUndo: boolean;
  lastUndoLabel: string | null;
  onUndo: () => void;
  showToast: (msg: string, type?: string) => void;
}

interface ModalDragState {
  source: 'timetable' | 'pool';
  cardData: any;
  blockSize: number;
  sourceEntity?: string;
  dIdx?: number;
  pIdx?: number;
  targetValue?: string;
  card?: any;
}

export const EntityScheduleModal: React.FC<EntityScheduleModalProps> = ({
  modal,
  onClose,
  onSwitchEntity,
  onRename,
  schoolSettings,
  teachers,
  classes,
  rooms,
  subjects,
  schedules,
  classSchedules,
  roomSchedules,
  constraints,
  lockedCells,
  unplacedCourses,
  parseCellData,
  getColorForSubject,
  calculateSafeTotalWorkload,
  checkCellConflict,
  evaluateDropTarget,
  onDropToTimetable,
  onDropToPool,
  onToggleLock,
  onEjectCell,
  onOpenSwapSimulator,
  onToggleSpecificConstraint,
  onToggleDayConstraints,
  onTogglePeriodConstraints,
  constraintTargets,
  setConstraintTargets,
  modalPoolForm,
  setModalPoolForm,
  toggleMultiSelectModal,
  handleModalCreatePoolCard,
  editModalPoolCard,
  handleDeletePoolCard,
  canUndo,
  lastUndoLabel,
  onUndo,
  showToast,
}) => {
  if (!modal) return null;

  const normalizedType: 'teacher' | 'class' | 'room' | 'subject' =
    modal.type === 'teachers' || modal.type === 'teacher'
      ? 'teacher'
      : modal.type === 'classes' || modal.type === 'class'
      ? 'class'
      : modal.type === 'rooms' || modal.type === 'room'
      ? 'room'
      : 'subject';
  const name = modal.name;
  const typeKey =
    normalizedType === 'teacher'
      ? 'teachers'
      : normalizedType === 'class'
      ? 'classes'
      : normalizedType === 'room'
      ? 'rooms'
      : 'subjects';

  const entityList =
    normalizedType === 'teacher'
      ? teachers
      : normalizedType === 'class'
      ? classes
      : normalizedType === 'room'
      ? rooms
      : subjects;

  const [interactionMode, setInteractionMode] = useState<'edit' | 'constraints'>(
    normalizedType === 'subject' ? 'constraints' : 'edit'
  );
  const [paintState, setPaintState] = useState<{
    isPainting: boolean;
    targetClosed: boolean;
  }>({ isPainting: false, targetClosed: false });
  const [showConstraintTargets, setShowConstraintTargets] = useState(false);
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [activeDrag, setActiveDrag] = useState<ModalDragState | null>(null);
  const activeDragRef = useRef<ModalDragState | null>(null);
  const modalGridScrollRef = useRef<HTMLDivElement | null>(null);
  const modalDragGhostRef = useRef<HTMLDivElement | null>(null);
  const modalPointerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const modalPointerSessionRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    dragObj: ModalDragState;
    lastHitKey: string | null;
    overPool: boolean;
  } | null>(null);
  const modalSuppressClickUntilRef = useRef<number>(0);
  const latestModalDragDepsRef = useRef<any>({});
  const [selectedMove, setSelectedMove] = useState<ModalDragState | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    absDIdx: number;
    pIdx: number;
    evaluation: {
      status: 'valid' | 'swap' | 'invalid';
      isSwap: boolean;
      reason?: string;
      isPerfectSwap?: boolean;
    };
    targetSubject?: string;
  } | null>(null);
  const [isPoolDropOver, setIsPoolDropOver] = useState(false);

  // Sync mode when switching between subject and other entity types
  useEffect(() => {
    if (normalizedType === 'subject') {
      setInteractionMode('constraints');
    }
    setSelectedMove(null);
    setActiveDrag(null);
    activeDragRef.current = null;
    setHoveredCell(null);
    setIsPoolDropOver(false);
  }, [normalizedType, name]);

  // Expand quick create form automatically when editing a card
  useEffect(() => {
    if (modalPoolForm?.editingId) {
      setShowQuickCreate(true);
    }
  }, [modalPoolForm?.editingId]);

  // Keyboard shortcuts: Escape cancels move selection or closes modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedMove) {
          setSelectedMove(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedMove, onClose]);

  const activeDays = useMemo(
    () => (schoolSettings.weekDays || []).filter((d: any) => d.active),
    [schoolSettings.weekDays]
  );
  const maxPeriods = useMemo(
    () => Math.max(...activeDays.map((d: any) => d.periods || 0), 1),
    [activeDays]
  );

  const dataMaster =
    normalizedType === 'teacher'
      ? schedules
      : normalizedType === 'class'
      ? classSchedules
      : roomSchedules;

  // Build placed cards summary and block span map for crisp rowSpan rendering
  const {
    totalPlacedHours,
    uniquePlacedCards,
    blockMetaByDayPeriod,
  } = useMemo(() => {
    let totalHours = 0;
    const placedList: any[] = [];
    const seenIds = new Set<string>();
    const meta: Record<
      string,
      {
        isStart: boolean;
        isContinuation: boolean;
        blockSize: number;
        rawStr: string;
        cData: any;
        startPIdx: number;
      }
    > = {};

    if (normalizedType !== 'subject' && dataMaster[name]) {
      activeDays.forEach((day: any) => {
        const absDIdx = day.id - 1;
        let pIdx = 0;
        while (pIdx < day.periods) {
          const val = dataMaster[name][absDIdx]?.[pIdx];
          if (val && val !== '') {
            const cData = parseCellData(val);
            if (cData) {
              let span = 1;
              while (pIdx + span < day.periods) {
                const nextVal = dataMaster[name][absDIdx]?.[pIdx + span];
                if (!nextVal) break;
                const nextData = parseCellData(nextVal);
                if (
                  nextVal === val ||
                  (nextData && cData.id && nextData.id === cData.id)
                ) {
                  span++;
                } else {
                  break;
                }
              }

              meta[`${absDIdx}-${pIdx}`] = {
                isStart: true,
                isContinuation: false,
                blockSize: span,
                rawStr: val,
                cData,
                startPIdx: pIdx,
              };
              for (let k = 1; k < span; k++) {
                meta[`${absDIdx}-${pIdx + k}`] = {
                  isStart: false,
                  isContinuation: true,
                  blockSize: span,
                  rawStr: val,
                  cData,
                  startPIdx: pIdx,
                };
              }

              totalHours += span;
              const uniqueKey = cData.id || `${absDIdx}-${pIdx}-${cData.subject}`;
              if (!seenIds.has(uniqueKey)) {
                seenIds.add(uniqueKey);
                const otherEntities =
                  normalizedType === 'teacher'
                    ? (cData.classes || []).join(', ')
                    : normalizedType === 'class'
                    ? (cData.teachers || []).join(', ')
                    : (cData.classes || []).join(', ');
                placedList.push({
                  other: otherEntities,
                  subject: cData.subject,
                  day: day.name,
                  hour: pIdx + 1,
                  dIdx: absDIdx,
                  pIdx,
                  fullCard: { ...cData, span, hours: span },
                  originalVal: val,
                  hours: span,
                });
              }
              pIdx += span;
              continue;
            }
          }
          pIdx++;
        }
      });
    } else if (normalizedType === 'subject') {
      teachers.forEach((tName) => {
        const entityData = schedules[tName];
        if (!entityData) return;
        activeDays.forEach((day: any) => {
          const absDIdx = day.id - 1;
          let pIdx = 0;
          while (pIdx < day.periods) {
            const val = entityData[absDIdx]?.[pIdx];
            if (val && val !== '') {
              const cData = parseCellData(val);
              if (cData) {
                let span = 1;
                while (pIdx + span < day.periods) {
                  const nextVal = entityData[absDIdx]?.[pIdx + span];
                  if (!nextVal) break;
                  const nextData = parseCellData(nextVal);
                  if (
                    nextVal === val ||
                    (nextData && cData.id && nextData.id === cData.id)
                  ) {
                    span++;
                  } else {
                    break;
                  }
                }
                if (cData.subject === name) {
                  totalHours += span;
                  const uniqueKey = cData.id || `${tName}-${absDIdx}-${pIdx}`;
                  if (!seenIds.has(uniqueKey)) {
                    seenIds.add(uniqueKey);
                    placedList.push({
                      other: `${tName} - ${(cData.classes || []).join(', ')}`,
                      subject: cData.subject,
                      day: day.name,
                      hour: pIdx + 1,
                      dIdx: absDIdx,
                      pIdx,
                      fullCard: { ...cData, span, hours: span },
                      originalVal: val,
                      hours: span,
                    });
                  }
                }
                pIdx += span;
                continue;
              }
            }
            pIdx++;
          }
        });
      });
    }

    return {
      totalPlacedHours: totalHours,
      uniquePlacedCards: placedList,
      blockMetaByDayPeriod: meta,
    };
  }, [normalizedType, name, dataMaster, schedules, teachers, activeDays, parseCellData]);

  const relatedCardsUnplaced = useMemo(() => {
    return unplacedCourses.filter((uc) => {
      if (normalizedType === 'teacher') return uc.teachers?.includes(name);
      if (normalizedType === 'class') return uc.classes?.includes(name);
      if (normalizedType === 'room') return uc.rooms?.includes(name);
      if (normalizedType === 'subject') return uc.subject === name;
      return false;
    });
  }, [unplacedCourses, normalizedType, name]);

  // Active source for compatibility highlighting (either dragging OR click-to-move selected)
  const activeMoveContext = activeDrag || selectedMove;

  const isBlockLocked = (cData: any, absDIdx: number, pIdx: number, blockSize: number) => {
    if (!cData) return false;
    return isCardBlockLocked(lockedCells, cData, absDIdx, pIdx, blockSize, name);
  };

  // Keep latest modal drag dependencies synced for window pointer listeners
  latestModalDragDepsRef.current = {
    evaluateDropTarget,
    onDropToTimetable,
    onDropToPool,
    blockMetaByDayPeriod,
    name,
    normalizedType,
    interactionMode,
    showToast,
    isBlockLocked,
  };

  const startModalPointerDrag = (e: React.PointerEvent, dragObj: ModalDragState) => {
    if (normalizedType === 'subject') return;
    if (dragObj.source === 'timetable' && interactionMode !== 'edit') return;
    if (e.pointerType === 'touch' || e.button !== 0) return;

    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, input, select, textarea, a')) return;

    modalPointerPosRef.current = { x: e.clientX, y: e.clientY };
    modalPointerSessionRef.current = {
      active: false,
      startX: e.clientX,
      startY: e.clientY,
      dragObj,
      lastHitKey: null,
      overPool: false,
    };
  };

  useEffect(() => {
    const cancelModalDrag = () => {
      const session = modalPointerSessionRef.current;
      modalPointerSessionRef.current = null;
      if (session?.active) {
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        activeDragRef.current = null;
        setActiveDrag(null);
        setHoveredCell(null);
        setIsPoolDropOver(false);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const session = modalPointerSessionRef.current;
      if (!session) return;

      const deps = latestModalDragDepsRef.current;
      modalPointerPosRef.current = { x: e.clientX, y: e.clientY };

      if (!session.active) {
        if (Math.hypot(e.clientX - session.startX, e.clientY - session.startY) < 5) {
          return;
        }

        if (
          session.dragObj.source === 'timetable' &&
          deps.isBlockLocked(
            session.dragObj.cardData,
            session.dragObj.dIdx,
            session.dragObj.pIdx,
            session.dragObj.blockSize
          )
        ) {
          modalPointerSessionRef.current = null;
          deps.showToast('Kilitli ders sürüklenemez. Önce kilidi açın.', 'warning');
          return;
        }

        if (session.dragObj.source === 'pool' && deps.interactionMode !== 'edit') {
          setInteractionMode('edit');
        }

        session.active = true;
        activeDragRef.current = session.dragObj;
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
        setSelectedMove(null);
        setActiveDrag(session.dragObj);
      }

      // Smooth 60fps floating ghost movement without triggering React re-renders
      if (modalDragGhostRef.current) {
        modalDragGhostRef.current.style.transform = `translate3d(${e.clientX + 14}px, ${e.clientY + 14}px, 0)`;
      }

      // Gentle auto-scroll inside the modal weekly grid
      const scrollEl = modalGridScrollRef.current;
      if (scrollEl) {
        const rect = scrollEl.getBoundingClientRect();
        const edge = 44;
        if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          if (e.clientY - rect.top < edge) scrollEl.scrollTop -= 10;
          else if (rect.bottom - e.clientY < edge) scrollEl.scrollTop += 10;
        }
      }

      const hitEl = document.elementFromPoint(e.clientX, e.clientY);
      const poolZone = hitEl?.closest('[data-modal-drop-zone="pool"]');
      if (poolZone && session.dragObj.source === 'timetable') {
        if (!session.overPool) {
          session.overPool = true;
          session.lastHitKey = null;
          setIsPoolDropOver(true);
          setHoveredCell(null);
        }
        return;
      } else if (session.overPool) {
        session.overPool = false;
        setIsPoolDropOver(false);
      }

      const cellZone = hitEl?.closest('[data-modal-drop-zone="cell"]') as HTMLElement | null;
      if (cellZone) {
        const absDIdx = Number(cellZone.dataset.dayIdx);
        const pIdx = Number(cellZone.dataset.periodIdx);
        const hitKey = `${absDIdx}|${pIdx}`;

        if (hitKey !== session.lastHitKey) {
          session.lastHitKey = hitKey;
          const meta = deps.blockMetaByDayPeriod[`${absDIdx}-${pIdx}`];
          const existingRaw = meta?.rawStr || '';
          const evaluation = deps.evaluateDropTarget(
            session.dragObj,
            deps.name,
            absDIdx,
            pIdx,
            existingRaw,
            deps.normalizedType
          );
          setHoveredCell({
            absDIdx,
            pIdx,
            evaluation,
            targetSubject: meta?.cData?.subject,
          });
        }
      } else if (session.lastHitKey !== null) {
        session.lastHitKey = null;
        setHoveredCell(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const session = modalPointerSessionRef.current;
      if (!session) return;
      modalPointerSessionRef.current = null;

      if (!session.active) return;

      modalSuppressClickUntilRef.current = Date.now() + 260;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';

      const deps = latestModalDragDepsRef.current;
      const dragObj = session.dragObj;

      activeDragRef.current = null;
      setActiveDrag(null);
      setHoveredCell(null);
      setIsPoolDropOver(false);

      const fallbackPayload =
        dragObj.source === 'pool'
          ? { source: 'pool', card: dragObj.card || dragObj.cardData }
          : {
              source: 'timetable',
              sourceEntity: dragObj.sourceEntity || deps.name,
              dIdx: dragObj.dIdx,
              pIdx: dragObj.pIdx,
              blockSize: dragObj.blockSize,
              targetValue: dragObj.targetValue,
            };

      const syntheticEvent = {
        preventDefault: () => {},
        dataTransfer: { getData: () => JSON.stringify(fallbackPayload) },
      };

      const hitEl = document.elementFromPoint(e.clientX, e.clientY);
      if (hitEl?.closest('[data-modal-drop-zone="pool"]') && dragObj.source === 'timetable') {
        deps.onDropToPool(syntheticEvent, fallbackPayload);
        return;
      }

      const cellZone = hitEl?.closest('[data-modal-drop-zone="cell"]') as HTMLElement | null;
      if (cellZone) {
        const absDIdx = Number(cellZone.dataset.dayIdx);
        const pIdx = Number(cellZone.dataset.periodIdx);
        const targetBlockSize = Number(cellZone.dataset.blockSize || '1');
        const meta = deps.blockMetaByDayPeriod[`${absDIdx}-${pIdx}`];
        const existingRaw = meta?.rawStr || '';

        deps.onDropToTimetable(
          syntheticEvent,
          deps.name,
          absDIdx,
          pIdx,
          targetBlockSize,
          existingRaw,
          deps.normalizedType,
          fallbackPayload
        );
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modalPointerSessionRef.current?.active) {
        e.stopPropagation();
        cancelModalDrag();
      }
    };

    const onCaptureClick = (e: MouseEvent) => {
      if (Date.now() < modalSuppressClickUntilRef.current) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', cancelModalDrag);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('click', onCaptureClick, true);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', cancelModalDrag);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('click', onCaptureClick, true);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, []);

  // Click-to-select & Click-to-move/swap fallback for trackpad/touch users
  const handleGridCellClickInEditMode = (
    absDIdx: number,
    pIdx: number,
    blockSize: number,
    rawStr?: string,
    cData?: any
  ) => {
    if (interactionMode !== 'edit' || normalizedType === 'subject') return;

    if (!selectedMove) {
      if (rawStr && cData) {
        if (isBlockLocked(cData, absDIdx, pIdx, blockSize)) {
          showToast('Kilitli ders taşınamaz. Önce kilidi açın.', 'warning');
          return;
        }
        setSelectedMove({
          source: 'timetable',
          sourceEntity: name,
          dIdx: absDIdx,
          pIdx,
          blockSize,
          targetValue: rawStr,
          cardData: cData,
        });
      }
      return;
    }

    // Clicking the same selected card cancels selection
    if (
      selectedMove.source === 'timetable' &&
      selectedMove.sourceEntity === name &&
      selectedMove.dIdx === absDIdx &&
      selectedMove.pIdx === pIdx
    ) {
      setSelectedMove(null);
      return;
    }

    // Execute click-to-move / click-to-swap through the exact same unified engine
    const fallbackPayload =
      selectedMove.source === 'pool'
        ? { source: 'pool', card: selectedMove.card || selectedMove.cardData }
        : {
            source: 'timetable',
            sourceEntity: selectedMove.sourceEntity || name,
            dIdx: selectedMove.dIdx,
            pIdx: selectedMove.pIdx,
            blockSize: selectedMove.blockSize,
            targetValue: selectedMove.targetValue,
          };

    const syntheticEvent = {
      preventDefault: () => {},
      dataTransfer: { getData: () => JSON.stringify(fallbackPayload) },
    };

    onDropToTimetable(
      syntheticEvent,
      name,
      absDIdx,
      pIdx,
      blockSize,
      rawStr || '',
      normalizedType,
      fallbackPayload
    );
    setSelectedMove(null);
  };

  // Constraint mode helpers
  const activeTargets = useMemo(
    () =>
      constraintTargets.length > 0
        ? Array.from(new Set([name, ...constraintTargets]))
        : [name],
    [constraintTargets, name]
  );

  const handleToggleDayHeader = (dIdx: number, periods: number) => {
    if (interactionMode !== 'constraints') return;
    const day = activeDays[dIdx];
    const absDIdx = day.id - 1;
    const allClosed = Array.from({ length: periods }).every((_, p) =>
      constraints[typeKey][name]?.includes(`${absDIdx}-${p}`)
    );
    onToggleDayConstraints(typeKey, activeTargets, absDIdx, periods, !allClosed);
  };

  const handleTogglePeriodHeader = (pIdx: number) => {
    if (interactionMode !== 'constraints') return;
    const allClosed = activeDays.every(
      (d: any) =>
        pIdx >= d.periods ||
        constraints[typeKey][name]?.includes(`${d.id - 1}-${pIdx}`)
    );
    onTogglePeriodConstraints(typeKey, activeTargets, activeDays, pIdx, !allClosed);
  };

  // Prev/Next entity switcher
  const currentEntityIndex = entityList.indexOf(name);
  const canStepPrev = currentEntityIndex > 0;
  const canStepNext =
    currentEntityIndex >= 0 && currentEntityIndex < entityList.length - 1;

  const entityLabel =
    normalizedType === 'teacher'
      ? 'Öğretmen Haftalık Programı'
      : normalizedType === 'class'
      ? 'Sınıf Haftalık Programı'
      : normalizedType === 'room'
      ? 'Derslik Haftalık Programı'
      : 'Ders Haftalık Programı';

  const totalWorkload = calculateSafeTotalWorkload(normalizedType, name);

  return (
    <div
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-[2px] z-[100] flex items-end md:items-center justify-center p-0 md:p-4 select-none"
      onMouseUp={() => setPaintState({ isPainting: false, targetClosed: false })}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="bg-white rounded-t-2xl md:rounded-2xl shadow-2xl border border-slate-200 max-w-6xl w-full flex flex-col max-h-[95vh] md:max-h-[92vh] overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Grab Handle */}
        <div
          className="w-full flex justify-center pt-2.5 pb-1.5 md:hidden shrink-0 bg-slate-50 touch-none"
          onClick={onClose}
        >
          <div className="w-10 h-1 bg-slate-300 rounded-full" />
        </div>

        {/* Clean Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-indigo-600 flex items-center justify-center shrink-0">
              <Calendar className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-medium text-slate-500">
                  {entityLabel}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>
                <EditableText
                  value={name}
                  onSave={(newVal) => onRename(normalizedType, name, newVal)}
                  className=""
                  textClassName="text-base font-bold text-slate-900 hover:text-indigo-700"
                />
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums flex-wrap">
                <span>
                  Yerleşen:{' '}
                  <strong className="font-semibold text-slate-800">
                    {totalPlacedHours} saat
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Toplam Yük:{' '}
                  <strong className="font-semibold text-slate-800">
                    {totalWorkload} saat
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>{uniquePlacedCards.length} ders bloğu</span>
                {relatedCardsUnplaced.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-600 font-semibold">
                      {relatedCardsUnplaced.length} havuzda bekliyor
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Header Controls: Quick Switcher + Undo + Close */}
          <div className="flex items-center gap-2 shrink-0">
            {entityList.length > 1 && (
              <div className="hidden sm:flex items-center border border-slate-200 rounded-lg bg-slate-50 overflow-hidden">
                <button
                  type="button"
                  disabled={!canStepPrev}
                  onClick={() =>
                    canStepPrev && onSwitchEntity(entityList[currentEntityIndex - 1])
                  }
                  className="p-1.5 text-slate-600 hover:bg-slate-200/70 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="Önceki"
                  aria-label="Önceki program"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  value={name}
                  onChange={(e) => onSwitchEntity(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-700 px-2 py-1.5 max-w-[160px] truncate outline-none cursor-pointer"
                  aria-label="Program değiştir"
                >
                  {entityList.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!canStepNext}
                  onClick={() =>
                    canStepNext && onSwitchEntity(entityList[currentEntityIndex + 1])
                  }
                  className="p-1.5 text-slate-600 hover:bg-slate-200/70 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="Sonraki"
                  aria-label="Sonraki program"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {canUndo && (
              <button
                type="button"
                onClick={onUndo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                title={lastUndoLabel ? `Geri Al: ${lastUndoLabel} (Ctrl+Z)` : 'Son değişikliği geri al (Ctrl+Z)'}
              >
                <Undo2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>Geri Al</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Kapat (Esc)"
              aria-label="Pencereyi kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher & Contextual Toolbar */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {normalizedType !== 'subject' ? (
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setInteractionMode('edit');
                  setPaintState({ isPainting: false, targetClosed: false });
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  interactionMode === 'edit'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Move className="w-3.5 h-3.5 text-indigo-600" />
                <span>Program Düzenle (Sürükle-Bırak)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInteractionMode('constraints');
                  setSelectedMove(null);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  interactionMode === 'constraints'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5 text-rose-600" />
                <span>Kapalı Saat / Kısıt Boya</span>
              </button>
            </div>
          ) : (
            <div className="text-xs font-medium text-slate-600">
              Ders kısıt görünümü: saatlere tıklayıp sürükleyerek kapatabilirsiniz.
            </div>
          )}

          {/* Contextual Hint or Bulk Constraint Targets */}
          {interactionMode === 'edit' ? (
            <div className="text-xs text-slate-500 flex items-center gap-3 flex-wrap">
              <span>
                Kartları aynı program içinde sürükleyerek taşıyın veya takas edin; takas mümkün değilse çakışan ders ilgili öğretmen/sınıfın atanmamış havuzuna aktarılır.
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className="hidden lg:inline text-xs text-slate-500">
                Hücreleri boyayın veya gün/saat başlıklarına tıklayarak topluca açıp kapatın.
              </span>
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setShowConstraintTargets(!showConstraintTargets)}
                  className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-lg border border-slate-200 hover:border-indigo-300 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
                >
                  <span>
                    {constraintTargets.length > 0
                      ? `${constraintTargets.length} Öğeye Daha Uygulanıyor`
                      : 'Diğerlerine de Uygula'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                </button>
                {showConstraintTargets && (
                  <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-50 flex flex-col max-h-64 overflow-hidden">
                    <div className="p-2 border-b border-slate-100 flex justify-between gap-1.5 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => setConstraintTargets(entityList.filter((i) => i !== name))}
                        className="flex-1 py-1 bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold rounded-md text-slate-700 cursor-pointer"
                      >
                        Tümünü Seç
                      </button>
                      <button
                        type="button"
                        onClick={() => setConstraintTargets([])}
                        className="flex-1 py-1 bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold rounded-md text-slate-700 cursor-pointer"
                      >
                        Temizle
                      </button>
                    </div>
                    <div className="p-2 overflow-y-auto custom-scrollbar flex flex-col gap-1">
                      {entityList.map((item) => (
                        <label
                          key={item}
                          className={`flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors ${
                            item === name
                              ? 'opacity-50 pointer-events-none bg-slate-50'
                              : 'hover:bg-indigo-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={item === name || constraintTargets.includes(item)}
                            onChange={(e) => {
                              if (item === name) return;
                              if (e.target.checked)
                                setConstraintTargets([...constraintTargets, item]);
                              else
                                setConstraintTargets(
                                  constraintTargets.filter((t) => t !== item)
                                );
                            }}
                            className="w-3.5 h-3.5 text-indigo-600 rounded cursor-pointer"
                          />
                          <span className="text-xs font-medium text-slate-700 truncate">
                            {item} {item === name && '(Geçerli)'}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Main Content Split: Weekly Grid + Right Sidebar */}
        <div className="flex flex-col md:flex-row flex-1 overflow-hidden relative">
          {/* Floating Drag Ghost Card (60fps, zero layout shift) */}
          {activeDrag && (
            <div
              ref={modalDragGhostRef}
              style={{
                transform: `translate3d(${modalPointerPosRef.current.x + 14}px, ${modalPointerPosRef.current.y + 14}px, 0)`,
              }}
              className="fixed top-0 left-0 z-[9999] pointer-events-none select-none bg-white/95 backdrop-blur-sm border-2 border-indigo-500 shadow-2xl rounded-xl px-3 py-2 min-w-[130px] max-w-[220px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-xs text-slate-900 truncate">
                  {activeDrag.cardData?.subject || 'Ders'}
                </span>
                <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded shrink-0 tabular-nums">
                  {activeDrag.blockSize}s
                </span>
              </div>
              <div className="text-[10px] text-slate-600 truncate mt-0.5">
                {normalizedType === 'teacher'
                  ? (activeDrag.cardData?.classes || []).join(', ')
                  : (activeDrag.cardData?.teachers || []).join(', ')}
              </div>
            </div>
          )}

          {/* Floating Zero-Layout-Shift Status Banner when Dragging */}
          {interactionMode === 'edit' && activeDrag && (
            <div className="fixed bottom-5 left-1/2 -translate-x-1/2 max-w-[90vw] px-4 py-2.5 rounded-xl bg-white/95 backdrop-blur-md text-[#141926] flex flex-wrap items-center justify-center gap-3 text-xs shadow-2xl border border-[#C7D0EE] z-[150] pointer-events-none">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#717889]">Sürüklenen:</span>
                <strong className="font-bold text-[#26356B]">
                  {activeDrag.cardData?.subject || 'Ders'}
                </strong>
                <span className="text-[#4B5263] tabular-nums">
                  ({activeDrag.blockSize} saat
                  {normalizedType === 'teacher' && activeDrag.cardData?.classes?.length
                    ? ` · ${activeDrag.cardData.classes.join(', ')}`
                    : normalizedType === 'class' && activeDrag.cardData?.teachers?.length
                    ? ` · ${activeDrag.cardData.teachers.join(', ')}`
                    : ''}
                  )
                </span>
              </div>
              {hoveredCell ? (
                <div className="flex items-center gap-2 bg-[#F7F6F2] px-3 py-1 rounded-lg border border-[#E6E3DC]">
                  <span className="text-[#4B5263] tabular-nums">
                    {schoolSettings.weekDays[hoveredCell.absDIdx]?.name}{' '}
                    {hoveredCell.pIdx + 1}. Ders:
                  </span>
                  {hoveredCell.evaluation.status === 'valid' && (
                    <span className="flex items-center gap-1 text-[#15694B] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Uygun — Bırakarak Taşı
                    </span>
                  )}
                  {hoveredCell.evaluation.status === 'swap' && (
                    <span className="flex items-center gap-1 text-[#B45309] font-semibold">
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      {hoveredCell.evaluation.reason || 'Takas / Havuza Al'}
                    </span>
                  )}
                  {hoveredCell.evaluation.status === 'invalid' && (
                    <span className="flex items-center gap-1 text-[#B91C1C] font-semibold">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {hoveredCell.evaluation.reason || 'Uygun değil'}
                    </span>
                  )}
                </div>
              ) : isPoolDropOver ? (
                <span className="text-[#B45309] font-semibold">
                  Bırakarak havuza çıkar
                </span>
              ) : (
                <span className="text-[#717889]">
                  Yeşil: Uygun · Sarı: Takas / Havuza Al · Esc: İptal
                </span>
              )}
            </div>
          )}

          {/* Left: Weekly Timetable Grid */}
          <div
            ref={modalGridScrollRef}
            className="flex-1 p-4 sm:p-5 overflow-auto custom-scrollbar border-b md:border-b-0 md:border-r border-[#E6E3DC] bg-white"
          >
            {/* Click-to-Move Status Banner (only shown for click selection, never shifts table during drag) */}
            {interactionMode === 'edit' && selectedMove && !activeDrag && (
              <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-[#26356B] text-white flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-white/75">Taşımak için seçili:</span>
                  <strong className="font-bold text-white">
                    {selectedMove.cardData?.subject || 'Ders'}
                  </strong>
                  <span className="text-white/80 tabular-nums">
                    ({selectedMove.blockSize} saat
                    {normalizedType === 'teacher' && selectedMove.cardData?.classes?.length
                      ? ` · ${selectedMove.cardData.classes.join(', ')}`
                      : normalizedType === 'class' && selectedMove.cardData?.teachers?.length
                      ? ` · ${selectedMove.cardData.teachers.join(', ')}`
                      : ''}
                    )
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-300">
                    Hedef saate tıklayın (yeşil: uygun, sarı: takas / havuza al)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMove(null)}
                    className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer"
                  >
                    İptal
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-center border-collapse text-sm table-fixed">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="border-r border-slate-200 py-2.5 px-2 w-16 md:w-20 text-xs font-semibold text-slate-600">
                      Saat
                    </th>
                    {activeDays.map((d: any, dIdx: number) => (
                      <th
                        key={d.id}
                        className="border-r last:border-r-0 border-slate-200 p-0"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleDayHeader(dIdx, d.periods)}
                          disabled={interactionMode !== 'constraints'}
                          className={`w-full h-full py-2.5 px-2 font-semibold text-xs md:text-sm text-slate-800 truncate transition-colors ${
                            interactionMode === 'constraints'
                              ? 'hover:bg-slate-200/70 cursor-pointer'
                              : 'cursor-default'
                          }`}
                          title={
                            interactionMode === 'constraints'
                              ? `${d.name} gününü toplu aç/kapat`
                              : d.name
                          }
                        >
                          {d.name}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody
                  onMouseLeave={() => {
                    if (paintState.isPainting) {
                      setPaintState({ isPainting: false, targetClosed: false });
                    }
                  }}
                >
                  {Array.from({ length: maxPeriods }).map((_, pIdx) => {
                    const lessonTime = schoolSettings.lessonTimes?.[pIdx];
                    return (
                      <tr
                        key={pIdx}
                        className="border-b last:border-b-0 border-slate-200"
                      >
                        <td className="border-r border-slate-200 bg-slate-50/70 p-0 align-middle">
                          <button
                            type="button"
                            onClick={() => handleTogglePeriodHeader(pIdx)}
                            disabled={interactionMode !== 'constraints'}
                            className={`w-full h-full py-2 px-1.5 flex flex-col items-center justify-center tabular-nums transition-colors ${
                              interactionMode === 'constraints'
                                ? 'hover:bg-slate-200/70 cursor-pointer'
                                : 'cursor-default'
                            }`}
                            title={
                              interactionMode === 'constraints'
                                ? `${pIdx + 1}. saati tüm haftada aç/kapat`
                                : `${pIdx + 1}. Ders`
                            }
                          >
                            <span className="text-xs font-semibold text-slate-700">
                              {pIdx + 1}. Ders
                            </span>
                            {lessonTime?.start && (
                              <span className="text-[10px] text-slate-400 font-normal">
                                {lessonTime.start}
                              </span>
                            )}
                          </button>
                        </td>

                        {activeDays.map((d: any) => {
                          const absDIdx = d.id - 1;
                          const isOutOfBounds = pIdx >= d.periods;
                          const isClosed =
                            constraints[typeKey][name]?.includes(
                              `${absDIdx}-${pIdx}`
                            ) || false;

                          if (isOutOfBounds) {
                            return (
                              <td
                                key={d.id}
                                className="border-r last:border-r-0 border-slate-200 p-1 bg-slate-100/80"
                              >
                                <div className="h-12 rounded-md bg-slate-200/50" />
                              </td>
                            );
                          }

                          const meta = blockMetaByDayPeriod[`${absDIdx}-${pIdx}`];

                          // In Edit Mode (non-subject), skip continuation rows covered by rowSpan
                          if (
                            interactionMode === 'edit' &&
                            normalizedType !== 'subject' &&
                            meta?.isContinuation
                          ) {
                            return null;
                          }

                          // Constraint Painting Mode
                          if (interactionMode === 'constraints') {
                            const cData = meta?.cData || null;
                            let displayTop = '';
                            let displayBottom = '';
                            if (cData) {
                              displayTop = cData.subject || '';
                              if (normalizedType === 'teacher') {
                                displayBottom = (cData.classes || []).join(', ');
                              } else if (normalizedType === 'class') {
                                displayBottom = (cData.teachers || []).join(', ');
                              } else if (normalizedType === 'room') {
                                displayBottom = `${(cData.classes || []).join(', ')} · ${(cData.teachers || []).join(', ')}`;
                              }
                            }

                            return (
                              <td
                                key={d.id}
                                className="border-r last:border-r-0 border-slate-200 p-1"
                                onMouseDown={() => {
                                  setPaintState({
                                    isPainting: true,
                                    targetClosed: !isClosed,
                                  });
                                  onToggleSpecificConstraint(
                                    typeKey,
                                    activeTargets,
                                    absDIdx,
                                    pIdx,
                                    !isClosed
                                  );
                                }}
                                onMouseEnter={() => {
                                  if (paintState.isPainting) {
                                    onToggleSpecificConstraint(
                                      typeKey,
                                      activeTargets,
                                      absDIdx,
                                      pIdx,
                                      paintState.targetClosed
                                    );
                                  }
                                }}
                              >
                                <div
                                  className={`w-full h-12 rounded-lg transition-colors text-xs flex flex-col items-center justify-center cursor-crosshair overflow-hidden px-1 ${
                                    isClosed
                                      ? 'bg-rose-500 text-white font-semibold'
                                      : cData
                                      ? 'bg-emerald-50 text-emerald-950 border border-emerald-200 hover:bg-emerald-100'
                                      : 'bg-emerald-50/40 text-emerald-700 border border-dashed border-emerald-200/80 hover:bg-emerald-100/60'
                                  }`}
                                >
                                  {cData ? (
                                    <>
                                      <span className="truncate w-full text-[11px] font-semibold leading-tight">
                                        {displayTop}
                                      </span>
                                      <span className="truncate w-full text-[10px] opacity-80 leading-tight">
                                        {displayBottom}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-[11px] font-semibold tracking-wide">
                                      {isClosed ? 'KAPALI' : 'AÇIK'}
                                    </span>
                                  )}
                                </div>
                              </td>
                            );
                          }

                          // EDIT MODE (Drag-and-Drop + Click-to-Move)
                          const blockSize = meta?.blockSize || 1;
                          const cData = meta?.cData || null;
                          const rawStr = meta?.rawStr || '';
                          const isSource =
                            activeMoveContext?.source === 'timetable' &&
                            activeMoveContext?.sourceEntity === name &&
                            activeMoveContext?.dIdx === absDIdx &&
                            activeMoveContext?.pIdx === pIdx;

                          // Live compatibility evaluation when dragging or moving
                          let compatEval: {
                            status: 'valid' | 'swap' | 'invalid';
                            isSwap: boolean;
                            reason?: string;
                          } | null = null;
                          if (activeMoveContext && !isSource) {
                            compatEval = evaluateDropTarget(
                              activeMoveContext,
                              name,
                              absDIdx,
                              pIdx,
                              rawStr,
                              normalizedType
                            );
                          }

                          const isHovered =
                            hoveredCell?.absDIdx === absDIdx &&
                            hoveredCell?.pIdx === pIdx;

                          let dropHighlightClass = '';
                          if (isSource) {
                            dropHighlightClass =
                              'ring-2 ring-inset ring-indigo-500 bg-indigo-50/70 opacity-60';
                          } else if (isHovered && compatEval) {
                            if (compatEval.status === 'valid')
                              dropHighlightClass =
                                'ring-2 ring-inset ring-emerald-600 bg-emerald-100/90';
                            else if (compatEval.status === 'swap')
                              dropHighlightClass =
                                'ring-2 ring-inset ring-amber-500 bg-amber-100/90';
                            else
                              dropHighlightClass =
                                'ring-2 ring-inset ring-rose-500 bg-rose-100/80';
                          } else if (compatEval) {
                            if (compatEval.status === 'valid')
                              dropHighlightClass = 'bg-emerald-50/80';
                            else if (compatEval.status === 'swap')
                              dropHighlightClass = 'bg-amber-50/70';
                            else dropHighlightClass = 'bg-rose-50/40 opacity-60';
                          }

                          if (cData) {
                            const locked = isBlockLocked(
                              cData,
                              absDIdx,
                              pIdx,
                              blockSize
                            );
                            const lockEntity =
                              normalizedType === 'teacher'
                                ? cData.teachers?.[0] || name
                                : normalizedType === 'class'
                                ? cData.classes?.[0] || name
                                : cData.rooms?.[0] || name;
                            const conflictInfo = checkCellConflict(
                              cData,
                              absDIdx,
                              pIdx,
                              blockSize
                            );
                            const colorClass = getColorForSubject(cData.subject);

                            const primaryLabel =
                              normalizedType === 'teacher'
                                ? (cData.classes || []).join(', ')
                                : normalizedType === 'class'
                                ? cData.subject
                                : (cData.classes || []).join(', ');
                            const secondaryLabel =
                              normalizedType === 'teacher'
                                ? cData.subject
                                : normalizedType === 'class'
                                ? (cData.teachers || []).join(', ')
                                : `${cData.subject} · ${(cData.teachers || []).join(', ')}`;
                            const roomLabel =
                              normalizedType !== 'room' && cData.rooms?.length
                                ? cData.rooms.join(', ')
                                : '';

                            return (
                              <td
                                key={d.id}
                                rowSpan={blockSize}
                                data-modal-drop-zone="cell"
                                data-day-idx={absDIdx}
                                data-period-idx={pIdx}
                                data-block-size={blockSize}
                                className={`border-r last:border-r-0 border-slate-200 p-1 align-stretch relative transition-colors ${dropHighlightClass}`}
                                onClick={() =>
                                  handleGridCellClickInEditMode(
                                    absDIdx,
                                    pIdx,
                                    blockSize,
                                    rawStr,
                                    cData
                                  )
                                }
                              >
                                <div
                                  onPointerDown={(e) =>
                                    startModalPointerDrag(e, {
                                      source: 'timetable',
                                      sourceEntity: name,
                                      dIdx: absDIdx,
                                      pIdx,
                                      blockSize,
                                      targetValue: rawStr,
                                      cardData: cData,
                                    })
                                  }
                                  style={{
                                    minHeight: `${blockSize * 48 + (blockSize - 1) * 8}px`,
                                  }}
                                  title={
                                    compatEval && !isSource
                                      ? compatEval.reason
                                      : conflictInfo.hasConflict
                                      ? `Çakışma: ${conflictInfo.reasons.join(' | ')}`
                                      : locked
                                      ? 'Kilitli ders'
                                      : 'Taşımak için sürükleyin veya tıklayın'
                                  }
                                  className={`h-full w-full rounded-lg border px-2 py-1.5 flex flex-col justify-between relative group/card transition-all select-none ${colorClass} ${
                                    locked
                                      ? 'cursor-not-allowed ring-1 ring-amber-400'
                                      : 'cursor-grab active:cursor-grabbing hover:shadow-sm'
                                  } ${
                                    conflictInfo.hasConflict
                                      ? 'ring-2 ring-rose-500 border-rose-500'
                                      : 'border-slate-300/60'
                                  }`}
                                >
                                  {/* Top Row: Grip + Duration/Lock/Conflict */}
                                  <div className="flex items-center justify-between gap-1 text-[10px] leading-none">
                                    <div className="flex items-center gap-1 text-slate-500">
                                      {!locked ? (
                                        <GripVertical className="w-3 h-3 opacity-50 group-hover/card:opacity-100 pointer-events-none" />
                                      ) : (
                                        <button
                                          type="button"
                                          onPointerDown={(e) => e.stopPropagation()}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onToggleLock(e, lockEntity, absDIdx, pIdx, blockSize, cData);
                                          }}
                                          className="p-0.5 -m-0.5 rounded bg-amber-100/90 hover:bg-amber-200 text-amber-800 transition-colors cursor-pointer"
                                          title="Kilitli ders bloğu — kilidi açmak için tıklayın"
                                          aria-label="Ders bloğu kilidini aç"
                                        >
                                          <Lock className="w-3 h-3" />
                                        </button>
                                      )}
                                      {blockSize > 1 && (
                                        <span className="font-semibold tabular-nums text-slate-700 pointer-events-none">
                                          {blockSize}s
                                        </span>
                                      )}
                                    </div>
                                    {conflictInfo.hasConflict && (
                                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 pointer-events-none" />
                                    )}
                                  </div>

                                  {/* Center Content */}
                                  <div className="my-auto flex flex-col items-center text-center min-w-0 py-0.5 pointer-events-none">
                                    <span className="font-bold text-slate-900 text-xs leading-tight truncate w-full">
                                      {primaryLabel}
                                    </span>
                                    <span className="text-[11px] font-medium text-slate-700 leading-tight truncate w-full mt-0.5">
                                      {secondaryLabel}
                                    </span>
                                    {roomLabel && (
                                      <span className="text-[10px] text-slate-500 truncate w-full mt-0.5">
                                        {roomLabel}
                                      </span>
                                    )}
                                  </div>

                                  {/* Hover Quick Actions */}
                                  <div className={`absolute top-1 right-1 transition-opacity flex items-center gap-0.5 bg-white/95 border border-slate-200 rounded-md p-0.5 shadow-sm z-20 ${activeDrag ? 'opacity-0 pointer-events-none' : 'opacity-0 group-hover/card:opacity-100 focus-within:opacity-100'}`}>
                                    <button
                                      type="button"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onToggleLock(
                                          e,
                                          lockEntity,
                                          absDIdx,
                                          pIdx,
                                          blockSize,
                                          cData
                                        );
                                      }}
                                      className={`p-1 rounded hover:bg-slate-100 cursor-pointer ${
                                        locked
                                          ? 'text-amber-600'
                                          : 'text-slate-600 hover:text-amber-600'
                                      }`}
                                      title={locked ? 'Kilidi Aç' : 'Kilitle'}
                                    >
                                      {locked ? (
                                        <Unlock className="w-3 h-3" />
                                      ) : (
                                        <Lock className="w-3 h-3" />
                                      )}
                                    </button>
                                    {onOpenSwapSimulator && (
                                      <button
                                        type="button"
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onOpenSwapSimulator(
                                            { ...cData, hours: blockSize },
                                            {
                                              entity: name,
                                              dIdx: absDIdx,
                                              pIdx,
                                              hours: blockSize,
                                            }
                                          );
                                        }}
                                        className="p-1 rounded text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                                        title="Takas Simülatörü"
                                      >
                                        <ArrowLeftRight className="w-3 h-3" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={locked}
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (locked) {
                                          showToast(
                                            'Kilitli ders havuza alınamaz.',
                                            'warning'
                                          );
                                          return;
                                        }
                                        onEjectCell(typeKey, name, absDIdx, pIdx);
                                      }}
                                      className="p-1 rounded text-slate-600 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                                      title="Havuza Al"
                                    >
                                      <ArrowRightLeft className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              </td>
                            );
                          }

                          // Empty Cell in Edit Mode
                          return (
                            <td
                              key={d.id}
                              data-modal-drop-zone="cell"
                              data-day-idx={absDIdx}
                              data-period-idx={pIdx}
                              data-block-size={1}
                              className={`border-r last:border-r-0 border-slate-200 p-1 transition-colors ${
                                isClosed && !dropHighlightClass
                                  ? 'bg-rose-50/70'
                                  : dropHighlightClass || 'bg-white hover:bg-slate-50/70'
                              }`}
                              onClick={() =>
                                handleGridCellClickInEditMode(absDIdx, pIdx, 1, '')
                              }
                            >
                              <div
                                title={
                                  compatEval
                                    ? compatEval.reason
                                    : isClosed
                                    ? 'Kapalı saat'
                                    : 'Boş saat'
                                }
                                className={`h-12 w-full rounded-lg flex items-center justify-center text-xs transition-colors pointer-events-none ${
                                  isClosed
                                    ? 'text-rose-400 bg-rose-50/80 border border-rose-200/70'
                                    : activeMoveContext && compatEval?.status === 'valid'
                                    ? 'border border-dashed border-emerald-400 text-emerald-700 font-semibold'
                                    : activeMoveContext && compatEval?.status === 'swap'
                                    ? 'border border-dashed border-amber-400 text-amber-700 font-semibold'
                                    : 'text-slate-300'
                                }`}
                              >
                                {isClosed ? (
                                  <span className="flex items-center gap-1 text-[10px] font-semibold">
                                    <Ban className="w-3 h-3" />
                                    Kapalı
                                  </span>
                                ) : activeMoveContext && compatEval?.status === 'valid' ? (
                                  <span className="text-[11px]">
                                    {isHovered ? 'Bırak' : 'Uygun'}
                                  </span>
                                ) : activeMoveContext && compatEval?.status === 'swap' ? (
                                  <span className="text-[10px] leading-tight text-center px-1">
                                    Havuza Al
                                  </span>
                                ) : (
                                  '·'
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Sidebar: Pool Dropzone + Placed Cards + Collapsible Quick Create */}
          <div className="w-full md:w-80 bg-slate-50/70 p-4 overflow-y-auto custom-scrollbar flex flex-col gap-4 shrink-0">
            {/* Unplaced Pool Section (Dropzone for returning lessons to pool + Drag source onto grid) */}
            <div
              data-modal-drop-zone="pool"
              className={`rounded-xl border p-3 transition-all ${
                isPoolDropOver
                  ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-400/50'
                  : activeDrag?.source === 'timetable'
                  ? 'border-dashed border-amber-400 bg-amber-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                <h4 className="font-semibold text-slate-800 text-xs flex items-center gap-1.5">
                  <LayoutList className="w-3.5 h-3.5 text-rose-600" />
                  <span>Havuzdaki Dersler</span>
                </h4>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {relatedCardsUnplaced.length} kart
                </span>
              </div>

              {activeDrag?.source === 'timetable' && (
                <div className="mb-2.5 py-2.5 px-3 rounded-lg bg-amber-100/80 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center justify-center gap-1.5 pointer-events-none">
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>Havuza çıkarmak için buraya bırakın</span>
                </div>
              )}

              {relatedCardsUnplaced.length === 0 ? (
                <p className="text-xs text-slate-400 py-2 text-center">
                  Havuzda bekleyen ders yok.
                </p>
              ) : (
                <div className="flex flex-col gap-2 max-h-56 overflow-y-auto custom-scrollbar pr-0.5">
                  {relatedCardsUnplaced.map((uc) => {
                    const isSelectedPool =
                      selectedMove?.source === 'pool' &&
                      selectedMove?.cardData?.id === uc.id;
                    return (
                      <div
                        key={uc.id}
                        onPointerDown={(e) =>
                          startModalPointerDrag(e, {
                            source: 'pool',
                            cardData: uc,
                            card: uc,
                            blockSize: uc.hours || 1,
                          })
                        }
                        onClick={() => {
                          if (normalizedType === 'subject') {
                            editModalPoolCard(uc);
                            return;
                          }
                          setInteractionMode('edit');
                          if (isSelectedPool) {
                            setSelectedMove(null);
                          } else {
                            setSelectedMove({
                              source: 'pool',
                              cardData: uc,
                              card: uc,
                              blockSize: uc.hours || 1,
                            });
                          }
                        }}
                        className={`text-xs p-2.5 rounded-lg border transition-all flex flex-col gap-1 group select-none ${
                          isSelectedPool
                            ? 'bg-indigo-50 border-indigo-400 ring-1 ring-indigo-400'
                            : 'bg-rose-50/50 border-rose-200/80 hover:border-rose-400'
                        } ${
                          normalizedType !== 'subject'
                            ? 'cursor-grab active:cursor-grabbing'
                            : 'cursor-pointer'
                        }`}
                        title="Programa yerleştirmek için sürükleyin veya tıklayıp boş saati seçin"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-1.5 min-w-0">
                            {normalizedType !== 'subject' && (
                              <GripVertical className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">
                                {normalizedType === 'teacher'
                                  ? (uc.classes || []).join(', ')
                                  : (uc.teachers || []).join(', ')}
                              </div>
                              <div className="text-slate-600 truncate">
                                {uc.subject}
                              </div>
                            </div>
                          </div>
                          <span className="font-semibold text-rose-700 tabular-nums shrink-0">
                            {uc.hours}s
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-1 mt-0.5 border-t border-rose-100/80 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            draggable={false}
                            onClick={(e) => {
                              e.stopPropagation();
                              editModalPoolCard(uc);
                              setShowQuickCreate(true);
                            }}
                            className="text-slate-600 hover:text-indigo-700 flex items-center gap-1 font-semibold cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" /> Düzenle
                          </button>
                          <button
                            type="button"
                            draggable={false}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePoolCard(uc.id);
                            }}
                            className="text-rose-600 hover:text-rose-800 flex items-center gap-1 font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Sil
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Collapsible Quick Card Creation / Edit */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowQuickCreate((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-indigo-600" />
                  <span>
                    {modalPoolForm.editingId
                      ? 'Ders Kartını Düzenle'
                      : 'Hızlı Ders Kartı Ekle'}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    showQuickCreate ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showQuickCreate && (
                <div className="p-3.5 pt-2 border-t border-slate-100 flex flex-col gap-3">
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Ders *
                      </label>
                      <select
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500 bg-white"
                        value={modalPoolForm.subject}
                        onChange={(e) =>
                          setModalPoolForm({
                            ...modalPoolForm,
                            subject: e.target.value,
                          })
                        }
                      >
                        <option value="">Seçiniz</option>
                        {subjects.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="w-20">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Dağılım *
                      </label>
                      <input
                        type="text"
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs font-semibold text-center text-slate-800 outline-none focus:border-indigo-500 bg-slate-50 tabular-nums"
                        placeholder="2+1"
                        value={modalPoolForm.format}
                        onChange={(e) =>
                          setModalPoolForm({
                            ...modalPoolForm,
                            format: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  {normalizedType !== 'teacher' && (
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[11px] font-semibold text-slate-600">
                          Öğretmenler *
                        </span>
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <button
                            type="button"
                            onClick={() =>
                              setModalPoolForm((prev: any) => ({
                                ...prev,
                                teachers: [...teachers],
                              }))
                            }
                            className="font-semibold text-indigo-600 hover:underline cursor-pointer"
                          >
                            Tümü
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setModalPoolForm((prev: any) => ({
                                ...prev,
                                teachers: [],
                              }))
                            }
                            className="font-semibold text-slate-500 hover:underline cursor-pointer"
                          >
                            Temizle
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto custom-scrollbar border border-slate-200 p-1.5 rounded-lg bg-slate-50">
                        {teachers.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => toggleMultiSelectModal('teachers', t)}
                            className={`px-2 py-1 text-[11px] rounded-md font-semibold transition-colors cursor-pointer ${
                              modalPoolForm.teachers.includes(t)
                                ? 'bg-[#26356B] text-white'
                                : 'bg-white border border-[#E6E3DC] hover:bg-[#EDF0FA] text-[#4B5263]'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {normalizedType !== 'class' && (
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[11px] font-semibold text-[#4B5263]">
                          Sınıflar *
                        </span>
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <button
                            type="button"
                            onClick={() =>
                              setModalPoolForm((prev: any) => ({
                                ...prev,
                                classes: [...classes],
                              }))
                            }
                            className="font-semibold text-[#26356B] hover:underline cursor-pointer"
                          >
                            Tümü
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setModalPoolForm((prev: any) => ({
                                ...prev,
                                classes: [],
                              }))
                            }
                            className="font-semibold text-[#717889] hover:underline cursor-pointer"
                          >
                            Temizle
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto custom-scrollbar border border-[#E6E3DC] p-1.5 rounded-lg bg-[#F7F6F2]">
                        {classes.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => toggleMultiSelectModal('classes', c)}
                            className={`px-2 py-1 text-[11px] rounded-md font-semibold transition-colors cursor-pointer ${
                              modalPoolForm.classes.includes(c)
                                ? 'bg-[#26356B] text-white'
                                : 'bg-white border border-[#E6E3DC] hover:bg-[#EDF0FA] text-[#4B5263]'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {normalizedType !== 'room' && (
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[11px] font-semibold text-[#4B5263]">
                          Derslikler
                        </span>
                        {rooms.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setModalPoolForm((prev: any) => ({
                                ...prev,
                                rooms: [],
                              }))
                            }
                            className="text-[10px] font-semibold text-[#717889] hover:underline cursor-pointer"
                          >
                            Temizle
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto custom-scrollbar border border-[#E6E3DC] p-1.5 rounded-lg bg-[#F7F6F2]">
                        {rooms.length === 0 ? (
                          <span className="text-[11px] text-[#717889] p-1">
                            Tanımlı derslik yok
                          </span>
                        ) : (
                          rooms.map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => toggleMultiSelectModal('rooms', r)}
                              className={`px-2 py-1 text-[11px] rounded-md font-semibold transition-colors cursor-pointer ${
                                modalPoolForm.rooms.includes(r)
                                  ? 'bg-[#26356B] text-white'
                                  : 'bg-white border border-[#E6E3DC] hover:bg-[#EDF0FA] text-[#4B5263]'
                              }`}
                            >
                              {r}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    {modalPoolForm.editingId && (
                      <button
                        type="button"
                        onClick={() =>
                          setModalPoolForm((prev: any) => ({
                            ...prev,
                            subject: '',
                            format: '2',
                            editingId: null,
                          }))
                        }
                        className="px-3 py-2 text-xs font-semibold text-[#4B5263] hover:bg-[#E6E3DC] bg-[#F0EFEA] rounded-lg transition-colors cursor-pointer"
                      >
                        İptal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleModalCreatePoolCard}
                      className="btn-tactile flex-1 bg-[#26356B] hover:bg-[#1B2652] text-white rounded-lg py-2 px-3 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {modalPoolForm.editingId ? 'Kartı Güncelle' : 'Havuza Ekle'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Placed Lessons Summary List */}
            <div className="bg-white border border-[#E6E3DC] rounded-xl p-3">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#EFECE6]">
                <h4 className="font-semibold text-[#141926] text-xs flex items-center gap-1.5">
                  <Book className="w-3.5 h-3.5 text-[#26356B]" />
                  <span>Programdaki Dersler</span>
                </h4>
                <span className="text-xs font-semibold text-[#717889] tabular-nums">
                  {uniquePlacedCards.length} kart
                </span>
              </div>
              <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto custom-scrollbar pr-0.5">
                {uniquePlacedCards.length === 0 ? (
                  <p className="text-xs text-[#717889] py-2 text-center">
                    Henüz yerleşmiş ders yok.
                  </p>
                ) : (
                  uniquePlacedCards.map((blk, i) => (
                    <div
                      key={i}
                      className="text-xs p-2 bg-[#F7F6F2]/75 border border-[#E6E3DC] rounded-lg flex items-center justify-between gap-2 group hover:border-[#C7D0EE] transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[#141926] truncate">
                          {blk.other}
                        </div>
                        <div className="text-[11px] text-[#717889] truncate">
                          {blk.subject}
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="font-semibold text-[#26356B] text-[11px]">
                          {blk.day}
                        </div>
                        <div className="text-[10px] text-[#717889]">
                          {blk.hour}. Ders{blk.hours > 1 ? ` (${blk.hours}s)` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEjectCell(typeKey, name, blk.dIdx, blk.pIdx)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-[#B91C1C] hover:bg-[#FEF2F2] transition-all cursor-pointer shrink-0"
                        title="Havuza Al"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-[#E6E3DC] bg-[#F7F6F2] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-[#717889] hidden sm:inline">
            Yapılan tüm sürükle-bırak ve kısıt değişiklikleri anında ana programa yansır.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile w-full sm:w-auto px-5 py-2 bg-[#26356B] hover:bg-[#1B2652] text-white rounded-lg font-semibold text-xs transition-colors cursor-pointer"
          >
            Tamamla ve Kapat
          </button>
        </div>
      </motion.div>
    </div>
  );
};
