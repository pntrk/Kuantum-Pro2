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
    <div className="fixed inset-0 z-[255] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-2 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[96vw] xl:max-w-7xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-slate-200 text-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200/80 flex items-center justify-center text-indigo-700 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">MEB Ek Ders, Nöbet ve Vekalet Puantaj Merkezi</h2>
              <p className="text-xs text-slate-500">
                Haftalık ders programı + nöbet (+{payrollSettings.dutyWeeklyHours}s) + günlük vekaletler otomatik birleştirilir
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500 cursor-pointer"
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
              className="h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 font-mono tabular-nums outline-none focus:border-indigo-500 cursor-pointer"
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
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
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
              className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Resmi Yazdır
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary KPIs + Sub-tabs */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {[
              { id: 'matrix' as const, label: 'Aylık Puantaj Matrisi', icon: Calendar },
              { id: 'covers' as const, label: `Vekalet Tebliğ Arşivi (${coverArchive.length})`, icon: ClipboardList },
              { id: 'rules' as const, label: 'MEB Kuralları & İzin/Rapor', icon: Settings2 },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    activeTab === t.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
            <span className="text-slate-600">
              Ders: <strong className="text-slate-900">{report.totals.lesson}s</strong>
            </span>
            <span className="text-slate-600">
              Nöbet: <strong className="text-slate-900">{report.totals.duty}s</strong>
            </span>
            <span className="text-slate-600">
              Vekalet: <strong className="text-indigo-700">{report.totals.cover}s</strong>
            </span>
            <span className="text-slate-600">
              Hazırlık+Rehb.: <strong className="text-slate-900">{report.totals.prep + report.totals.guidance}s</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 font-black text-indigo-800">
              Toplam: {report.totals.grand} saat
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-4">
          {activeTab === 'matrix' && (
            <div className="border border-slate-200 rounded-xl overflow-auto max-h-[66vh]">
              <table className="w-full border-collapse text-[11px] tabular-nums">
                <thead className="sticky top-0 z-20 bg-slate-900 text-white">
                  <tr>
                    <th className="sticky left-0 z-30 bg-slate-900 py-2 px-3 text-left min-w-[170px] border-r border-slate-700">
                      Öğretmen
                    </th>
                    {report.days.map((d) => (
                      <th
                        key={d.day}
                        title={d.holidayName || `${d.dateKey} (${d.weekdayShort})`}
                        className={`py-1.5 px-1 text-center min-w-[30px] border-r border-slate-800 ${
                          d.isWeekend
                            ? 'bg-slate-800 text-slate-400'
                            : d.holidayName
                              ? 'bg-amber-800 text-amber-100'
                              : ''
                        }`}
                      >
                        <div className="font-bold leading-none">{d.day}</div>
                        <div className="text-[9px] opacity-75 mt-0.5">{d.weekdayShort[0]}</div>
                      </th>
                    ))}
                    <th className="py-2 px-2 text-right bg-slate-800">Ders</th>
                    <th className="py-2 px-2 text-right bg-slate-800">Nöb</th>
                    <th className="py-2 px-2 text-right bg-slate-800">Vek</th>
                    <th className="py-2 px-2 text-right bg-slate-800">Haz</th>
                    <th className="py-2 px-2 text-right bg-slate-800">Reh</th>
                    <th className="py-2 px-2.5 text-right bg-indigo-700">TOP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.rows.map((row) => (
                    <tr key={row.teacher} className="hover:bg-slate-50">
                      <td className="sticky left-0 z-10 bg-white py-1.5 px-3 font-semibold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                        <div>{row.teacher}</div>
                        <div className="text-[9px] text-slate-400">
                          Haftalık {row.weeklyScheduledHours}s • Maaş K.: {row.salaryBaseHours}s
                        </div>
                      </td>
                      {row.dailyCells.map((dc, di) => {
                        const dMeta = report.days[di];
                        const bg = dMeta.isWeekend
                          ? 'bg-slate-100/80 text-slate-400'
                          : dMeta.holidayName
                            ? 'bg-amber-50 text-amber-700'
                            : dc.tag
                              ? 'bg-rose-50 text-rose-700'
                              : dc.isManualOverride
                                ? 'bg-indigo-50 text-indigo-800'
                                : '';
                        return (
                          <td
                            key={dc.day}
                            className={`p-0.5 text-center border-r border-slate-100 ${bg}`}
                            title={
                              dMeta.holidayName
                                ? dMeta.holidayName
                                : `Ders: ${dc.lessonEkDers}s | Nöbet: ${dc.dutyHours}s | Vekalet: ${dc.coverHours}s (Düzenlemek için yazın)`
                            }
                          >
                            {dMeta.isWeekend ? (
                              <span className="text-[9px] text-slate-300">—</span>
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
                                className="w-7 text-center bg-transparent text-[11px] font-semibold focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 rounded py-0.5"
                              />
                            )}
                          </td>
                        );
                      })}
                      <td className="py-1.5 px-2 text-right text-slate-700">{row.totalLessonEkDers}</td>
                      <td className="py-1.5 px-2 text-right text-slate-700">{row.totalDutyEkDers}</td>
                      <td className="py-1.5 px-2 text-right font-semibold text-indigo-700">
                        {row.totalCoverEkDers}
                      </td>
                      <td className="py-1.5 px-2 text-right text-slate-700">{row.totalPrepEkDers}</td>
                      <td className="py-1.5 px-2 text-right text-slate-700">{row.totalGuidanceEkDers}</td>
                      <td className="py-1.5 px-2.5 text-right font-black text-indigo-900 bg-indigo-50/70">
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
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {TURKISH_MONTH_NAMES[month - 1]} {year} Vekalet ve Tebliğ Onay Arşivi
                  </h3>
                  <p className="text-xs text-slate-500">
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
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Tebliğ Arşivini Yazdır / PDF
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Tarih</th>
                      <th className="py-2.5 px-3">Ders Saati</th>
                      <th className="py-2.5 px-3">Devamsız Öğretmen</th>
                      <th className="py-2.5 px-3">Vekalet Alan Öğretmen</th>
                      <th className="py-2.5 px-3">Sınıf & Ders</th>
                      <th className="py-2.5 px-3">Tebliğ Durumu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {coverArchive.map((item) => (
                      <tr key={item.slotKey} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-semibold text-slate-700">{item.date}</td>
                        <td className="py-2 px-3">{item.period}. Ders</td>
                        <td className="py-2 px-3 text-slate-600">{item.absentTeacher}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{item.coverTeacher}</td>
                        <td className="py-2 px-3 text-slate-700">
                          {item.className} — {item.subject}
                        </td>
                        <td className="py-2 px-3">
                          {item.acknowledgedAt ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Tebliğ Aldı (
                              {new Date(item.acknowledgedAt).toLocaleTimeString('tr-TR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                              )
                            </span>
                          ) : (
                            <span className="text-amber-700 font-semibold">Onay Bekliyor</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {coverArchive.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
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
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* MEB Parameters */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <h3 className="text-sm font-bold text-slate-900">MEB Ek Ders Hesaplama Kuralları</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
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
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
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
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 pt-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payrollSettings.includePrepPlanning}
                      onChange={(e) =>
                        onUpdatePayrollSettings({
                          ...payrollSettings,
                          includePrepPlanning: e.target.checked,
                        })
                      }
                      className="rounded accent-indigo-600"
                    />
                    Hazırlık ve Planlama (Fiili girilen her 10 ders saatine +1 saat)
                  </label>
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payrollSettings.includeGuidanceBonus}
                      onChange={(e) =>
                        onUpdatePayrollSettings({
                          ...payrollSettings,
                          includeGuidanceBonus: e.target.checked,
                        })
                      }
                      className="rounded accent-indigo-600"
                    />
                    Sınıf Rehber Öğretmenliği (+2 saat / hafta)
                  </label>
                </div>
              </div>

              {/* Leave & Deduction Manager */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-4">
                <h3 className="text-sm font-bold text-slate-900">Rapor / İzin / Görevli Kesinti Kaydı</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={leaveTeacher || teachers[0] || ''}
                    onChange={(e) => setLeaveTeacher(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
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
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white tabular-nums"
                  />
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as 'rapor' | 'izin' | 'gorevli')}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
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
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddLeave}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ekle
                  </button>
                </div>

                <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto border border-slate-100 rounded-xl">
                  {(payrollSettings.customDeductions || []).map((lv) => (
                    <div
                      key={lv.id}
                      className="px-3 py-2 flex items-center justify-between text-xs bg-slate-50/50"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{lv.teacher}</span>
                        <span className="text-slate-500 ml-2 tabular-nums">{lv.date}</span>
                        <span className="ml-2 font-bold text-rose-700 uppercase">{lv.type}</span>
                        {lv.note && <span className="text-slate-500 ml-2">({lv.note})</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveLeave(lv.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {(payrollSettings.customDeductions || []).length === 0 && (
                    <div className="py-5 text-center text-xs text-slate-400">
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
