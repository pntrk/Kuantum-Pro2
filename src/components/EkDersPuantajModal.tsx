import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import {
  CoverAcknowledgement,
  PayrollSettings,
  TeacherLeaveRecord,
} from '../types/saas';
import {
  calculateMonthlyEkDers,
  exportKbsEkDersExcel,
  extractMonthlyCoverArchive,
  printMonthlyCoverArchiveReport,
  printOfficialPuantajReport,
  TURKISH_MONTH_NAMES,
} from '../utils/ekDersUtils';
import { SchedulesMap, SchoolSettings } from '../types/workerMessages';

interface EkDersPuantajModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolName: string;
  principalName: string;
  vicePrincipalName?: string;
  teachers: string[];
  schedules: SchedulesMap;
  schoolSettings: SchoolSettings;
  classTeachers: Record<string, string>;
  payrollSettings: PayrollSettings;
  onUpdatePayrollSettings: (next: PayrollSettings) => void;
  coverAcknowledgements: Record<string, CoverAcknowledgement>;
  showToast: (msg: string, type?: string) => void;
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const EkDersPuantajModal: React.FC<EkDersPuantajModalProps> = ({
  isOpen,
  onClose,
  schoolName,
  principalName,
  vicePrincipalName,
  teachers,
  schedules,
  schoolSettings,
  classTeachers,
  payrollSettings,
  onUpdatePayrollSettings,
  coverAcknowledgements,
  showToast,
}) => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [activeTab, setActiveTab] = useState<'matrix' | 'covers' | 'rules'>('matrix');

  // New leave record state
  const [leaveTeacher, setLeaveTeacher] = useState(teachers[0] || '');
  const [leaveDate, setLeaveDate] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  );
  const [leaveType, setLeaveType] = useState<'rapor' | 'izin' | 'gorevli'>('rapor');
  const [leaveNote, setLeaveNote] = useState('');

  // Pull live duty & cover data from storage
  const dutyAssignments = useMemo(
    () => readLocalJson<Record<string, string[]>>('ataturk_duty_assignments', {}),
    [isOpen]
  );
  const coverAssignments = useMemo(
    () => readLocalJson<Record<string, string>>('ataturk_cover_assignments', {}),
    [isOpen]
  );
  const teacherStatuses = useMemo(
    () => readLocalJson<Record<string, Record<string, string>>>('ataturk_teacher_statuses', {}),
    [isOpen]
  );
  const customHolidays = useMemo(
    () => readLocalJson<{ date: string; name: string }[]>('ataturk_duty_user_holidays', []),
    [isOpen]
  );

  const report = useMemo(
    () =>
      calculateMonthlyEkDers({
        year,
        month,
        teachers,
        schedules,
        schoolSettings,
        classTeachers,
        dutyAssignments,
        coverAssignments,
        teacherStatuses,
        customHolidays,
        settings: payrollSettings,
      }),
    [
      year,
      month,
      teachers,
      schedules,
      schoolSettings,
      classTeachers,
      dutyAssignments,
      coverAssignments,
      teacherStatuses,
      customHolidays,
      payrollSettings,
    ]
  );

  const coverArchive = useMemo(
    () =>
      extractMonthlyCoverArchive({
        year,
        month,
        coverAssignments,
        schedules,
        acknowledgements: coverAcknowledgements,
      }),
    [year, month, coverAssignments, schedules, coverAcknowledgements]
  );

  if (!isOpen) return null;

  const yearMonth = `${year}-${String(month).padStart(2, '0')}`;

  const handleCellOverride = (teacher: string, day: number, rawVal: string) => {
    const key = `${yearMonth}_${teacher}_${day}`;
    const nextOverrides = { ...(payrollSettings.manualCellOverrides || {}) };
    if (rawVal.trim() === '') {
      delete nextOverrides[key];
    } else {
      const num = Math.max(0, Math.min(12, Number(rawVal)));
      if (Number.isFinite(num)) {
        nextOverrides[key] = num;
      }
    }
    onUpdatePayrollSettings({
      ...payrollSettings,
      manualCellOverrides: nextOverrides,
    });
  };

  const handleAddLeave = () => {
    const targetTeacher = leaveTeacher || teachers[0];
    if (!targetTeacher || !leaveDate) return;
    const rec: TeacherLeaveRecord = {
      id: `lv_${Date.now().toString(36)}`,
      teacher: targetTeacher,
      date: leaveDate,
      type: leaveType,
      note: leaveNote.trim(),
    };
    onUpdatePayrollSettings({
      ...payrollSettings,
      customDeductions: [rec, ...(payrollSettings.customDeductions || [])],
    });
    setLeaveNote('');
    showToast(`${targetTeacher} için ${leaveDate} tarihli kesinti kaydı eklendi.`, 'success');
  };

  const handleRemoveLeave = (id: string) => {
    onUpdatePayrollSettings({
      ...payrollSettings,
      customDeductions: (payrollSettings.customDeductions || []).filter((l) => l.id !== id),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[255] flex items-end sm:items-center justify-center bg-[#141926]/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="mobile-sheet-enter bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#E6E3DC] w-full max-w-full sm:max-w-[96vw] xl:max-w-7xl h-[96dvh] sm:h-auto sm:max-h-[94dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="w-full flex justify-center pt-2.5 pb-1 sm:hidden shrink-0 touch-none bg-white" onClick={onClose}>
          <div className="w-10 h-1 bg-[#D5D0C5] rounded-full" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-5 py-3 sm:py-3.5 bg-white border-b border-[#E6E3DC] text-[#141926] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#EDF0FA] border border-[#C7D0EE] flex items-center justify-center text-[#26356B] shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-[#141926] truncate">MEB Ek Ders & Puantaj Merkezi</h2>
                <p className="text-xs text-[#717889] hidden sm:block truncate">
                  Haftalık ders programı + nöbet (+{payrollSettings.dutyWeeklyHours}s) + günlük vekaletler otomatik birleştirilir
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl text-[#717889] hover:text-[#141926] hover:bg-[#F0EFEA] flex items-center justify-center cursor-pointer transition-colors shrink-0"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-10 sm:h-9 px-2.5 sm:px-3 rounded-xl sm:rounded-lg bg-[#F7F6F2] border border-[#E6E3DC] text-xs font-semibold text-[#141926] outline-none focus:border-[#26356B] cursor-pointer shrink-0"
            >
              {TURKISH_MONTH_NAMES.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  {mName}
                </option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-10 sm:h-9 px-2.5 sm:px-3 rounded-xl sm:rounded-lg bg-[#F7F6F2] border border-[#E6E3DC] text-xs font-semibold text-[#141926] font-mono tabular-nums outline-none focus:border-[#26356B] cursor-pointer shrink-0"
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={async () => {
                await exportKbsEkDersExcel({
                  schoolName,
                  principalName,
                  year,
                  month,
                  days: report.days,
                  rows: report.rows,
                  totals: report.totals,
                });
                showToast('KBS uyumlu aylık Ek Ders Excel cetveli indirildi.', 'success');
              }}
              className="btn-tactile h-10 sm:h-9 px-3 sm:px-3.5 rounded-xl sm:rounded-lg bg-[#EDF6F0] hover:bg-[#DFEFE5] border border-[#CFE7D8] text-[#15694B] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              KBS Excel
            </button>

            <button
              type="button"
              onClick={() =>
                printOfficialPuantajReport({
                  schoolName,
                  principalName,
                  vicePrincipalName,
                  year,
                  month,
                  days: report.days,
                  rows: report.rows,
                  totals: report.totals,
                })
              }
              className="btn-tactile h-10 sm:h-9 px-3 sm:px-3.5 rounded-xl sm:rounded-lg bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              Yazdır
            </button>

            <button
              type="button"
              onClick={onClose}
              className="hidden lg:flex w-9 h-9 rounded-lg text-[#717889] hover:text-[#141926] hover:bg-[#F0EFEA] items-center justify-center cursor-pointer transition-colors shrink-0"
              aria-label="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary KPIs + Sub-tabs */}
        <div className="px-4 sm:px-5 py-2 sm:py-2.5 bg-[#F7F6F2] border-b border-[#E6E3DC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shrink-0">
          <div className="flex items-center p-0.5 rounded-xl bg-[#F0EFEA] border border-[#E6E3DC] gap-0.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'matrix' as const, label: 'Puantaj Matrisi', icon: Calendar },
              { id: 'covers' as const, label: `Vekaletler (${coverArchive.length})`, icon: ClipboardList },
              { id: 'rules' as const, label: 'Kurallar & İzin', icon: Settings2 },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`min-h-[38px] sm:min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === t.id
                      ? 'bg-[#26356B] text-white shadow-xs'
                      : 'text-[#4B5263] hover:text-[#141926]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar text-xs tabular-nums text-[#4B5263] whitespace-nowrap">
            <span>
              Ders <strong className="text-[#141926]">{report.totals.lesson}s</strong>
            </span>
            <span className="text-[#D5D0C5]">·</span>
            <span>
              Nöbet <strong className="text-[#141926]">{report.totals.duty}s</strong>
            </span>
            <span className="text-[#D5D0C5]">·</span>
            <span>
              Vekalet <strong className="text-[#26356B]">{report.totals.cover}s</strong>
            </span>
            <span className="text-[#D5D0C5]">·</span>
            <span>
              Haz.+Rehb. <strong className="text-[#141926]">{report.totals.prep + report.totals.guidance}s</strong>
            </span>
            <span className="text-[#D5D0C5]">·</span>
            <span className="font-bold text-[#26356B]">
              Toplam {report.totals.grand} saat
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-4 bg-[#F7F6F2]/50">
          {activeTab === 'matrix' && (
            <div className="border border-[#E6E3DC] rounded-xl overflow-auto max-h-[66vh] bg-white">
              <table className="w-full border-collapse text-[11px] tabular-nums">
                <thead className="sticky top-0 z-20 bg-[#F0EFEA] text-[#141926] border-b border-[#D5D0C5]">
                  <tr>
                    <th className="sticky left-0 z-30 bg-[#F0EFEA] py-2.5 px-3 text-left min-w-[175px] border-r border-[#D5D0C5] font-bold">
                      Öğretmen
                    </th>
                    {report.days.map((d) => (
                      <th
                        key={d.day}
                        title={d.holidayName || `${d.dateKey} (${d.weekdayShort})`}
                        className={`py-1.5 px-1 text-center min-w-[30px] border-r border-[#E6E3DC] ${
                          d.isWeekend
                            ? 'bg-[#E6E3DC]/70 text-[#717889]'
                            : d.holidayName
                              ? 'bg-[#FEF7EC] text-[#B45309]'
                              : 'text-[#141926]'
                        }`}
                      >
                        <div className="font-bold leading-none">{d.day}</div>
                        <div className="text-[9px] text-[#717889] mt-0.5">{d.weekdayShort[0]}</div>
                      </th>
                    ))}
                    <th className="py-2 px-2 text-right bg-[#EAE7DF] text-[#4B5263] font-bold">Ders</th>
                    <th className="py-2 px-2 text-right bg-[#EAE7DF] text-[#4B5263] font-bold">Nöb</th>
                    <th className="py-2 px-2 text-right bg-[#EAE7DF] text-[#4B5263] font-bold">Vek</th>
                    <th className="py-2 px-2 text-right bg-[#EAE7DF] text-[#4B5263] font-bold">Haz</th>
                    <th className="py-2 px-2 text-right bg-[#EAE7DF] text-[#4B5263] font-bold">Reh</th>
                    <th className="py-2 px-2.5 text-right bg-[#26356B] text-white font-bold">TOP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {report.rows.map((row) => (
                    <tr key={row.teacher} className="hover:bg-[#F7F6F2]/70 transition-colors">
                      <td className="sticky left-0 z-10 bg-white py-1.5 px-3 font-semibold text-[#141926] border-r border-[#E6E3DC] whitespace-nowrap">
                        <div>{row.teacher}</div>
                        <div className="text-[9px] text-[#717889]">
                          Haftalık {row.weeklyScheduledHours}s · Maaş K. {row.salaryBaseHours}s
                        </div>
                      </td>
                      {row.dailyCells.map((dc, di) => {
                        const dMeta = report.days[di];
                        const bg = dMeta.isWeekend
                          ? 'bg-[#F0EFEA]/70 text-[#9CA3AF]'
                          : dMeta.holidayName
                            ? 'bg-[#FEF7EC] text-[#B45309]'
                            : dc.tag
                              ? 'bg-[#FEF2F2] text-[#B91C1C]'
                              : dc.isManualOverride
                                ? 'bg-[#EDF0FA] text-[#26356B]'
                                : '';
                        return (
                          <td
                            key={dc.day}
                            className={`p-0.5 text-center border-r border-[#EFECE6] ${bg}`}
                            title={
                              dMeta.holidayName
                                ? dMeta.holidayName
                                : `Ders: ${dc.lessonEkDers}s | Nöbet: ${dc.dutyHours}s | Vekalet: ${dc.coverHours}s (Düzenlemek için yazın)`
                            }
                          >
                            {dMeta.isWeekend ? (
                              <span className="text-[9px] text-[#C8C3B8]">—</span>
                            ) : dMeta.holidayName ? (
                              <span className="text-[9px] font-bold">T</span>
                            ) : (
                              <input
                                type="text"
                                defaultValue={
                                  dc.ekDersHours > 0
                                    ? String(dc.ekDersHours)
                                    : dc.tag || ''
                                }
                                key={`${yearMonth}_${row.teacher}_${dc.day}_${dc.ekDersHours}_${dc.tag || ''}`}
                                onBlur={(e) => {
                                  const v = e.target.value.trim();
                                  const expected =
                                    dc.ekDersHours > 0 ? String(dc.ekDersHours) : dc.tag || '';
                                  if (v !== expected) {
                                    handleCellOverride(row.teacher, dc.day, v);
                                  }
                                }}
                                className="w-7 text-center bg-transparent text-[11px] font-semibold focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#26356B] rounded py-0.5"
                              />
                            )}
                          </td>
                        );
                      })}
                      <td className="py-1.5 px-2 text-right text-[#4B5263]">{row.totalLessonEkDers}</td>
                      <td className="py-1.5 px-2 text-right text-[#4B5263]">{row.totalDutyEkDers}</td>
                      <td className="py-1.5 px-2 text-right font-semibold text-[#26356B]">
                        {row.totalCoverEkDers}
                      </td>
                      <td className="py-1.5 px-2 text-right text-[#4B5263]">{row.totalPrepEkDers}</td>
                      <td className="py-1.5 px-2 text-right text-[#4B5263]">{row.totalGuidanceEkDers}</td>
                      <td className="py-1.5 px-2.5 text-right font-extrabold text-[#26356B] bg-[#EDF0FA]/70">
                        {row.grandTotalEkDers}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'covers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#141926]">
                    {TURKISH_MONTH_NAMES[month - 1]} {year} Vekalet ve Tebliğ Onay Arşivi
                  </h3>
                  <p className="text-xs text-[#717889]">
                    Nöbet Asistanı’ndan atanan tüm vekalet dersleri ve öğretmen mobil portalındaki dijital &ldquo;Tebliğ Aldım&rdquo; onay saatleri burada arşivlenir.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    printMonthlyCoverArchiveReport({
                      schoolName,
                      principalName,
                      year,
                      month,
                      items: coverArchive,
                    })
                  }
                  className="btn-tactile px-4 py-2 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Tebliğ Arşivini Yazdır / PDF
                </button>
              </div>

              <div className="border border-[#E6E3DC] rounded-xl overflow-hidden bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#F0EFEA] border-b border-[#E6E3DC] text-[11px] text-[#4B5263] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Tarih</th>
                      <th className="py-2.5 px-3">Ders Saati</th>
                      <th className="py-2.5 px-3">Devamsız Öğretmen</th>
                      <th className="py-2.5 px-3">Vekalet Alan Öğretmen</th>
                      <th className="py-2.5 px-3">Sınıf & Ders</th>
                      <th className="py-2.5 px-3">Tebliğ Durumu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6] tabular-nums">
                    {coverArchive.map((item) => (
                      <tr key={item.slotKey} className="hover:bg-[#F7F6F2]/70">
                        <td className="py-2 px-3 font-semibold text-[#4B5263]">{item.date}</td>
                        <td className="py-2 px-3">{item.period}. Ders</td>
                        <td className="py-2 px-3 text-[#4B5263]">{item.absentTeacher}</td>
                        <td className="py-2 px-3 font-bold text-[#141926]">{item.coverTeacher}</td>
                        <td className="py-2 px-3 text-[#4B5263]">
                          {item.className} — {item.subject}
                        </td>
                        <td className="py-2 px-3">
                          {item.acknowledgedAt ? (
                            <span className="inline-flex items-center gap-1 text-[#15694B] font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Tebliğ Aldı (
                              {new Date(item.acknowledgedAt).toLocaleTimeString('tr-TR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                              )
                            </span>
                          ) : (
                            <span className="text-[#B45309] font-semibold">Onay Bekliyor</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {coverArchive.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-[#717889]">
                          Seçili ay için kayıtlı vekalet görevlendirmesi bulunamadı.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'rules' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* MEB Parameters */}
              <div className="p-5 rounded-2xl bg-white border border-[#E6E3DC] space-y-4">
                <h3 className="text-sm font-bold text-[#141926]">MEB Ek Ders Hesaplama Kuralları</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#4B5263] mb-1">
                      Branş Maaş Karşılığı (Saat)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={payrollSettings.defaultBranchSalaryHours}
                      onChange={(e) =>
                        onUpdatePayrollSettings({
                          ...payrollSettings,
                          defaultBranchSalaryHours: Number(e.target.value) || 15,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#E6E3DC] bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] outline-none text-sm tabular-nums transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4B5263] mb-1">
                      Nöbet Ek Dersi (Haftalık)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={6}
                      value={payrollSettings.dutyWeeklyHours}
                      onChange={(e) =>
                        onUpdatePayrollSettings({
                          ...payrollSettings,
                          dutyWeeklyHours: Number(e.target.value) || 3,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#E6E3DC] bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] outline-none text-sm tabular-nums transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 pt-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#141926] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payrollSettings.includePrepPlanning}
                      onChange={(e) =>
                        onUpdatePayrollSettings({
                          ...payrollSettings,
                          includePrepPlanning: e.target.checked,
                        })
                      }
                      className="rounded accent-[#26356B]"
                    />
                    Hazırlık ve Planlama (Fiili girilen her 10 ders saatine +1 saat)
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#141926] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payrollSettings.includeGuidanceBonus}
                      onChange={(e) =>
                        onUpdatePayrollSettings({
                          ...payrollSettings,
                          includeGuidanceBonus: e.target.checked,
                        })
                      }
                      className="rounded accent-[#26356B]"
                    />
                    Sınıf Rehber Öğretmenliği (+2 saat / hafta)
                  </label>
                </div>
              </div>

              {/* Leave & Deduction Manager */}
              <div className="p-5 rounded-2xl bg-white border border-[#E6E3DC] space-y-4">
                <h3 className="text-sm font-bold text-[#141926]">Rapor / İzin / Görevli Kesinti Kaydı</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={leaveTeacher || teachers[0] || ''}
                    onChange={(e) => setLeaveTeacher(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E6E3DC] text-xs bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] outline-none"
                  >
                    {teachers.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={leaveDate}
                    onChange={(e) => setLeaveDate(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E6E3DC] text-xs bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] outline-none tabular-nums"
                  />
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as 'rapor' | 'izin' | 'gorevli')}
                    className="px-3 py-2 rounded-xl border border-[#E6E3DC] text-xs bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] outline-none"
                  >
                    <option value="rapor">Rapor (R)</option>
                    <option value="izin">İzinli (İ)</option>
                    <option value="gorevli">Görevli (G)</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={leaveNote}
                    onChange={(e) => setLeaveNote(e.target.value)}
                    placeholder="Kısa açıklama (Örn: Sağlık raporu)"
                    className="flex-1 px-3 py-2 rounded-xl border border-[#E6E3DC] bg-[#F7F6F2] focus:bg-white focus:border-[#26356B] outline-none text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddLeave}
                    className="btn-tactile px-4 py-2 rounded-xl bg-[#26356B] hover:bg-[#1B2652] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ekle
                  </button>
                </div>

                <div className="divide-y divide-[#EFECE6] max-h-48 overflow-y-auto border border-[#E6E3DC] rounded-xl">
                  {(payrollSettings.customDeductions || []).map((lv) => (
                    <div
                      key={lv.id}
                      className="px-3 py-2 flex items-center justify-between text-xs bg-[#F7F6F2]/50"
                    >
                      <div>
                        <span className="font-bold text-[#141926]">{lv.teacher}</span>
                        <span className="text-[#717889] ml-2 tabular-nums">{lv.date}</span>
                        <span className="ml-2 font-bold text-[#B91C1C] uppercase">{lv.type}</span>
                        {lv.note && <span className="text-[#717889] ml-2">({lv.note})</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveLeave(lv.id)}
                        className="p-1 text-[#717889] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {(payrollSettings.customDeductions || []).length === 0 && (
                    <div className="py-5 text-center text-xs text-[#717889]">
                      Henüz manuel rapor/izin kaydı eklenmedi.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
