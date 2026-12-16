import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  MapPin, Plus, Users, Calendar, ClipboardCheck, AlertCircle,
  CheckCircle2, Wand2, Printer, AlertTriangle, X, ShieldCheck,
  UserCheck, Search, RefreshCw, FileText, Edit, Check,
  ChevronLeft, ChevronRight, Filter, Layers, Zap,
  Share2, ChevronDown, ChevronUp, Copy, Sparkles, Send,
  Clock, ArrowRight, UserX, CheckCheck, Info,
  LayoutGrid, Table2, SlidersHorizontal, Eye, ArrowRightLeft, Book,
  GraduationCap, BookOpen, Lock, Unlock, RotateCcw
} from 'lucide-react';
import { getAcademicWeekIndex, getShiftedTeachersForDay, getAdminForDutyDate, extractLessonClassAndSubject } from '../utils/dutyRotationUtils';
import { CoverDistributionBatch } from '../utils/dutyCoverBatchUtils';

interface DutySummaryTabProps {
  teachers: string[];
  schedules: Record<string, any>;
  classes?: string[];
  classSchedules?: Record<string, any>;
  schoolSettings: any;
  dutyLocations: string[];
  dutyAssignments: Record<string, string[]>;
  adminSchedule: Record<string | number, string>;
  adminRoles: Record<string, string>;
  dutyAdmins: string[];
  exemptTeachers: string[];
  teacherStatuses: Record<string, string>;
  setTeacherStatuses: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  coverAssignments: Record<string, string>;
  setCoverAssignments: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  lockedCoverKeys?: Record<string, boolean>;
  setLockedCoverKeys?: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  toggleCoverSlotLock?: (slotKey: string) => void;
  coverBatchesForDay?: CoverDistributionBatch[];
  setCoverBatchesByDate?: React.Dispatch<React.SetStateAction<Record<string, CoverDistributionBatch[]>>>;
  commitCoversForDate?: (targetDate?: string, specificBatchId?: string) => void;
  selectedCoverDate: string;
  setSelectedCoverDate: (d: string) => void;
  selectedCoverDayId: number | string;
  coverDay: any;
  coverDayScheduleIdx: number;
  selectedCoverDIdx: number;
  activeDays: any[];
  weekDaysForCover: any[];
  vacantLessonsForDay: Array<{
    teacher: string;
    status: string;
    pIdx: number;
    periodNumber: number;
    lessonInfo: string;
    subject: string;
    classes: string;
    key: string;
    covering: string;
  }>;
  getFormattedDate: (d: string) => string;
  shiftCoverDate: (days: number) => void;
  setTodayCoverDate: () => void;
  handleAutoAssignCovers: (statuses?: Record<string, string>, onlyForTeacher?: string, options?: { forceResetAll?: boolean }) => void;
  handlePrintCoverReport: () => void;
  generateShareText: (batchId?: string) => string;
  isActualLesson: (l: any) => boolean;
  getLessonCount: (teacher: string, dIdx: number) => number;
  getWeeklyDutyCount: (teacher: string) => number;
  setShowQuickCoverModal: (v: boolean) => void;
  setShowShareModal: (v: boolean) => void;
  openShareModal?: (batchId?: string) => void;
  setIsSettingsModalOpen: (v: boolean) => void;
  setSelectingCell: (cell: { loc: string; dayId: number; dIdx: number } | null) => void;
  setActiveTab: (tab: string) => void;
  setMobileRosterDayId: (id: number) => void;
  setSuccessMessage: (msg: string) => void;
  selectedTeacherForCover: string;
  setSelectedTeacherForCover: (t: string) => void;
  alternateAdmins?: boolean;
  rotateTeachers?: boolean;
  setRotateTeachers?: (v: boolean) => void;
  academicYearStartDate?: string;
  principalName?: string;
}

export default function DutySummaryTab({
  teachers,
  schedules,
  classes = [],
  classSchedules = {},
  schoolSettings,
  dutyLocations,
  dutyAssignments,
  adminSchedule,
  adminRoles,
  dutyAdmins,
  exemptTeachers,
  teacherStatuses,
  setTeacherStatuses,
  coverAssignments,
  setCoverAssignments,
  lockedCoverKeys = {},
  setLockedCoverKeys = () => {},
  toggleCoverSlotLock = () => {},
  coverBatchesForDay = [],
  setCoverBatchesByDate = () => {},
  commitCoversForDate = () => {},
  selectedCoverDate,
  setSelectedCoverDate,
  selectedCoverDayId,
  coverDay,
  coverDayScheduleIdx,
  selectedCoverDIdx,
  activeDays = [],
  weekDaysForCover = [],
  vacantLessonsForDay = [],
  getFormattedDate = (d: string) => d || '',
  shiftCoverDate = () => {},
  setTodayCoverDate = () => {},
  handleAutoAssignCovers = () => {},
  handlePrintCoverReport = () => {},
  generateShareText = () => '',
  isActualLesson = () => true,
  getLessonCount = () => 0,
  getWeeklyDutyCount = () => 0,
  setShowShareModal = () => {},
  openShareModal,
  setIsSettingsModalOpen = () => {},
  setSelectingCell = () => {},
  setActiveTab = () => {},
  setMobileRosterDayId = () => {},
  setSuccessMessage = () => {},
  alternateAdmins = false,
  rotateTeachers = true,
  setRotateTeachers = () => {},
  academicYearStartDate = '',
  principalName = ''
}: DutySummaryTabProps) {
  // Main Sub-views: 'vacant' (Boş Dersler & Vekalet), 'duties' (Bugünkü Nöbetçiler), 'attendance' (İzin & Raporlar)
  const [activeSubView, setActiveSubView] = useState<'vacant' | 'duties' | 'attendance'>('vacant');
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const [summaryShareScope, setSummaryShareScope] = useState<string>('AUTO');
  const [collapsedAbsentTeachers, setCollapsedAbsentTeachers] = useState<Record<string, boolean>>({});
  const dateSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const absentSheetDragYRef = useRef<number | null>(null);
  
  // Modals & Popups (Multi-Teacher Selection)
  const [showAddAbsentModal, setShowAddAbsentModal] = useState(false);
  const [selectedAbsentTeachers, setSelectedAbsentTeachers] = useState<Record<string, string>>({}); // teacherName -> status
  const [defaultBatchStatus, setDefaultBatchStatus] = useState<string>('raporlu');
  const [modalSearch, setModalSearch] = useState('');
  const [modalFilter, setModalFilter] = useState<'has_lessons' | 'all' | 'selected'>('has_lessons');

  // Open multi-teacher modal pre-loaded with current date's absent teachers
  const handleOpenAddAbsentModal = () => {
    const initialSelected: Record<string, string> = {};
    teachers.forEach(t => {
      const st = teacherStatuses[`${selectedCoverDate}_${t}`];
      if (st && st !== 'aktif') {
        initialSelected[t] = st;
      }
    });
    setSelectedAbsentTeachers(initialSelected);
    setModalSearch('');
    setDefaultBatchStatus('raporlu');
    setModalFilter('has_lessons');
    setShowAddAbsentModal(true);
  };
  
  // Filters & Searches
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState<'all' | 'absent' | 'active'>('all');
  const [showPreviewText, setShowPreviewText] = useState(false);

  const todayDayId = activeDays[selectedCoverDIdx]?.id;

  // Resolve selected cover date object and weekday properties
  const selectedCoverDateObj = useMemo(() => {
    if (!selectedCoverDate) return new Date();
    const parts = selectedCoverDate.split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      return new Date(y, m, d);
    }
    return new Date(selectedCoverDate);
  }, [selectedCoverDate]);

  const dayOfWeek = selectedCoverDateObj.getDay(); // 0: Pazar, 1: Pazartesi, ..., 6: Cumartesi
  const weekDayId = dayOfWeek === 0 ? 7 : dayOfWeek;
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  const isPrincipal = useCallback((name: string) => {
    if (!name) return false;
    const n = name.trim().toLocaleLowerCase('tr-TR');
    if (principalName && n === principalName.trim().toLocaleLowerCase('tr-TR')) return true;
    const role = adminRoles[name];
    if (role === 'Okul Müdürü') return true;
    return false;
  }, [principalName, adminRoles]);

  const eligibleDutyAdmins = useMemo(() => {
    return dutyAdmins.filter(adm => !isPrincipal(adm));
  }, [dutyAdmins, isPrincipal]);

  // Strictly resolve duty administrator using exact same rules as printed schedule & rotation settings
  const dutyAdminForDay = useMemo(() => {
    if (!selectedCoverDate) return undefined;

    const resolved = getAdminForDutyDate({
      date: selectedCoverDateObj,
      weekDayId,
      adminSchedule,
      eligibleDutyAdmins,
      activeDays: schoolSettings?.weekDays || activeDays || [],
      rotateAdmins: alternateAdmins,
      academicYearStartDate,
      isPrincipal,
      isHoliday: false,
      isWeekend
    });

    return resolved || undefined;
  }, [selectedCoverDate, selectedCoverDateObj, weekDayId, isWeekend, adminSchedule, eligibleDutyAdmins, activeDays, schoolSettings, alternateAdmins, academicYearStartDate, isPrincipal]);

  // Resolve continuous annual rotation for teachers across duty locations
  const academicWeekIdx = useMemo(() => {
    return getAcademicWeekIndex(selectedCoverDateObj, academicYearStartDate);
  }, [selectedCoverDateObj, academicYearStartDate]);

  const rotationShiftAmount = useMemo(() => {
    const activeCount = dutyLocations.filter(loc => {
      const key = `${loc}_${weekDayId}`;
      return (dutyAssignments[key] || []).filter(t => t && t.trim() !== '' && !isPrincipal(t)).length > 0;
    }).length;
    const cycle = activeCount > 1 ? activeCount : (dutyLocations.length > 0 ? dutyLocations.length : 1);
    return rotateTeachers && cycle > 0 ? (academicWeekIdx % cycle) : 0;
  }, [rotateTeachers, dutyLocations, dutyAssignments, weekDayId, academicWeekIdx, isPrincipal]);

  const shiftedTeachersForDay = useMemo(() => {
    return getShiftedTeachersForDay({
      dutyLocations,
      dutyAssignments,
      weekDayId,
      weekIndex: academicWeekIdx,
      rotateTeachers,
      isPrincipal
    });
  }, [dutyLocations, dutyAssignments, weekDayId, academicWeekIdx, rotateTeachers, isPrincipal]);

  const getAssignedTeachersForLoc = useCallback((loc: string): string[] => {
    const locIdx = dutyLocations.indexOf(loc);
    if (locIdx !== -1 && shiftedTeachersForDay[locIdx]) {
      return shiftedTeachersForDay[locIdx].filter(t => !isPrincipal(t));
    }
    const dayKey = todayDayId || weekDayId;
    return dayKey ? (dutyAssignments[`${loc}_${dayKey}`] || []).filter(t => !isPrincipal(t)) : [];
  }, [dutyLocations, shiftedTeachersForDay, todayDayId, dutyAssignments, isPrincipal]);

  const assignedTeachers = useMemo(() => {
    return dutyLocations.flatMap(loc => getAssignedTeachersForLoc(loc));
  }, [dutyLocations, getAssignedTeachersForLoc]);

  // Absent teachers for the selected date
  const absentTeachersList = useMemo(() => {
    return teachers.filter(t => (teacherStatuses[`${selectedCoverDate}_${t}`] || 'aktif') !== 'aktif');
  }, [teachers, teacherStatuses, selectedCoverDate]);

  // Otomatik boyut optimizasyonu: İsim uzunluğuna göre font boyutu ve harf aralığını dinamik belirler
  const getAutoTeacherNameStyles = (name: string): React.CSSProperties => {
    const len = (name || '').trim().length;
    if (!len) {
      return {
        fontSize: '11.5px',
        letterSpacing: 'normal',
        lineHeight: '1.25'
      };
    }
    if (len > 32) {
      return {
        fontSize: '9px',
        letterSpacing: '-0.04em',
        lineHeight: '1.15'
      };
    }
    if (len > 25) {
      return {
        fontSize: '10px',
        letterSpacing: '-0.03em',
        lineHeight: '1.2'
      };
    }
    if (len > 18) {
      return {
        fontSize: '11px',
        letterSpacing: '-0.015em',
        lineHeight: '1.25'
      };
    }
    return {
      fontSize: '12px',
      letterSpacing: '-0.005em',
      lineHeight: '1.3'
    };
  };

  // Map of `${pIdx}_${coveringStaff}` -> concurrent cover assignments in the same period
  const samePeriodCoversMap = useMemo(() => {
    const map: Record<string, Array<{ key: string; absentTeacher: string; classes: string; subject: string }>> = {};
    vacantLessonsForDay.forEach(slot => {
      if (slot.covering) {
        const mapKey = `${slot.pIdx}_${slot.covering}`;
        if (!map[mapKey]) map[mapKey] = [];
        map[mapKey].push({
          key: slot.key,
          absentTeacher: slot.teacher,
          classes: slot.classes,
          subject: slot.subject
        });
      }
    });
    return map;
  }, [vacantLessonsForDay]);

  // Helper to get ordered duty staff options for a period:
  // 1. Completely free duty teachers (no own lesson, no other cover in pIdx)
  // 2. Duty teachers with free own period already covering 1+ class in pIdx (multi-class allowed)
  // 3. Duty Admin fallback (prioritized first ONLY when no duty teacher has a free period in pIdx)
  const getStaffOptionsForPeriod = useCallback((
    pIdx: number,
    excludeTeacher: string,
    currentSlotKey: string,
    currentCovering: string
  ) => {
    const uniqueDutyTeachers: string[] = Array.from(new Set<string>(assignedTeachers));
    const eligibleDutyTeachers = uniqueDutyTeachers.filter(dt => {
      if (dt === excludeTeacher) return false;
      const dtStatus = teacherStatuses[`${selectedCoverDate}_${dt}`] || 'aktif';
      if (dtStatus !== 'aktif') return false;
      const ownLesson = selectedCoverDIdx >= 0 && schedules[dt]?.[selectedCoverDIdx]?.[pIdx];
      if (ownLesson && isActualLesson(ownLesson)) return false;
      return true;
    });

    const getOtherSlotsInPeriod = (staffName: string) =>
      (samePeriodCoversMap[`${pIdx}_${staffName}`] || []).filter(item => item.key !== currentSlotKey);

    const getTodayTotalCount = (staffName: string) =>
      vacantLessonsForDay.filter(v => v.covering === staffName && v.key !== currentSlotKey).length;

    const strictFree = eligibleDutyTeachers
      .filter(dt => getOtherSlotsInPeriod(dt).length === 0)
      .sort((a, b) => getTodayTotalCount(a) - getTodayTotalCount(b))
      .map(dt => {
        const todayCount = getTodayTotalCount(dt);
        return {
          value: dt,
          label: todayCount > 0 ? `${dt} (${todayCount} vekalet · bu ders boş)` : `${dt} (Boş)`,
          tier: 'free' as const
        };
      });

    const multiCover = eligibleDutyTeachers
      .filter(dt => getOtherSlotsInPeriod(dt).length > 0)
      .sort((a, b) => {
        const diffConc = getOtherSlotsInPeriod(a).length - getOtherSlotsInPeriod(b).length;
        if (diffConc !== 0) return diffConc;
        return getTodayTotalCount(a) - getTodayTotalCount(b);
      })
      .map(dt => {
        const others = getOtherSlotsInPeriod(dt);
        const classNames = others.map(o => o.classes || o.absentTeacher).join(', ');
        return {
          value: dt,
          label: `${dt} (${classNames} ile aynı ders · Çoklu vekalet)`,
          tier: 'multi' as const
        };
      });

    const adminName = dutyAdminForDay ? `${dutyAdminForDay} (İdareci)` : '';
    const isAdminActive = Boolean(
      dutyAdminForDay &&
      dutyAdminForDay !== excludeTeacher &&
      (teacherStatuses[`${selectedCoverDate}_${dutyAdminForDay}`] || 'aktif') === 'aktif'
    );

    const hasFreeDutyTeacher = eligibleDutyTeachers.length > 0;
    const adminOption = adminName && isAdminActive
      ? [{
          value: adminName,
          label: hasFreeDutyTeacher
            ? `${adminName} (Yedek — Nöbetçi öğretmen varsa öncelik öğretmende)`
            : `${adminName} (Önerilen — Boşta nöbetçi öğretmen yok)`,
          tier: 'admin' as const
        }]
      : [];

    const ordered = hasFreeDutyTeacher
      ? [...strictFree, ...multiCover, ...adminOption]
      : [...adminOption, ...strictFree, ...multiCover];

    if (currentCovering && !ordered.some(opt => opt.value === currentCovering)) {
      ordered.unshift({
        value: currentCovering,
        label: currentCovering,
        tier: 'admin' as const
      });
    }

    return {
      options: ordered,
      hasFreeDutyTeacher
    };
  }, [
    assignedTeachers,
    teacherStatuses,
    selectedCoverDate,
    selectedCoverDIdx,
    schedules,
    isActualLesson,
    samePeriodCoversMap,
    vacantLessonsForDay,
    dutyAdminForDay
  ]);

  // Group vacant lessons by absent teacher
  const absentTeachersWithLessons = useMemo(() => {
    return absentTeachersList.map(teacher => {
      const status = teacherStatuses[`${selectedCoverDate}_${teacher}`] || 'raporlu';
      const sched = selectedCoverDIdx >= 0 ? schedules[teacher]?.[selectedCoverDIdx] : null;
      const totalPeriods = activeDays[selectedCoverDIdx]?.periods || 8;
      
      const lessons: Array<{
        periodNumber: number;
        pIdx: number;
        isLesson: boolean;
        lessonInfo: string;
        lessonText: string;
        classes: string;
        subject: string;
        covering: string;
        key: string;
        isOptional: boolean;
      }> = [];

      for (let pIdx = 0; pIdx < totalPeriods; pIdx++) {
        const rawSlot = sched ? sched[pIdx] : null;
        const isLesson = isActualLesson(rawSlot);

        if (isLesson) {
          const { classes, subject, lessonInfo } = extractLessonClassAndSubject(rawSlot, teacher, selectedCoverDIdx, pIdx, classSchedules);
          const key = `${selectedCoverDate}_${teacher}_${pIdx}`;
          const covering = coverAssignments[key] || '';
          const isOptional = pIdx >= 7;

          lessons.push({
            periodNumber: pIdx + 1,
            pIdx,
            isLesson: true,
            lessonInfo,
            lessonText: lessonInfo,
            classes,
            subject,
            covering,
            key,
            isOptional
          });
        }
      }

      const mandatoryLessons = lessons.filter(l => !l.isOptional);
      const optionalLessons = lessons.filter(l => l.isOptional);
      const coveredMandatory = mandatoryLessons.filter(l => Boolean(l.covering)).length;

      return {
        teacher,
        status,
        lessons,
        totalLessons: lessons.length,
        mandatoryCount: mandatoryLessons.length,
        optionalCount: optionalLessons.length,
        coveredMandatory,
        coveredLessons: lessons.filter(l => Boolean(l.covering)).length
      };
    });
  }, [absentTeachersList, teacherStatuses, selectedCoverDate, selectedCoverDIdx, schedules, activeDays, isActualLesson, coverAssignments, classSchedules]);

  const totalVacantCount = vacantLessonsForDay.length;
  // Sadece ilk 7 saat için vekil beklenir (8 ve 9. dersler isteğe bağlı olduğundan dağıtılmaz)
  const unassignedVacantCount = vacantLessonsForDay.filter(l => l.pIdx < 7 && !l.covering).length;
  const assignedVacantCount = vacantLessonsForDay.filter(l => Boolean(l.covering)).length;

  // Duty Overview (Gün Özeti) Mobile View & Filter States
  const [dutyViewMode, setDutyViewMode] = useState<'card' | 'table'>('card');
  const [dutySearch, setDutySearch] = useState('');
  const [dutySectionFilter, setDutySectionFilter] = useState<'all' | 'locations' | 'vacant'>('all');
  const [dutyStatusFilter, setDutyStatusFilter] = useState<'all' | 'issues' | 'covered'>('all');

  // Map of teacher -> list of covered lessons today
  const teacherCoversListMap = useMemo(() => {
    const map: Record<string, Array<{ periodNumber: number; lessonInfo: string; absentTeacher: string }>> = {};
    vacantLessonsForDay.forEach(slot => {
      if (slot.covering) {
        if (!map[slot.covering]) map[slot.covering] = [];
        map[slot.covering].push({
          periodNumber: slot.periodNumber,
          lessonInfo: slot.lessonInfo,
          absentTeacher: slot.teacher
        });
      }
    });
    return map;
  }, [vacantLessonsForDay]);

  // Absent duty staff for today
  const absentDutyStaff = useMemo(() => {
    return assignedTeachers.filter(t => (teacherStatuses[`${selectedCoverDate}_${t}`] || 'aktif') !== 'aktif');
  }, [assignedTeachers, teacherStatuses, selectedCoverDate]);

  // Filtered Locations for Duty Overview
  const filteredDutyLocations = useMemo(() => {
    return dutyLocations.filter(loc => {
      const assigned = getAssignedTeachersForLoc(loc);
      const hasAbsent = assigned.some(t => (teacherStatuses[`${selectedCoverDate}_${t}`] || 'aktif') !== 'aktif');
      const isEmpty = assigned.length === 0;

      if (dutyStatusFilter === 'issues' && !hasAbsent && !isEmpty) {
        return false;
      }
      if (dutyStatusFilter === 'covered' && (hasAbsent || isEmpty)) {
        return false;
      }

      if (dutySearch.trim()) {
        const q = dutySearch.toLowerCase().trim();
        const matchLoc = loc.toLowerCase().includes(q);
        const matchTeacher = assigned.some(t => t.toLowerCase().includes(q));
        if (!matchLoc && !matchTeacher) return false;
      }

      return true;
    });
  }, [dutyLocations, getAssignedTeachersForLoc, teacherStatuses, selectedCoverDate, dutyStatusFilter, dutySearch]);

  // Filtered Vacant Lessons for Duty Overview
  const filteredVacantLessons = useMemo(() => {
    return vacantLessonsForDay.filter(slot => {
      const isCovered = Boolean(slot.covering);
      if (dutyStatusFilter === 'issues' && (isCovered || slot.pIdx >= 7)) {
        return false;
      }
      if (dutyStatusFilter === 'covered' && !isCovered) {
        return false;
      }

      if (dutySearch.trim()) {
        const q = dutySearch.toLowerCase().trim();
        const matchTeacher = slot.teacher.toLowerCase().includes(q);
        const matchCovering = slot.covering?.toLowerCase().includes(q);
        const matchInfo = slot.lessonInfo?.toLowerCase().includes(q) || slot.subject?.toLowerCase().includes(q);
        if (!matchTeacher && !matchCovering && !matchInfo) return false;
      }

      return true;
    });
  }, [vacantLessonsForDay, dutyStatusFilter, dutySearch]);

  // Actions for Multi-Teacher Modal
  const handleAddAbsentSubmit = (autoAssign: boolean = false) => {
    const nextStatuses = { ...teacherStatuses };
    const nextCovers = { ...coverAssignments };
    const nextLocks = { ...lockedCoverKeys };
    const removedTeachers: string[] = [];
    let selectedCount = 0;
    let totalVacantLessons = 0;

    teachers.forEach(t => {
      const key = `${selectedCoverDate}_${t}`;
      if (selectedAbsentTeachers[t]) {
        nextStatuses[key] = selectedAbsentTeachers[t];
        selectedCount++;
        // Otomatik dağıtım ilk 7 ders için yapılır (8 ve 9. saatler isteğe bağlıdır)
        const sched = selectedCoverDIdx >= 0 ? schedules[t]?.[selectedCoverDIdx] : null;
        let tLessons = 0;
        if (sched) {
          for (let p = 0; p < Math.min(sched.length, 7); p++) {
            if (isActualLesson(sched[p])) tLessons++;
          }
        }
        totalVacantLessons += tLessons;
      } else {
        delete nextStatuses[key];
        removedTeachers.push(t);
        const slotPrefix = `${selectedCoverDate}_${t}_`;
        Object.keys(nextCovers).forEach(k => {
          if (k.startsWith(slotPrefix)) delete nextCovers[k];
        });
        Object.keys(nextLocks).forEach(k => {
          if (k.startsWith(slotPrefix)) delete nextLocks[k];
        });
      }
    });

    setTeacherStatuses(nextStatuses);
    if (removedTeachers.length > 0) {
      setCoverAssignments(nextCovers);
      setLockedCoverKeys(nextLocks);
      const removedSet = new Set(removedTeachers);
      setCoverBatchesByDate(prev => {
        const list = prev[selectedCoverDate];
        if (!list) return prev;
        const cleaned = list
          .map(b => ({ ...b, teachers: b.teachers.filter(t => !removedSet.has(t)) }))
          .filter(b => b.teachers.length > 0);
        return { ...prev, [selectedCoverDate]: cleaned };
      });
    }
    setShowAddAbsentModal(false);

    if (window.navigator && window.navigator.vibrate) {
      window.navigator.vibrate(50);
    }

    if (autoAssign && selectedCount > 0) {
      handleAutoAssignCovers(nextStatuses);
    } else {
      setSuccessMessage(`${selectedCount} öğretmen devamsız/izinli olarak güncellendi.`);
      setTimeout(() => setSuccessMessage(''), 4000);
    }
  };

  const handleToggleTeacherSelect = (teacher: string) => {
    setSelectedAbsentTeachers(prev => {
      const next = { ...prev };
      if (next[teacher]) {
        delete next[teacher];
      } else {
        next[teacher] = defaultBatchStatus;
      }
      return next;
    });
  };

  // Generate Daily Duty Schedule WhatsApp Text
  const generateDailyDutyWhatsAppText = () => {
    const dName = activeDays[selectedCoverDIdx]?.name || '';
    const dateFormatted = getFormattedDate(selectedCoverDate);
    const displayDate = dName && !dateFormatted.includes(dName) ? `${dateFormatted} ${dName}` : dateFormatted;

    let text = `📅 NÖBET ÇİZELGESİ - ${displayDate}\n\n`;
    if (dutyAdminForDay) {
      text += `👑 Nöbetçi Müdür Yardımcısı: ${dutyAdminForDay}${adminRoles[dutyAdminForDay] ? ` (${adminRoles[dutyAdminForDay]})` : ''}\n\n`;
    }
    text += `📍 NÖBET YERLERİ VE GÖREVLİ ÖĞRETMENLER:\n`;
    dutyLocations.forEach(loc => {
      const assigned = getAssignedTeachersForLoc(loc);
      if (assigned.length > 0) {
        const staffNames = assigned.map(t => {
          const st = teacherStatuses[`${selectedCoverDate}_${t}`] || 'aktif';
          return st !== 'aktif' ? `${t} (${st.toUpperCase()})` : t;
        }).join(', ');
        text += `• ${loc}: ${staffNames}\n`;
      }
    });

    if (absentTeachersList.length > 0) {
      const formatStatusLabel = (st?: string) => {
        if (!st) return 'Raporlu';
        const lower = st.toLowerCase().trim();
        if (lower === 'raporlu') return 'Raporlu';
        if (lower === 'görevli' || lower === 'gorevli') return 'Görevli';
        if (lower === 'izinli') return 'İzinli';
        if (lower === 'mazeretsiz') return 'Mazeretsiz';
        return st.charAt(0).toLocaleUpperCase('tr-TR') + st.slice(1);
      };

      text += `\n⚠️ İZİNLİ / RAPORLU ÖĞRETMENLER:\n`;
      absentTeachersList.forEach(t => {
        const rawSt = teacherStatuses[`${selectedCoverDate}_${t}`] || 'raporlu';
        const st = formatStatusLabel(rawSt);
        text += `• ${t} (${st})\n`;
      });
    }

    text += `\nTüm öğretmenlerimize iyi dersler ve hayırlı nöbetler dileriz.`;
    return text;
  };

  const handleSetTeacherStatusInModal = (teacher: string, status: string) => {
    setSelectedAbsentTeachers(prev => ({
      ...prev,
      [teacher]: status
    }));
  };

  const handleSelectAllFilteredInModal = (filteredList: string[]) => {
    setSelectedAbsentTeachers(prev => {
      const next = { ...prev };
      filteredList.forEach(t => {
        if (!next[t]) {
          next[t] = defaultBatchStatus;
        }
      });
      return next;
    });
  };

  const handleApplyBatchStatusToAllSelected = (status: string) => {
    setDefaultBatchStatus(status);
    setSelectedAbsentTeachers(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(t => {
        next[t] = status;
      });
      return next;
    });
  };

  // Filtered teachers list for modal
  const modalFilteredTeachers = useMemo(() => {
    return teachers.filter(t => {
      if (modalSearch.trim() && !t.toLowerCase().includes(modalSearch.toLowerCase().trim())) {
        return false;
      }
      const lessonCount = selectedCoverDIdx >= 0 ? getLessonCount(t, selectedCoverDIdx) : 0;
      
      if (modalFilter === 'has_lessons' && lessonCount === 0) {
        return false;
      }
      if (modalFilter === 'selected' && !selectedAbsentTeachers[t]) {
        return false;
      }
      return true;
    });
  }, [teachers, modalSearch, modalFilter, selectedCoverDIdx, getLessonCount, selectedAbsentTeachers]);

  const modalSelectedStats = useMemo(() => {
    const selectedList = Object.keys(selectedAbsentTeachers);
    let totalVacant = 0;
    selectedList.forEach(t => {
      // Sadece ilk 7 saat hesaplanır (8 ve 9. saatler isteğe bağlıdır)
      const sched = selectedCoverDIdx >= 0 ? schedules[t]?.[selectedCoverDIdx] : null;
      if (sched) {
        for (let p = 0; p < Math.min(sched.length, 7); p++) {
          if (isActualLesson(sched[p])) totalVacant++;
        }
      }
    });
    return {
      teacherCount: selectedList.length,
      vacantLessonCount: totalVacant
    };
  }, [selectedAbsentTeachers, selectedCoverDIdx, schedules, isActualLesson]);

  const clearTeacherLocksAndBatch = (teacher: string) => {
    const slotPrefix = `${selectedCoverDate}_${teacher}_`;
    setLockedCoverKeys(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        if (k.startsWith(slotPrefix)) delete next[k];
      });
      return next;
    });
    setCoverBatchesByDate(prev => {
      const list = prev[selectedCoverDate];
      if (!list) return prev;
      const cleaned = list
        .map(b => ({ ...b, teachers: b.teachers.filter(t => t !== teacher) }))
        .filter(b => b.teachers.length > 0);
      return { ...prev, [selectedCoverDate]: cleaned };
    });
  };

  const handleRemoveAbsentTeacher = (teacher: string) => {
    const nextStatuses = { ...teacherStatuses };
    delete nextStatuses[`${selectedCoverDate}_${teacher}`];
    setTeacherStatuses(nextStatuses);

    // Remove cover assignments & locks for this teacher
    const nextCovers = { ...coverAssignments };
    Object.keys(nextCovers).forEach(k => {
      if (k.startsWith(`${selectedCoverDate}_${teacher}_`)) {
        delete nextCovers[k];
      }
    });
    setCoverAssignments(nextCovers);
    clearTeacherLocksAndBatch(teacher);

    setSuccessMessage(`${teacher} okulda (aktif) olarak güncellendi.`);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  const handleSetTeacherStatusDirect = (teacher: string, status: string) => {
    const nextStatuses = { ...teacherStatuses };
    if (status === 'aktif') {
      delete nextStatuses[`${selectedCoverDate}_${teacher}`];
      // remove covers & locks
      const nextCovers = { ...coverAssignments };
      Object.keys(nextCovers).forEach(k => {
        if (k.startsWith(`${selectedCoverDate}_${teacher}_`)) {
          delete nextCovers[k];
        }
      });
      setCoverAssignments(nextCovers);
      clearTeacherLocksAndBatch(teacher);
      setSuccessMessage(`${teacher} okulda (aktif) yapıldı.`);
    } else {
      nextStatuses[`${selectedCoverDate}_${teacher}`] = status;
      setSuccessMessage(`${teacher} ${status} olarak işaretlendi.`);
    }
    setTeacherStatuses(nextStatuses);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  return (
    <div className="flex flex-col gap-2.5 sm:gap-3 pb-4 sm:pb-6 touch-manipulation" id="duty-summary-root">
      
      {/* 1. TOP HEADER: WARM PORCELAIN DATE & SWIPEABLE WEEKDAY STRIP */}
      <div
        onTouchStart={(e) => {
          const t = e.touches[0];
          dateSwipeStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!dateSwipeStartRef.current) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - dateSwipeStartRef.current.x;
          const dy = t.clientY - dateSwipeStartRef.current.y;
          dateSwipeStartRef.current = null;
          if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            shiftCoverDate(dx < 0 ? 1 : -1);
          }
        }}
        className="bg-white text-[#141926] p-3 sm:p-3.5 rounded-2xl shadow-2xs border border-[#E6E3DC] flex flex-col gap-2.5 w-full max-w-full overflow-hidden touch-manipulation"
      >
        {/* Date Row */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2 w-full touch-manipulation">
          <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap min-w-0 touch-manipulation">
            <div className="flex items-center gap-1.5 min-w-0">
              <Calendar className="w-4 h-4 text-[#26356B] shrink-0" />
              <span className="text-[13px] sm:text-sm font-bold tracking-tight text-[#141926] truncate tabular-nums">
                {getFormattedDate(selectedCoverDate)}
              </span>
              {selectedCoverDate === new Date().toISOString().split('T')[0] && (
                <span className="text-[11px] font-bold text-[#15694B] shrink-0">
                  · Bugün
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setRotateTeachers(!rotateTeachers)}
              className="text-[11px] font-bold bg-[#EDF0FA] hover:bg-[#E1E6F7] text-[#26356B] border border-[#C7D0EE] px-2.5 py-1 rounded-xl flex items-center gap-1.5 shrink-0 cursor-pointer transition-all min-h-[34px] btn-tactile select-none tabular-nums" 
              title="Öğretmen nöbet yeri rotasyon durumunu değiştirmek için tıklayın"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#26356B] shrink-0 ${rotateTeachers ? 'animate-spin-once' : ''}`} />
              <span className="hidden sm:inline">{rotateTeachers ? `${academicWeekIdx + 1}. Hafta ${rotationShiftAmount > 0 ? `(${rotationShiftAmount} Rotasyonlu)` : '(Ana Düzen)'}` : 'Sabit Düzen'}</span>
              <span className="sm:hidden">{rotateTeachers ? `${academicWeekIdx + 1}.H ${rotationShiftAmount > 0 ? `R+${rotationShiftAmount}` : 'Ana'}` : 'Sabit'}</span>
            </button>
          </div>

          {/* Date Controls - 44px Ergonomic Mobile Row */}
          <div className="flex items-center gap-1 w-full sm:w-auto justify-end shrink-0 touch-manipulation">
            <div className="flex items-center gap-1 bg-[#F7F6F2] p-1 rounded-xl border border-[#E6E3DC] w-full sm:w-auto justify-between sm:justify-end touch-manipulation">
              <button 
                type="button"
                onClick={() => shiftCoverDate(-1)} 
                aria-label="Önceki Gün"
                className="hover:bg-white active:bg-[#EFECE6] rounded-lg text-[#4B5263] hover:text-[#141926] transition-colors min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center btn-tactile touch-manipulation"
                title="Önceki Gün"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button 
                type="button"
                onClick={setTodayCoverDate} 
                className="px-2.5 hover:bg-white active:bg-[#EFECE6] rounded-lg text-xs font-bold text-[#26356B] transition-colors min-h-[40px] sm:min-h-[36px] flex items-center justify-center btn-tactile touch-manipulation"
                title="Bugüne Git"
              >
                Bugün
              </button>
              <button 
                type="button"
                onClick={() => shiftCoverDate(1)} 
                aria-label="Sonraki Gün"
                className="hover:bg-white active:bg-[#EFECE6] rounded-lg text-[#4B5263] hover:text-[#141926] transition-colors min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center btn-tactile touch-manipulation"
                title="Sonraki Gün"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="h-5 w-px bg-[#E6E3DC] my-auto mx-0.5" />

              <div className="flex items-center justify-center bg-white px-2 rounded-lg border border-[#E6E3DC] min-h-[40px] sm:min-h-[36px] shrink-0 flex-1 sm:flex-none sm:w-[126px] touch-manipulation">
                <input 
                  type="date" 
                  value={selectedCoverDate} 
                  onChange={e => setSelectedCoverDate(e.target.value)}
                  className="bg-transparent text-[#141926] border-none outline-none font-bold text-xs cursor-pointer w-full text-center tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Weekday Strip - All 7 Days Visible At a Glance */}
        <div className="pt-2 border-t border-[#EFECE6] w-full">
          <div className="grid grid-cols-7 gap-1 w-full">
            {weekDaysForCover.map((day) => {
              const isSelected = day.isSelected;
              const isToday = day.isToday;
              const isWeekend = day.dayId === 6 || day.dayId === 7;
              return (
                <button
                  type="button"
                  key={day.dateStr}
                  onClick={() => setSelectedCoverDate(day.dateStr)}
                  className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl transition-all min-h-[48px] sm:min-h-[46px] border btn-tactile touch-manipulation cursor-pointer w-full min-w-0 overflow-hidden ${
                    isSelected
                      ? 'bg-[#26356B] text-white border-[#26356B] font-bold shadow-xs z-10'
                      : isWeekend
                        ? 'bg-[#F7F6F2]/60 hover:bg-[#EFECE6] text-[#8E95A4] border-transparent font-medium'
                        : 'bg-[#F7F6F2] hover:bg-[#EFECE6] text-[#141926] border-[#E6E3DC] font-semibold'
                  }`}
                  title={`${day.fullName} - ${day.dateStr}`}
                >
                  <div className="flex items-center justify-center gap-0.5 w-full min-w-0">
                    <span className="text-[10.5px] sm:text-xs leading-none font-bold truncate">{day.shortName}</span>
                    {isToday && (
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-emerald-300' : 'bg-[#15694B]'}`} />
                    )}
                  </div>
                  <span className={`text-[11px] sm:text-xs mt-1 leading-none font-bold tabular-nums truncate ${
                    isSelected 
                      ? 'text-[#C7D0EE]' 
                      : isWeekend 
                        ? 'text-[#A0A6B4]' 
                        : 'text-[#4B5263]'
                  }`}>
                    {day.dayNumber}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Weekend Notice */}
      {selectedCoverDIdx === -1 ? (
        <div className="bg-white border border-[#E6E3DC] p-8 rounded-2xl text-center flex flex-col items-center justify-center gap-3 shadow-2xs touch-manipulation">
          <AlertTriangle className="w-11 h-11 text-[#B45309]" />
          <h4 className="font-bold text-[#141926] text-base sm:text-lg">Hafta Sonu Seçildi</h4>
          <p className="text-[#717889] text-xs sm:text-sm max-w-md">
            Hafta sonları standart ders programı ve nöbet görevleri bulunmamaktadır.
          </p>
          <button 
            type="button"
            onClick={setTodayCoverDate}
            className="bg-[#26356B] hover:bg-[#1B2652] text-white px-6 py-3 rounded-xl font-bold text-sm shadow-xs transition-all btn-tactile min-h-[44px] touch-manipulation"
          >
            Bugüne Git
          </button>
        </div>
      ) : (
        <>
          {/* 2. SUB-VIEW SELECTOR: 3 Equal-Width Touch Tabs */}
          <div className="bg-[#EFECE6] p-1 rounded-2xl grid grid-cols-3 gap-1 border border-[#E6E3DC] w-full">
            <button
              type="button"
              onClick={() => setActiveSubView('vacant')}
              className={`py-2 px-1.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 min-h-[44px] touch-manipulation btn-tactile ${
                activeSubView === 'vacant'
                  ? 'bg-[#26356B] text-white shadow-2xs'
                  : 'text-[#4B5263] hover:text-[#141926] hover:bg-white/60'
              }`}
            >
              <Zap className={`w-3.5 h-3.5 shrink-0 ${activeSubView === 'vacant' ? 'text-amber-300' : 'text-[#B45309]'}`} />
              <span className="truncate">Devamsızlık</span>
              {absentTeachersList.length > 0 && (
                <span className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded font-bold shrink-0 ${
                  activeSubView === 'vacant' ? 'bg-white/20 text-white' : 'bg-[#FEF7EC] text-[#92400E]'
                }`}>
                  {absentTeachersList.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveSubView('duties')}
              className={`py-2 px-1.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 min-h-[44px] touch-manipulation btn-tactile ${
                activeSubView === 'duties'
                  ? 'bg-[#26356B] text-white shadow-2xs'
                  : 'text-[#4B5263] hover:text-[#141926] hover:bg-white/60'
              }`}
            >
              <ShieldCheck className={`w-3.5 h-3.5 shrink-0 ${activeSubView === 'duties' ? 'text-[#C7D0EE]' : 'text-[#26356B]'}`} />
              <span className="truncate">Gün Özeti</span>
              <span className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded font-bold shrink-0 ${
                activeSubView === 'duties' ? 'bg-white/20 text-white' : 'bg-white text-[#4B5263]'
              }`}>
                {assignedTeachers.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubView('attendance')}
              className={`py-2 px-1.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 min-h-[44px] touch-manipulation btn-tactile ${
                activeSubView === 'attendance'
                  ? 'bg-[#26356B] text-white shadow-2xs'
                  : 'text-[#4B5263] hover:text-[#141926] hover:bg-white/60'
              }`}
            >
              <Users className={`w-3.5 h-3.5 shrink-0 ${activeSubView === 'attendance' ? 'text-[#C7D0EE]' : 'text-[#B91C1C]'}`} />
              <span className="truncate">İzin/Rapor</span>
            </button>
          </div>

          {/* ------------------------------------------------------------------ */}
          {/* TAB 1: BOŞ DERSLER & VEKALET (GÜNÜN AKIŞI) */}
          {/* ------------------------------------------------------------------ */}
          {activeSubView === 'vacant' && (
            <div className="flex flex-col gap-3 touch-manipulation">
              {/* Absent Teachers & Lessons List */}
              {absentTeachersWithLessons.length === 0 ? (
                <div className="bg-white border border-[#E6E3DC] p-6 sm:p-8 rounded-2xl text-center flex flex-col items-center justify-center gap-2.5 shadow-2xs touch-manipulation">
                  <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] border border-emerald-200 flex items-center justify-center text-[#15694B]">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-[#141926] text-sm sm:text-base">Bugün Tüm Öğretmenler Okulda</h4>
                  <p className="text-xs text-[#717889] max-w-sm leading-relaxed">
                    Herhangi bir izinli veya raporlu öğretmen bildirilmedi. Boş ders oluşmadı.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenAddAbsentModal}
                    className="mt-1 bg-[#26356B] hover:bg-[#1B2652] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all min-h-[44px] flex items-center gap-1.5 shadow-2xs btn-tactile touch-manipulation"
                  >
                    <Plus className="w-4 h-4" /> Gelmeyen Personel Bildir
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3 touch-manipulation">
                  {/* Compact Header Bar for Quick Add, Incremental Auto Assign & Reset */}
                  {(() => {
                    const lockedSlotsCount = vacantLessonsForDay.filter(l => l.covering && lockedCoverKeys[l.key]).length;
                    const hasLockedBatch = coverBatchesForDay.some(b => b.locked);
                    const hasUnlockedBatch = coverBatchesForDay.some(b => !b.locked);
                    const canReset = absentTeachersList.length > 0 && (assignedVacantCount > 0 || lockedSlotsCount > 0 || hasLockedBatch);

                    return (
                      <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-2.5 bg-white p-3 sm:p-3.5 rounded-2xl border border-[#E6E3DC] shadow-2xs touch-manipulation">
                        <div className="flex items-center gap-x-2 gap-y-1 text-xs text-[#4B5263] font-semibold flex-wrap tabular-nums touch-manipulation">
                          <span className="font-bold text-[#141926]">{absentTeachersList.length} Gelmeyen</span>
                          <span aria-hidden="true" className="text-[#D5D0C5]">·</span>
                          <span>{totalVacantCount} Boş Ders</span>
                          {unassignedVacantCount > 0 && (
                            <>
                              <span aria-hidden="true" className="text-[#D5D0C5]">·</span>
                              <span className="text-[#B91C1C] font-bold">{unassignedVacantCount} Vekil Bekliyor</span>
                            </>
                          )}
                          {lockedSlotsCount > 0 && (
                            <>
                              <span aria-hidden="true" className="text-[#D5D0C5]">·</span>
                              <span className="inline-flex items-center gap-1 text-[#15694B] font-bold">
                                <Lock className="w-3 h-3 shrink-0" /> {lockedSlotsCount} Kilitli
                              </span>
                            </>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto touch-manipulation">
                          <button
                            type="button"
                            onClick={handleOpenAddAbsentModal}
                            className="bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-bold px-3 py-2.5 rounded-xl flex items-center justify-center gap-1.5 min-h-[44px] whitespace-nowrap touch-manipulation btn-tactile transition-all shadow-2xs"
                          >
                            <Plus className="w-4 h-4 shrink-0" />
                            <span>Personel Ekle</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAutoAssignCovers()}
                            disabled={absentTeachersList.length === 0}
                            title={hasLockedBatch && hasUnlockedBatch ? 'Mevcut kilitli dağıtımı bozmadan yeni eklenenleri dağıt' : 'Kilitli olmayan boş derslere otomatik nöbetçi ata'}
                            className="bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-bold px-3.5 py-2.5 rounded-xl flex items-center justify-center gap-1.5 min-h-[44px] whitespace-nowrap touch-manipulation btn-tactile transition-all shadow-2xs disabled:opacity-50"
                          >
                            <Wand2 className="w-4 h-4 shrink-0" />
                            <span>{hasLockedBatch && hasUnlockedBatch ? 'Ek Grubu Dağıt' : 'Otomatik Dağıt'}</span>
                          </button>
                          {assignedVacantCount > 0 && (
                            <button
                              type="button"
                              onClick={() => openShareModal ? openShareModal() : setShowShareModal(true)}
                              className="col-span-2 sm:col-span-1 sm:w-auto bg-[#15694B] hover:bg-[#10533B] text-white text-xs font-bold px-3.5 py-2.5 rounded-xl flex items-center justify-center gap-1.5 min-h-[44px] whitespace-nowrap touch-manipulation btn-tactile transition-all shadow-2xs"
                            >
                              <Share2 className="w-4 h-4 shrink-0" />
                              <span>WhatsApp Tebliğ Paylaş</span>
                            </button>
                          )}
                          {canReset && (
                            <button
                              type="button"
                              onClick={() => setShowResetConfirmModal(true)}
                              title="Tüm kilitleri kaldır ve tüm devamsızlar için baştan dağıtım yap"
                              className="col-span-2 sm:col-span-1 sm:w-auto bg-white hover:bg-[#FEF2F2] text-[#B91C1C] border border-rose-200 hover:border-rose-300 text-xs font-bold px-3 py-2.5 rounded-xl flex items-center justify-center gap-1.5 min-h-[44px] whitespace-nowrap touch-manipulation btn-tactile transition-all shadow-2xs"
                            >
                              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                              <span>Tümünü Sıfırla ve Yeniden Dağıt</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {(() => {
                    type AbsentCardItem = (typeof absentTeachersWithLessons)[number];
                    const teacherCardMap = new Map<string, AbsentCardItem>(
                      absentTeachersWithLessons.map(item => [item.teacher, item] as [string, AbsentCardItem])
                    );
                    const batchesToRender: CoverDistributionBatch[] =
                      coverBatchesForDay.length > 0
                        ? coverBatchesForDay
                        : [{
                            id: 'batch_1',
                            order: 1,
                            label: '1. Dağıtım',
                            locked: false,
                            teachers: absentTeachersWithLessons.map(x => x.teacher)
                          }];
                    const hasMultipleBatches = batchesToRender.length > 1;

                    return batchesToRender.map(batch => {
                      const batchItems = batch.teachers
                        .map(t => teacherCardMap.get(t))
                        .filter((x): x is AbsentCardItem => Boolean(x));
                      if (batchItems.length === 0) return null;

                      const batchMandatory = batchItems.reduce((sum, x) => sum + x.mandatoryCount, 0);
                      const batchCoveredMandatory = batchItems.reduce((sum, x) => sum + x.coveredMandatory, 0);
                      const batchHasAnyCovered = batchItems.some(x => x.coveredLessons > 0);

                      return (
                        <div key={batch.id} className="flex flex-col gap-2.5 touch-manipulation">
                          {/* Batch Group Header (shown clearly whenever locked or multiple waves exist) */}
                          {(hasMultipleBatches || batch.locked) && (
                            <div className={`px-3 sm:px-3.5 py-2.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                              batch.locked
                                ? 'bg-emerald-50/60 border-emerald-200/90'
                                : 'bg-indigo-50/60 border-indigo-200/90'
                            }`}>
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                  batch.locked ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'
                                }`}>
                                  {batch.locked ? <Lock className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <h5 className="font-black text-slate-900 text-xs sm:text-sm tracking-tight">
                                      {batch.label}
                                    </h5>
                                    <span className={`text-[11px] font-bold ${batch.locked ? 'text-emerald-700' : 'text-indigo-700'}`}>
                                      · {batch.locked ? 'Kilitli (Korunuyor)' : 'Yeni Ek Dağıtım'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-600 font-medium tabular-nums truncate">
                                    {batchItems.length} Öğretmen · {batchCoveredMandatory}/{batchMandatory} Zorunlu Ders
                                  </p>
                                </div>
                              </div>
                              <div className={`grid ${!batch.locked && hasMultipleBatches ? 'grid-cols-2' : 'grid-cols-1'} sm:flex items-center gap-1.5 w-full sm:w-auto shrink-0`}>
                                {!batch.locked && hasMultipleBatches && (
                                  <button
                                    type="button"
                                    onClick={() => handleAutoAssignCovers()}
                                    className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 transition-all shadow-2xs touch-manipulation"
                                  >
                                    <Wand2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Bu Grubu Dağıt</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={!batchHasAnyCovered && batchMandatory === 0}
                                  onClick={() => {
                                    if (openShareModal) {
                                      openShareModal(batch.id);
                                    } else {
                                      setShowShareModal(true);
                                    }
                                  }}
                                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 transition-all shadow-2xs touch-manipulation ${
                                    batch.locked
                                      ? 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  }`}
                                >
                                  <Send className="w-3.5 h-3.5 shrink-0" />
                                  <span>{batch.order > 1 ? 'Ek Duyuruyu Paylaş' : 'Duyuru Paylaş'}</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {batchItems.map(({ teacher, status, lessons, mandatoryCount, optionalCount, coveredMandatory }) => {
                            const isCollapsed = Boolean(collapsedAbsentTeachers[teacher]);
                            const allMandatoryCovered = mandatoryCount > 0 && coveredMandatory === mandatoryCount;

                            return (
                              <div
                                key={teacher}
                                className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden flex flex-col"
                              >
                                {/* Teacher Header Bar */}
                                <div className="p-3 sm:p-4 bg-slate-50/60 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5 touch-manipulation">
                                  <div className="flex items-start sm:items-center gap-2.5 min-w-0 touch-manipulation">
                                    <div className="p-2 bg-white rounded-xl shadow-2xs border border-slate-200/80 shrink-0 mt-0.5 sm:mt-0">
                                      <UserX className={`w-4 h-4 sm:w-5 sm:h-5 ${
                                        status === 'raporlu' ? 'text-rose-500' :
                                        status === 'izinli' ? 'text-amber-500' :
                                        status === 'görevli' ? 'text-blue-500' : 'text-slate-500'
                                      }`} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5 flex-wrap mb-0.5 touch-manipulation">
                                        <span className="font-black text-slate-900 text-sm sm:text-base break-words" title={teacher}>{teacher}</span>
                                        <span className={`text-[11px] font-bold uppercase ${
                                          status === 'raporlu' ? 'text-rose-600' :
                                          status === 'izinli' ? 'text-amber-600' :
                                          status === 'görevli' ? 'text-blue-600' : 'text-slate-600'
                                        }`}>
                                          · {status}
                                        </span>
                                        {batch.locked && (
                                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                            · <Lock className="w-3 h-3" /> {batch.label}
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-slate-500 font-medium flex-wrap tabular-nums touch-manipulation">
                                        <span className="inline-flex items-center gap-1">
                                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                                          <span>İlk 7 Saat: {mandatoryCount} Ders</span>
                                          {optionalCount > 0 && (
                                            <span className="text-amber-700 font-semibold">(+{optionalCount} İsteğe Bağlı)</span>
                                          )}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span className={`inline-flex items-center gap-1 font-semibold ${allMandatoryCovered ? 'text-emerald-700' : 'text-slate-600'}`}>
                                          <CheckCircle2 className={`w-3 h-3 shrink-0 ${allMandatoryCovered ? 'text-emerald-600' : 'text-slate-400'}`} />
                                          <span>{coveredMandatory} / {mandatoryCount} Atandı</span>
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Top Controls for Teacher (Mobile 44px Touch Ergonomics) */}
                                  <div className="grid grid-cols-[1fr_1fr_auto] sm:flex items-center gap-1.5 w-full sm:w-auto justify-end shrink-0 touch-manipulation pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/70">
                                    <button
                                      onClick={() => handleAutoAssignCovers(undefined, teacher)}
                                      className="bg-amber-50 hover:bg-amber-100 active:bg-amber-200 text-amber-800 border border-amber-200/90 font-bold text-xs px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 min-h-[44px] whitespace-nowrap active:scale-95 transition-all shadow-2xs touch-manipulation"
                                      title="Kilitli olmayan boş derslere nöbetçi dağıt"
                                    >
                                      <Wand2 className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                                      <span>Otomatik Dağıt</span>
                                    </button>

                                    <button
                                      onClick={() => handleRemoveAbsentTeacher(teacher)}
                                      className="bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-600 font-bold text-xs px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 min-h-[44px] whitespace-nowrap active:scale-95 transition-all shadow-2xs touch-manipulation"
                                      title="İzni kaldır ve okulda yap"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                                      <span>Okulda Yap</span>
                                    </button>

                                    {lessons.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setCollapsedAbsentTeachers(prev => ({ ...prev, [teacher]: !prev[teacher] }))}
                                        aria-label={isCollapsed ? `${teacher} derslerini göster` : `${teacher} derslerini gizle`}
                                        title={isCollapsed ? 'Dersleri Göster' : 'Dersleri Daralt'}
                                        className="min-h-[44px] min-w-[44px] bg-white border border-slate-200 hover:bg-slate-100 text-slate-500 rounded-xl flex items-center justify-center active:scale-95 transition-all touch-manipulation"
                                      >
                                        {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Lessons Grid */}
                                {!isCollapsed && (
                                  <div className="p-2.5 sm:p-4">
                                    {lessons.length === 0 ? (
                                      <div className="text-xs text-slate-500 font-medium p-3.5 bg-slate-50 rounded-xl text-center flex items-center justify-center gap-2 border border-slate-100 touch-manipulation">
                                        <Clock className="w-4 h-4 text-slate-400" />
                                        Bu öğretmenin bugün programında dersi bulunmamaktadır.
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
                                        {lessons.map(slot => {
                                          const staffInfo = getStaffOptionsForPeriod(slot.pIdx, teacher, slot.key, slot.covering);
                                          const isOptional = slot.pIdx >= 7;
                                          const isSlotLocked = Boolean(slot.covering && lockedCoverKeys[slot.key]);
                                          const isAdminCover = Boolean(slot.covering && slot.covering.includes('(İdareci)'));
                                          const concurrentOthers = slot.covering
                                            ? (samePeriodCoversMap[`${slot.pIdx}_${slot.covering}`] || []).filter(item => item.key !== slot.key)
                                            : [];

                                          return (
                                            <div
                                              key={slot.pIdx}
                                              className={`p-3 sm:p-3.5 rounded-xl border flex flex-col gap-2 transition-all ${
                                                slot.covering
                                                  ? isAdminCover
                                                    ? 'bg-amber-50/45 border-amber-200/90 shadow-2xs'
                                                    : isSlotLocked
                                                      ? 'bg-emerald-50/55 border-emerald-300/90 shadow-2xs'
                                                      : 'bg-emerald-50/35 border-emerald-200/80 shadow-2xs'
                                                  : isOptional
                                                    ? 'bg-slate-50/80 border-slate-200 shadow-2xs'
                                                    : 'bg-rose-50/40 border-rose-200/80 shadow-2xs'
                                              }`}
                                            >
                                              {/* Period & Lock/Status Header */}
                                              <div className="flex items-center justify-between gap-2 touch-manipulation">
                                                <span className="font-bold text-xs text-slate-800 flex items-center gap-1 tabular-nums touch-manipulation">
                                                  <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                                  <span>{slot.periodNumber}. Ders</span>
                                                  {isOptional && (
                                                    <span className="text-[11px] text-amber-700 font-semibold">
                                                      · İsteğe Bağlı
                                                    </span>
                                                  )}
                                                </span>

                                                {slot.covering ? (
                                                  <button
                                                    type="button"
                                                    onClick={() => toggleCoverSlotLock(slot.key)}
                                                    title={isSlotLocked ? 'Bu atama kilitli. Kilidi açmak için tıklayın.' : 'Atamayı kilitle'}
                                                    className={`text-xs font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1 whitespace-nowrap min-h-[42px] sm:min-h-[36px] transition-colors touch-manipulation btn-tactile ${
                                                      isSlotLocked
                                                        ? 'bg-[#ECFDF5] text-[#15694B] border border-emerald-200 hover:bg-emerald-100'
                                                        : 'bg-white border border-[#E6E3DC] text-[#4B5263] hover:text-[#15694B] hover:border-emerald-300'
                                                    }`}
                                                  >
                                                    {isSlotLocked ? <Lock className="w-3.5 h-3.5 text-[#15694B] shrink-0" /> : <Unlock className="w-3.5 h-3.5 text-[#717889] shrink-0" />}
                                                    <span>{isSlotLocked ? 'Kilitli' : 'Atandı'}</span>
                                                  </button>
                                                ) : isOptional ? (
                                                  <span className="text-[11px] font-semibold text-slate-500">
                                                    İsteğe Bağlı
                                                  </span>
                                                ) : (
                                                  <span className="text-[11px] font-bold text-rose-700">
                                                    Vekil Bekliyor
                                                  </span>
                                                )}
                                              </div>

                                              {/* Compact Single-Row Class & Subject Info */}
                                              <div className="flex items-center gap-1.5 text-xs min-w-0 flex-wrap">
                                                <span className="inline-flex items-center gap-1 font-black text-indigo-950 shrink-0">
                                                  <GraduationCap className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                                  <span>{slot.classes || 'Sınıf Yok'}</span>
                                                </span>
                                                <span aria-hidden="true" className="text-slate-300">·</span>
                                                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 truncate min-w-0">
                                                  <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                  <span className="truncate">{slot.subject || (slot.lessonText !== slot.classes ? slot.lessonText : '') || 'Ders'}</span>
                                                </span>
                                              </div>

                                              {/* Duty Teacher Assignment Dropdown (44px mobile target, manual edit always allowed) */}
                                              <div className="pt-2 border-t border-slate-200/60 flex flex-col gap-1.5 touch-manipulation">
                                                <div className="flex items-center justify-between gap-2">
                                                  <label className="text-[11px] font-bold text-slate-500 flex items-center gap-1 touch-manipulation">
                                                    <CheckCircle2 className="w-3 h-3 text-slate-400 shrink-0" />
                                                    <span>Nöbetçi Atama</span>
                                                  </label>
                                                  {isSlotLocked ? (
                                                    <span className="text-[10px] font-semibold text-emerald-700">
                                                      Düzenlenebilir
                                                    </span>
                                                  ) : !slot.covering && !isOptional && !staffInfo.hasFreeDutyTeacher ? (
                                                    <span className="text-[10px] font-semibold text-amber-700">
                                                      Nöbetçiler Dolu · İdareci
                                                    </span>
                                                  ) : null}
                                                </div>

                                                <div className="flex items-center gap-1.5 touch-manipulation">
                                                  <div className="relative flex-1 min-w-0 touch-manipulation">
                                                    <select
                                                      value={slot.covering}
                                                      onChange={(e) => {
                                                        const nextVal = e.target.value;
                                                        const next = { ...coverAssignments, [slot.key]: nextVal };
                                                        if (!nextVal) {
                                                          delete next[slot.key];
                                                          setLockedCoverKeys(prev => {
                                                            if (!prev[slot.key]) return prev;
                                                            const cp = { ...prev };
                                                            delete cp[slot.key];
                                                            return cp;
                                                          });
                                                        }
                                                        setCoverAssignments(next);
                                                      }}
                                                      title={slot.covering ? `Atanan Nöbetçi: ${slot.covering}` : (isOptional ? 'İsteğe Bağlı Nöbetçi' : 'Nöbetçi Öğretmen Seçiniz')}
                                                      style={getAutoTeacherNameStyles(slot.covering)}
                                                      className={`w-full py-2 pl-2.5 pr-7 font-bold rounded-xl border outline-none cursor-pointer min-h-[44px] transition-all appearance-none ${
                                                        slot.covering
                                                          ? isAdminCover
                                                            ? 'bg-white text-amber-950 border-amber-300 shadow-2xs font-black'
                                                            : 'bg-white text-emerald-950 border-emerald-300 shadow-2xs font-black'
                                                          : isOptional
                                                            ? 'bg-white text-slate-500 border-slate-200'
                                                            : 'bg-white text-slate-700 border-slate-200 focus:border-indigo-400 focus:shadow-2xs'
                                                      }`}
                                                    >
                                                      <option value="" className="text-xs">{isOptional ? '-- İsteğe Bağlı --' : '-- Seçiniz --'}</option>
                                                      {staffInfo.options.map(opt => (
                                                        <option key={opt.value} value={opt.value} className="text-xs py-1 text-slate-900 font-medium">
                                                          {opt.label}
                                                        </option>
                                                      ))}
                                                    </select>
                                                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                  </div>
                                                  {slot.covering && (
                                                    <button
                                                      onClick={() => {
                                                        const next = { ...coverAssignments };
                                                        delete next[slot.key];
                                                        setCoverAssignments(next);
                                                        setLockedCoverKeys(prev => {
                                                          if (!prev[slot.key]) return prev;
                                                          const cp = { ...prev };
                                                          delete cp[slot.key];
                                                          return cp;
                                                        });
                                                      }}
                                                      className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 border border-rose-200 bg-white shadow-2xs active:scale-95 touch-manipulation"
                                                      title="Atamayı Kaldır"
                                                    >
                                                      <X className="w-4 h-4" />
                                                    </button>
                                                  )}
                                                </div>

                                                {/* Concurrent Multi-Class or Admin Fallback Context */}
                                                {concurrentOthers.length > 0 && (
                                                  <div className="bg-indigo-50/80 border border-indigo-200/70 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-indigo-900 leading-snug">
                                                    Aynı derste {concurrentOthers.length + 1} sınıf vekaleti · Diğer: {concurrentOthers.map(o => o.classes || o.absentTeacher).join(', ')}
                                                  </div>
                                                )}
                                                {isAdminCover && (
                                                  <div className="bg-amber-50/90 border border-amber-200/80 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 leading-snug">
                                                    Boşta nöbetçi öğretmen kalmadığı için Nöbetçi İdareci görevlendirildi.
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    });
                  })()}
                </div>
              )}

              {/* WhatsApp & Announcement Card */}
              {(() => {
                const resolvedSummaryScope =
                  summaryShareScope === 'AUTO'
                    ? (coverBatchesForDay.length > 1 ? coverBatchesForDay[coverBatchesForDay.length - 1].id : 'ALL')
                    : (summaryShareScope !== 'ALL' && !coverBatchesForDay.some(b => b.id === summaryShareScope)
                        ? (coverBatchesForDay.length > 1 ? coverBatchesForDay[coverBatchesForDay.length - 1].id : 'ALL')
                        : summaryShareScope);
                const summaryShareMessage = generateShareText(resolvedSummaryScope);

                return (
                  <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 rounded-2xl shadow-sm border border-indigo-900/40 flex flex-col gap-3 touch-manipulation">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 touch-manipulation">
                      <div className="flex items-center gap-2.5 touch-manipulation">
                        <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30 shrink-0">
                          <Share2 className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-black text-white text-sm sm:text-base">
                            Resmi Tebliğ ve WhatsApp Duyurusu
                          </h4>
                          <p className="text-xs text-indigo-200">
                            Paylaşım veya kopyalama yaptığınızda mevcut dağıtım otomatik kilitlenir.
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => setShowPreviewText(!showPreviewText)}
                        className="text-xs font-bold text-indigo-300 hover:text-white flex items-center gap-1 min-h-[42px] whitespace-nowrap touch-manipulation"
                      >
                        {showPreviewText ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        <span>{showPreviewText ? 'Metni Gizle' : 'Mesaj Metnini Gör'}</span>
                      </button>
                    </div>

                    {coverBatchesForDay.length > 1 && (
                      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white/10 border border-white/15 overflow-x-auto">
                        {[...coverBatchesForDay].reverse().map(batch => (
                          <button
                            key={batch.id}
                            type="button"
                            onClick={() => setSummaryShareScope(batch.id)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all touch-manipulation ${
                              resolvedSummaryScope === batch.id
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-indigo-100 hover:bg-white/10'
                            }`}
                          >
                            {batch.locked ? <Lock className="w-3 h-3 text-emerald-500 shrink-0" /> : <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />}
                            <span>{batch.label} ({batch.teachers.length})</span>
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setSummaryShareScope('ALL')}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all touch-manipulation ${
                            resolvedSummaryScope === 'ALL'
                              ? 'bg-white text-indigo-950 shadow-xs'
                              : 'text-indigo-100 hover:bg-white/10'
                          }`}
                        >
                          Tüm Gün ({absentTeachersList.length})
                        </button>
                      </div>
                    )}

                    {/* Collapsible Message Preview */}
                    {showPreviewText && (
                      <pre className="text-xs text-indigo-100 font-mono whitespace-pre-wrap max-h-48 overflow-y-auto custom-scrollbar bg-black/40 p-3 rounded-xl border border-white/10">
                        {summaryShareMessage}
                      </pre>
                    )}

                    {/* Action Buttons */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(summaryShareMessage)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          commitCoversForDate(selectedCoverDate, resolvedSummaryScope);
                          setSuccessMessage("WhatsApp paylaşımı başlatıldı; mevcut dağıtım kilitlendi.");
                          setTimeout(() => setSuccessMessage(''), 3500);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-black text-xs sm:text-sm px-4 py-3 rounded-xl flex items-center justify-center gap-2 min-h-[48px] whitespace-nowrap shadow-sm transition-all active:scale-95 touch-manipulation"
                      >
                        <Send className="w-4 h-4 shrink-0" />
                        <span>WhatsApp ile Paylaş</span>
                      </a>

                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(summaryShareMessage);
                          commitCoversForDate(selectedCoverDate, resolvedSummaryScope);
                          if (window.navigator && window.navigator.vibrate) {
                            window.navigator.vibrate(30);
                          }
                          setSuccessMessage("Tebliğ metni kopyalandı ve mevcut dağıtım kilitlendi!");
                          setTimeout(() => setSuccessMessage(''), 3500);
                        }}
                        className="bg-white/10 hover:bg-white/20 active:bg-white/30 text-white font-bold text-xs sm:text-sm px-4 py-3 rounded-xl flex items-center justify-center gap-2 min-h-[48px] whitespace-nowrap border border-white/15 transition-all active:scale-95 touch-manipulation"
                      >
                        <Copy className="w-4 h-4 text-indigo-300 shrink-0" />
                        <span>Metni Kopyala</span>
                      </button>

                      <button
                        onClick={handlePrintCoverReport}
                        className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-xs sm:text-sm px-4 py-3 rounded-xl flex items-center justify-center gap-2 min-h-[48px] whitespace-nowrap transition-all active:scale-95 touch-manipulation"
                      >
                        <Printer className="w-4 h-4 shrink-0" />
                        <span>PDF / Yazdır</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

            </div>
          )}

          {/* ------------------------------------------------------------------ */}
          {/* TAB 2: GÜN ÖZETİ (READ-ONLY ÖZET TABLO) */}
          {/* ------------------------------------------------------------------ */}
          {activeSubView === 'duties' && (
            <div className="flex flex-col gap-2.5 sm:gap-3 touch-manipulation">
              {/* Header card with Admin & Status Summary */}
              <div className="bg-white p-2.5 sm:p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col gap-2 touch-manipulation">
                <div className="flex flex-row justify-between items-center gap-2 border-b border-slate-100 pb-2 touch-manipulation">
                  <div>
                    <h3 className="font-black text-slate-800 text-xs sm:text-sm flex items-center gap-1.5 touch-manipulation">
                      <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 shrink-0" />
                      <span>Günlük Nöbet ve Vekalet Özet Tablosu ({activeDays[selectedCoverDIdx]?.name})</span>
                    </h3>
                    <p className="text-[10px] sm:text-xs text-slate-500 font-medium mt-0.5 hidden sm:block">
                      Günün tüm nöbet bölgeleri, görevli öğretmen kadrosu ve vekalet ders atamalarının salt okunur özeti.
                    </p>
                  </div>

                  <span className="text-[10px] sm:text-xs font-black bg-indigo-50 text-indigo-700 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border border-indigo-100 flex items-center gap-1 shrink-0 touch-manipulation">
                    <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-indigo-600" />
                    <span>Özet</span>
                  </span>
                </div>

                {/* Duty Admin Info Strip & Status Indicators */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2 sm:p-2.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-3 text-[11px] sm:text-xs font-medium touch-manipulation">
                  <div className="flex items-center gap-1 sm:gap-2 touch-manipulation">
                    <span className="font-black text-slate-700 text-[10px] sm:text-xs">Nöbetçi İdareci:</span>
                    <span className="font-black text-slate-900 bg-amber-100 text-amber-900 px-1.5 py-0.5 sm:px-2 sm:py-0.5 rounded-md border border-amber-200 flex items-center gap-1 text-[10px] sm:text-xs touch-manipulation">
                      <ShieldCheck className="w-3 h-3 text-amber-700 shrink-0" />
                      {dutyAdminForDay || 'Atanmadı'}
                      {dutyAdminForDay && adminRoles[dutyAdminForDay] && (
                        <span className="text-[9px] sm:text-[10px] bg-amber-200/80 text-amber-950 px-1 py-0.2 rounded font-bold ml-0.5">
                          {adminRoles[dutyAdminForDay]}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-3 text-slate-600 text-[10px] sm:text-xs touch-manipulation">
                    <span className="inline-flex items-center gap-1">
                      Nöbetçi: <strong className="text-slate-900">{assignedTeachers.length}</strong>
                      {absentDutyStaff.length > 0 && (
                        <span className="text-[9px] bg-rose-100 text-rose-700 font-bold px-1 rounded">
                          {absentDutyStaff.length} gelmedi
                        </span>
                      )}
                    </span>
                    <span>•</span>
                    <span>Gelmeyen: <strong className="text-rose-600">{absentTeachersList.length}</strong></span>
                    <span>•</span>
                    <span>Boş Ders: <strong className="text-indigo-600">{totalVacantCount}</strong> ({assignedVacantCount} vekil atandı)</span>
                  </div>
                </div>

                {/* WhatsApp & Copy Action Bar for Today's Duties */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1.5 border-t border-[#EFECE6]">
                  <div className="text-[11px] text-[#717889] font-medium flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#15694B] shrink-0" />
                    <span>Günün nöbetçi çizelgesini tek tıkla öğretmen grubuna iletin</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(generateDailyDutyWhatsAppText())}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 sm:flex-none bg-[#15694B] hover:bg-[#10533B] text-white font-bold text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-center gap-1.5 shadow-2xs min-h-[44px] transition-all btn-tactile touch-manipulation"
                      title="Günün nöbet çizelgesini WhatsApp ile gönder"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>WhatsApp Nöbet Tebliği</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(generateDailyDutyWhatsAppText());
                        if (window.navigator && window.navigator.vibrate) {
                          window.navigator.vibrate(30);
                        }
                        setSuccessMessage("Günün nöbet listesi panoya kopyalandı!");
                        setTimeout(() => setSuccessMessage(''), 3000);
                      }}
                      aria-label="Metni Kopyala"
                      className="bg-[#F7F6F2] hover:bg-[#EFECE6] text-[#4B5263] font-bold text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-center gap-1.5 border border-[#E6E3DC] min-h-[44px] min-w-[44px] transition-all btn-tactile touch-manipulation"
                      title="Metni Kopyala"
                    >
                      <Copy className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Kopyala</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Mobile Optimization Controls & Navigation Toolbar */}
              <div className="bg-white p-3 rounded-2xl border border-[#E6E3DC] shadow-2xs flex flex-col gap-2.5 touch-manipulation">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                  {/* View Mode Toggle (Card vs Table) */}
                  <div className="flex items-center justify-between sm:justify-start gap-1 bg-[#F0EFEA] p-1 rounded-xl border border-[#E6E3DC]">
                    <button
                      type="button"
                      onClick={() => setDutyViewMode('card')}
                      className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold min-h-[40px] transition-all btn-tactile touch-manipulation ${
                        dutyViewMode === 'card'
                          ? 'bg-white text-[#26356B] shadow-2xs'
                          : 'text-[#4B5263] hover:text-[#141926]'
                      }`}
                      title="Mobil ekranlar için dikey akıcı kart görünümü"
                    >
                      <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                      <span>Kart Görünümü</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDutyViewMode('table')}
                      className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold min-h-[40px] transition-all btn-tactile touch-manipulation ${
                        dutyViewMode === 'table'
                          ? 'bg-white text-[#26356B] shadow-2xs'
                          : 'text-[#4B5263] hover:text-[#141926]'
                      }`}
                      title="Klasik geniş tablo görünümü"
                    >
                      <Table2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Tablo Görünümü</span>
                    </button>
                  </div>

                  {/* Section Jump / Filter Selector */}
                  <div className="flex items-center gap-1.5 overflow-x-auto touch-pan-x pb-0.5 hide-scrollbar">
                    <button
                      type="button"
                      onClick={() => setDutySectionFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap min-h-[40px] transition-all touch-manipulation ${
                        dutySectionFilter === 'all'
                          ? 'bg-[#26356B] text-white shadow-2xs'
                          : 'bg-[#F0EFEA] text-[#4B5263] hover:bg-[#E6E3DC]'
                      }`}
                    >
                      Tümü
                    </button>

                    <button
                      type="button"
                      onClick={() => setDutySectionFilter('locations')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap min-h-[40px] transition-all flex items-center gap-1.5 touch-manipulation tabular-nums ${
                        dutySectionFilter === 'locations'
                          ? 'bg-[#26356B] text-white shadow-2xs'
                          : 'bg-[#F0EFEA] text-[#4B5263] hover:bg-[#E6E3DC]'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>Nöbet Bölgeleri</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                        dutySectionFilter === 'locations' ? 'bg-white/20 text-white' : 'bg-white text-[#4B5263]'
                      }`}>
                        {filteredDutyLocations.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDutySectionFilter('vacant')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap min-h-[40px] transition-all flex items-center gap-1.5 touch-manipulation tabular-nums ${
                        dutySectionFilter === 'vacant'
                          ? 'bg-[#26356B] text-white shadow-2xs'
                          : 'bg-[#F0EFEA] text-[#4B5263] hover:bg-[#E6E3DC]'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>Vekalet Çizelgesi</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                        dutySectionFilter === 'vacant' ? 'bg-white/20 text-white' : 'bg-white text-[#4B5263]'
                      }`}>
                        {filteredVacantLessons.length}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Search & Status Quick Filter Bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-[#EFECE6]">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#717889] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={dutySearch}
                      onChange={(e) => setDutySearch(e.target.value)}
                      placeholder="Öğretmen, nöbet yeri veya ders ara..."
                      className="w-full pl-9 pr-10 py-2 text-[16px] sm:text-xs bg-[#F7F6F2] border border-[#E6E3DC] rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#26356B]/20 focus:border-[#26356B] focus:bg-white transition-all font-medium text-[#141926] placeholder-[#717889] min-h-[44px] sm:min-h-[38px]"
                    />
                    {dutySearch && (
                      <button
                        type="button"
                        onClick={() => setDutySearch('')}
                        aria-label="Aramayı temizle"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#717889] hover:text-[#141926] min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Status Filters */}
                  <div className="flex items-center gap-1.5 overflow-x-auto touch-pan-x pb-0.5 hide-scrollbar">
                    <button
                      type="button"
                      onClick={() => setDutyStatusFilter('all')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap min-h-[40px] transition-all touch-manipulation ${
                        dutyStatusFilter === 'all'
                          ? 'bg-[#141926] text-white'
                          : 'bg-[#F0EFEA] text-[#4B5263] hover:bg-[#E6E3DC]'
                      }`}
                    >
                      Hepsi
                    </button>

                    <button
                      type="button"
                      onClick={() => setDutyStatusFilter('issues')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap min-h-[40px] transition-all flex items-center gap-1.5 touch-manipulation tabular-nums ${
                        dutyStatusFilter === 'issues'
                          ? 'bg-[#B91C1C] text-white'
                          : 'bg-[#FEF2F2] text-[#B91C1C] hover:bg-rose-100 border border-rose-200/70'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Sorunlu / Eksik</span>
                      {(absentDutyStaff.length > 0 || unassignedVacantCount > 0) && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                          dutyStatusFilter === 'issues' ? 'bg-white/20 text-white' : 'bg-rose-200/70 text-[#B91C1C]'
                        }`}>
                          {absentDutyStaff.length + unassignedVacantCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setDutyStatusFilter('covered')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap min-h-[40px] transition-all flex items-center gap-1.5 touch-manipulation ${
                        dutyStatusFilter === 'covered'
                          ? 'bg-[#15694B] text-white'
                          : 'bg-[#ECFDF5] text-[#15694B] hover:bg-emerald-100 border border-emerald-200/70'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Tamamlananlar</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* =============================================================== */}
              {/* SECTION 1: NÖBET BÖLGELERİ */}
              {/* =============================================================== */}
              {(dutySectionFilter === 'all' || dutySectionFilter === 'locations') && (
                <div className="bg-white rounded-2xl border border-[#E6E3DC] shadow-2xs overflow-hidden">
                  <div className="p-3 sm:p-3.5 bg-[#F7F6F2] border-b border-[#E6E3DC] flex flex-wrap justify-between items-center gap-2 touch-manipulation">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#26356B] shrink-0" />
                      <h4 className="font-bold text-[#141926] text-xs sm:text-sm">
                        Nöbet Bölgeleri ve Görevli Kadrosu
                      </h4>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4B5263] tabular-nums">
                      <span>{filteredDutyLocations.length} Bölge</span>
                      {absentDutyStaff.length > 0 && (
                        <>
                          <span aria-hidden="true" className="text-[#D5D0C5]">·</span>
                          <span className="text-[#B91C1C] font-bold flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{absentDutyStaff.length} Eksik</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {filteredDutyLocations.length === 0 ? (
                    <div className="p-6 text-center text-[#717889] text-xs font-medium">
                      Arama veya filtreleme kriterine uygun nöbet bölgesi bulunamadı.
                    </div>
                  ) : dutyViewMode === 'card' ? (
                    /* MOBILE CARD VIEW: Zero horizontal scroll, touch optimized */
                    <div className="p-2.5 sm:p-3.5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {filteredDutyLocations.map(loc => {
                        const assigned = getAssignedTeachersForLoc(loc);
                        const hasAbsent = assigned.some(t => (teacherStatuses[`${selectedCoverDate}_${t}`] || 'aktif') !== 'aktif');

                        return (
                          <div
                            key={loc}
                            className={`rounded-xl border p-3 transition-all ${
                              hasAbsent
                                ? 'bg-[#FEF2F2]/40 border-rose-200/90 shadow-2xs'
                                : assigned.length === 0
                                ? 'bg-[#FEF7EC]/40 border-[#F5D9A6] border-dashed'
                                : 'bg-white border-[#E6E3DC] shadow-2xs hover:border-[#26356B]/30'
                            }`}
                          >
                            {/* Card Header: Location Name, Status & 1-Tap Quick Edit */}
                            <div className="flex items-center justify-between gap-2 border-b border-[#EFECE6] pb-2 mb-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                  hasAbsent ? 'bg-rose-100 text-[#B91C1C]' : 'bg-[#EDF0FA] text-[#26356B]'
                                }`}>
                                  <MapPin className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <span className="font-bold text-[#141926] text-xs sm:text-sm truncate block">
                                    {loc}
                                  </span>
                                  <span className={`text-[11px] font-semibold tabular-nums ${
                                    assigned.length === 0
                                      ? 'text-[#B45309]'
                                      : hasAbsent
                                        ? 'text-[#B91C1C]'
                                        : 'text-[#15694B]'
                                  }`}>
                                    {assigned.length === 0 ? 'Görevli Yok' : `${assigned.length} Nöbetçi`}
                                  </span>
                                </div>
                              </div>

                              {Number(selectedCoverDayId) > 0 && selectedCoverDIdx >= 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectingCell({ loc, dayId: Number(selectedCoverDayId), dIdx: selectedCoverDIdx })}
                                  className="min-h-[38px] px-2.5 rounded-xl bg-[#F7F6F2] hover:bg-[#EDF0FA] text-[#26356B] border border-[#E6E3DC] text-[11px] font-bold flex items-center gap-1 shrink-0 btn-tactile touch-manipulation"
                                  title={`${loc} nöbetçilerini düzenle`}
                                >
                                  <Edit className="w-3.5 h-3.5 shrink-0" />
                                  <span>Düzenle</span>
                                </button>
                              )}
                            </div>

                            {/* Assigned Teachers List */}
                            {assigned.length === 0 ? (
                              <div className="py-2 text-center text-amber-700 text-xs font-semibold bg-amber-50/60 rounded-lg border border-amber-100">
                                Bu bölgeye tanımlı nöbetçi atanmamış.
                              </div>
                            ) : (
                              <div className="flex flex-col gap-1.5">
                                {assigned.map(teacher => {
                                  const tStatus = teacherStatuses[`${selectedCoverDate}_${teacher}`] || 'aktif';
                                  const isAbsent = tStatus !== 'aktif';
                                  const lessonCount = selectedCoverDIdx >= 0 ? getLessonCount(teacher, selectedCoverDIdx) : 0;
                                  const takenCovers = teacherCoversListMap[teacher] || [];

                                  return (
                                    <div
                                      key={`${loc}_${teacher}`}
                                      className={`p-2 rounded-xl border flex flex-col gap-1.5 ${
                                        isAbsent
                                          ? 'bg-rose-100/50 border-rose-200'
                                          : 'bg-slate-50/70 border-slate-200/70'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                                            isAbsent ? 'bg-rose-200 text-rose-800' : 'bg-slate-200 text-slate-700'
                                          }`}>
                                            {teacher.charAt(0)}
                                          </div>
                                          <span className={`font-bold text-xs truncate ${
                                            isAbsent ? 'line-through text-rose-900' : 'text-slate-900'
                                          }`}>
                                            {teacher}
                                          </span>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          {isAbsent ? (
                                            <span className="text-[9px] font-black uppercase bg-rose-200 text-rose-900 px-1.5 py-0.5 rounded border border-rose-300 flex items-center gap-0.5">
                                              <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                              <span>{tStatus} (GELMEDİ)</span>
                                            </span>
                                          ) : (
                                            <span className="text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-0.5">
                                              <Check className="w-2.5 h-2.5 shrink-0" />
                                              <span>Okulda</span>
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      {/* Metrics Row: Lesson load & Cover Duty Details */}
                                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] pt-1 border-t border-slate-200/50">
                                        <span className="text-slate-600 font-medium">
                                          Ders Yükü: <strong className="text-slate-800">{lessonCount} Saat</strong>
                                        </span>

                                        {takenCovers.length > 0 ? (
                                          <span className="bg-indigo-100/80 text-indigo-900 font-black text-[10px] px-2 py-0.5 rounded-md border border-indigo-200 flex items-center gap-1">
                                            <Zap className="w-3 h-3 text-indigo-600 shrink-0" />
                                            <span>+{takenCovers.length} Vekalet Dersi</span>
                                          </span>
                                        ) : (
                                          <span className="text-slate-400 text-[10px]">Vekalet dersi yok</span>
                                        )}
                                      </div>

                                      {/* Detail of cover assignments taken by this teacher */}
                                      {takenCovers.length > 0 && (
                                        <div className="mt-0.5 bg-indigo-50/60 p-1.5 rounded-lg border border-indigo-100 text-[10px] text-indigo-900 flex flex-col gap-0.5">
                                          <span className="font-bold text-indigo-700">Üstlendiği Vekaletler:</span>
                                          {takenCovers.map((cov, cIdx) => (
                                            <div key={cIdx} className="flex items-center gap-1 font-medium text-slate-700">
                                              <span className="font-bold text-indigo-800">{cov.periodNumber}. Ders:</span>
                                              <span>{cov.lessonInfo}</span>
                                              <span className="text-slate-400">({cov.absentTeacher} yerine)</span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* TABLE VIEW: Enhanced with Sticky First Column & Scroll Guide */
                    <div className="flex flex-col">
                      {/* Mobile Scroll Indicator Helper */}
                      <div className="sm:hidden bg-indigo-50/80 px-3 py-1.5 border-b border-indigo-100 flex items-center justify-between text-[11px] text-indigo-900 font-medium">
                        <div className="flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span>💡 Tabloyu sağa-sola kaydırarak inceleyebilirsiniz</span>
                        </div>
                        <span className="text-[10px] font-black text-indigo-700">← →</span>
                      </div>

                      <div className="overflow-x-auto touch-pan-x overscroll-x-contain custom-scrollbar relative">
                        <table className="w-full text-left text-[11px] sm:text-xs border-collapse min-w-[560px]">
                          <thead>
                            <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-black uppercase tracking-wider">
                              <th className="p-2.5 sm:p-3 whitespace-nowrap sticky left-0 z-10 bg-slate-100 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)] border-r border-slate-200">
                                Nöbet Yeri / Bölgesi
                              </th>
                              <th className="p-2.5 sm:p-3 whitespace-nowrap">Görevli Nöbetçiler</th>
                              <th className="p-2.5 sm:p-3 whitespace-nowrap text-center">Durumu</th>
                              <th className="p-2.5 sm:p-3 whitespace-nowrap text-center">Ders Yükü</th>
                              <th className="p-2.5 sm:p-3 whitespace-nowrap text-center">Üstlendiği Vekalet</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredDutyLocations.map(loc => {
                              const assigned = getAssignedTeachersForLoc(loc);

                              if (assigned.length === 0) {
                                return (
                                  <tr key={loc} className="hover:bg-slate-50/50 touch-manipulation">
                                    <td className="p-2.5 sm:p-3.5 whitespace-nowrap font-bold text-slate-800 flex items-center gap-1.5 sticky left-0 z-10 bg-white shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)] border-r border-slate-200">
                                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                      {loc}
                                    </td>
                                    <td colSpan={4} className="p-2.5 sm:p-3.5 whitespace-nowrap text-slate-400 italic">
                                      Bu bölgeye tanımlı nöbetçi yok.
                                    </td>
                                  </tr>
                                );
                              }

                              return assigned.map((teacher, idx) => {
                                const tStatus = teacherStatuses[`${selectedCoverDate}_${teacher}`] || 'aktif';
                                const isAbsent = tStatus !== 'aktif';
                                const lessonCount = selectedCoverDIdx >= 0 ? getLessonCount(teacher, selectedCoverDIdx) : 0;
                                const takenCoversCount = Object.values(coverAssignments).filter(v => v === teacher).length;

                                return (
                                  <tr key={`${loc}_${teacher}`} className={isAbsent ? 'bg-rose-50/40' : 'hover:bg-slate-50/50'}>
                                    {idx === 0 && (
                                      <td 
                                        rowSpan={assigned.length} 
                                        className="p-2.5 sm:p-3.5 whitespace-nowrap font-black text-slate-800 align-top border-r border-slate-200 bg-white sticky left-0 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)] min-w-[130px] sm:min-w-[150px]"
                                      >
                                        <div className="flex items-center gap-1.5 touch-manipulation">
                                          <MapPin className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                          <span>{loc}</span>
                                        </div>
                                      </td>
                                    )}
                                    <td className="p-2.5 sm:p-3.5 whitespace-nowrap font-bold text-slate-800">
                                      <span className={isAbsent ? 'line-through text-rose-800' : ''}>
                                        {teacher}
                                      </span>
                                    </td>
                                    <td className="p-2.5 sm:p-3.5 whitespace-nowrap text-center">
                                      {isAbsent ? (
                                        <span className="text-[10px] font-black uppercase bg-rose-100 text-rose-800 px-2 py-0.5 rounded-md border border-rose-200">
                                          {tStatus}
                                        </span>
                                      ) : (
                                        <span className="text-[10px] font-black uppercase bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-200">
                                          Okulda
                                        </span>
                                      )}
                                    </td>
                                    <td className="p-2.5 sm:p-3.5 whitespace-nowrap text-center font-bold text-slate-600">
                                      {lessonCount} Ders
                                    </td>
                                    <td className="p-2.5 sm:p-3.5 whitespace-nowrap text-center">
                                      {takenCoversCount > 0 ? (
                                        <span className="text-[11px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md">
                                          +{takenCoversCount} Vekalet
                                        </span>
                                      ) : (
                                        <span className="text-slate-400 font-medium">-</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              });
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* =============================================================== */}
              {/* SECTION 2: VEKALET VE BOŞ DERS DAĞILIMI */}
              {/* =============================================================== */}
              {(dutySectionFilter === 'all' || dutySectionFilter === 'vacant') && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                  <div className="p-2.5 sm:p-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2 touch-manipulation">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      <h4 className="font-black text-slate-800 text-xs sm:text-sm">
                        Günün Vekalet ve Boş Ders Dağılım Çizelgesi
                      </h4>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                      <span className="bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                        {filteredVacantLessons.length} Boş Ders
                      </span>
                      {unassignedVacantCount > 0 && (
                        <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-lg flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>{unassignedVacantCount} Bekliyor</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {filteredVacantLessons.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs font-semibold">
                      {vacantLessonsForDay.length === 0
                        ? 'Bugün için boş geçen ders veya vekalet ataması bulunmamaktadır.'
                        : 'Arama ve filtre kriterinize uygun vekalet dersi bulunamadı.'}
                    </div>
                  ) : dutyViewMode === 'card' ? (
                    /* MOBILE CARD VIEW FOR COVER LESSONS */
                    <div className="p-2.5 sm:p-3.5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {filteredVacantLessons.map(slot => {
                        const isCovered = Boolean(slot.covering);
                        const isOptional = slot.pIdx >= 7;

                        return (
                          <div
                            key={slot.key}
                            className={`p-3 rounded-xl border flex flex-col gap-2 transition-all ${
                              isCovered
                                ? 'bg-emerald-50/20 border-emerald-200/80 shadow-2xs'
                                : isOptional
                                ? 'bg-slate-50 border-slate-200/80'
                                : 'bg-amber-50/30 border-amber-200/80 shadow-2xs'
                            }`}
                          >
                            {/* Card Top: Period & Status */}
                            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                              <span className="font-black text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                                <Clock className="w-3 h-3 text-indigo-600 shrink-0" />
                                <span>{slot.periodNumber}. Ders</span>
                              </span>

                              {isCovered ? (
                                <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
                                  <Check className="w-3 h-3 shrink-0" />
                                  <span>Tamamlandı</span>
                                </span>
                              ) : isOptional ? (
                                <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md border border-slate-200">
                                  İsteğe Bağlı
                                </span>
                              ) : (
                                <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md border border-amber-200 flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>Vekil Bekliyor</span>
                                </span>
                              )}
                            </div>

                            {/* Lesson & Absent Teacher Details */}
                            <div className="flex flex-col gap-1.5 text-xs">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {slot.classes ? (
                                  <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-900 border border-indigo-200/80 px-2 py-0.5 rounded-md text-[11px] font-black shadow-2xs">
                                    <GraduationCap className="w-3 h-3 text-indigo-600 shrink-0" />
                                    <span>Sınıf: <strong className="text-indigo-950 font-black">{slot.classes}</strong></span>
                                  </span>
                                ) : null}
                                <span className="inline-flex items-center gap-1 text-slate-800 font-bold bg-slate-100 px-2 py-0.5 rounded-md text-[11px]">
                                  <Book className="w-3 h-3 text-slate-500 shrink-0" />
                                  <span>{slot.subject || slot.lessonInfo || 'Ders'}</span>
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 text-rose-700 font-medium">
                                <UserX className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                <span>Gelmeyen: <strong className="font-bold">{slot.teacher}</strong></span>
                              </div>
                            </div>

                            {/* Assigned Cover Duty */}
                            <div className="pt-1 border-t border-slate-100">
                              {isCovered ? (
                                (() => {
                                  const concurrentCount = (samePeriodCoversMap[`${slot.pIdx}_${slot.covering}`] || []).length;
                                  const isAdminCover = slot.covering.includes('(İdareci)');
                                  return (
                                    <div className={`border font-bold text-xs p-2 rounded-lg flex flex-col gap-0.5 ${
                                      isAdminCover
                                        ? 'bg-amber-50/90 border-amber-200 text-amber-950'
                                        : 'bg-emerald-100/70 border-emerald-200 text-emerald-950'
                                    }`}>
                                      <div className="flex items-center gap-1.5">
                                        <ShieldCheck className={`w-4 h-4 shrink-0 ${isAdminCover ? 'text-amber-700' : 'text-emerald-700'}`} />
                                        <span>Vekil Nöbetçi: <strong>{slot.covering}</strong></span>
                                      </div>
                                      {concurrentCount > 1 && (
                                        <span className="text-[11px] font-semibold text-indigo-800 pl-5">
                                          Aynı derste {concurrentCount} sınıf vekaleti
                                        </span>
                                      )}
                                      {isAdminCover && (
                                        <span className="text-[11px] font-semibold text-amber-800 pl-5">
                                          Boşta nöbetçi kalmadığı için idareci yedek görevi
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()
                              ) : isOptional ? (
                                <div className="text-slate-400 italic text-[11px] py-1">
                                  8/9. saat isteğe bağlı olduğu için nöbetçi ataması gerekmez.
                                </div>
                              ) : (
                                <div className="bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs p-2 rounded-lg flex items-center gap-1.5">
                                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                  <span>Henüz vekil atanmadı!</span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* TABLE VIEW FOR COVER LESSONS WITH STICKY FIRST COLUMN */
                    <div className="flex flex-col">
                      <div className="sm:hidden bg-indigo-50/80 px-3 py-1.5 border-b border-indigo-100 flex items-center justify-between text-[11px] text-indigo-900 font-medium">
                        <div className="flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span>💡 Tabloyu sağa-sola kaydırarak inceleyebilirsiniz</span>
                        </div>
                        <span className="text-[10px] font-black text-indigo-700">← →</span>
                      </div>

                      <div className="overflow-x-auto touch-pan-x overscroll-x-contain custom-scrollbar relative">
                        <table className="w-full text-left text-[11px] sm:text-xs border-collapse min-w-[560px]">
                          <thead>
                            <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-black uppercase tracking-wider">
                              <th className="p-2.5 sm:p-3.5 whitespace-nowrap sticky left-0 z-10 bg-slate-100 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)] border-r border-slate-200">
                                Saat / Ders
                              </th>
                              <th className="p-2.5 sm:p-3.5 whitespace-nowrap">Gelmeyen Öğretmen</th>
                              <th className="p-2.5 sm:p-3.5 min-w-[130px]">Ders / Sınıf Bilgisi</th>
                              <th className="p-2.5 sm:p-3.5 whitespace-nowrap">Atanan Vekil Nöbetçi</th>
                              <th className="p-2.5 sm:p-3.5 whitespace-nowrap text-center">Durum</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredVacantLessons.map(slot => (
                              <tr key={slot.key} className="hover:bg-slate-50/50 touch-manipulation">
                                <td className="p-2.5 sm:p-3.5 whitespace-nowrap font-black text-indigo-700 sticky left-0 z-10 bg-white shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)] border-r border-slate-200">
                                  {slot.periodNumber}. Ders
                                </td>
                                <td className="p-2.5 sm:p-3.5 whitespace-nowrap font-bold text-rose-800">
                                  {slot.teacher}
                                </td>
                                <td className="p-2.5 sm:p-3.5 font-semibold text-slate-700">
                                  <div className="flex flex-col gap-1">
                                    {slot.classes ? (
                                      <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-900 border border-indigo-200/80 px-2 py-0.5 rounded-md text-[11px] font-black w-fit shadow-2xs">
                                        <GraduationCap className="w-3 h-3 text-indigo-600 shrink-0" />
                                        <span>Sınıf: {slot.classes}</span>
                                      </span>
                                    ) : null}
                                    <span className="text-slate-800 text-xs font-medium">
                                      {slot.subject || slot.lessonInfo}
                                    </span>
                                  </div>
                                </td>
                                <td className="p-2.5 sm:p-3.5 whitespace-nowrap font-bold text-slate-900">
                                  {slot.covering ? (
                                    <span className="text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-md">
                                      {slot.covering}
                                    </span>
                                  ) : slot.pIdx >= 7 ? (
                                    <span className="text-slate-400 font-normal italic text-xs">İsteğe Bağlı (Gerekmez)</span>
                                  ) : (
                                    <span className="text-rose-600 italic">Atanmadı</span>
                                  )}
                                </td>
                                <td className="p-2.5 sm:p-3.5 whitespace-nowrap text-center">
                                  {slot.covering ? (
                                    <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                                      Tamamlandı
                                    </span>
                                  ) : slot.pIdx >= 7 ? (
                                    <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md">
                                      İsteğe Bağlı
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
                                      Bekliyor
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ------------------------------------------------------------------ */}
          {/* TAB 3: İZİN / DEVAMSIZLIK LİSTESİ */}
          {/* ------------------------------------------------------------------ */}
          {activeSubView === 'attendance' && (
            <div className="bg-white p-2.5 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col gap-2.5 touch-manipulation">
              <div className="flex flex-row justify-between items-center gap-2 border-b border-slate-100 pb-2 touch-manipulation">
                <div>
                  <h3 className="font-black text-slate-800 text-xs sm:text-sm flex items-center gap-1.5 touch-manipulation">
                    <Users className="w-4 h-4 text-rose-500" />
                    <span>Öğretmen İzin ve Devamsızlık Durumu</span>
                  </h3>
                  <p className="text-[10px] sm:text-xs text-slate-500 hidden sm:block">
                    Öğretmenlerin izin durumunu tek dokunuşla değiştirin.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 touch-manipulation">
                  <span className="text-[10px] sm:text-xs font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded-lg border border-rose-200">
                    {absentTeachersList.length} Gelmeyen
                  </span>
                  <span className="text-[10px] sm:text-xs font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-lg border border-emerald-200">
                    {teachers.length - absentTeachersList.length} Okulda
                  </span>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div className="flex flex-col sm:flex-row items-center gap-2 touch-manipulation">
                <div className="relative w-full sm:flex-1 touch-manipulation">
                  <Search className="w-4 h-4 text-[#717889] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={attendanceSearch}
                    onChange={(e) => setAttendanceSearch(e.target.value)}
                    placeholder="Öğretmen ara..."
                    className="w-full pl-9 pr-10 py-2 bg-[#F7F6F2] border border-[#E6E3DC] rounded-xl text-[16px] sm:text-xs font-medium text-[#141926] placeholder-[#717889] outline-none focus:bg-white focus:border-[#26356B] min-h-[44px] sm:min-h-[40px]"
                  />
                  {attendanceSearch && (
                    <button
                      type="button"
                      onClick={() => setAttendanceSearch('')}
                      aria-label="Aramayı temizle"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#717889] hover:text-[#141926] rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Filter Segmented */}
                <div className="grid grid-cols-3 sm:flex items-center bg-[#F0EFEA] border border-[#E6E3DC] p-1 rounded-xl gap-1 w-full sm:w-auto touch-manipulation tabular-nums">
                  <button
                    type="button"
                    onClick={() => setAttendanceFilter('all')}
                    className={`px-2 py-1.5 rounded-lg text-xs font-bold transition-all min-h-[42px] text-center ${
                      attendanceFilter === 'all' ? 'bg-white text-[#26356B] shadow-2xs' : 'text-[#4B5263]'
                    }`}
                  >
                    Tümü ({teachers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendanceFilter('absent')}
                    className={`px-2 py-1.5 rounded-lg text-xs font-bold transition-all min-h-[42px] text-center ${
                      attendanceFilter === 'absent' ? 'bg-white text-[#B91C1C] shadow-2xs' : 'text-[#4B5263]'
                    }`}
                  >
                    İzinli ({absentTeachersList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendanceFilter('active')}
                    className={`px-2 py-1.5 rounded-lg text-xs font-bold transition-all min-h-[42px] text-center ${
                      attendanceFilter === 'active' ? 'bg-white text-[#15694B] shadow-2xs' : 'text-[#4B5263]'
                    }`}
                  >
                    Okulda ({teachers.length - absentTeachersList.length})
                  </button>
                </div>
              </div>

              {/* Teachers List */}
              <div className="flex flex-col gap-2 max-h-[540px] overflow-y-auto overscroll-contain custom-scrollbar pr-0.5 touch-manipulation">
                {teachers
                  .filter(t => {
                    if (attendanceSearch.trim() && !t.toLowerCase().includes(attendanceSearch.toLowerCase().trim())) {
                      return false;
                    }
                    const st = teacherStatuses[`${selectedCoverDate}_${t}`] || 'aktif';
                    if (attendanceFilter === 'absent' && st === 'aktif') return false;
                    if (attendanceFilter === 'active' && st !== 'aktif') return false;
                    return true;
                  })
                  .map(teacher => {
                    const currentStatus = teacherStatuses[`${selectedCoverDate}_${teacher}`] || 'aktif';
                    const lessonCount = selectedCoverDIdx >= 0 ? getLessonCount(teacher, selectedCoverDIdx) : 0;

                    return (
                      <div
                        key={teacher}
                        className={`p-3 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5 transition-all ${
                          currentStatus !== 'aktif' ? 'bg-[#FEF2F2]/45 border-rose-200' : 'bg-white border-[#E6E3DC]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto justify-between sm:justify-start touch-manipulation">
                          <span className="font-bold text-[13px] sm:text-sm text-[#141926] truncate">{teacher}</span>
                          <span className="text-[11px] font-semibold text-[#717889] tabular-nums shrink-0">
                            {lessonCount} Ders
                          </span>
                        </div>

                        {/* Status Buttons (Touch-friendly 44px Grid) */}
                        <div className="grid grid-cols-5 gap-1 w-full sm:w-auto shrink-0">
                          {[
                            { id: 'aktif', label: 'Okulda', activeClass: 'bg-[#15694B] text-white' },
                            { id: 'raporlu', label: 'Raporlu', activeClass: 'bg-[#B45309] text-white' },
                            { id: 'izinli', label: 'İzinli', activeClass: 'bg-[#26356B] text-white' },
                            { id: 'görevli', label: 'Görevli', activeClass: 'bg-[#1D4ED8] text-white' },
                            { id: 'mazeretsiz', label: 'Maz.', activeClass: 'bg-[#B91C1C] text-white' }
                          ].map(s => (
                            <button
                              type="button"
                              key={s.id}
                              onClick={() => handleSetTeacherStatusDirect(teacher, s.id)}
                              className={`py-1.5 px-1 sm:px-2.5 rounded-xl text-[10.5px] sm:text-xs font-bold transition-all min-h-[44px] sm:min-h-[40px] border text-center flex items-center justify-center truncate touch-manipulation btn-tactile ${
                                currentStatus === s.id
                                  ? `${s.activeClass} border-transparent shadow-2xs`
                                  : 'bg-[#F7F6F2] text-[#4B5263] border-[#E6E3DC] hover:bg-[#EFECE6]'
                              }`}
                            >
                              <span className="truncate">{s.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* MODAL: MULTI-TEACHER ABSENCE SELECTION (+ Gelmeyen Ekle Modal) */}
      {/* ------------------------------------------------------------------ */}
      {showAddAbsentModal && (
        <div 
          className="fixed inset-0 bg-[#141926]/60 backdrop-blur-xs z-[200] flex items-end sm:items-center justify-center pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-4 animate-in fade-in duration-150 touch-manipulation"
          onClick={() => setShowAddAbsentModal(false)}
        >
          <div 
            className="bg-white rounded-t-3xl sm:rounded-2xl border border-[#E6E3DC] shadow-2xl w-full sm:max-w-2xl overflow-hidden flex flex-col h-[calc(100dvh-0.75rem)] max-h-[calc(100dvh-0.75rem)] sm:h-[min(88vh,780px)] sm:max-h-[90vh] touch-manipulation"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Drag handle for mobile (swipe down to dismiss) */}
            <div
              className="w-full flex justify-center pt-2.5 pb-1 sm:hidden shrink-0 touch-none cursor-grab"
              onTouchStart={(e) => { absentSheetDragYRef.current = e.touches[0].clientY; }}
              onTouchEnd={(e) => {
                if (absentSheetDragYRef.current !== null && e.changedTouches[0].clientY - absentSheetDragYRef.current > 70) {
                  setShowAddAbsentModal(false);
                }
                absentSheetDragYRef.current = null;
              }}
            >
              <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
            </div>

            {/* Modal Header */}
            <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-[#E6E3DC] flex justify-between items-center gap-2 bg-[#F7F6F2] shrink-0 touch-manipulation">
              <div className="flex items-center gap-2.5 min-w-0 touch-manipulation">
                <div className="p-2 sm:p-2.5 bg-[#EDF0FA] text-[#26356B] border border-[#C7D0EE] rounded-xl shrink-0">
                  <UserX className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-[#141926] text-sm sm:text-base truncate touch-manipulation">
                    Gelmeyen / İzinli Öğretmen Seçimi
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 font-medium tabular-nums truncate">
                    {getFormattedDate(selectedCoverDate)} · {modalFilteredTeachers.length} Öğretmen
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setShowAddAbsentModal(false)}
                aria-label="Kapat"
                className="p-2 hover:bg-slate-200 rounded-full text-slate-500 min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors shrink-0 touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-3 sm:p-4 overflow-hidden flex flex-col gap-2 sm:gap-3 flex-1 min-h-0 touch-manipulation">

              {/* Search & Selection Controls */}
              <div className="flex flex-col gap-2 shrink-0 touch-manipulation">
                <div className="flex justify-between items-center gap-2 touch-manipulation">
                  <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider truncate">
                    Öğretmen Listesi
                  </label>
                  <div className="flex items-center gap-1.5 shrink-0 touch-manipulation">
                    <button
                      type="button"
                      onClick={() => handleSelectAllFilteredInModal(modalFilteredTeachers)}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2.5 py-1.5 rounded-lg border border-indigo-200 min-h-[36px] active:scale-95 transition-all whitespace-nowrap"
                    >
                      + Tümünü Seç
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAbsentTeachers({})}
                      className="text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 min-h-[36px] active:scale-95 transition-all whitespace-nowrap"
                    >
                      Temizle
                    </button>
                  </div>
                </div>

                {/* Search Input & Filter Tabs */}
                <div className="flex flex-col sm:flex-row gap-2 touch-manipulation">
                  <div className="relative flex-1 touch-manipulation">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="İsimle öğretmen ara..."
                      value={modalSearch}
                      onChange={e => setModalSearch(e.target.value)}
                      className="w-full pl-9 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-base sm:text-sm text-slate-800 outline-none focus:border-indigo-500 focus:bg-white min-h-[42px]"
                    />
                    {modalSearch && (
                      <button 
                        onClick={() => setModalSearch('')} 
                        aria-label="Aramayı temizle"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1.5"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold text-center shrink-0 touch-manipulation">
                    <button
                      type="button"
                      onClick={() => setModalFilter('has_lessons')}
                      className={`px-2 py-1.5 rounded-lg transition-all text-[11px] sm:text-xs min-h-[38px] flex items-center justify-center whitespace-nowrap ${
                        modalFilter === 'has_lessons' ? 'bg-white text-indigo-700 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Dersi Olanlar
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalFilter('all')}
                      className={`px-2 py-1.5 rounded-lg transition-all text-[11px] sm:text-xs min-h-[38px] flex items-center justify-center whitespace-nowrap ${
                        modalFilter === 'all' ? 'bg-white text-indigo-700 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Tümü
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalFilter('selected')}
                      className={`px-2 py-1.5 rounded-lg transition-all text-[11px] sm:text-xs min-h-[38px] flex items-center justify-center whitespace-nowrap ${
                        modalFilter === 'selected' ? 'bg-indigo-600 text-white shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Seçilen ({modalSelectedStats.teacherCount})
                    </button>
                  </div>
                </div>
              </div>

              {/* Teacher Checkbox List (Flex-1 min-h-0 fills available modal height without overflowing header/footer) */}
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar flex flex-col gap-1.5 sm:gap-2 pr-0.5 touch-manipulation">
                {modalFilteredTeachers.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-xs font-medium border border-dashed border-slate-200 rounded-xl">
                    Aranan kriterde öğretmen bulunamadı.
                  </div>
                ) : (
                  modalFilteredTeachers.map(teacher => {
                    const isChecked = Boolean(selectedAbsentTeachers[teacher]);
                    const currentTeacherStatus = selectedAbsentTeachers[teacher] || defaultBatchStatus;
                    const lessonCount = selectedCoverDIdx >= 0 ? getLessonCount(teacher, selectedCoverDIdx) : 0;

                    return (
                      <div
                        key={teacher}
                        onClick={() => handleToggleTeacherSelect(teacher)}
                        className={`px-3 py-2.5 sm:p-3 rounded-xl border transition-all flex items-center justify-between gap-2.5 min-h-[48px] shrink-0 cursor-pointer select-none active:scale-[0.99] ${
                          isChecked
                            ? 'bg-amber-50/70 border-amber-300 shadow-2xs'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1 touch-manipulation">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}} // handled by parent div onClick
                            className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer pointer-events-none shrink-0"
                          />
                          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2 min-w-0 flex-1">
                            <span className={`text-[13.5px] sm:text-sm leading-snug break-words ${isChecked ? 'text-slate-950 font-black' : 'text-slate-800 font-bold'}`}>
                              {teacher}
                            </span>
                            <span className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                              lessonCount > 0 ? 'text-slate-500' : 'text-slate-400'
                            }`}>
                              {lessonCount > 0 ? `${lessonCount} Ders` : 'Dersi Yok'}
                            </span>
                          </div>
                        </div>

                        {/* Individual Status Selector for Checked Teacher */}
                        {isChecked && (
                          <div onClick={e => e.stopPropagation()} className="shrink-0">
                            <select
                              value={currentTeacherStatus}
                              onChange={e => handleSetTeacherStatusInModal(teacher, e.target.value)}
                              className="text-xs font-black px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-slate-800 outline-none shadow-2xs cursor-pointer min-h-[38px] focus:ring-2 focus:ring-amber-400"
                            >
                              <option value="raporlu">Raporlu</option>
                              <option value="izinli">İzinli</option>
                              <option value="görevli">Görevli</option>
                              <option value="mazeretsiz">Mazeretsiz</option>
                            </select>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

            </div>

            {/* Modal Actions & Footer Summary */}
            <div className="px-3 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4 border-t border-slate-200 bg-slate-50 flex flex-col gap-2 shrink-0 touch-manipulation">
              <div className="flex justify-between items-center text-[11px] sm:text-xs font-bold text-slate-700 bg-amber-100/60 border border-amber-200/80 px-3 py-1.5 sm:py-2 rounded-xl tabular-nums touch-manipulation">
                <span>Seçilen: <strong>{modalSelectedStats.teacherCount} Öğretmen</strong></span>
                <span>İlk 7 Saat: <strong className="text-amber-900">{modalSelectedStats.vacantLessonCount} Ders</strong></span>
              </div>

              <div className="hidden sm:flex text-[11px] text-amber-900 bg-amber-50 border border-amber-200/80 px-3 py-2 rounded-xl items-center gap-2 font-medium">
                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Otomatik dağıtım sadece ilk 7 ders için yapılır. 8 ve 9. dersler isteğe bağlı olduğundan nöbetçilere dağıtılmaz.</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleAddAbsentSubmit(true)}
                  disabled={modalSelectedStats.teacherCount === 0}
                  className="w-full bg-[#B45309] hover:bg-[#92400E] text-white font-bold text-xs sm:text-sm py-2.5 px-3 sm:px-4 rounded-xl shadow-xs flex items-center justify-center gap-1.5 min-h-[46px] sm:min-h-[44px] whitespace-nowrap btn-tactile transition-all disabled:opacity-50 cursor-pointer touch-manipulation"
                >
                  <Wand2 className="w-4 h-4 shrink-0" />
                  <span className="sm:hidden">Kaydet &amp; Dağıt</span>
                  <span className="hidden sm:inline">Kaydet &amp; Otomatik Dağıt</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAddAbsentSubmit(false)}
                  disabled={modalSelectedStats.teacherCount === 0}
                  className="w-full bg-[#26356B] hover:bg-[#1B2652] text-white font-bold text-xs sm:text-sm py-2.5 px-3 sm:px-4 rounded-xl flex items-center justify-center gap-1.5 min-h-[46px] sm:min-h-[44px] whitespace-nowrap btn-tactile transition-all disabled:opacity-50 cursor-pointer touch-manipulation"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span className="sm:hidden">Sadece Kaydet</span>
                  <span className="hidden sm:inline">Sadece İzinli Kaydet</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Confirmation Modal for Full Reset & Redistribute */}
      {showResetConfirmModal && (
        <div
          className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[200] flex items-end sm:items-center justify-center sm:p-4 touch-manipulation"
          onClick={() => setShowResetConfirmModal(false)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-in slide-in-from-bottom-8 sm:slide-in-from-bottom-0 touch-manipulation"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-rose-50/70">
              <h4 className="font-black text-slate-900 text-base flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-rose-600 shrink-0" />
                <span>Tümünü Sıfırla ve Yeniden Dağıt</span>
              </h4>
              <button
                onClick={() => setShowResetConfirmModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-rose-100 text-slate-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 text-sm text-slate-600 leading-relaxed space-y-2">
              <p>
                <strong className="text-slate-900">{getFormattedDate(selectedCoverDate)}</strong> tarihine ait tüm kilitli ve onaylı nöbetçi öğretmen atamaları sıfırlanacak; listedeki tüm gelmeyen öğretmenler için tek seferde baştan dağıtım yapılacaktır.
              </p>
              <p className="text-xs text-rose-700 font-semibold">
                Daha önce WhatsApp üzerinden paylaştığınız görevlendirmeler değişebilir.
              </p>
            </div>
            <div className="px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-200 bg-slate-50 flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirmModal(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 hover:bg-slate-100 min-h-[44px] whitespace-nowrap"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirmModal(false);
                  handleAutoAssignCovers(undefined, undefined, { forceResetAll: true });
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black flex items-center justify-center gap-2 min-h-[44px] whitespace-nowrap shadow-sm active:scale-95 transition-all"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Evet, Sıfırla ve Dağıt</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
