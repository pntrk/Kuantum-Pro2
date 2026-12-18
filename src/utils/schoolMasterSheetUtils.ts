import {
  DEFAULT_PRINT_STUDIO_PREFS,
  PrintStudioPrefs,
  PrintThemePreset,
} from "../hooks/useAppPreferences";

export type SchoolViewScope = "teacher" | "class";
export type SchoolDisplayMode = "abbr" | "full";
export type SchoolPaperSize = "a3" | "a4";

export interface PrintThemeTokens {
  headerBorder: string;
  badgeColor: string;
  cornerBg: string;
  cornerText: string;
  dayBg: string;
  dayText: string;
  periodBg: string;
  periodText: string;
  borderColor: string;
  daySepColor: string;
  nameCellBg: string;
  zebraRowBg: string;
  useCellColors: boolean;
  minimalTint: boolean;
}

export function resolvePrintThemeTokens(theme: PrintThemePreset): PrintThemeTokens {
  switch (theme) {
    case "bw":
      return {
        headerBorder: "#000000",
        badgeColor: "#111827",
        cornerBg: "#ffffff",
        cornerText: "#000000",
        dayBg: "#f3f4f6",
        dayText: "#000000",
        periodBg: "#ffffff",
        periodText: "#111827",
        borderColor: "#4b5563",
        daySepColor: "#000000",
        nameCellBg: "#ffffff",
        zebraRowBg: "#f9fafb",
        useCellColors: false,
        minimalTint: false,
      };
    case "colorful":
      return {
        headerBorder: "#26356B",
        badgeColor: "#1E3A8A",
        cornerBg: "#1E2A5E",
        cornerText: "#ffffff",
        dayBg: "#26356B",
        dayText: "#ffffff",
        periodBg: "#EEF2FF",
        periodText: "#1E293B",
        borderColor: "#CBD5E1",
        daySepColor: "#3B4F91",
        nameCellBg: "#F8FAFC",
        zebraRowBg: "#F8FAFF",
        useCellColors: true,
        minimalTint: false,
      };
    case "minimal":
      return {
        headerBorder: "#94A3B8",
        badgeColor: "#334155",
        cornerBg: "#F1F5F9",
        cornerText: "#0F172A",
        dayBg: "#E2E8F0",
        dayText: "#1E293B",
        periodBg: "#F8FAFC",
        periodText: "#475569",
        borderColor: "#CBD5E1",
        daySepColor: "#64748B",
        nameCellBg: "#FFFFFF",
        zebraRowBg: "#F8FAFC",
        useCellColors: false,
        minimalTint: true,
      };
    case "corporate":
    default:
      return {
        headerBorder: "#0f172a",
        badgeColor: "#312e81",
        cornerBg: "#0f172a",
        cornerText: "#ffffff",
        dayBg: "#1e293b",
        dayText: "#ffffff",
        periodBg: "#f1f5f9",
        periodText: "#334155",
        borderColor: "#cbd5e1",
        daySepColor: "#475569",
        nameCellBg: "#f8fafc",
        zebraRowBg: "#fafbfc",
        useCellColors: true,
        minimalTint: false,
      };
  }
}

export interface SchoolDayConfig {
  id: number;
  name: string;
  active: boolean;
  periods: number;
}

export interface ParsedScheduleCell {
  subject: string;
  classes: string[];
  teachers: string[];
  rooms: string[];
  time: string;
  teacher: string;
  room: string;
  className: string;
  isElective: boolean;
}

export interface SchoolRowSegment {
  dayId: number;
  startPeriod: number;
  colSpan: number;
  isDayEnd: boolean;
  data: ParsedScheduleCell | null;
}

export interface CellThemeColors {
  hexBg: string;
  hexText: string;
  hexBorder: string;
}

const DEFAULT_WEEK_DAYS: SchoolDayConfig[] = [
  { id: 1, name: "Pazartesi", active: true, periods: 7 },
  { id: 2, name: "Salı", active: true, periods: 7 },
  { id: 3, name: "Çarşamba", active: true, periods: 7 },
  { id: 4, name: "Perşembe", active: true, periods: 7 },
  { id: 5, name: "Cuma", active: true, periods: 7 },
  { id: 6, name: "Cumartesi", active: false, periods: 7 },
  { id: 7, name: "Pazar", active: false, periods: 7 },
];

/**
 * Computes the actual active days and real per-day period counts for the
 * school-wide master sheet without injecting phantom empty Saturday or
 * unused trailing period columns.
 */
export function computeSchoolActiveDays(
  schoolSettings: any,
  schedules: Record<string, any>,
  classSchedules: Record<string, any>,
): SchoolDayConfig[] {
  const configuredDays: SchoolDayConfig[] =
    Array.isArray(schoolSettings?.weekDays) && schoolSettings.weekDays.length > 0
      ? schoolSettings.weekDays.map((d: any, idx: number) => ({
          id: Number(d?.id ?? idx + 1),
          name: String(d?.name || DEFAULT_WEEK_DAYS[idx]?.name || `Gün ${idx + 1}`),
          active: Boolean(d?.active),
          periods: Math.max(0, Number(d?.periods || 0)),
        }))
      : DEFAULT_WEEK_DAYS.map((d) => ({ ...d }));

  // Scan actual schedule grids so scheduled lessons are never hidden
  const dataMaxPeriodByDayIdx: Record<number, number> = {};
  const scanSource = (source: Record<string, any> | undefined) => {
    if (!source || typeof source !== "object") return;
    Object.values(source).forEach((grid: any) => {
      if (!Array.isArray(grid)) return;
      grid.forEach((dayArr: any, dIdx: number) => {
        if (!Array.isArray(dayArr)) return;
        dayArr.forEach((cell: any, pIdx: number) => {
          if (cell !== null && cell !== undefined && cell !== "") {
            const prev = dataMaxPeriodByDayIdx[dIdx] ?? -1;
            if (pIdx > prev) dataMaxPeriodByDayIdx[dIdx] = pIdx;
          }
        });
      });
    });
  };
  scanSource(schedules);
  scanSource(classSchedules);

  const byId = new Map<number, SchoolDayConfig>();
  configuredDays.forEach((d) => byId.set(d.id, { ...d }));

  // Ensure any day index that actually has data exists in map
  Object.keys(dataMaxPeriodByDayIdx).forEach((key) => {
    const dIdx = Number(key);
    const id = dIdx + 1;
    if (!byId.has(id)) {
      const fallback = DEFAULT_WEEK_DAYS.find((d) => d.id === id) || {
        id,
        name: `Gün ${id}`,
        active: true,
        periods: 7,
      };
      byId.set(id, { ...fallback, active: true });
    }
  });

  const result: SchoolDayConfig[] = [];
  Array.from(byId.values())
    .sort((a, b) => a.id - b.id)
    .forEach((day) => {
      const dIdx = day.id - 1;
      const maxDataPeriodIdx = dataMaxPeriodByDayIdx[dIdx];
      const hasScheduledLesson = maxDataPeriodIdx !== undefined && maxDataPeriodIdx >= 0;

      if (day.active || hasScheduledLesson) {
        const realPeriods = Math.max(
          day.periods || 0,
          hasScheduledLesson ? maxDataPeriodIdx + 1 : 0,
        );
        result.push({
          ...day,
          active: true,
          periods: realPeriods > 0 ? realPeriods : 7,
        });
      }
    });

  if (result.length === 0) {
    return DEFAULT_WEEK_DAYS.slice(0, 5).map((d) => ({ ...d }));
  }

  return result;
}

const KNOWN_SUBJECT_ABBRS: Array<[RegExp, string]> = [
  [/^t\.?c\.?\s*ink[ıi]lap/i, "İNKILAP"],
  [/^din\s*k[üu]lt[üu]r/i, "DİN KÜL."],
  [/^beden\s*e[ğg]itimi/i, "BEDEN"],
  [/^spor\s*ve\s*fiziki/i, "SPOR ETK."],
  [/^ahlak\s*ve\s*yurtta[şs]l[ıi]k/i, "AHL.YURT"],
  [/^peygamberimizin\s*hayat/i, "PEYG.HAY."],
  [/^kur'?an-?[ıi]\s*kerim/i, "KUR'AN"],
  [/^temel\s*dini\s*bilgiler/i, "T.DİNİ B."],
  [/^bili[şs]im\s*teknolojileri/i, "BİLİŞİM"],
  [/^teknoloji\s*ve\s*tasar[ıi]m/i, "TEK.TAS."],
  [/^g[öo]rsel\s*sanatlar/i, "GÖRSEL"],
  [/^rehberlik/i, "REHB."],
  [/^sosyal\s*bilgiler/i, "SOSYAL"],
  [/^fen\s*bilimleri/i, "FEN BİL."],
  [/^matematik\s*uygulamalar/i, "MAT UYG."],
  [/^bilim\s*uygulamalar/i, "BİLİM U."],
  [/^matematik$/i, "MAT"],
  [/^t[üu]rk\s*dili\s*ve\s*edebiyat/i, "T.D.EDEB"],
  [/^t[üu]rk[çc]e$/i, "TÜRKÇE"],
  [/^yabanc[ıi]\s*dil.*ingilizce/i, "İNG"],
  [/^ingilizce/i, "İNG"],
  [/^almanca/i, "ALM"],
  [/^frans[ıi]zca/i, "FRN"],
  [/^arap[çc]a/i, "ARAPÇA"],
  [/^m[üu]zik$/i, "MÜZİK"],
  [/^zeka\s*oyunlar/i, "ZEKA OY."],
  [/^yazarl[ıi]k\s*ve\s*yazma/i, "YAZARLIK"],
  [/^okuma\s*becerileri/i, "OKUMA B."],
  [/^medya\s*okuryazarl/i, "MEDYA"],
  [/^hukuk\s*ve\s*adalet/i, "HUKUK"],
  [/^halk\s*k[üu]lt[üu]r/i, "HALK K."],
  [/^masal\s*ve\s*destan/i, "MASAL"],
  [/^[çc]evre\s*e[ğg]itimi/i, "ÇEVRE"],
  [/^k[üu]lt[üu]r\s*ve\s*medeniyet/i, "KÜL.MED."],
  [/^d[üu][şs][üu]nme\s*e[ğg]itimi/i, "DÜŞÜNME"],
  [/^g[öo]rg[üu]\s*kurallar/i, "GÖRGÜ"],
  [/^proje\s*tasar[ıi]m/i, "PROJE"],
  [/^robotik\s*kodlama/i, "ROBOTİK"],
  [/^geometri$/i, "GEO"],
  [/^co[ğg]rafya$/i, "COĞ"],
  [/^biyoloji$/i, "BİYO"],
  [/^felsefe$/i, "FELS."],
  [/^psikoloji$/i, "PSİK."],
  [/^sosyoloji$/i, "SOSY."],
];

const STOP_WORDS = new Set(["VE", "İLE", "DA", "DE", "EĞİTİMİ", "DERSİ", "ETKİNLİKLERİ"]);

function lookupShortName(
  raw: string,
  shortNames?: Record<string, string>,
): string | null {
  if (!shortNames || !raw) return null;
  if (shortNames[raw] && shortNames[raw].trim()) {
    return shortNames[raw].trim();
  }
  const norm = raw.trim().toLocaleLowerCase("tr-TR");
  for (const [k, v] of Object.entries(shortNames)) {
    if (k.trim().toLocaleLowerCase("tr-TR") === norm && v && v.trim()) {
      return v.trim();
    }
  }
  return null;
}

export function formatSchoolSubject(
  subject: string,
  shortNames?: Record<string, string>,
  mode: SchoolDisplayMode = "abbr",
): string {
  const clean = (subject || "").trim();
  if (!clean) return "";
  if (mode === "full") return clean;

  const customShort = lookupShortName(clean, shortNames);
  if (customShort && customShort.length <= 11) {
    return customShort.toLocaleUpperCase("tr-TR");
  }

  let working = clean;
  let prefix = "";

  // Handle "SEÇMELİ ..." prefix cleanly
  const electiveMatch = working.match(/^se[çc]meli\s+(.+)$/i);
  if (electiveMatch) {
    prefix = "S.";
    working = electiveMatch[1].trim();
  }

  for (const [regex, abbr] of KNOWN_SUBJECT_ABBRS) {
    if (regex.test(working)) {
      return prefix ? `${prefix}${abbr}` : abbr;
    }
  }

  const upper = working.toLocaleUpperCase("tr-TR");
  if (upper.length <= (prefix ? 7 : 9)) {
    return prefix ? `${prefix}${upper}` : upper;
  }

  const words = upper
    .replace(/[()]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0 && !STOP_WORDS.has(w));

  if (words.length === 0) {
    return (prefix + upper.slice(0, 8)).trim();
  }
  if (words.length === 1) {
    const w = words[0];
    const base = w.length > 8 ? `${w.slice(0, 7)}.` : w;
    return prefix ? `${prefix}${base}` : base;
  }

  const first = words[0].slice(0, prefix ? 3 : 4);
  const second = words[1].slice(0, 3);
  return `${prefix}${first}.${second}`;
}

export function formatSchoolTeacherName(
  name: string,
  shortNames?: Record<string, string>,
  mode: SchoolDisplayMode = "abbr",
): string {
  const clean = (name || "").trim();
  if (!clean) return "";
  if (mode === "full") return clean;

  const customShort = lookupShortName(clean, shortNames);
  if (customShort && customShort.length <= 12) {
    return customShort;
  }

  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return clean.length > 11 ? `${clean.slice(0, 10)}.` : clean;
  }

  const surname = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((p) => `${p.charAt(0).toLocaleUpperCase("tr-TR")}.`)
    .join("");
  const compact = `${initials} ${surname}`;
  return compact.length > 14 ? `${initials} ${surname.slice(0, 9)}.` : compact;
}

export function formatSchoolSecondary(
  cell: ParsedScheduleCell,
  scope: SchoolViewScope,
  shortNames?: Record<string, string>,
  mode: SchoolDisplayMode = "abbr",
): string {
  if (scope === "teacher") {
    if (cell.classes && cell.classes.length > 0) {
      return cell.classes.join(", ");
    }
    return cell.className || "";
  }
  const teacherList =
    cell.teachers && cell.teachers.length > 0
      ? cell.teachers
      : cell.teacher
        ? [cell.teacher]
        : [];
  if (teacherList.length === 0) return "";
  return teacherList
    .map((t) => formatSchoolTeacherName(t, shortNames, mode))
    .join(", ");
}

export function getEntityDayGrid(
  entity: string,
  scope: SchoolViewScope,
  schedules: Record<string, any>,
  classSchedules: Record<string, any>,
): any[] | null {
  const source = scope === "teacher" ? schedules : classSchedules;
  if (!source || !entity) return null;
  if (source[entity]) return source[entity];
  const norm = entity.trim().toLocaleLowerCase("tr-TR");
  for (const [k, v] of Object.entries(source)) {
    if (k.trim().toLocaleLowerCase("tr-TR") === norm) {
      return v;
    }
  }
  return null;
}

export function calculateSchoolEntityHours(
  entity: string,
  scope: SchoolViewScope,
  days: SchoolDayConfig[],
  schedules: Record<string, any>,
  classSchedules: Record<string, any>,
): number {
  const grid = getEntityDayGrid(entity, scope, schedules, classSchedules);
  if (!grid) return 0;
  let total = 0;
  days.forEach((day) => {
    const dIdx = day.id - 1;
    for (let p = 0; p < day.periods; p++) {
      if (grid[dIdx]?.[p]) total++;
    }
  });
  return total;
}

function getCellMergeSignature(
  cell: ParsedScheduleCell,
  scope: SchoolViewScope,
): string {
  const subject = (cell.subject || "").trim().toLocaleLowerCase("tr-TR");
  const secondary =
    scope === "teacher"
      ? (cell.classes && cell.classes.length > 0
          ? cell.classes.join(",")
          : cell.className || ""
        )
          .trim()
          .toLocaleLowerCase("tr-TR")
      : (cell.teachers && cell.teachers.length > 0
          ? cell.teachers.join(",")
          : cell.teacher || ""
        )
          .trim()
          .toLocaleLowerCase("tr-TR");
  const room = (cell.rooms && cell.rooms.length > 0 ? cell.rooms.join(",") : cell.room || "")
    .trim()
    .toLocaleLowerCase("tr-TR");
  return `${subject}||${secondary}||${room}`;
}

/**
 * Builds horizontal cell segments for a single day in a master sheet row.
 * When `mergeBlocks` is true, adjacent identical lessons within the same day
 * merge cleanly via `colSpan` so 2h/3h blocks are wide and easy to read.
 */
export function buildSchoolDaySegments(
  entity: string,
  day: SchoolDayConfig,
  scope: SchoolViewScope,
  schedules: Record<string, any>,
  classSchedules: Record<string, any>,
  parseCellData: (val: any) => ParsedScheduleCell | null,
  mergeBlocks: boolean,
): SchoolRowSegment[] {
  const grid = getEntityDayGrid(entity, scope, schedules, classSchedules);
  const dIdx = day.id - 1;
  const segments: SchoolRowSegment[] = [];

  let p = 0;
  while (p < day.periods) {
    const raw = grid?.[dIdx]?.[p];
    const parsed = raw ? parseCellData(raw) : null;

    if (!parsed || !mergeBlocks) {
      segments.push({
        dayId: day.id,
        startPeriod: p,
        colSpan: 1,
        isDayEnd: p === day.periods - 1,
        data: parsed,
      });
      p += 1;
      continue;
    }

    const sig = getCellMergeSignature(parsed, scope);
    let span = 1;
    while (p + span < day.periods) {
      const nextRaw = grid?.[dIdx]?.[p + span];
      const nextParsed = nextRaw ? parseCellData(nextRaw) : null;
      if (!nextParsed) break;
      if (getCellMergeSignature(nextParsed, scope) !== sig) break;
      span += 1;
    }

    segments.push({
      dayId: day.id,
      startPeriod: p,
      colSpan: span,
      isDayEnd: p + span === day.periods,
      data: parsed,
    });
    p += span;
  }

  return segments;
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const cleaned = (hex || "#ffffff").replace("#", "");
  if (cleaned.length !== 6) return [248, 250, 252];
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return [248, 250, 252];
  }
  return [r, g, b];
}

export function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface MasterSheetPrintParams {
  schoolName: string;
  schoolYear: string;
  principal: string;
  vicePrincipal: string;
  logoUrl: string;
  scope: SchoolViewScope;
  paperSize: SchoolPaperSize;
  displayMode: SchoolDisplayMode;
  mergeBlocks: boolean;
  isCompact: boolean;
  days: SchoolDayConfig[];
  entities: string[];
  schedules: Record<string, any>;
  classSchedules: Record<string, any>;
  shortNames?: Record<string, string>;
  lessonTimes?: Array<{ start?: string; end?: string }>;
  parseCellData: (val: any) => ParsedScheduleCell | null;
  getCellColors: (cell: ParsedScheduleCell) => CellThemeColors;
  dayFilterLabel?: string;
  studioPrefs?: Partial<PrintStudioPrefs>;
}

export function buildMasterSheetPrintHtml(params: MasterSheetPrintParams): string {
  const {
    schoolName,
    schoolYear,
    principal,
    vicePrincipal,
    logoUrl,
    scope,
    paperSize,
    displayMode,
    mergeBlocks,
    isCompact,
    days,
    entities,
    schedules,
    classSchedules,
    shortNames,
    lessonTimes,
    parseCellData,
    getCellColors,
    dayFilterLabel,
    studioPrefs,
  } = params;

  const sp: PrintStudioPrefs = { ...DEFAULT_PRINT_STUDIO_PREFS, ...(studioPrefs || {}) };
  const themeTokens = resolvePrintThemeTokens(sp.theme);
  const fontMult = sp.fontScale === "sm" ? 0.9 : sp.fontScale === "lg" ? 1.14 : 1.0;
  const padMult = sp.cellPadding === "tight" ? 0.82 : sp.cellPadding === "spacious" ? 1.2 : 1.0;

  const totalPeriods = days.reduce((acc, d) => acc + d.periods, 0);
  const pageWidthMm = paperSize === "a3" ? 420 : 297;
  const marginMm = paperSize === "a3" ? 7 : 5.5;
  const printableWidthMm = pageWidthMm - marginMm * 2;
  const nameColMm =
    scope === "class"
      ? paperSize === "a3"
        ? 26
        : 20
      : paperSize === "a3"
        ? 44
        : 33;
  const hoursColMm = paperSize === "a3" ? 11 : 9;
  const periodColMm = Math.max(
    4.2,
    (printableWidthMm - nameColMm - hoursColMm) / Math.max(1, totalPeriods),
  );

  // Adaptive font sizing based on actual printed column width (in mm) + user studio scale
  const rawBaseSubPt =
    periodColMm >= 14
      ? 8.0
      : periodColMm >= 10
        ? 7.2
        : periodColMm >= 7.5
          ? 6.4
          : periodColMm >= 6.0
            ? 5.8
            : 5.1;
  const baseSubPt = rawBaseSubPt * fontMult;
  const rowMinHeightMm =
    (isCompact
      ? paperSize === "a3"
        ? 7.2
        : 6.2
      : paperSize === "a3"
        ? 8.8
        : 7.4) * padMult;

  const scopeTitle =
    scope === "teacher"
      ? "OKUL GENELİ ÖĞRETMEN ÇARŞAF LİSTESİ"
      : "OKUL GENELİ SINIF ÇARŞAF LİSTESİ";
  const subtitleSuffix = dayFilterLabel ? ` — ${dayFilterLabel.toLocaleUpperCase("tr-TR")}` : "";
  const customSub = sp.customSubtitle.trim();

  const colgroupHtml = [
    `<col style="width:${nameColMm.toFixed(2)}mm" />`,
    `<col style="width:${hoursColMm.toFixed(2)}mm" />`,
    ...days.flatMap((d) =>
      Array.from({ length: d.periods }).map(
        () => `<col style="width:${periodColMm.toFixed(2)}mm" />`,
      ),
    ),
  ].join("");

  const dayHeaderCells = days
    .map(
      (d, idx) =>
        `<th colspan="${d.periods}" class="day-th ${idx < days.length - 1 ? "day-sep" : ""}">${escapeHtml(
          d.name.toLocaleUpperCase("tr-TR"),
        )}</th>`,
    )
    .join("");

  const periodHeaderCells = days
    .map((d, dIdx) =>
      Array.from({ length: d.periods })
        .map((_, p) => {
          const isEnd = p === d.periods - 1 && dIdx < days.length - 1;
          const startTime = lessonTimes?.[p]?.start || "";
          const showTime = sp.showBellTimes && periodColMm >= 9 && startTime;
          return `<th class="period-th ${isEnd ? "day-sep" : ""}"><div>${p + 1}</div>${
            showTime ? `<div class="p-time">${escapeHtml(startTime)}</div>` : ""
          }</th>`;
        })
        .join(""),
    )
    .join("");

  const rowsHtml = entities
    .map((entity, idx) => {
      const totalHours = calculateSchoolEntityHours(
        entity,
        scope,
        days,
        schedules,
        classSchedules,
      );
      const rowCells = days
        .map((day, dIdx) => {
          const segs = buildSchoolDaySegments(
            entity,
            day,
            scope,
            schedules,
            classSchedules,
            parseCellData,
            mergeBlocks,
          );
          return segs
            .map((seg) => {
              const sepClass =
                seg.isDayEnd && dIdx < days.length - 1 ? "day-sep" : "";
              if (!seg.data) {
                return `<td colspan="${seg.colSpan}" class="empty-cell ${sepClass}">·</td>`;
              }
              const colors = getCellColors(seg.data);
              const subText = formatSchoolSubject(
                seg.data.subject,
                shortNames,
                displayMode,
              );
              const secText = formatSchoolSecondary(
                seg.data,
                scope,
                shortNames,
                displayMode,
              );
              const roomText =
                sp.showRoom && seg.data.rooms && seg.data.rooms.length > 0
                  ? seg.data.rooms.join(",")
                  : "";
              const effectiveWidthMm = periodColMm * seg.colSpan;
              let subPt = baseSubPt;
              if (seg.colSpan >= 2 && effectiveWidthMm >= 13) {
                subPt = Math.min(9.5, baseSubPt + 0.9);
              } else if (subText.length > 10 && effectiveWidthMm < 8.5) {
                subPt = Math.max(4.5, baseSubPt - 0.7);
              }
              const secPt = Math.max(4.4, subPt - 0.7);

              const cellStyle = themeTokens.useCellColors
                ? `background:${colors.hexBg};border-top:1.5px solid ${colors.hexBorder};`
                : themeTokens.minimalTint
                  ? `background:#f8fafc;border-top:1.2px solid #94a3b8;`
                  : `background:#ffffff;`;
              const subColorStyle = themeTokens.useCellColors
                ? `color:${colors.hexText};`
                : `color:#0f172a;`;

              return `<td colspan="${seg.colSpan}" class="lesson-cell ${sepClass}" style="${cellStyle}">
                <div class="sub" style="${subColorStyle}font-size:${subPt.toFixed(1)}pt;">${escapeHtml(subText)}</div>
                ${
                  secText
                    ? `<div class="sec" style="font-size:${secPt.toFixed(1)}pt;">${escapeHtml(secText)}${roomText ? ` · ${escapeHtml(roomText)}` : ""}</div>`
                    : roomText
                      ? `<div class="sec" style="font-size:${secPt.toFixed(1)}pt;">[${escapeHtml(roomText)}]</div>`
                      : ""
                }
              </td>`;
            })
            .join("");
        })
        .join("");

      return `<tr class="${sp.zebraStriping && idx % 2 === 1 ? "alt-row" : ""}">
        <td class="name-cell">${escapeHtml(entity)}</td>
        <td class="hours-cell">${totalHours}</td>
        ${rowCells}
      </tr>`;
    })
    .join("");

  const logoMarkup =
    sp.showLogo && logoUrl
      ? `<img class="doc-logo" src="${escapeHtml(logoUrl)}" alt="Okul Logosu" />`
      : "";
  const headerHtml =
    sp.logoPosition === "center"
      ? `<div class="doc-header doc-header-center">
          ${logoMarkup ? `<div class="center-logo-wrap">${logoMarkup}</div>` : ""}
          <div class="doc-titles">
            <div class="doc-school">${escapeHtml((schoolName || "OKUL ADI").toLocaleUpperCase("tr-TR"))}</div>
            <div class="doc-year">${escapeHtml(`${schoolYear || "2026-2027"} EĞİTİM ÖĞRETİM YILI`.toLocaleUpperCase("tr-TR"))}</div>
            <div class="doc-badge">${escapeHtml(scopeTitle + subtitleSuffix)}</div>
            ${customSub ? `<div class="doc-custom-sub">${escapeHtml(customSub)}</div>` : ""}
          </div>
        </div>`
      : `<div class="doc-header">
          <div>${sp.logoPosition === "left" ? logoMarkup : ""}</div>
          <div class="doc-titles">
            <div class="doc-school">${escapeHtml((schoolName || "OKUL ADI").toLocaleUpperCase("tr-TR"))}</div>
            <div class="doc-year">${escapeHtml(`${schoolYear || "2026-2027"} EĞİTİM ÖĞRETİM YILI`.toLocaleUpperCase("tr-TR"))}</div>
            <div class="doc-badge">${escapeHtml(scopeTitle + subtitleSuffix)}</div>
            ${customSub ? `<div class="doc-custom-sub">${escapeHtml(customSub)}</div>` : ""}
          </div>
          <div style="text-align:right;">${sp.logoPosition === "right" ? logoMarkup : ""}</div>
        </div>`;

  const leftTitle = sp.leftSignerTitle.trim() || "Müdür Yardımcısı";
  const leftName = sp.leftSignerName.trim() || vicePrincipal || "...................................";
  const rightTitle = sp.rightSignerTitle.trim() || "Okul Müdürü";
  const rightName = sp.rightSignerName.trim() || principal || "...................................";
  const approvalNote = sp.approvalNote.trim();

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(scopeTitle)}</title>
  <style>
    @page {
      size: ${paperSize === "a3" ? "A3" : "A4"} landscape;
      margin: ${marginMm}mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
    }
    .doc-header {
      display: grid;
      grid-template-columns: 16mm 1fr 16mm;
      align-items: center;
      gap: 3mm;
      border-bottom: 1.5px solid ${themeTokens.headerBorder};
      padding-bottom: 2.2mm;
      margin-bottom: 2.5mm;
    }
    .doc-header-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.2mm;
    }
    .center-logo-wrap { display: flex; justify-content: center; }
    .doc-logo {
      width: 13mm;
      height: 13mm;
      object-fit: contain;
    }
    .doc-titles { text-align: center; }
    .doc-school {
      font-size: ${paperSize === "a3" ? "13pt" : "11pt"};
      font-weight: 800;
      letter-spacing: 0.03em;
      line-height: 1.15;
      color: #0f172a;
    }
    .doc-year {
      font-size: ${paperSize === "a3" ? "8.5pt" : "7.5pt"};
      font-weight: 600;
      color: #475569;
      margin-top: 0.5mm;
    }
    .doc-badge {
      display: inline-block;
      margin-top: 1mm;
      font-size: ${paperSize === "a3" ? "9.5pt" : "8pt"};
      font-weight: 800;
      color: ${themeTokens.badgeColor};
      letter-spacing: 0.02em;
    }
    .doc-custom-sub {
      margin-top: 0.5mm;
      font-size: ${paperSize === "a3" ? "8pt" : "7pt"};
      font-weight: 600;
      color: #475569;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    thead { display: table-header-group; }
    tr {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    th, td {
      border: 0.6px solid ${themeTokens.borderColor};
      padding: ${(0.7 * padMult).toFixed(2)}mm 0.5mm;
      vertical-align: middle;
      text-align: center;
      overflow: hidden;
    }
    .corner-th {
      background: ${themeTokens.cornerBg};
      color: ${themeTokens.cornerText};
      font-size: ${((paperSize === "a3" ? 8 : 6.8) * fontMult).toFixed(1)}pt;
      font-weight: 800;
      text-align: left;
      padding-left: 2mm;
      border-color: ${themeTokens.daySepColor};
    }
    .hours-th {
      background: ${themeTokens.cornerBg};
      color: ${themeTokens.cornerText};
      font-size: ${((paperSize === "a3" ? 7.2 : 6.2) * fontMult).toFixed(1)}pt;
      font-weight: 800;
      border-color: ${themeTokens.daySepColor};
    }
    .day-th {
      background: ${themeTokens.dayBg};
      color: ${themeTokens.dayText};
      font-size: ${((paperSize === "a3" ? 8 : 6.8) * fontMult).toFixed(1)}pt;
      font-weight: 800;
      letter-spacing: 0.03em;
      padding: 1.1mm 0.5mm;
      border-color: ${themeTokens.daySepColor};
    }
    .period-th {
      background: ${themeTokens.periodBg};
      color: ${themeTokens.periodText};
      font-size: ${((paperSize === "a3" ? 7 : 6) * fontMult).toFixed(1)}pt;
      font-weight: 800;
      padding: 0.8mm 0.3mm;
      border-bottom: 1.2px solid ${themeTokens.daySepColor};
    }
    .p-time {
      font-size: 5pt;
      font-weight: 500;
      color: #64748b;
      margin-top: 0.2mm;
    }
    .day-sep {
      border-right: 1.6px solid ${themeTokens.daySepColor} !important;
    }
    .name-cell {
      text-align: left;
      padding: 0.8mm 1.6mm;
      font-size: ${((paperSize === "a3" ? 7.5 : 6.4) * fontMult).toFixed(1)}pt;
      font-weight: 800;
      color: #0f172a;
      background: ${themeTokens.nameCellBg};
      white-space: nowrap;
      text-overflow: ellipsis;
      border-right: 1px solid #94a3b8;
    }
    .hours-cell {
      font-size: ${((paperSize === "a3" ? 7 : 6) * fontMult).toFixed(1)}pt;
      font-weight: 700;
      color: #334155;
      background: ${themeTokens.nameCellBg};
      font-variant-numeric: tabular-nums;
      border-right: 1.6px solid ${themeTokens.daySepColor};
    }
    .alt-row td.empty-cell {
      background: ${themeTokens.zebraRowBg};
    }
    .empty-cell {
      color: #cbd5e1;
      font-size: 6.5pt;
      height: ${rowMinHeightMm.toFixed(1)}mm;
    }
    .lesson-cell {
      height: ${rowMinHeightMm.toFixed(1)}mm;
      line-height: 1.08;
    }
    .sub {
      font-weight: 800;
      line-height: 1.08;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sec {
      font-weight: 700;
      color: #334155;
      margin-top: 0.3mm;
      line-height: 1.05;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .doc-footer {
      margin-top: 5mm;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding: 0 18mm;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sig-box {
      text-align: center;
      min-width: 45mm;
    }
    .sig-approval {
      font-size: ${paperSize === "a3" ? "7.5pt" : "6.8pt"};
      font-weight: 600;
      color: #475569;
      margin-bottom: 1.5mm;
    }
    .sig-role {
      font-size: ${paperSize === "a3" ? "8.5pt" : "7.5pt"};
      font-weight: 800;
      color: #1e293b;
    }
    .sig-name {
      margin-top: 6mm;
      font-size: ${paperSize === "a3" ? "8pt" : "7pt"};
      font-weight: 600;
      color: #475569;
    }
  </style>
</head>
<body>
  ${headerHtml}

  <table>
    <colgroup>${colgroupHtml}</colgroup>
    <thead>
      <tr>
        <th rowspan="2" class="corner-th">${scope === "teacher" ? "ÖĞRETMEN" : "SINIF"}</th>
        <th rowspan="2" class="hours-th">SAAT</th>
        ${dayHeaderCells}
      </tr>
      <tr>
        ${periodHeaderCells}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="doc-footer">
    <div class="sig-box">
      <div class="sig-role">${escapeHtml(leftTitle)}</div>
      <div class="sig-name">${escapeHtml(leftName)}</div>
    </div>
    <div class="sig-box">
      ${approvalNote ? `<div class="sig-approval">${escapeHtml(approvalNote)}</div>` : ""}
      <div class="sig-role">${escapeHtml(rightTitle)}</div>
      <div class="sig-name">${escapeHtml(rightName)}</div>
    </div>
  </div>
</body>
</html>`;
}

export interface SingleSchedulePrintParams {
  schoolName: string;
  schoolYear: string;
  principal: string;
  vicePrincipal: string;
  logoUrl: string;
  exportType: "teacher" | "class";
  entities: string[];
  days: SchoolDayConfig[];
  maxPeriods: number;
  schedules: Record<string, any>;
  classSchedules: Record<string, any>;
  lessonTimes?: Array<{ start?: string; end?: string }>;
  parseCellData: (val: any) => ParsedScheduleCell | null;
  getCellColors: (cell: ParsedScheduleCell) => CellThemeColors;
  studioPrefs?: Partial<PrintStudioPrefs>;
}

export function buildSingleSchedulesPrintHtml(params: SingleSchedulePrintParams): string {
  const {
    schoolName,
    schoolYear,
    principal,
    vicePrincipal,
    logoUrl,
    exportType,
    entities,
    days,
    maxPeriods,
    schedules,
    classSchedules,
    lessonTimes,
    parseCellData,
    getCellColors,
    studioPrefs,
  } = params;

  const sp: PrintStudioPrefs = { ...DEFAULT_PRINT_STUDIO_PREFS, ...(studioPrefs || {}) };
  const themeTokens = resolvePrintThemeTokens(sp.theme);
  const fontMult = sp.fontScale === "sm" ? 0.9 : sp.fontScale === "lg" ? 1.14 : 1.0;
  const padMult = sp.cellPadding === "tight" ? 0.85 : sp.cellPadding === "spacious" ? 1.15 : 1.0;

  const isTeacher = exportType === "teacher";
  const safeEntities = entities.length > 0 ? entities : [isTeacher ? "ÖĞRETMEN" : "SINIF"];
  const customSub = sp.customSubtitle.trim();
  const leftTitle = sp.leftSignerTitle.trim() || "Müdür Yardımcısı";
  const leftName = sp.leftSignerName.trim() || vicePrincipal || "...................................";
  const rightTitle = sp.rightSignerTitle.trim() || "Okul Müdürü";
  const rightName = sp.rightSignerName.trim() || principal || "...................................";
  const approvalNote = sp.approvalNote.trim();
  const logoMarkup =
    sp.showLogo && logoUrl
      ? `<img class="doc-logo" src="${escapeHtml(logoUrl)}" alt="Okul Logosu" />`
      : "";

  const pagesHtml = safeEntities
    .map((entity, pageIdx) => {
      const totalHours = calculateSchoolEntityHours(
        entity,
        exportType,
        days,
        schedules,
        classSchedules,
      );
      const grid = getEntityDayGrid(entity, exportType, schedules, classSchedules);

      const headerCols = Array.from({ length: maxPeriods })
        .map((_, p) => {
          const t = lessonTimes?.[p];
          const timeStr = sp.showBellTimes && t?.start && t?.end ? `${t.start} - ${t.end}` : "";
          return `<th><div class="p-num">${p + 1}. DERS</div>${
            timeStr ? `<div class="p-time">${escapeHtml(timeStr)}</div>` : ""
          }</th>`;
        })
        .join("");

      const bodyRows = days
        .map((day, rIdx) => {
          const dIdx = day.id - 1;
          const cells = Array.from({ length: maxPeriods })
            .map((_, p) => {
              const raw = grid?.[dIdx]?.[p];
              const parsed = raw ? parseCellData(raw) : null;
              if (!parsed) {
                return `<td class="empty-cell">—</td>`;
              }
              const colors = getCellColors(parsed);
              const secondary = isTeacher
                ? parsed.classes?.join(", ") || parsed.className || ""
                : parsed.teachers?.join(", ") || parsed.teacher || "";
              const room =
                sp.showRoom && parsed.rooms && parsed.rooms.length > 0
                  ? parsed.rooms.join(", ")
                  : "";
              const cellStyle = themeTokens.useCellColors
                ? `background:${colors.hexBg};border-top:2px solid ${colors.hexBorder};`
                : themeTokens.minimalTint
                  ? `background:#f8fafc;border-top:1.5px solid #94a3b8;`
                  : `background:#ffffff;`;
              const subColorStyle = themeTokens.useCellColors
                ? `color:${colors.hexText};`
                : `color:#0f172a;`;
              return `<td class="lesson-cell" style="${cellStyle}">
                <div class="sub" style="${subColorStyle}">${escapeHtml(parsed.subject)}</div>
                ${secondary ? `<div class="sec">${escapeHtml(secondary)}</div>` : ""}
                ${room ? `<div class="room">[${escapeHtml(room)}]</div>` : ""}
              </td>`;
            })
            .join("");

          return `<tr class="${sp.zebraStriping && rIdx % 2 === 1 ? "alt-row" : ""}">
            <td class="day-cell">${escapeHtml(day.name.toLocaleUpperCase("tr-TR"))}</td>
            ${cells}
          </tr>`;
        })
        .join("");

      const titleBadge = isTeacher
        ? `${entity.toLocaleUpperCase("tr-TR")} HAFTALIK DERS PROGRAMI (${totalHours} Saat)`
        : `${entity.toLocaleUpperCase("tr-TR")} SINIFI HAFTALIK DERS PROGRAMI (${totalHours} Saat)`;

      const headerBlock =
        sp.logoPosition === "center"
          ? `<div class="doc-header doc-header-center">
              ${logoMarkup ? `<div class="center-logo-wrap">${logoMarkup}</div>` : ""}
              <div class="doc-titles">
                <div class="doc-school">${escapeHtml((schoolName || "OKUL ADI").toLocaleUpperCase("tr-TR"))}</div>
                <div class="doc-year">${escapeHtml(`${schoolYear || "2026-2027"} EĞİTİM ÖĞRETİM YILI`.toLocaleUpperCase("tr-TR"))}</div>
                <div class="doc-badge">${escapeHtml(titleBadge)}</div>
                ${customSub ? `<div class="doc-custom-sub">${escapeHtml(customSub)}</div>` : ""}
              </div>
            </div>`
          : `<div class="doc-header">
              <div>${sp.logoPosition === "left" ? logoMarkup : ""}</div>
              <div class="doc-titles">
                <div class="doc-school">${escapeHtml((schoolName || "OKUL ADI").toLocaleUpperCase("tr-TR"))}</div>
                <div class="doc-year">${escapeHtml(`${schoolYear || "2026-2027"} EĞİTİM ÖĞRETİM YILI`.toLocaleUpperCase("tr-TR"))}</div>
                <div class="doc-badge">${escapeHtml(titleBadge)}</div>
                ${customSub ? `<div class="doc-custom-sub">${escapeHtml(customSub)}</div>` : ""}
              </div>
              <div style="text-align:right;">${sp.logoPosition === "right" ? logoMarkup : ""}</div>
            </div>`;

      return `<section class="print-page ${pageIdx < safeEntities.length - 1 ? "page-break" : ""}">
        ${headerBlock}
        <table>
          <thead>
            <tr>
              <th class="day-th">GÜN / SAAT</th>
              ${headerCols}
            </tr>
          </thead>
          <tbody>
            ${bodyRows}
          </tbody>
        </table>
        <div class="doc-footer">
          <div class="sig-box">
            <div class="sig-role">${escapeHtml(leftTitle)}</div>
            <div class="sig-name">${escapeHtml(leftName)}</div>
          </div>
          <div class="sig-box">
            ${approvalNote ? `<div class="sig-approval">${escapeHtml(approvalNote)}</div>` : ""}
            <div class="sig-role">${escapeHtml(rightTitle)}</div>
            <div class="sig-name">${escapeHtml(rightName)}</div>
          </div>
        </div>
      </section>`;
    })
    .join("");

  const rowHeightMm = (22 * padMult).toFixed(1);

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>Haftalık Ders Programı</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 8mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
    }
    .print-page { width: 100%; }
    .page-break {
      page-break-after: always;
      break-after: page;
    }
    .doc-header {
      display: grid;
      grid-template-columns: 18mm 1fr 18mm;
      align-items: center;
      gap: 4mm;
      border-bottom: 1.8px solid ${themeTokens.headerBorder};
      padding-bottom: 3mm;
      margin-bottom: 4mm;
    }
    .doc-header-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.5mm;
    }
    .center-logo-wrap { display: flex; justify-content: center; }
    .doc-logo {
      width: 15mm;
      height: 15mm;
      object-fit: contain;
    }
    .doc-titles { text-align: center; }
    .doc-school { font-size: 13pt; font-weight: 800; letter-spacing: 0.03em; }
    .doc-year { font-size: 8.5pt; font-weight: 600; color: #475569; margin-top: 0.8mm; }
    .doc-badge { margin-top: 1.5mm; font-size: 10pt; font-weight: 800; color: ${themeTokens.badgeColor}; }
    .doc-custom-sub { margin-top: 0.6mm; font-size: 8pt; font-weight: 600; color: #475569; }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    th, td {
      border: 0.8px solid ${themeTokens.borderColor};
      text-align: center;
      vertical-align: middle;
      padding: ${(1.5 * padMult).toFixed(2)}mm 1mm;
    }
    th {
      background: ${themeTokens.dayBg};
      color: ${themeTokens.dayText};
      padding: 2mm 1mm;
    }
    .day-th { width: 26mm; font-size: ${(8 * fontMult).toFixed(1)}pt; font-weight: 800; }
    .p-num { font-size: ${(8 * fontMult).toFixed(1)}pt; font-weight: 800; }
    .p-time { font-size: 6.5pt; font-weight: 600; opacity: 0.82; margin-top: 0.5mm; }
    .day-cell {
      background: ${themeTokens.nameCellBg};
      font-weight: 800;
      font-size: ${(8.5 * fontMult).toFixed(1)}pt;
      color: #0f172a;
      height: ${rowHeightMm}mm;
    }
    .alt-row td.empty-cell { background: ${themeTokens.zebraRowBg}; }
    .lesson-cell { height: ${rowHeightMm}mm; line-height: 1.15; }
    .empty-cell { height: ${rowHeightMm}mm; color: #cbd5e1; font-size: 9pt; }
    .sub { font-size: ${(8 * fontMult).toFixed(1)}pt; font-weight: 800; word-break: break-word; }
    .sec { font-size: ${(7.2 * fontMult).toFixed(1)}pt; font-weight: 700; color: #334155; margin-top: 1mm; word-break: break-word; }
    .room { font-size: ${(6.5 * fontMult).toFixed(1)}pt; font-weight: 700; color: ${themeTokens.useCellColors ? "#b45309" : "#475569"}; margin-top: 0.8mm; }
    .doc-footer {
      margin-top: 8mm;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding: 0 22mm;
    }
    .sig-box { text-align: center; min-width: 50mm; }
    .sig-approval { font-size: 8pt; font-weight: 600; color: #475569; margin-bottom: 1.5mm; }
    .sig-role { font-size: 9pt; font-weight: 800; color: #1e293b; }
    .sig-name { margin-top: 7mm; font-size: 8pt; font-weight: 600; color: #475569; }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
}

/**
 * Prints a self-contained HTML document via a hidden iframe so the browser
 * prints ONLY the cleanly formatted sheet with exact @page dimensions and zero
 * modal/overflow clipping or popup blockers.
 */
export function printHtmlViaHiddenIframe(html: string): void {
  if (typeof document === "undefined") return;

  const existing = document.getElementById("__schedule-print-iframe");
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }

  const iframe = document.createElement("iframe");
  iframe.id = "__schedule-print-iframe";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  let triggered = false;
  const triggerPrint = () => {
    if (triggered) return;
    triggered = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (err) {
      console.error("Iframe print error:", err);
      window.print();
    }
    // Remove after print dialog finishes or after fallback delay
    const cleanup = () => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };
    if (iframe.contentWindow) {
      iframe.contentWindow.onafterprint = cleanup;
    }
    window.setTimeout(cleanup, 60000);
  };

  // Wait for any images (school logo) inside iframe before printing, max 800ms
  const imgs = Array.from(doc.querySelectorAll("img"));
  if (imgs.length === 0) {
    window.setTimeout(triggerPrint, 80);
  } else {
    let loaded = 0;
    const onImgDone = () => {
      loaded += 1;
      if (loaded >= imgs.length) {
        window.setTimeout(triggerPrint, 60);
      }
    };
    imgs.forEach((img) => {
      if (img.complete) {
        onImgDone();
      } else {
        img.addEventListener("load", onImgDone, { once: true });
        img.addEventListener("error", onImgDone, { once: true });
      }
    });
    window.setTimeout(triggerPrint, 800);
  }
}
