import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  Megaphone,
  UserCheck,
} from 'lucide-react';
import {
  CoverAcknowledgement,
  SchoolAnnouncement,
} from '../types/saas';
import { SchedulesMap, SchoolSettings } from '../types/workerMessages';

interface TeacherMobilePortalProps {
  schoolName: string;
  teachers: string[];
  selectedTeacher: string;
  onSelectTeacher: (teacher: string) => void;
  schedules: SchedulesMap;
  schoolSettings: SchoolSettings;
  coverAcknowledgements: Record<string, CoverAcknowledgement>;
  onAcknowledgeCover: (payload: Omit<CoverAcknowledgement, 'acknowledgedAt'>) => void;
  announcements: SchoolAnnouncement[];
  onMarkAnnouncementRead: (announcementId: string, teacherName: string) => void;
  onExitTeacherPortal?: () => void;
}

const WEEKDAY_NAMES = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

function parseCell(raw: string): any | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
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

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export const TeacherMobilePortal: React.FC<TeacherMobilePortalProps> = ({
  schoolName,
  teachers,
  selectedTeacher,
  onSelectTeacher,
  schedules,
  schoolSettings,
  coverAcknowledgements,
  onAcknowledgeCover,
  announcements,
  onMarkAnnouncementRead,
  onExitTeacherPortal,
}) => {
  const [tab, setTab] = useState<'today' | 'covers' | 'schedule' | 'announcements'>('today');

  const activeTeacher = selectedTeacher && teachers.includes(selectedTeacher)
    ? selectedTeacher
    : teachers[0] || '';

  const now = new Date();
  const todayDateKey = getTodayDateKey();
  const jsDay = now.getDay();
  const todayIdx = jsDay === 0 ? 6 : jsDay - 1; // 0=Pzt..6=Paz
  const effectiveDayIdx = todayIdx <= 4 ? todayIdx : 0; // Show Monday preview on weekends if needed
  const isWeekend = todayIdx >= 5;

  const dutyAssignments = useMemo(
    () => readLocalJson<Record<string, string[]>>('ataturk_duty_assignments', {}),
    [activeTeacher, tab]
  );

  const coverAssignments = useMemo(
    () => readLocalJson<Record<string, string>>('ataturk_cover_assignments', {}),
    [activeTeacher, tab, coverAcknowledgements]
  );

  // Today's lessons for selected teacher
  const todayLessons = useMemo(() => {
    const grid = schedules?.[activeTeacher];
    const row = grid?.[effectiveDayIdx] || [];
    const maxP = schoolSettings?.weekDays?.[effectiveDayIdx]?.periods || 7;
    const out: {
      period: number;
      timeStart: string;
      timeEnd: string;
      subject: string;
      classes: string;
      rooms: string;
    }[] = [];

    for (let p = 0; p < maxP; p++) {
      const val = row[p];
      if (!val) continue;
      const parsed = parseCell(val);
      if (!parsed) continue;
      const lt = schoolSettings?.lessonTimes?.[p];
      out.push({
        period: p + 1,
        timeStart: lt?.start || `${p + 1}. Ders`,
        timeEnd: lt?.end || '',
        subject: parsed.subject || 'Ders',
        classes: (parsed.classes || []).join(', ') || '—',
        rooms: (parsed.rooms || []).join(', '),
      });
    }
    return out;
  }, [schedules, activeTeacher, effectiveDayIdx, schoolSettings]);

  // Teacher's duty posts across the week
  const teacherDutyDays = useMemo(() => {
    const list: { dayName: string; dayIdx: number; location: string }[] = [];
    Object.entries(dutyAssignments || {}).forEach(([k, assigned]) => {
      if (!Array.isArray(assigned) || !assigned.includes(activeTeacher)) return;
      const dIdx = WEEKDAY_NAMES.findIndex((dn) => k.startsWith(`${dn}_`));
      if (dIdx >= 0) {
        const loc = k.slice(WEEKDAY_NAMES[dIdx].length + 1);
        list.push({ dayName: WEEKDAY_NAMES[dIdx], dayIdx: dIdx, location: loc });
      }
    });
    return list;
  }, [dutyAssignments, activeTeacher]);

  const todayDuty = teacherDutyDays.find((d) => d.dayIdx === effectiveDayIdx);

  // Cover duties assigned TO this teacher
  const myCovers = useMemo(() => {
    const items: {
      slotKey: string;
      date: string;
      period: number;
      absentTeacher: string;
      subject: string;
      className: string;
      acknowledgedAt?: string;
    }[] = [];

    Object.entries(coverAssignments || {}).forEach(([slotKey, coverT]) => {
      if (typeof coverT !== 'string' || coverT.trim() !== activeTeacher) return;
      const parts = slotKey.split('_');
      if (parts.length < 3) return;
      const date = parts[0];
      const period = Number(parts[parts.length - 1]);
      const absentTeacher = parts.slice(1, parts.length - 1).join('_');

      const dt = new Date(`${date}T12:00:00`);
      const dIdx = dt.getDay() === 0 ? 6 : dt.getDay() - 1;
      const parsed = parseCell(schedules?.[absentTeacher]?.[dIdx]?.[period - 1]);

      items.push({
        slotKey,
        date,
        period,
        absentTeacher,
        subject: parsed?.subject || 'Ders Vekaleti',
        className: parsed?.classes?.join(', ') || '—',
        acknowledgedAt: coverAcknowledgements?.[slotKey]?.acknowledgedAt,
      });
    });

    items.sort((a, b) => {
      // Pending acknowledgements first, then newest date
      if (Boolean(a.acknowledgedAt) !== Boolean(b.acknowledgedAt)) {
        return a.acknowledgedAt ? 1 : -1;
      }
      return b.date.localeCompare(a.date) || a.period - b.period;
    });
    return items;
  }, [coverAssignments, activeTeacher, schedules, coverAcknowledgements]);

  const pendingCoverCount = myCovers.filter((c) => !c.acknowledgedAt).length;

  // Filtered announcements relevant to this teacher
  const relevantAnnouncements = useMemo(() => {
    return announcements.filter((a) => {
      if (a.audience === 'all') return true;
      if (a.audience === 'duty') return teacherDutyDays.length > 0;
      return true;
    });
  }, [announcements, teacherDutyDays]);

  const unreadAnnouncementCount = relevantAnnouncements.filter(
    (a) => !a.readBy.includes(activeTeacher)
  ).length;

  // Weekly hours total
  const weeklyHours = useMemo(() => {
    const grid = schedules?.[activeTeacher];
    if (!Array.isArray(grid)) return 0;
    let total = 0;
    (schoolSettings?.weekDays || []).forEach((wd, dIdx) => {
      if (!wd.active) return;
      for (let p = 0; p < (wd.periods || 0); p++) {
        if (grid[dIdx]?.[p]) total++;
      }
    });
    return total;
  }, [schedules, activeTeacher, schoolSettings]);

  return (
    <div className="h-full w-full bg-slate-50 flex flex-col overflow-hidden">
      {/* Compact Sticky Top Bar (<= 56px) */}
      <header className="h-14 px-3 sm:px-5 bg-slate-950 text-white flex items-center justify-between gap-2 shrink-0 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          {onExitTeacherPortal && (
            <button
              type="button"
              onClick={onExitTeacherPortal}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              title="Yönetici Paneline Dön"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">İdareye Dön</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">{schoolName || 'Öğretmen Portalı'}</div>
            <div className="text-[10px] text-slate-400 truncate">Öğretmen Mobil Merkezi</div>
          </div>
        </div>

        <select
          value={activeTeacher}
          onChange={(e) => onSelectTeacher(e.target.value)}
          aria-label="Öğretmen Seçin"
          className="min-h-[40px] max-w-[190px] sm:max-w-[240px] px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white truncate"
        >
          {teachers.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </header>

      {/* Main Scrollable Feed */}
      <main className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 pb-24 max-w-2xl w-full mx-auto space-y-4">
        {/* Urgent Pending Cover Alert Banner (visible on Today tab) */}
        {tab === 'today' && pendingCoverCount > 0 && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-amber-900">
                Onay Bekleyen {pendingCoverCount} Vekalet Göreviniz Var
              </div>
              <div className="text-[11px] text-amber-800 mt-0.5">
                Tebliğ onayı vererek okul idaresini anında bilgilendirin.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab('covers')}
              className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Görüntüle
            </button>
          </div>
        )}

        {tab === 'today' && (
          <div className="space-y-4">
            {/* Day Header + Duty Card */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  {isWeekend
                    ? `Hafta Sonu (Pazartesi Önizlemesi)`
                    : `${WEEKDAY_NAMES[effectiveDayIdx]} • ${todayDateKey}`}
                </div>
                <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
                  {todayLessons.length} Ders Saati
                </div>
              </div>
              {todayDuty ? (
                <div className="px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-right">
                  <div className="text-[10px] font-bold text-indigo-700 uppercase">Bugün Nöbetiniz</div>
                  <div className="text-xs font-extrabold text-indigo-950 flex items-center gap-1 justify-end mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                    {todayDuty.location}
                  </div>
                </div>
              ) : (
                <div className="text-right text-xs text-slate-500">
                  Bugün nöbet yok
                </div>
              )}
            </div>

            {/* Today's Timeline */}
            <div className="space-y-2.5">
              {todayLessons.map((item) => (
                <div
                  key={item.period}
                  className="p-3.5 rounded-2xl bg-white border border-slate-200 flex items-center gap-3.5"
                >
                  <div className="w-14 py-2 rounded-xl bg-slate-100 text-center shrink-0 tabular-nums">
                    <div className="text-sm font-black text-slate-900">{item.period}.</div>
                    <div className="text-[10px] font-semibold text-slate-500">{item.timeStart}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 truncate">{item.subject}</div>
                    <div className="text-xs text-slate-600 mt-0.5 flex items-center gap-2">
                      <span className="font-bold text-indigo-700">{item.classes}</span>
                      {item.rooms && <span className="text-slate-400">• {item.rooms}</span>}
                    </div>
                  </div>
                  {item.timeEnd && (
                    <div className="text-[11px] text-slate-400 font-medium tabular-nums shrink-0 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {item.timeEnd}
                    </div>
                  )}
                </div>
              ))}
              {todayLessons.length === 0 && (
                <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500">
                  {WEEKDAY_NAMES[effectiveDayIdx]} günü için tanımlı dersiniz bulunmuyor.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'covers' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900">Vekalet Görevlerim ve Tebliğ</h2>
              <span className="text-xs text-slate-500 tabular-nums">{myCovers.length} kayıt</span>
            </div>

            {myCovers.map((cov) => {
              const isAck = Boolean(cov.acknowledgedAt);
              return (
                <div
                  key={cov.slotKey}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isAck
                      ? 'bg-white border-emerald-200'
                      : 'bg-amber-50/60 border-amber-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-500 tabular-nums">
                        {cov.date} • {cov.period}. Ders Saati
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                        {cov.className} — {cov.subject}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        Devamsız Öğretmen: <strong>{cov.absentTeacher}</strong>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2 py-1 rounded-lg shrink-0 ${
                        isAck
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-200 text-amber-900'
                      }`}
                    >
                      {isAck ? 'Tebliğ Onaylandı' : 'Onay Bekliyor'}
                    </span>
                  </div>

                  {isAck ? (
                    <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {new Date(cov.acknowledgedAt!).toLocaleString('tr-TR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      saatinde tebliğ aldınız.
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onAcknowledgeCover({
                          slotKey: cov.slotKey,
                          date: cov.date,
                          absentTeacher: cov.absentTeacher,
                          coverTeacher: activeTeacher,
                          period: cov.period,
                          subject: cov.subject,
                          className: cov.className,
                        })
                      }
                      className="w-full min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      <UserCheck className="w-4 h-4" />
                      Tebliğ Aldım ve Onaylıyorum
                    </button>
                  )}
                </div>
              );
            })}

            {myCovers.length === 0 && (
              <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-1">
                <ClipboardCheck className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-sm font-bold text-slate-700">Aktif vekalet göreviniz yok</div>
                <p className="text-xs text-slate-500">
                  Okul idaresi size bir vekalet dersi atadığında burada tek dokunuşla onaylayabilirsiniz.
                </p>
              </div>
            )}
          </div>
        )}

        {tab === 'schedule' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between text-xs tabular-nums">
              <div>
                <div className="text-slate-500">Haftalık Ders Yükü</div>
                <div className="text-lg font-black text-slate-900">{weeklyHours} Saat</div>
              </div>
              <div className="text-right">
                <div className="text-slate-500">Nöbet Görevi</div>
                <div className="font-bold text-indigo-700">
                  {teacherDutyDays.length > 0
                    ? teacherDutyDays.map((d) => `${d.dayName} (${d.location})`).join(', ')
                    : 'Atanmamış'}
                </div>
              </div>
            </div>

            {(schoolSettings?.weekDays || [])
              .map((wd, dIdx) => ({ wd, dIdx }))
              .filter(({ wd }) => wd.active)
              .map(({ wd, dIdx }) => {
                const row = schedules?.[activeTeacher]?.[dIdx] || [];
                const lessons: { p: number; subj: string; cls: string }[] = [];
                for (let p = 0; p < wd.periods; p++) {
                  const parsed = parseCell(row[p]);
                  if (parsed) {
                    lessons.push({
                      p: p + 1,
                      subj: parsed.subject,
                      cls: (parsed.classes || []).join(', '),
                    });
                  }
                }
                return (
                  <div key={wd.id} className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">{wd.name}</span>
                      <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                        {lessons.length} ders
                      </span>
                    </div>
                    {lessons.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-emerald-700 font-semibold">Boş Gün</div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {lessons.map((l) => (
                          <div
                            key={l.p}
                            className="px-4 py-2.5 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-3">
                              <span className="w-6 text-center font-black text-slate-500 tabular-nums">
                                {l.p}.
                              </span>
                              <span className="font-bold text-slate-900">{l.subj}</span>
                            </div>
                            <span className="font-bold text-indigo-700">{l.cls}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        )}

        {tab === 'announcements' && (
          <div className="space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">Okul Duyuruları</h2>
            {relevantAnnouncements.map((ann) => {
              const isRead = ann.readBy.includes(activeTeacher);
              return (
                <div
                  key={ann.id}
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    ann.priority === 'urgent'
                      ? 'bg-rose-50/60 border-rose-200'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {ann.priority === 'urgent' && (
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-rose-600 text-white uppercase">
                            Acil
                          </span>
                        )}
                        <h3 className="text-sm font-bold text-slate-900">{ann.title}</h3>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {ann.authorName} •{' '}
                        {new Date(ann.createdAt).toLocaleDateString('tr-TR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{ann.body}</p>
                  <div className="pt-1 flex justify-end">
                    {isRead ? (
                      <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Okundu
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onMarkAnnouncementRead(ann.id, activeTeacher)}
                        className="min-h-[40px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                      >
                        Okudum Olarak İşaretle
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {relevantAnnouncements.length === 0 && (
              <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-1">
                <Megaphone className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-sm font-bold text-slate-700">Henüz okul duyurusu yok</div>
                <p className="text-xs text-slate-500">
                  Okul yönetimi duyuru yayınladığında burada anında listelenir.
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Thumb-Zone Fixed 4-Tab Bottom Nav (<= 64px, >= 44px touch targets) */}
      <nav className="fixed bottom-0 left-0 right-0 z-[130] bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto grid grid-cols-4 gap-1">
          {[
            { id: 'today' as const, label: 'Bugün', icon: Clock, badge: 0 },
            { id: 'covers' as const, label: 'Vekaletlerim', icon: ClipboardCheck, badge: pendingCoverCount },
            { id: 'schedule' as const, label: 'Programım', icon: Calendar, badge: 0 },
            { id: 'announcements' as const, label: 'Duyurular', icon: Bell, badge: unreadAnnouncementCount },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer touch-manipulation ${
                  active ? 'text-indigo-700 bg-indigo-50 font-bold' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-tight">{item.label}</span>
                {item.badge > 0 && (
                  <span className="absolute top-1 right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
