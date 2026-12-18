import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Radio,
  Scale,
  Search,
  ShieldCheck,
  UserCheck,
  UserMinus,
  Users,
  Zap,
} from 'lucide-react';
import { SchedulesMap, SchoolSettings } from '../types/workerMessages';
import {
  assignLiveCoverToStorage,
  computeLiveSchoolSnapshot,
  DUTY_SYNC_EVENT,
  formatLocalDateKey,
  getBellSchedule,
  getLiveClockStatus,
  LiveRadarExternalOverrides,
  setTeacherAbsenceStatusInStorage,
} from '../utils/liveSchoolRadarUtils';

interface LiveSchoolRadarPanelProps {
  teachers: string[];
  classes: string[];
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  schoolSettings: SchoolSettings;
  compact?: boolean;
  readOnly?: boolean;
  externalOverrides?: LiveRadarExternalOverrides;
  onOpenDutyPage?: () => void;
  onSelectEntity?: (type: 'teacher' | 'class', name: string) => void;
}

export const LiveSchoolRadarPanel: React.FC<LiveSchoolRadarPanelProps> = ({
  teachers,
  classes,
  schedules,
  classSchedules,
  schoolSettings,
  compact = false,
  readOnly = false,
  externalOverrides,
  onOpenDutyPage,
  onSelectEntity,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [isLiveMode, setIsLiveMode] = useState<boolean>(true);
  const [activeSubTab, setActiveSubTab] = useState<'classes' | 'free' | 'fairness'>('classes');
  const [searchQuery, setSearchQuery] = useState('');
  const [syncTick, setSyncTick] = useState(0);
  const [quickAbsentTeacher, setQuickAbsentTeacher] = useState('');
  const [quickAbsentReason, setQuickAbsentReason] = useState('raporlu');
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    const onSync = () => setSyncTick((t) => t + 1);
    window.addEventListener(DUTY_SYNC_EVENT, onSync);
    window.addEventListener('ataturk_duty_saved', onSync);
    window.addEventListener('storage', onSync);
    return () => {
      window.clearInterval(id);
      window.removeEventListener(DUTY_SYNC_EVENT, onSync);
      window.removeEventListener('ataturk_duty_saved', onSync);
      window.removeEventListener('storage', onSync);
    };
  }, []);

  const activeDays = useMemo(() => {
    const list = schoolSettings?.weekDays?.filter((d) => d.active) || [];
    if (list.length > 0) return list;
    return [
      { id: 1, name: 'Pazartesi', periods: 8, active: true },
      { id: 2, name: 'Salı', periods: 8, active: true },
      { id: 3, name: 'Çarşamba', periods: 8, active: true },
      { id: 4, name: 'Perşembe', periods: 8, active: true },
      { id: 5, name: 'Cuma', periods: 8, active: true },
    ];
  }, [schoolSettings]);

  const bellSlots = useMemo(() => getBellSchedule(schoolSettings), [schoolSettings, syncTick]);
  const liveClock = useMemo(() => getLiveClockStatus(now, bellSlots, schoolSettings), [now, bellSlots, schoolSettings]);

  const liveDayIdx = useMemo(() => {
    const idx = activeDays.findIndex((d) => d.id === liveClock.dayId);
    return idx >= 0 ? idx : 0;
  }, [activeDays, liveClock.dayId]);

  const [manualDayIdx, setManualDayIdx] = useState<number>(liveDayIdx);
  const [manualPeriodIdx, setManualPeriodIdx] = useState<number>(liveClock.currentPeriodIndex);

  useEffect(() => {
    if (isLiveMode) {
      setManualDayIdx(liveDayIdx);
      setManualPeriodIdx(liveClock.currentPeriodIndex);
    }
  }, [isLiveMode, liveDayIdx, liveClock.currentPeriodIndex]);

  const selectedDayObj = activeDays[manualDayIdx] || activeDays[0];
  const maxPeriods = selectedDayObj?.periods || bellSlots.length || 8;
  const effectivePeriodIdx = Math.min(manualPeriodIdx, Math.max(0, maxPeriods - 1));

  // Resolve exact YYYY-MM-DD for the selected weekday in the current week
  // (today when viewing today; matching weekday date when previewing another day)
  const selectedDateKey = useMemo(() => {
    const jsDay = now.getDay();
    const todayDayId = jsDay === 0 ? 7 : jsDay;
    const targetDayId = selectedDayObj?.id || todayDayId;
    if (targetDayId === todayDayId) {
      return formatLocalDateKey(now);
    }
    const diff = targetDayId - todayDayId;
    const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
    return formatLocalDateKey(targetDate);
  }, [now, selectedDayObj]);

  const snapshot = useMemo(
    () =>
      computeLiveSchoolSnapshot({
        teachers,
        classes,
        schedules,
        classSchedules,
        dayIndex: manualDayIdx,
        dayId: selectedDayObj?.id || 1,
        periodIndex: effectivePeriodIdx,
        dateKey: selectedDateKey,
        overrides: externalOverrides,
      }),
    [teachers, classes, schedules, classSchedules, manualDayIdx, selectedDayObj, effectivePeriodIdx, selectedDateKey, externalOverrides, syncTick]
  );

  const absentLessonsNeedingCover = useMemo(
    () => snapshot.activeClasses.filter((c) => c.isAbsent && !c.coverTeacher),
    [snapshot.activeClasses]
  );

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return snapshot.activeClasses;
    return snapshot.activeClasses.filter(
      (c) =>
        c.className.toLocaleLowerCase('tr-TR').includes(q) ||
        c.teacherName.toLocaleLowerCase('tr-TR').includes(q) ||
        c.subject.toLocaleLowerCase('tr-TR').includes(q) ||
        (c.coverTeacher || '').toLocaleLowerCase('tr-TR').includes(q) ||
        (c.room || '').toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [snapshot.activeClasses, searchQuery]);

  const filteredFreeTeachers = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const base = snapshot.freeTeachers.filter((t) => !t.isAbsent);
    if (!q) return base;
    return base.filter(
      (t) =>
        t.teacherName.toLocaleLowerCase('tr-TR').includes(q) ||
        (t.dutyLocation || '').toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [snapshot.freeTeachers, searchQuery]);

  const showToast = (msg: string) => {
    setStatusFeedback(msg);
    window.setTimeout(() => setStatusFeedback(null), 2600);
  };

  const handleQuickAssignCover = (absentTeacher: string, coverTeacher: string) => {
    assignLiveCoverToStorage({
      dateKey: selectedDateKey,
      absentTeacher,
      periodIndex: effectivePeriodIdx,
      coverTeacher,
    });
    setSyncTick((t) => t + 1);
    showToast(`${effectivePeriodIdx + 1}. ders için ${coverTeacher} vekil atandı.`);
  };

  const handleQuickMarkAbsent = () => {
    if (!quickAbsentTeacher) return;
    setTeacherAbsenceStatusInStorage(selectedDateKey, quickAbsentTeacher, quickAbsentReason);
    setSyncTick((t) => t + 1);
    showToast(`${quickAbsentTeacher} ${quickAbsentReason} olarak işaretlendi.`);
    setQuickAbsentTeacher('');
  };

  const activeBell = bellSlots[effectivePeriodIdx];
  const maxMonthCover = Math.max(1, ...snapshot.fairnessList.map((f) => f.monthCount));

  return (
    <section className="rounded-2xl bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] overflow-hidden shadow-2xs transition-colors">
      {/* Top Live Status Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#ECE9E2] dark:border-[#283246] bg-[#FCFBF9] dark:bg-[#1B2231] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              liveClock.phase === 'in_lesson' && isLiveMode
                ? 'bg-[#EDF6F0] dark:bg-[#0F2922] text-[#15694B] dark:text-[#34D399] border border-[#CAE4D4] dark:border-[#1E4F40]'
                : 'bg-[#EDF0FA] dark:bg-[#1E2845] text-[#26356B] dark:text-[#8EA4F4] border border-[#C7D0EE] dark:border-[#364778]'
            }`}
          >
            <Radio className={`w-4 h-4 ${liveClock.phase === 'in_lesson' && isLiveMode ? 'animate-pulse' : ''}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold text-[#141926] dark:text-[#F1F4F9] tracking-tight">
                Canlı Radar
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-bold bg-[#EDF0FA] dark:bg-[#1E2845] text-[#26356B] dark:text-[#8EA4F4]">
                <Clock className="w-3 h-3" />
                {liveClock.timeLabel}
              </span>
              {isLiveMode && liveClock.remainingMinutes > 0 && (
                <span className="text-[11px] font-semibold text-[#15694B] dark:text-[#34D399]">
                  {liveClock.label} ({liveClock.remainingMinutes} dk kaldı)
                </span>
              )}
              {!isLiveMode && (
                <span className="text-[11px] font-semibold text-[#B45309] dark:text-[#FBBF24]">
                  Önizleme Modu · {selectedDayObj?.name} {effectivePeriodIdx + 1}. Ders
                </span>
              )}
            </div>
            <p className="text-xs text-[#717889] dark:text-[#8290A8] mt-0.5 truncate">
              {activeBell ? `${effectivePeriodIdx + 1}. Ders Saati (${activeBell.start} – ${activeBell.end})` : `${effectivePeriodIdx + 1}. Ders`}
              {' · '}
              <strong className="text-[#141926] dark:text-[#F1F4F9] tabular-nums">{snapshot.activeClasses.length}</strong> sınıf derste
              {' · '}
              <strong className="text-[#15694B] dark:text-[#34D399] tabular-nums">{filteredFreeTeachers.length}</strong> öğretmen boşta
              {absentLessonsNeedingCover.length > 0 && (
                <>
                  {' · '}
                  <strong className="text-[#B91C1C] dark:text-[#F87171] tabular-nums">
                    {absentLessonsNeedingCover.length} vekil bekliyor
                  </strong>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Time-Travel Controls */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsLiveMode((v) => !v)}
            className={`min-h-[38px] sm:min-h-0 sm:h-8 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer touch-manipulation ${
              isLiveMode
                ? 'bg-[#15694B] text-white border-[#15694B]'
                : 'bg-white dark:bg-[#161B26] text-[#4B5263] dark:text-[#B4BED2] border-[#E6E3DC] dark:border-[#283246]'
            }`}
          >
            {isLiveMode ? 'Canlı Saat' : 'Canlıya Dön'}
          </button>

          <select
            aria-label="Gün Seç"
            value={manualDayIdx}
            onChange={(e) => {
              setIsLiveMode(false);
              setManualDayIdx(Number(e.target.value));
            }}
            className="min-h-[38px] sm:min-h-0 sm:h-8 px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-semibold text-[#141926] dark:text-[#F1F4F9]"
          >
            {activeDays.map((d, idx) => (
              <option key={d.id} value={idx}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Ders Saati Seç"
            value={effectivePeriodIdx}
            onChange={(e) => {
              setIsLiveMode(false);
              setManualPeriodIdx(Number(e.target.value));
            }}
            className="min-h-[38px] sm:min-h-0 sm:h-8 px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-semibold text-[#141926] dark:text-[#F1F4F9] tabular-nums"
          >
            {Array.from({ length: maxPeriods }).map((_, idx) => {
              const slot = bellSlots[idx];
              return (
                <option key={idx} value={idx}>
                  {idx + 1}. Ders {slot ? `(${slot.start})` : ''}
                </option>
              );
            })}
          </select>

          {!readOnly && onOpenDutyPage && (
            <button
              type="button"
              onClick={onOpenDutyPage}
              className="min-h-[38px] sm:min-h-0 sm:h-8 px-2.5 rounded-lg bg-[#EDF0FA] dark:bg-[#1E2845] hover:bg-[#DFE4F7] dark:hover:bg-[#27345A] text-[#26356B] dark:text-[#8EA4F4] text-xs font-semibold cursor-pointer touch-manipulation"
            >
              Nöbet Merkezi
            </button>
          )}
        </div>
      </div>

      {/* Quick Morning Absence Strip + Instant Feedback (hidden in readOnly kiosk mode) */}
      {!readOnly && (
        <div className="px-4 sm:px-5 py-2.5 border-b border-[#F0EFEA] dark:border-[#283246] bg-[#F7F6F2]/70 dark:bg-[#121722] flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-[#4B5263] dark:text-[#B4BED2] flex items-center gap-1.5">
              <UserMinus className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24]" />
              Hızlı Yoklama:
            </span>
            <select
              aria-label="Gelmeyen Öğretmen Seç"
              value={quickAbsentTeacher}
              onChange={(e) => setQuickAbsentTeacher(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-medium text-[#141926] dark:text-[#F1F4F9] max-w-[200px]"
            >
              <option value="">Öğretmen seçin...</option>
              {teachers.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              aria-label="Mazeret Durumu"
              value={quickAbsentReason}
              onChange={(e) => setQuickAbsentReason(e.target.value)}
              className="h-8 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#E6E3DC] dark:border-[#283246] text-xs font-medium text-[#141926] dark:text-[#F1F4F9]"
            >
              <option value="raporlu">Raporlu</option>
              <option value="izinli">İzinli</option>
              <option value="görevli">Görevli</option>
            </select>
            <button
              type="button"
              disabled={!quickAbsentTeacher}
              onClick={handleQuickMarkAbsent}
              className="h-8 px-3 rounded-lg bg-[#26356B] hover:bg-[#1B2652] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer touch-manipulation"
            >
              İşaretle
            </button>
            {snapshot.absentTeachersToday.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 ml-1">
                {snapshot.absentTeachersToday.map((a) => (
                  <span
                    key={a.teacherName}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF2F2] dark:bg-[#2D1619] border border-[#F5C6C6] dark:border-[#6B262E] text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]"
                  >
                    <span>{a.teacherName}</span>
                    <span className="opacity-75">({a.reason})</span>
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherAbsenceStatusInStorage(selectedDateKey, a.teacherName, 'aktif');
                        setSyncTick((t) => t + 1);
                      }}
                      className="ml-0.5 hover:underline cursor-pointer"
                      title="Aktif olarak geri al"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {statusFeedback && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15694B] dark:text-[#34D399]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{statusFeedback}</span>
            </div>
          )}
        </div>
      )}

      {/* Sub-Tabs & Instant Search */}
      <div className="px-4 sm:px-5 py-2.5 border-b border-[#ECE9E2] dark:border-[#283246] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 bg-[#F0EFEA] dark:bg-[#1D2433] p-1 rounded-xl w-full sm:w-auto overflow-x-auto no-scrollbar">
          {[
            { id: 'classes' as const, label: 'Şu An Derste', count: snapshot.activeClasses.length, icon: Users },
            { id: 'free' as const, label: readOnly ? 'Boşta Öğretmenler' : 'Boşta / Vekil Adayı', count: filteredFreeTeachers.length, icon: UserCheck },
            ...(!readOnly
              ? [{ id: 'fairness' as const, label: 'Aylık Vekalet Adaleti', count: snapshot.fairnessList.filter((f) => f.monthCount > 0).length, icon: Scale }]
              : []),
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`flex-1 sm:flex-initial min-h-[36px] sm:min-h-0 sm:h-8 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer touch-manipulation ${
                  active
                    ? 'bg-white dark:bg-[#161B26] text-[#141926] dark:text-[#F1F4F9] shadow-2xs'
                    : 'text-[#5A6275] dark:text-[#8290A8] hover:text-[#141926] dark:hover:text-[#F1F4F9]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[10.5px] opacity-80">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-[#717889] dark:text-[#8290A8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Sınıf, öğretmen veya ders ara..."
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1D2433] border border-[#E6E3DC] dark:border-[#283246] text-xs text-[#141926] dark:text-[#F1F4F9] placeholder:text-[#717889] dark:placeholder:text-[#8290A8]"
          />
        </div>
      </div>

      {/* Tab Body */}
      <div className={`p-4 sm:p-5 ${compact ? 'max-h-[340px]' : 'max-h-[420px]'} overflow-y-auto custom-scrollbar`}>
        {activeSubTab === 'classes' && (
          filteredClasses.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#717889] dark:text-[#8290A8]">
              Bu ders saatinde kayıtlı sınıf dersi bulunamadı. Yukarıdan farklı bir gün veya ders saati seçebilirsiniz.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredClasses.map((entry) => (
                <div
                  key={`${entry.className}_${entry.teacherName}`}
                  className={`p-3 rounded-xl border transition-colors ${
                    entry.isAbsent && !entry.coverTeacher
                      ? 'bg-[#FEF2F2] dark:bg-[#2D1619] border-[#F5C6C6] dark:border-[#6B262E]'
                      : entry.coverTeacher
                        ? 'bg-[#FEF7EC] dark:bg-[#2B2110] border-[#E7C697] dark:border-[#785322]'
                        : 'bg-[#FCFBF9] dark:bg-[#1B2231] border-[#E6E3DC] dark:border-[#283246]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectEntity?.('class', entry.className)}
                      className="text-left min-w-0 cursor-pointer group"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-extrabold text-[#141926] dark:text-[#F1F4F9] group-hover:text-[#26356B] dark:group-hover:text-[#8EA4F4]">
                          {entry.className}
                        </span>
                        {entry.room && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F0EFEA] dark:bg-[#232B3D] text-[#5A6275] dark:text-[#A9B4C9]">
                            {entry.room}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-[#26356B] dark:text-[#8EA4F4] truncate mt-0.5">
                        {entry.subject}
                      </div>
                    </button>

                    {entry.isAbsent ? (
                      entry.coverTeacher ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#B45309] text-white shrink-0">
                          <ShieldCheck className="w-3 h-3" />
                          Vekaletli
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#B91C1C] text-white shrink-0">
                          <AlertTriangle className="w-3 h-3" />
                          {entry.absenceReason || 'Yok'}
                        </span>
                      )
                    ) : (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EDF6F0] dark:bg-[#0F2922] text-[#15694B] dark:text-[#34D399] shrink-0">
                        Derste
                      </span>
                    )}
                  </div>

                  <div className="mt-2 pt-2 border-t border-[#ECE9E2]/80 dark:border-[#283246] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectEntity?.('teacher', entry.teacherName)}
                      className={`text-xs truncate cursor-pointer hover:underline ${
                        entry.isAbsent
                          ? 'line-through text-[#991B1B] dark:text-[#FCA5A5]'
                          : 'font-medium text-[#4B5263] dark:text-[#B4BED2]'
                      }`}
                    >
                      {entry.teacherName}
                    </button>

                    {entry.isAbsent && (
                      <div className="flex items-center gap-1 shrink-0">
                        {entry.coverTeacher ? (
                          <span className="text-[11px] font-bold text-[#92400E] dark:text-[#FCD34D] flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Vekil: {entry.coverTeacher}
                          </span>
                        ) : readOnly ? (
                          <span className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                            Vekil Bekliyor
                          </span>
                        ) : (
                          <select
                            aria-label={`${entry.className} için vekil seç`}
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleQuickAssignCover(entry.absentTeacherName || entry.teacherName, e.target.value);
                              }
                            }}
                            className="h-7 px-2 rounded-lg bg-white dark:bg-[#161B26] border border-[#D5D0C5] dark:border-[#37435C] text-[11px] font-semibold text-[#141926] dark:text-[#F1F4F9] max-w-[145px]"
                          >
                            <option value="">Hızlı Vekil Ata...</option>
                            {filteredFreeTeachers.slice(0, 12).map((ft) => (
                              <option key={ft.teacherName} value={ft.teacherName}>
                                {ft.teacherName} {ft.isOnDutyToday ? '(Nöbetçi)' : `(${ft.todayLessonCount}s)`}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {activeSubTab === 'free' && (
          filteredFreeTeachers.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#717889] dark:text-[#8290A8]">
              Bu ders saatinde boşta öğretmen görünmüyor.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredFreeTeachers.map((ft, idx) => (
                <div
                  key={ft.teacherName}
                  className={`p-3 rounded-xl border transition-colors ${
                    ft.isOnDutyToday
                      ? 'bg-[#EDF6F0]/75 dark:bg-[#0F2922]/70 border-[#CAE4D4] dark:border-[#1E4F40]'
                      : 'bg-[#FCFBF9] dark:bg-[#1B2231] border-[#E6E3DC] dark:border-[#283246]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectEntity?.('teacher', ft.teacherName)}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9] truncate hover:underline">
                        {ft.teacherName}
                      </div>
                      <div className="text-[11px] text-[#717889] dark:text-[#8290A8] mt-0.5 tabular-nums">
                        {readOnly
                          ? `Bugün ${ft.todayLessonCount} ders`
                          : `Bugün ${ft.todayLessonCount} ders · Bu ay ${ft.monthlyCoverCount} vekalet`}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {!readOnly && idx < 3 && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#EDF0FA] dark:bg-[#1E2845] text-[#26356B] dark:text-[#8EA4F4] text-[10px] font-bold">
                          <Zap className="w-2.5 h-2.5" />
                          Öneri
                        </span>
                      )}
                      {ft.isOnDutyToday && (
                        <span className="px-1.5 py-0.5 rounded bg-[#15694B] text-white text-[10px] font-bold">
                          Nöbetçi
                        </span>
                      )}
                    </div>
                  </div>

                  {ft.dutyLocation && (
                    <div className="mt-1.5 text-[10.5px] font-medium text-[#15694B] dark:text-[#6EE7B7] truncate">
                      Nöbet Yeri: {ft.dutyLocation}
                    </div>
                  )}

                  {!readOnly && absentLessonsNeedingCover.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-[#ECE9E2]/80 dark:border-[#283246] flex flex-wrap gap-1">
                      {absentLessonsNeedingCover.slice(0, 2).map((need) => (
                        <button
                          key={`${need.className}_${need.teacherName}`}
                          type="button"
                          onClick={() => handleQuickAssignCover(need.absentTeacherName || need.teacherName, ft.teacherName)}
                          className="px-2 py-1 rounded-lg bg-[#26356B] hover:bg-[#1B2652] text-white text-[10.5px] font-semibold cursor-pointer touch-manipulation"
                        >
                          {need.className} Dersine Ata
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        )}

        {!readOnly && activeSubTab === 'fairness' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#717889] dark:text-[#8290A8] pb-1">
              <span>Bu ayki toplam vekalet ders dağılımı (düşükten yükseğe adalet kontrolü)</span>
              <span className="font-mono tabular-nums font-semibold text-[#141926] dark:text-[#F1F4F9]">
                Toplam: {snapshot.fairnessList.reduce((acc, i) => acc + i.monthCount, 0)} saat
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {snapshot.fairnessList.slice(0, 16).map((item) => (
                <div
                  key={item.teacherName}
                  className="p-2.5 rounded-xl bg-[#FCFBF9] dark:bg-[#1B2231] border border-[#E6E3DC] dark:border-[#283246] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#141926] dark:text-[#F1F4F9] truncate">
                        {item.teacherName}
                      </span>
                      {item.isOnDutyToday && (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[#EDF6F0] dark:bg-[#0F2922] text-[#15694B] dark:text-[#34D399] font-bold shrink-0">
                          Bugün Nöbetçi
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-[#ECE9E2] dark:bg-[#283246] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#26356B] dark:bg-[#8EA4F4] transition-all"
                        style={{ width: `${Math.max(4, Math.round((item.monthCount / maxMonthCover) * 100))}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-sm font-extrabold font-mono text-[#141926] dark:text-[#F1F4F9]">
                      {item.monthCount}
                    </div>
                    <div className="text-[10px] text-[#717889] dark:text-[#8290A8]">
                      {item.todayCount > 0 ? `Bugün +${item.todayCount}` : 'saat/ay'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
