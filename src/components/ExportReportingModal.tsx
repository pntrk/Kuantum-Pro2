import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Printer,
  FileSpreadsheet,
  ImageIcon,
  QrCode,
  Smartphone,
  Users,
  Book,
  Building2,
  Calendar,
  Check,
  FileText,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Info,
  Search,
  List,
  Grid,
  Clock,
  MapPin,
  Eye,
  Sparkles,
  SlidersHorizontal,
  MessageCircle,
  Share2,
  Copy,
  Send,
  ExternalLink,
  LayoutList,
  Layers,
  Table as TableIcon,
  Download,
  Palette,
} from "lucide-react";
import type ExcelJS from "exceljs";
import { applyTurkishFontToDoc, loadExcelJS, loadPdfKit } from "../utils/exportLoaders";
import { loadLogoImageAsset, resolveSchoolLogoUrl } from "../utils/schoolLogoUtils";
import {
  SchoolViewScope,
  SchoolDisplayMode,
  SchoolPaperSize,
  computeSchoolActiveDays,
  formatSchoolSubject,
  formatSchoolSecondary,
  calculateSchoolEntityHours,
  buildSchoolDaySegments,
  hexToRgbTuple,
  buildMasterSheetPrintHtml,
  buildSingleSchedulesPrintHtml,
  printHtmlViaHiddenIframe,
  resolvePrintThemeTokens,
} from "../utils/schoolMasterSheetUtils";
import { useAppPreferences } from "../hooks/useAppPreferences";
import { PrintStudioPanel } from "./PrintStudioPanel";

interface ExportReportingModalProps {
  isOpen: boolean;
  onClose: () => void;
  schedules: any;
  classSchedules: any;
  teachers: string[];
  classes: string[];
  schoolInfo: any;
  schoolSettings: any;
  shortNames?: Record<string, string>;
  isInline?: boolean;
}

export function ExportReportingModal({
  isOpen,
  onClose,
  schedules,
  classSchedules,
  teachers,
  classes,
  schoolInfo,
  schoolSettings,
  shortNames,
  isInline = false,
}: ExportReportingModalProps) {
  const schoolLogoUrl = resolveSchoolLogoUrl(schoolInfo?.logo);
  const [activeTab, setActiveTab] = useState<"print" | "qr">("print");
  const [exportType, setExportType] = useState<"teacher" | "class" | "school">(
    "teacher",
  );
  const [selectedEntities, setSelectedEntities] = useState<string[]>(
    teachers.length > 0 ? [teachers[0]] : [],
  );
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [isSharingPNG, setIsSharingPNG] = useState(false);
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [copiedNotification, setCopiedNotification] = useState(false);
  const [copiedTextNotification, setCopiedTextNotification] = useState(false);
  const [isMultiSelectOpen, setIsMultiSelectOpen] = useState(false);
  const [showWhatsAppPreview, setShowWhatsAppPreview] = useState(false);
  const [previewImageModalUrl, setPreviewImageModalUrl] = useState<string | null>(null);
  const [previewImageTarget, setPreviewImageTarget] = useState<string>("");
  
  const [schoolSearchQuery, setSchoolSearchQuery] = useState("");
  const [isCompactSchoolView, setIsCompactSchoolView] = useState(false);
  const [schoolViewScope, setSchoolViewScope] = useState<SchoolViewScope>("teacher");
  const [schoolDisplayMode, setSchoolDisplayMode] = useState<SchoolDisplayMode>("abbr");
  const [schoolMergeBlocks, setSchoolMergeBlocks] = useState<boolean>(true);
  const [schoolPaperSize, setSchoolPaperSize] = useState<SchoolPaperSize>("a3");
  const [schoolDayFilter, setSchoolDayFilter] = useState<"all" | number>("all");
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const [mobileScheduleViewMode, setMobileScheduleViewMode] = useState<"cards" | "table">("cards");
  const { printStudioPrefs } = useAppPreferences();
  const printThemeTokens = resolvePrintThemeTokens(printStudioPrefs.theme);
  const [showPrintStudio, setShowPrintStudio] = useState(false);

  const getShortDayName = (fullName: string) => {
    if (!fullName) return "";
    if (fullName.startsWith("Pazartesi")) return "Pzt";
    if (fullName.startsWith("Salı")) return "Sal";
    if (fullName.startsWith("Çarşamba")) return "Çrş";
    if (fullName.startsWith("Perşembe")) return "Prş";
    if (fullName.startsWith("Cumartesi")) return "Cts";
    if (fullName.startsWith("Cuma")) return "Cum";
    if (fullName.startsWith("Pazar")) return "Paz";
    return fullName.slice(0, 3);
  };

  const printRef = useRef<HTMLDivElement>(null);

  // Keep selectedEntities[0] synced when type or lists change
  useEffect(() => {
    if (exportType === "teacher") {
      if (
        selectedEntities.length === 0 ||
        !selectedEntities.every((e) => teachers.includes(e))
      ) {
        setSelectedEntities(teachers.length > 0 ? [teachers[0]] : []);
      }
    } else if (exportType === "class") {
      if (
        selectedEntities.length === 0 ||
        !selectedEntities.every((e) => classes.includes(e))
      ) {
        setSelectedEntities(classes.length > 0 ? [classes[0]] : []);
      }
    }
  }, [exportType, teachers, classes, isOpen]);

  const currentEntityList = exportType === "class" ? classes : teachers;
  const currentEntityIndex = currentEntityList.indexOf(selectedEntities[0] || "");

  const handlePrevEntity = () => {
    if (currentEntityList.length === 0) return;
    const newIdx = currentEntityIndex <= 0 ? currentEntityList.length - 1 : currentEntityIndex - 1;
    setSelectedEntities([currentEntityList[newIdx]]);
  };

  const handleNextEntity = () => {
    if (currentEntityList.length === 0) return;
    const newIdx = (currentEntityIndex + 1) % currentEntityList.length;
    setSelectedEntities([currentEntityList[newIdx]]);
  };

  let activeDays = schoolSettings?.weekDays?.filter((d: any) => d.active) || [];
  
  // Ensure Cumartesi (Saturday - id: 6) is included as requested
  if (!activeDays.find((d: any) => d.id === 6)) {
    const saturday = schoolSettings?.weekDays?.find((d: any) => d.id === 6) || { id: 6, name: 'Cumartesi', active: true, periods: 9 };
    activeDays.push({ ...saturday, active: true });
  }

  // Ensure Pazar (Sunday - id: 7) is included if there's data for it (optional, but let's stick to Cumartesi for now as requested)

  // Ensure at least 9 periods for all active days to satisfy the 9-hour requirement
  activeDays = activeDays.map((d: any) => ({ ...d, periods: Math.max(d.periods || 0, 9) }));
  
  // Sort days by ID to ensure correct order (Pazartesi to Cumartesi)
  activeDays.sort((a: any, b: any) => a.id - b.id);

  const maxPeriods = Math.max(...activeDays.map((d: any) => d.periods), 9);

  // Real active days & per-day periods for School Master Sheet (no phantom empty days/periods)
  const schoolActiveDays = computeSchoolActiveDays(
    schoolSettings,
    schedules,
    classSchedules,
  );
  const visibleSchoolDays =
    schoolDayFilter === "all"
      ? schoolActiveDays
      : schoolActiveDays.filter((d) => d.id === schoolDayFilter).length > 0
        ? schoolActiveDays.filter((d) => d.id === schoolDayFilter)
        : schoolActiveDays;
  const schoolDayFilterLabel =
    schoolDayFilter !== "all"
      ? visibleSchoolDays[0]?.name || ""
      : "";
  const schoolAllEntities = schoolViewScope === "teacher" ? teachers : classes;
  const filteredSchoolEntities = schoolAllEntities.filter((item) =>
    item
      .toLocaleLowerCase("tr-TR")
      .includes(schoolSearchQuery.trim().toLocaleLowerCase("tr-TR")),
  );
  const schoolScopeHeaderTitle =
    schoolViewScope === "teacher"
      ? "OKUL GENELİ ÖĞRETMEN ÇARŞAF LİSTESİ"
      : "OKUL GENELİ SINIF ÇARŞAF LİSTESİ";
  const schoolTotalVisiblePeriods = visibleSchoolDays.reduce(
    (acc, d) => acc + d.periods,
    0,
  );

  // Auto-select user's current real calendar/device day of week when modal opens or activeDays change
  useEffect(() => {
    if (!isOpen || !activeDays || activeDays.length === 0) return;

    const todayJsDay = new Date().getDay(); // 0 = Pazar, 1 = Pazartesi, ..., 6 = Cumartesi
    const targetDayId = todayJsDay === 0 ? 7 : todayJsDay;

    const dayNameMap: Record<number, string> = {
      1: "Pazartesi",
      2: "Salı",
      3: "Çarşamba",
      4: "Perşembe",
      5: "Cuma",
      6: "Cumartesi",
      7: "Pazar",
    };
    const targetName = dayNameMap[targetDayId];

    const dayIdxInActive = activeDays.findIndex(
      (d: any) =>
        d.id === targetDayId ||
        (targetName &&
          d.name?.toLowerCase().startsWith(targetName.toLowerCase())),
    );

    if (dayIdxInActive !== -1) {
      setSelectedDayIndex(dayIdxInActive);
    } else {
      setSelectedDayIndex(0);
    }
  }, [isOpen, schoolSettings?.weekDays]);

  const parseCellData = (valStr: any) => {
    if (!valStr) return null;
    if (typeof valStr === "object") {
      const subject = valStr.subject || valStr.lessonName || valStr.name || "";
      const classes = valStr.classes || (valStr.className ? [valStr.className] : []);
      const teachers = valStr.teachers || (valStr.teacher ? [valStr.teacher] : []);
      const rooms = valStr.rooms || (valStr.room ? [valStr.room] : []);
      return {
        subject,
        classes,
        teachers,
        rooms,
        time: valStr.time || "",
        teacher: teachers[0] || valStr.teacher || "",
        room: rooms[0] || valStr.room || "",
        className: classes[0] || valStr.className || "",
        isElective: !!valStr.isElective,
      };
    }
    if (typeof valStr !== "string") return null;
    try {
      const parsed = JSON.parse(valStr);
      if (typeof parsed === "object" && parsed !== null) {
        const subject = parsed.subject || parsed.lessonName || parsed.name || "";
        const classes = parsed.classes || (parsed.className ? [parsed.className] : []);
        const teachers = parsed.teachers || (parsed.teacher ? [parsed.teacher] : []);
        const rooms = parsed.rooms || (parsed.room ? [parsed.room] : []);
        return {
          subject,
          classes,
          teachers,
          rooms,
          time: parsed.time || "",
          teacher: teachers[0] || parsed.teacher || "",
          room: rooms[0] || parsed.room || "",
          className: classes[0] || parsed.className || "",
          isElective: !!parsed.isElective,
        };
      }
      return {
        subject: String(parsed),
        classes: [],
        teachers: [],
        rooms: [],
        time: "",
        teacher: "",
        room: "",
        className: "",
        isElective: false,
      };
    } catch {
      return {
        subject: valStr,
        classes: [],
        teachers: [],
        rooms: [],
        time: "",
        teacher: "",
        room: "",
        className: "",
        isElective: false,
      };
    }
  };

  // Calculate total scheduled hours for the currently selected entity
  const calculateEntityTotalHours = (entity: string) => {
    if (!entity) return 0;
    const isTeacher = exportType === "teacher";
    const dataSource = isTeacher ? schedules[entity] : classSchedules[entity];
    if (!dataSource) return 0;

    let total = 0;
    activeDays.forEach((day: any) => {
      const dIdx = day.id - 1;
      for (let p = 0; p < day.periods; p++) {
        if (dataSource[dIdx]?.[p]) total++;
      }
    });
    return total;
  };

  // Helper for adaptive cell typography scaling based on text lengths
  const getAdaptiveCellTypography = (
    subject: string,
    secondary: string,
    hasRoom: boolean,
  ) => {
    const sub = subject?.trim() || "";
    const sec = secondary?.trim() || "";
    const subLen = sub.length;
    const secLen = sec.length;

    // Adaptive Subject font class (Tailwind responsive) and export sizes
    let subjectStyle =
      "text-[10.5px] xs:text-[11px] sm:text-xs md:text-sm font-black text-indigo-950 leading-tight";
    let jsPdfSubjectSize = 9.5;
    let canvasSubjectSize = 12;

    if (subLen > 28) {
      subjectStyle =
        "text-[6.5px] xs:text-[7px] sm:text-[8px] md:text-[9px] font-bold text-indigo-950 leading-[1.05] tracking-tighter";
      jsPdfSubjectSize = 6.0;
      canvasSubjectSize = 8;
    } else if (subLen > 20) {
      subjectStyle =
        "text-[7.5px] xs:text-[8px] sm:text-[9px] md:text-[10px] font-bold text-indigo-950 leading-[1.08] tracking-tight";
      jsPdfSubjectSize = 6.8;
      canvasSubjectSize = 9;
    } else if (subLen > 14) {
      subjectStyle =
        "text-[8.5px] xs:text-[9px] sm:text-[10px] md:text-[11px] font-extrabold text-indigo-950 leading-[1.12] tracking-tight";
      jsPdfSubjectSize = 7.6;
      canvasSubjectSize = 10;
    } else if (subLen > 8) {
      subjectStyle =
        "text-[9.5px] xs:text-[10px] sm:text-[11px] md:text-[12px] font-black text-indigo-950 leading-tight";
      jsPdfSubjectSize = 8.5;
      canvasSubjectSize = 11;
    }

    // Adaptive Secondary font class (classes / teachers)
    let secondaryStyle =
      "text-[8.5px] sm:text-[9.5px] md:text-[10.5px] font-bold text-indigo-900 leading-tight";
    let jsPdfSecondarySize = 8.0;
    let canvasSecondarySize = 10;

    if (secLen > 22) {
      secondaryStyle =
        "text-[5.5px] xs:text-[6px] sm:text-[7px] md:text-[7.5px] font-semibold text-slate-700 leading-[1.05] tracking-tighter";
      jsPdfSecondarySize = 5.6;
      canvasSecondarySize = 7.5;
    } else if (secLen > 14) {
      secondaryStyle =
        "text-[6.5px] xs:text-[7px] sm:text-[8px] md:text-[8.5px] font-semibold text-slate-700 leading-tight tracking-tight";
      jsPdfSecondarySize = 6.6;
      canvasSecondarySize = 8.5;
    } else if (secLen > 8) {
      secondaryStyle =
        "text-[7.5px] xs:text-[8px] sm:text-[8.5px] md:text-[9.5px] font-bold text-indigo-900 leading-tight";
      jsPdfSecondarySize = 7.2;
      canvasSecondarySize = 9.5;
    }

    if (hasRoom && (subLen > 12 || secLen > 12)) {
      jsPdfSubjectSize = Math.max(5.8, jsPdfSubjectSize - 0.4);
      jsPdfSecondarySize = Math.max(5.4, jsPdfSecondarySize - 0.4);
      canvasSubjectSize = Math.max(8.0, canvasSubjectSize - 1);
      canvasSecondarySize = Math.max(7.0, canvasSecondarySize - 1);
    }

    return {
      subjectStyle,
      secondaryStyle,
      jsPdfSubjectSize,
      jsPdfSecondarySize,
      canvasSubjectSize,
      canvasSecondarySize,
    };
  };

  // Helper for school chart adaptive typography
  const getAdaptiveSchoolTypography = (subject: string, classesStr: string) => {
    const sub = (subject || "").trim();
    const cls = (classesStr || "").trim();
    const subLen = sub.length;
    const clsLen = cls.length;

    let subClass = "text-[9.5px] font-black text-indigo-950 leading-tight";
    let clsClass = "text-[8.5px] font-bold text-slate-700 leading-tight";
    let jsPdfSize = 6.5;

    if (subLen > 24 || clsLen > 24) {
      subClass = "text-[6.5px] font-bold text-indigo-950 leading-[1.05] tracking-tighter";
      clsClass = "text-[6px] font-semibold text-slate-600 leading-[1.05] tracking-tighter";
      jsPdfSize = 4.5;
    } else if (subLen > 16 || clsLen > 16) {
      subClass = "text-[7.5px] font-bold text-indigo-950 leading-[1.08] tracking-tight";
      clsClass = "text-[6.5px] font-semibold text-slate-600 leading-[1.08] tracking-tight";
      jsPdfSize = 5.0;
    } else if (subLen > 8 || clsLen > 8) {
      subClass = "text-[8.5px] font-extrabold text-indigo-950 leading-tight";
      clsClass = "text-[7.5px] font-bold text-slate-700 leading-tight";
      jsPdfSize = 5.8;
    }

    return { subClass, clsClass, jsPdfSize };
  };

  // Color theme palettes for vibrant, harmonious schedule cells
  const COLOR_PALETTES = [
    // 0: Sky (Matematik / Geometri)
    { bg: "bg-sky-50/95", hoverBg: "hover:bg-sky-100/95", border: "border-sky-300/80", accentBorder: "border-t-2 border-t-sky-500", text: "text-sky-950", tagBg: "bg-sky-100/95", tagText: "text-sky-950", tagBorder: "border-sky-300/80", hexBg: "#f0f9ff", hexText: "#0c4a6e", hexBorder: "#7dd3fc" },
    // 1: Rose (Türkçe / Türk Dili ve Edebiyatı)
    { bg: "bg-rose-50/95", hoverBg: "hover:bg-rose-100/95", border: "border-rose-300/80", accentBorder: "border-t-2 border-t-rose-500", text: "text-rose-950", tagBg: "bg-rose-100/95", tagText: "text-rose-950", tagBorder: "border-rose-300/80", hexBg: "#fff1f2", hexText: "#881337", hexBorder: "#fda4af" },
    // 2: Emerald (Fen / Fizik / Kimya / Biyoloji)
    { bg: "bg-emerald-50/95", hoverBg: "hover:bg-emerald-100/95", border: "border-emerald-300/80", accentBorder: "border-t-2 border-t-emerald-500", text: "text-emerald-950", tagBg: "bg-emerald-100/95", tagText: "text-emerald-950", tagBorder: "border-emerald-300/80", hexBg: "#ecfdf5", hexText: "#064e3b", hexBorder: "#6ee7b7" },
    // 3: Amber (Tarih / Coğrafya / Sosyal Bilgiler / İnkılap)
    { bg: "bg-amber-50/95", hoverBg: "hover:bg-amber-100/95", border: "border-amber-300/80", accentBorder: "border-t-2 border-t-amber-500", text: "text-amber-950", tagBg: "bg-amber-100/95", tagText: "text-amber-950", tagBorder: "border-amber-300/80", hexBg: "#fffbeb", hexText: "#78350f", hexBorder: "#fcd34d" },
    // 4: Purple (İngilizce / Almanca / Yabancı Diller)
    { bg: "bg-purple-50/95", hoverBg: "hover:bg-purple-100/95", border: "border-purple-300/80", accentBorder: "border-t-2 border-t-purple-500", text: "text-purple-950", tagBg: "bg-purple-100/95", tagText: "text-purple-950", tagBorder: "border-purple-300/80", hexBg: "#faf5ff", hexText: "#581c87", hexBorder: "#d8b4fe" },
    // 5: Teal (Din Kültürü / Ahlak Bilgisi / Siyer)
    { bg: "bg-teal-50/95", hoverBg: "hover:bg-teal-100/95", border: "border-teal-300/80", accentBorder: "border-t-2 border-t-teal-500", text: "text-teal-950", tagBg: "bg-teal-100/95", tagText: "text-teal-950", tagBorder: "border-teal-300/80", hexBg: "#f0fdfa", hexText: "#134e4a", hexBorder: "#5eead4" },
    // 6: Lime (Beden Eğitimi / Spor / Oyun)
    { bg: "bg-lime-50/95", hoverBg: "hover:bg-lime-100/95", border: "border-lime-300/80", accentBorder: "border-t-2 border-t-lime-500", text: "text-lime-950", tagBg: "bg-lime-100/95", tagText: "text-lime-950", tagBorder: "border-lime-300/80", hexBg: "#f7fee7", hexText: "#365314", hexBorder: "#bef264" },
    // 7: Fuchsia (Görsel Sanatlar / Müzik / Resim)
    { bg: "bg-fuchsia-50/95", hoverBg: "hover:bg-fuchsia-100/95", border: "border-fuchsia-300/80", accentBorder: "border-t-2 border-t-fuchsia-500", text: "text-fuchsia-950", tagBg: "bg-fuchsia-100/95", tagText: "text-fuchsia-950", tagBorder: "border-fuchsia-300/80", hexBg: "#fdf4ff", hexText: "#701a75", hexBorder: "#f0abfc" },
    // 8: Indigo (Rehberlik / Kariyer Planlama / Genel)
    { bg: "bg-indigo-50/95", hoverBg: "hover:bg-indigo-100/95", border: "border-indigo-300/80", accentBorder: "border-t-2 border-t-indigo-500", text: "text-indigo-950", tagBg: "bg-indigo-100/95", tagText: "text-indigo-950", tagBorder: "border-indigo-300/80", hexBg: "#eef2ff", hexText: "#312e81", hexBorder: "#a5b4fc" },
    // 9: Cyan (Bilişim / Kodlama / Yazılım / Teknoloji)
    { bg: "bg-cyan-50/95", hoverBg: "hover:bg-cyan-100/95", border: "border-cyan-300/80", accentBorder: "border-t-2 border-t-cyan-500", text: "text-cyan-950", tagBg: "bg-cyan-100/95", tagText: "text-cyan-950", tagBorder: "border-cyan-300/80", hexBg: "#ecfeff", hexText: "#164e63", hexBorder: "#67e8f9" },
    // 10: Orange (Seçmeli Dersler / Kulüpler)
    { bg: "bg-orange-50/95", hoverBg: "hover:bg-orange-100/95", border: "border-orange-300/80", accentBorder: "border-t-2 border-t-orange-500", text: "text-orange-950", tagBg: "bg-orange-100/95", tagText: "text-orange-950", tagBorder: "border-orange-300/80", hexBg: "#fff7ed", hexText: "#7c2d12", hexBorder: "#fdba74" },
    // 11: Violet (Felsefe / Mantık / Psikoloji / Sosyoloji)
    { bg: "bg-violet-50/95", hoverBg: "hover:bg-violet-100/95", border: "border-violet-300/80", accentBorder: "border-t-2 border-t-violet-500", text: "text-violet-950", tagBg: "bg-violet-100/95", tagText: "text-violet-950", tagBorder: "border-violet-300/80", hexBg: "#f5f3ff", hexText: "#4c1d95", hexBorder: "#c4b5fd" },
  ];

  const CLASSIC_THEME = {
    bg: "bg-indigo-50/30",
    hoverBg: "hover:bg-indigo-50/60",
    border: "border-slate-300/80",
    accentBorder: "border-t-2 border-t-indigo-400/60",
    text: "text-indigo-950",
    tagBg: "bg-white/95",
    tagText: "text-indigo-950",
    tagBorder: "border-indigo-200/80",
    hexBg: "#eef2ff",
    hexText: "#1e1b4b",
    hexBorder: "#cbd5e1",
  };

  const getHashIndex = (str: string, modulo: number) => {
    if (!str) return 0;
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) + hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash) % modulo;
  };

  const getCellColorTheme = (
    subject: string,
    classes?: string[],
    teachers?: string[],
    teacher?: string,
    isElective?: boolean,
    forcedExportType?: "teacher" | "class" | "school"
  ) => {
    const currentType = forcedExportType || exportType;

    // 1. Öğretmen ders programı seçiliyse -> Sınıflara göre otomatik renklendirme
    if (currentType === "teacher") {
      const clsStr = (classes && classes.length > 0 ? classes.join(", ") : "").trim();
      if (clsStr) {
        const idx = getHashIndex(clsStr, COLOR_PALETTES.length);
        return COLOR_PALETTES[idx];
      }
    }

    // 2. Sınıf ders programı seçiliyse -> Öğretmene göre otomatik renklendirme
    if (currentType === "class") {
      const teacherStr = (teachers && teachers.length > 0 ? teachers.join(", ") : teacher || "").trim();
      if (teacherStr) {
        const idx = getHashIndex(teacherStr, COLOR_PALETTES.length);
        return COLOR_PALETTES[idx];
      }
    }

    // 3. Okul çarşaf listesi veya genel durum -> Derslere göre otomatik renklendirme
    if (isElective) return COLOR_PALETTES[10]; // Orange
    const norm = (subject || "").toLowerCase().trim();
    if (!norm) return CLASSIC_THEME;

    if (norm.includes("matematik") || norm.includes("geometri") || norm.includes("mat")) return COLOR_PALETTES[0]; // Sky
    if (norm.includes("türkçe") || norm.includes("edebiyat") || norm.includes("türk dili") || norm.includes("tdb")) return COLOR_PALETTES[1]; // Rose
    if (norm.includes("fen") || norm.includes("fizik") || norm.includes("kimya") || norm.includes("biyoloji")) return COLOR_PALETTES[2]; // Emerald
    if (norm.includes("sosyal") || norm.includes("tarih") || norm.includes("coğrafya") || norm.includes("inkılap") || norm.includes("çağdaş")) return COLOR_PALETTES[3]; // Amber
    if (norm.includes("ingilizce") || norm.includes("yabancı") || norm.includes("almanca") || norm.includes("fransızca") || norm.includes("ing")) return COLOR_PALETTES[4]; // Purple
    if (norm.includes("din") || norm.includes("ahlak") || norm.includes("siyer") || norm.includes("kuran") || norm.includes("peygamber")) return COLOR_PALETTES[5]; // Teal
    if (norm.includes("beden") || norm.includes("spor") || norm.includes("oyun") || norm.includes("fiziki")) return COLOR_PALETTES[6]; // Lime
    if (norm.includes("görsel") || norm.includes("müzik") || norm.includes("resim") || norm.includes("sanat") || norm.includes("drama")) return COLOR_PALETTES[7]; // Fuchsia
    if (norm.includes("rehberlik") || norm.includes("kariyer") || norm.includes("sosyal etkinlik")) return COLOR_PALETTES[8]; // Indigo
    if (norm.includes("bilişim") || norm.includes("kodlama") || norm.includes("robotik") || norm.includes("yazılım") || norm.includes("teknoloji")) return COLOR_PALETTES[9]; // Cyan
    if (norm.includes("felsefe") || norm.includes("mantık") || norm.includes("sosyoloji") || norm.includes("psikoloji")) return COLOR_PALETTES[11]; // Violet

    const idx = getHashIndex(subject, COLOR_PALETTES.length);
    return COLOR_PALETTES[idx];
  };

  // Helper function to render high-resolution canvas for image exports
  const createRenderedCanvas = async () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const logoAsset = await loadLogoImageAsset(schoolLogoUrl);
    const scale = 2; // Crisp Retina scale
    const numPeriods = maxPeriods;
    const numDays = activeDays.length;
    const fontFamily = '"Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif';
    const drawFittedText = (
      text: string,
      x: number,
      y: number,
      maxWidth: number,
      weight: string,
      startPx: number,
      minPx: number,
      align: CanvasTextAlign = "center",
    ) => {
      if (!text) return;
      let size = startPx;
      ctx.textAlign = align;
      ctx.font = `${weight} ${size}px ${fontFamily}`;
      while (ctx.measureText(text).width > maxWidth && size > minPx) {
        size = Math.round((size - 0.35) * 100) / 100;
        ctx.font = `${weight} ${size}px ${fontFamily}`;
      }
      ctx.fillText(text, x, y);
    };

    if (exportType === "school") {
      const targetEntities =
        filteredSchoolEntities.length > 0
          ? filteredSchoolEntities
          : schoolAllEntities;
      const colWidth =
        visibleSchoolDays.length === 1
          ? 124
          : schoolDisplayMode === "abbr"
            ? isCompactSchoolView
              ? 68
              : 84
            : isCompactSchoolView
              ? 92
              : 112;
      const rowHeight = isCompactSchoolView ? 38 : 44;
      const headerHeight = 148;
      const tableHeaderHeight = 46;
      const footerHeight = 96;
      const nameColWidth = schoolViewScope === "teacher" ? 186 : 112;
      const hoursColWidth = 46;
      const totalPeriodCols = visibleSchoolDays.reduce(
        (sum, d) => sum + d.periods,
        0,
      );

      const totalWidth =
        40 + nameColWidth + hoursColWidth + totalPeriodCols * colWidth + 40;
      const totalHeight =
        headerHeight +
        tableHeaderHeight +
        Math.max(1, targetEntities.length) * rowHeight +
        footerHeight;

      canvas.width = totalWidth * scale;
      canvas.height = totalHeight * scale;
      ctx.scale(scale, scale);

      // Background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, totalWidth, totalHeight);

      if (logoAsset) {
        const maxLogoPx = 76;
        const ratio = Math.min(maxLogoPx / logoAsset.width, maxLogoPx / logoAsset.height);
        const drawW = logoAsset.width * ratio;
        const drawH = logoAsset.height * ratio;
        ctx.drawImage(logoAsset.img, 40, 22 + (maxLogoPx - drawH) / 2, drawW, drawH);
      }

      // Header Title
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 21px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText(
        (schoolInfo.name || "OKUL ADI").toLocaleUpperCase("tr-TR"),
        totalWidth / 2,
        46,
      );

      ctx.fillStyle = "#475569";
      ctx.font = `600 13px ${fontFamily}`;
      ctx.fillText(
        `${schoolInfo.year || "2026-2027"} EĞİTİM ÖĞRETİM YILI`.toLocaleUpperCase("tr-TR"),
        totalWidth / 2,
        69,
      );

      const subtitle = schoolDayFilterLabel
        ? `${schoolScopeHeaderTitle} — ${schoolDayFilterLabel.toLocaleUpperCase("tr-TR")}`
        : schoolScopeHeaderTitle;

      ctx.fillStyle = "#312e81";
      ctx.font = `800 15px ${fontFamily}`;
      ctx.fillText(subtitle, totalWidth / 2, 100);

      // Divider under header
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(40, 122);
      ctx.lineTo(totalWidth - 40, 122);
      ctx.stroke();

      // Table Header
      const startY = headerHeight;
      const startX = 40;

      // Corner header cell (Name)
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(startX, startY, nameColWidth, tableHeaderHeight);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1;
      ctx.strokeRect(startX, startY, nameColWidth, tableHeaderHeight);

      ctx.fillStyle = "#ffffff";
      ctx.font = `800 12px ${fontFamily}`;
      ctx.textAlign = "left";
      ctx.fillText(
        schoolViewScope === "teacher" ? "ÖĞRETMEN" : "SINIF",
        startX + 10,
        startY + 27,
      );

      // Hours header cell
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(startX + nameColWidth, startY, hoursColWidth, tableHeaderHeight);
      ctx.strokeRect(startX + nameColWidth, startY, hoursColWidth, tableHeaderHeight);
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 11px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText("SAAT", startX + nameColWidth + hoursColWidth / 2, startY + 27);

      let curX = startX + nameColWidth + hoursColWidth;
      visibleSchoolDays.forEach((day, dIdx) => {
        const dayWidth = day.periods * colWidth;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(curX, startY, dayWidth, 23);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1;
        ctx.strokeRect(curX, startY, dayWidth, 23);

        ctx.fillStyle = "#ffffff";
        ctx.font = `800 11.5px ${fontFamily}`;
        ctx.textAlign = "center";
        ctx.fillText(day.name.toLocaleUpperCase("tr-TR"), curX + dayWidth / 2, startY + 15);

        for (let p = 0; p < day.periods; p++) {
          const pX = curX + p * colWidth;
          ctx.fillStyle = "#f1f5f9";
          ctx.fillRect(pX, startY + 23, colWidth, 23);
          ctx.strokeStyle = "#cbd5e1";
          ctx.lineWidth = 1;
          ctx.strokeRect(pX, startY + 23, colWidth, 23);

          const startTime = schoolSettings?.lessonTimes?.[p]?.start || "";
          ctx.fillStyle = "#0f172a";
          ctx.font = `800 10.5px ${fontFamily}`;
          ctx.fillText(`${p + 1}.`, pX + colWidth / 2, startY + (startTime ? 34 : 38));
          if (startTime) {
            ctx.fillStyle = "#64748b";
            ctx.font = `500 8px ${fontFamily}`;
            ctx.fillText(startTime, pX + colWidth / 2, startY + 43);
          }
        }

        if (dIdx < visibleSchoolDays.length - 1) {
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(curX + dayWidth, startY);
          ctx.lineTo(curX + dayWidth, startY + tableHeaderHeight);
          ctx.stroke();
        }
        curX += dayWidth;
      });

      // Table Rows
      targetEntities.forEach((entity, eIdx) => {
        const rowY = startY + tableHeaderHeight + eIdx * rowHeight;
        const entityHours = calculateSchoolEntityHours(
          entity,
          schoolViewScope,
          visibleSchoolDays,
          schedules,
          classSchedules,
        );

        // Name cell
        ctx.fillStyle = eIdx % 2 === 0 ? "#f8fafc" : "#f1f5f9";
        ctx.fillRect(startX, rowY, nameColWidth, rowHeight);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1;
        ctx.strokeRect(startX, rowY, nameColWidth, rowHeight);
        ctx.fillStyle = "#0f172a";
        drawFittedText(
          entity,
          startX + 10,
          rowY + rowHeight / 2 + 4,
          nameColWidth - 18,
          "800",
          11.5,
          7.5,
          "left",
        );

        // Hours cell
        ctx.fillStyle = eIdx % 2 === 0 ? "#f8fafc" : "#f1f5f9";
        ctx.fillRect(startX + nameColWidth, rowY, hoursColWidth, rowHeight);
        ctx.strokeRect(startX + nameColWidth, rowY, hoursColWidth, rowHeight);
        ctx.fillStyle = "#334155";
        ctx.font = `700 10.5px ${fontFamily}`;
        ctx.textAlign = "center";
        ctx.fillText(
          `${entityHours}`,
          startX + nameColWidth + hoursColWidth / 2,
          rowY + rowHeight / 2 + 4,
        );

        // Strong divider after Hours col
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(startX + nameColWidth + hoursColWidth, rowY);
        ctx.lineTo(startX + nameColWidth + hoursColWidth, rowY + rowHeight);
        ctx.stroke();

        let cellX = startX + nameColWidth + hoursColWidth;
        visibleSchoolDays.forEach((day, dIdx) => {
          const segments = buildSchoolDaySegments(
            entity,
            day,
            schoolViewScope,
            schedules,
            classSchedules,
            parseCellData,
            schoolMergeBlocks,
          );
          segments.forEach((seg) => {
            const segWidth = seg.colSpan * colWidth;
            if (seg.data) {
              const colorTheme = getCellColorTheme(
                seg.data.subject,
                seg.data.classes,
                seg.data.teachers,
                seg.data.teacher,
                seg.data.isElective,
                "school",
              );
              ctx.fillStyle = colorTheme.hexBg;
              ctx.fillRect(cellX, rowY, segWidth, rowHeight);
              ctx.strokeStyle = "#cbd5e1";
              ctx.lineWidth = 1;
              ctx.strokeRect(cellX, rowY, segWidth, rowHeight);

              // Top color accent line
              ctx.fillStyle = colorTheme.hexBorder;
              ctx.fillRect(cellX + 0.5, rowY + 0.5, segWidth - 1, 2.5);

              const sub = formatSchoolSubject(
                seg.data.subject,
                shortNames,
                schoolDisplayMode,
              );
              const sec = formatSchoolSecondary(
                seg.data,
                schoolViewScope,
                shortNames,
                schoolDisplayMode,
              );

              ctx.fillStyle = colorTheme.hexText;
              drawFittedText(
                sub,
                cellX + segWidth / 2,
                rowY + (sec ? rowHeight * 0.44 : rowHeight * 0.58),
                segWidth - 10,
                "800",
                seg.colSpan >= 2 ? 11.2 : 10,
                6.5,
                "center",
              );

              if (sec) {
                ctx.fillStyle = "#334155";
                drawFittedText(
                  sec,
                  cellX + segWidth / 2,
                  rowY + rowHeight * 0.77,
                  segWidth - 10,
                  "700",
                  seg.colSpan >= 2 ? 9.8 : 8.8,
                  6.0,
                  "center",
                );
              }
            } else {
              ctx.fillStyle = eIdx % 2 === 0 ? "#ffffff" : "#f8fafc";
              ctx.fillRect(cellX, rowY, segWidth, rowHeight);
              ctx.strokeStyle = "#e2e8f0";
              ctx.lineWidth = 1;
              ctx.strokeRect(cellX, rowY, segWidth, rowHeight);

              ctx.fillStyle = "#cbd5e1";
              ctx.font = `10px ${fontFamily}`;
              ctx.textAlign = "center";
              ctx.fillText("·", cellX + segWidth / 2, rowY + rowHeight / 2 + 4);
            }

            if (seg.isDayEnd && dIdx < visibleSchoolDays.length - 1) {
              ctx.strokeStyle = "#475569";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(cellX + segWidth, rowY);
              ctx.lineTo(cellX + segWidth, rowY + rowHeight);
              ctx.stroke();
            }

            cellX += segWidth;
          });
        });
      });

      // Signatures footer
      const sigY = totalHeight - 52;
      ctx.fillStyle = "#1e293b";
      ctx.font = `800 12px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText("Müdür Yardımcısı", 180, sigY);
      ctx.fillText("Okul Müdürü", totalWidth - 180, sigY);

      ctx.fillStyle = "#475569";
      ctx.font = `600 11px ${fontFamily}`;
      ctx.fillText(
        schoolInfo.vicePrincipal || "...........................",
        180,
        sigY + 24,
      );
      ctx.fillText(
        schoolInfo.principal || "...........................",
        totalWidth - 180,
        sigY + 24,
      );

      return canvas;
    } else {
      // Teacher or Class Schedule Single Timetable
      const isTeacher = exportType === "teacher";
      const entityName =
        selectedEntities[0] || (isTeacher ? "ÖĞRETMEN" : "SINIF");
      const cellWidth = 120;
      const cellHeight = 65;
      const dayColWidth = 110;
      const headerHeight = 160;
      const footerHeight = 120;

      const totalWidth = 40 + dayColWidth + maxPeriods * cellWidth + 40;
      const totalHeight =
        headerHeight + activeDays.length * cellHeight + footerHeight;

      canvas.width = totalWidth * scale;
      canvas.height = totalHeight * scale;
      ctx.scale(scale, scale);

      // Background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, totalWidth, totalHeight);

      if (logoAsset) {
        const maxLogoPx = 82;
        const ratio = Math.min(maxLogoPx / logoAsset.width, maxLogoPx / logoAsset.height);
        const drawW = logoAsset.width * ratio;
        const drawH = logoAsset.height * ratio;
        ctx.drawImage(logoAsset.img, 40, 20 + (maxLogoPx - drawH) / 2, drawW, drawH);
      }

      // Header Title
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        (schoolInfo.name || "OKUL ADI").toLocaleUpperCase("tr-TR"),
        totalWidth / 2,
        45,
      );

      ctx.fillStyle = "#475569";
      ctx.font = "600 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${schoolInfo.year || ""} EĞİTİM ÖĞRETİM YILI`.toLocaleUpperCase(
          "tr-TR",
        ),
        totalWidth / 2,
        70,
      );

      // Badge
      ctx.fillStyle = "#eef2ff";
      ctx.beginPath();
      ctx.roundRect(totalWidth / 2 - 200, 85, 400, 36, 18);
      ctx.fill();
      ctx.strokeStyle = "#c7d2fe";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#312e81";
      ctx.font = "bold 14px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        isTeacher
          ? `${entityName.toLocaleUpperCase("tr-TR")} HAFTALIK DERS PROGRAMI`
          : `${entityName.toLocaleUpperCase("tr-TR")} SINIFI HAFTALIK DERS PROGRAMI`,
        totalWidth / 2,
        108,
      );

      // Timetable Table Header
      const startY = 140;
      const startX = 40;

      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(startX, startY, dayColWidth, 34);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1;
      ctx.strokeRect(startX, startY, dayColWidth, 34);

      ctx.fillStyle = "#1e293b";
      ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Gün", startX + dayColWidth / 2, startY + 21);

      for (let p = 0; p < maxPeriods; p++) {
        const pX = startX + dayColWidth + p * cellWidth;
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(pX, startY, cellWidth, 34);
        ctx.strokeRect(pX, startY, cellWidth, 34);

        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
        ctx.fillText(`${p + 1}. Ders`, pX + cellWidth / 2, startY + 16);

        const timeStr = schoolSettings?.lessonTimes?.[p]
          ? `${schoolSettings.lessonTimes[p].start}-${schoolSettings.lessonTimes[p].end}`
          : "";
        ctx.fillStyle = "#64748b";
        ctx.font = "500 9px system-ui, -apple-system, sans-serif";
        ctx.fillText(timeStr, pX + cellWidth / 2, startY + 28);
      }

      // Rows for active days
      activeDays.forEach((day: any, dIdx: number) => {
        const rowY = startY + 34 + dIdx * cellHeight;

        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(startX, rowY, dayColWidth, cellHeight);
        ctx.strokeRect(startX, rowY, dayColWidth, cellHeight);

        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          day.name,
          startX + dayColWidth / 2,
          rowY + cellHeight / 2 + 4,
        );

        for (let p = 0; p < maxPeriods; p++) {
          const cellX = startX + dayColWidth + p * cellWidth;
          const val = isTeacher
            ? schedules[selectedEntities[0]]?.[day.id - 1]?.[p]
            : classSchedules[selectedEntities[0]]?.[day.id - 1]?.[p];
          const parsed = parseCellData(val);

          if (parsed) {
            const colorTheme = getCellColorTheme(
              parsed.subject,
              parsed.classes,
              parsed.teachers,
              parsed.teacher,
              parsed.isElective,
              exportType
            );
            ctx.fillStyle = colorTheme.hexBg;
            ctx.fillRect(cellX, rowY, cellWidth, cellHeight);
            ctx.strokeStyle = colorTheme.hexBorder;
            ctx.strokeRect(cellX, rowY, cellWidth, cellHeight);

            const subject = parsed.subject || "";
            const secondary = isTeacher
              ? parsed.classes?.join(", ") || ""
              : parsed.teachers?.join(", ") || "";
            const room =
              parsed.rooms && parsed.rooms.length > 0
                ? `[${parsed.rooms.join(", ")}]`
                : "";

            const { canvasSubjectSize, canvasSecondarySize } =
              getAdaptiveCellTypography(subject, secondary, !!room);

            ctx.fillStyle = colorTheme.hexText;
            drawFittedText(subject, cellX + cellWidth / 2, rowY + (room ? 22 : 26), cellWidth - 10, "700", canvasSubjectSize, 6.5, "center");

            ctx.fillStyle = "#334155";
            drawFittedText(secondary, cellX + cellWidth / 2, rowY + (room ? 38 : 44), cellWidth - 10, "600", canvasSecondarySize, 6.2, "center");

            if (room) {
              ctx.fillStyle = "#b45309";
              drawFittedText(room, cellX + cellWidth / 2, rowY + 52, cellWidth - 10, "600", 8.5, 6.0, "center");
            }
          } else {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(cellX, rowY, cellWidth, cellHeight);
            ctx.strokeStyle = "#cbd5e1";
            ctx.strokeRect(cellX, rowY, cellWidth, cellHeight);

            ctx.fillStyle = "#cbd5e1";
            ctx.font = "12px system-ui, -apple-system, sans-serif";
            ctx.fillText("-", cellX + cellWidth / 2, rowY + cellHeight / 2 + 4);
          }
        }
      });

      return canvas;
    }
  };

  // 1. Vector PDF Generation with Full Turkish Unicode Support and Optimized Proportions
  const generatePDF = async () => {
    setIsExportingPDF(true);
    try {
      const [{ jsPDF, autoTable, robotoBase64 }, logoAsset] = await Promise.all([
        loadPdfKit(),
        loadLogoImageAsset(schoolLogoUrl),
      ]);
      const isSchool = exportType === "school";
      const pdfFormat = isSchool ? schoolPaperSize : "a4";
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: pdfFormat,
      });

      // Register Turkish-compatible Unicode TTF Font (cached on-demand)
      applyTurkishFontToDoc(pdf, robotoBase64);

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const maxLogoMm = isSchool && schoolPaperSize === "a3" ? 18 : 15;
      const logoRatio = logoAsset
        ? Math.min(maxLogoMm / logoAsset.width, maxLogoMm / logoAsset.height)
        : 1;
      const pdfLogoW = logoAsset ? logoAsset.width * logoRatio : 0;
      const pdfLogoH = logoAsset ? logoAsset.height * logoRatio : 0;

      if (logoAsset) {
        pdf.addImage(logoAsset.pngDataUrl, "PNG", 10, 7, pdfLogoW, pdfLogoH);
      }

      // Title & Subtitle
      pdf.setFont("Roboto", "bold");
      pdf.setFontSize(isSchool && schoolPaperSize === "a3" ? 15 : 13);
      pdf.setTextColor(15, 23, 42);
      pdf.text(
        (schoolInfo.name || "OKUL ADI").toLocaleUpperCase("tr-TR"),
        pageWidth / 2,
        12.5,
        { align: "center" },
      );

      pdf.setFont("Roboto", "normal");
      pdf.setFontSize(isSchool && schoolPaperSize === "a3" ? 9.5 : 8.5);
      pdf.setTextColor(71, 85, 105);
      pdf.text(
        `${schoolInfo.year || "2026-2027"} EĞİTİM ÖĞRETİM YILI`.toLocaleUpperCase("tr-TR"),
        pageWidth / 2,
        17.5,
        { align: "center" },
      );

      // Program Type Title
      pdf.setFont("Roboto", "bold");
      pdf.setFontSize(isSchool && schoolPaperSize === "a3" ? 11 : 9.5);
      pdf.setTextColor(49, 46, 129);
      const titleBadge =
        exportType === "teacher"
          ? `${(selectedEntities[0] || "ÖĞRETMEN").toLocaleUpperCase("tr-TR")} HAFTALIK DERS PROGRAMI`
          : exportType === "class"
            ? `${(selectedEntities[0] || "SINIF").toLocaleUpperCase("tr-TR")} SINIFI HAFTALIK DERS PROGRAMI`
            : `${schoolScopeHeaderTitle}${
                schoolDayFilterLabel
                  ? ` — ${schoolDayFilterLabel.toLocaleUpperCase("tr-TR")}`
                  : ""
              }`;
      pdf.text(titleBadge, pageWidth / 2, 23.5, { align: "center" });

      if (exportType === "school") {
        const targetEntities =
          filteredSchoolEntities.length > 0
            ? filteredSchoolEntities
            : schoolAllEntities;
        const marginX = schoolPaperSize === "a3" ? 8 : 6;
        const totalPeriods = visibleSchoolDays.reduce(
          (acc, d) => acc + d.periods,
          0,
        );
        const nameColWidth =
          schoolViewScope === "class"
            ? schoolPaperSize === "a3"
              ? 26
              : 20
            : schoolPaperSize === "a3"
              ? 44
              : 32;
        const hoursColWidth = schoolPaperSize === "a3" ? 10 : 8.5;
        const totalTableWidth = pageWidth - marginX * 2;
        const periodColWidth =
          (totalTableWidth - nameColWidth - hoursColWidth) /
          Math.max(1, totalPeriods);

        const schoolColStyles: Record<number, any> = {
          0: {
            cellWidth: nameColWidth,
            fontStyle: "bold",
            fontSize: schoolPaperSize === "a3" ? 7.5 : 6.2,
            halign: "left",
            valign: "middle",
            fillColor: [248, 250, 252],
          },
          1: {
            cellWidth: hoursColWidth,
            fontStyle: "bold",
            fontSize: schoolPaperSize === "a3" ? 7 : 5.8,
            halign: "center",
            valign: "middle",
            fillColor: [248, 250, 252],
          },
        };
        for (let i = 2; i < 2 + totalPeriods; i++) {
          schoolColStyles[i] = {
            cellWidth: periodColWidth,
            halign: "center",
            valign: "middle",
          };
        }

        // Track last column index of each day to draw crisp day dividers
        const dayEndColIndices = new Set<number>([1]);
        let colCounter = 1;
        visibleSchoolDays.forEach((day, dIdx) => {
          colCounter += day.periods;
          if (dIdx < visibleSchoolDays.length - 1) {
            dayEndColIndices.add(colCounter);
          }
        });

        const headRow1: any[] = [
          {
            content: schoolViewScope === "teacher" ? "ÖĞRETMEN" : "SINIF",
            rowSpan: 2,
            styles: {
              font: "Roboto",
              halign: "left",
              valign: "middle",
              fontStyle: "bold",
              fillColor: [15, 23, 42],
              textColor: [255, 255, 255],
              fontSize: schoolPaperSize === "a3" ? 7.8 : 6.5,
            },
          },
          {
            content: "SAAT",
            rowSpan: 2,
            styles: {
              font: "Roboto",
              halign: "center",
              valign: "middle",
              fontStyle: "bold",
              fillColor: [15, 23, 42],
              textColor: [255, 255, 255],
              fontSize: schoolPaperSize === "a3" ? 7 : 5.8,
            },
          },
        ];
        const headRow2: any[] = [];

        visibleSchoolDays.forEach((day) => {
          headRow1.push({
            content: day.name.toLocaleUpperCase("tr-TR"),
            colSpan: day.periods,
            styles: {
              font: "Roboto",
              halign: "center",
              fontStyle: "bold",
              fillColor: [30, 41, 59],
              textColor: [255, 255, 255],
              fontSize: schoolPaperSize === "a3" ? 7.8 : 6.6,
            },
          });
          for (let p = 0; p < day.periods; p++) {
            const startTime =
              periodColWidth >= 10 && schoolSettings?.lessonTimes?.[p]?.start
                ? `\n${schoolSettings.lessonTimes[p].start}`
                : "";
            headRow2.push({
              content: `${p + 1}${startTime}`,
              styles: {
                font: "Roboto",
                halign: "center",
                fontStyle: "bold",
                fillColor: [241, 245, 249],
                textColor: [51, 65, 85],
                fontSize: schoolPaperSize === "a3" ? 6.5 : 5.6,
              },
            });
          }
        });

        const baseCellFont =
          periodColWidth >= 14
            ? 7.5
            : periodColWidth >= 10
              ? 6.6
              : periodColWidth >= 7.5
                ? 5.8
                : periodColWidth >= 6
                  ? 5.2
                  : 4.6;

        const bodyRows: any[] = [];
        targetEntities.forEach((entity) => {
          const totalH = calculateSchoolEntityHours(
            entity,
            schoolViewScope,
            visibleSchoolDays,
            schedules,
            classSchedules,
          );
          const nameFontSize =
            schoolPaperSize === "a3"
              ? entity.length > 24
                ? 6.2
                : 7.4
              : entity.length > 24
                ? 5.2
                : entity.length > 18
                  ? 5.7
                  : 6.2;

          const row: any[] = [
            {
              content: entity,
              styles: {
                font: "Roboto",
                fontStyle: "bold",
                fontSize: nameFontSize,
                textColor: [15, 23, 42],
              },
            },
            {
              content: `${totalH}`,
              styles: {
                font: "Roboto",
                fontStyle: "bold",
                fontSize: schoolPaperSize === "a3" ? 7 : 5.8,
                textColor: [51, 65, 85],
              },
            },
          ];

          visibleSchoolDays.forEach((day) => {
            const segments = buildSchoolDaySegments(
              entity,
              day,
              schoolViewScope,
              schedules,
              classSchedules,
              parseCellData,
              schoolMergeBlocks,
            );

            segments.forEach((seg) => {
              if (seg.data) {
                const sub = formatSchoolSubject(
                  seg.data.subject,
                  shortNames,
                  schoolDisplayMode,
                );
                const sec = formatSchoolSecondary(
                  seg.data,
                  schoolViewScope,
                  shortNames,
                  schoolDisplayMode,
                );
                const colorTheme = getCellColorTheme(
                  seg.data.subject,
                  seg.data.classes,
                  seg.data.teachers,
                  seg.data.teacher,
                  seg.data.isElective,
                  "school",
                );
                const effWidth = periodColWidth * seg.colSpan;
                const longestLine = Math.max(sub.length, sec.length);
                let cellSize = baseCellFont;
                if (seg.colSpan >= 2 && effWidth >= 14) {
                  cellSize = Math.min(7.8, baseCellFont + 0.8);
                }
                // Prevent character-by-character wrapping on tight columns
                const maxSafePt = (effWidth - 1.4) / (Math.max(4, longestLine) * 0.22);
                cellSize = Math.max(4.2, Math.min(cellSize, maxSafePt));

                row.push({
                  content: sec ? `${sub}\n${sec}` : sub,
                  colSpan: seg.colSpan,
                  styles: {
                    font: "Roboto",
                    fontStyle: "bold",
                    halign: "center",
                    valign: "middle",
                    fontSize: Number(cellSize.toFixed(1)),
                    fillColor: hexToRgbTuple(colorTheme.hexBg),
                    textColor: hexToRgbTuple(colorTheme.hexText),
                  },
                });
              } else {
                row.push({
                  content: "·",
                  colSpan: seg.colSpan,
                  styles: {
                    font: "Roboto",
                    halign: "center",
                    valign: "middle",
                    fontSize: 6,
                    textColor: [203, 213, 225],
                  },
                });
              }
            });
          });

          bodyRows.push(row);
        });

        autoTable(pdf, {
          startY: 28,
          head: [headRow1, headRow2],
          body: bodyRows,
          theme: "grid",
          showHead: "everyPage",
          rowPageBreak: "avoid",
          styles: {
            font: "Roboto",
            fontSize: baseCellFont,
            cellPadding: isCompactSchoolView ? 0.65 : 0.9,
            minCellHeight: isCompactSchoolView
              ? schoolPaperSize === "a3"
                ? 7.0
                : 6.0
              : schoolPaperSize === "a3"
                ? 8.5
                : 7.2,
            textColor: [15, 23, 42],
            lineColor: [203, 213, 225],
            lineWidth: 0.15,
            valign: "middle",
            overflow: "linebreak",
          },
          headStyles: {
            font: "Roboto",
            fillColor: [241, 245, 249],
            textColor: [30, 41, 59],
            fontStyle: "bold",
            lineColor: [148, 163, 184],
            lineWidth: 0.2,
          },
          alternateRowStyles: {
            fillColor: [250, 251, 252],
          },
          columnStyles: schoolColStyles,
          margin: { left: marginX, right: marginX, top: 12, bottom: 16 },
          pageBreak: "auto",
          didDrawCell: (data: any) => {
            const cellEndCol = data.column.index + ((data.cell.colSpan || 1) - 1);
            if (dayEndColIndices.has(cellEndCol)) {
              pdf.setDrawColor(71, 85, 105);
              pdf.setLineWidth(0.45);
              pdf.line(
                data.cell.x + data.cell.width,
                data.cell.y,
                data.cell.x + data.cell.width,
                data.cell.y + data.cell.height,
              );
            }
          },
        });
      } else {
        const isTeacher = exportType === "teacher";
        const totalTableWidth = pageWidth - 20;
        const dayColWidth = 26;
        const periodColWidth = (totalTableWidth - dayColWidth) / maxPeriods;

        const colStyles: any = {
          0: {
            cellWidth: dayColWidth,
            fontStyle: "bold",
            halign: "center",
            valign: "middle",
            fillColor: [248, 250, 252],
          },
        };
        for (let i = 1; i <= maxPeriods; i++) {
          colStyles[i] = {
            cellWidth: periodColWidth,
            halign: "center",
            valign: "middle",
          };
        }

        const headers: any[] = [
          {
            content: "GÜN",
            styles: {
              font: "Roboto",
              halign: "center",
              valign: "middle",
              fontStyle: "bold",
            },
          },
        ];
        for (let p = 0; p < maxPeriods; p++) {
          const time = schoolSettings?.lessonTimes?.[p]
            ? `\n${schoolSettings.lessonTimes[p].start}-${schoolSettings.lessonTimes[p].end}`
            : "";
          headers.push({
            content: `${p + 1}. DERS${time}`,
            styles: {
              font: "Roboto",
              halign: "center",
              valign: "middle",
              fontStyle: "bold",
            },
          });
        }

        selectedEntities.forEach((entity, index) => {
          if (index > 0) {
            pdf.addPage();
            if (logoAsset) {
              pdf.addImage(logoAsset.pngDataUrl, "PNG", 10, 8, pdfLogoW, pdfLogoH);
            }
          }

          // Title & Subtitle for each entity page
          pdf.setFont("Roboto", "bold");
          pdf.setFontSize(13.5);
          pdf.setTextColor(15, 23, 42);
          pdf.text(
            (schoolInfo.name || "OKUL ADI").toLocaleUpperCase("tr-TR"),
            pageWidth / 2,
            13,
            { align: "center" },
          );

          pdf.setFont("Roboto", "normal");
          pdf.setFontSize(8.5);
          pdf.setTextColor(71, 85, 105);
          pdf.text(
            `${schoolInfo.year || ""} EĞİTİM ÖĞRETİM YILI`.toLocaleUpperCase(
              "tr-TR",
            ),
            pageWidth / 2,
            18,
            { align: "center" },
          );

          // Program Type Badge
          pdf.setFont("Roboto", "bold");
          pdf.setFontSize(10);
          pdf.setTextColor(49, 46, 129);
          const titleBadge = isTeacher
            ? `${(entity || "ÖĞRETMEN").toLocaleUpperCase("tr-TR")} HAFTALIK DERS PROGRAMI`
            : `${(entity || "SINIF").toLocaleUpperCase("tr-TR")} SINIFI HAFTALIK DERS PROGRAMI`;
          pdf.text(titleBadge, pageWidth / 2, 24.5, { align: "center" });

          const bodyRows: any[] = [];
          activeDays.forEach((day: any) => {
            const dIdx = day.id - 1;
            const row: any[] = [
              {
                content: day.name.toLocaleUpperCase("tr-TR"),
                styles: {
                  font: "Roboto",
                  fontStyle: "bold",
                  halign: "center",
                  valign: "middle",
                  fillColor: [248, 250, 252],
                },
              },
            ];

            for (let p = 0; p < maxPeriods; p++) {
              const val = isTeacher
                ? schedules[entity]?.[dIdx]?.[p]
                : classSchedules[entity]?.[dIdx]?.[p];
              const cellData = parseCellData(val);

              if (cellData) {
                const secondary = isTeacher
                  ? cellData.classes?.join(", ") || ""
                  : cellData.teachers?.join(", ") || "";
                const room =
                  cellData.rooms && cellData.rooms.length > 0
                    ? `\n[${cellData.rooms.join(", ")}]`
                    : "";

                const { jsPdfSubjectSize } = getAdaptiveCellTypography(
                  cellData.subject,
                  secondary,
                  !!(cellData.rooms && cellData.rooms.length > 0),
                );

                row.push({
                  content: `${cellData.subject}\n${secondary}${room}`,
                  styles: {
                    halign: "center",
                    valign: "middle",
                    font: "Roboto",
                    fontSize: jsPdfSubjectSize,
                    fontStyle: "normal",
                    textColor: [30, 27, 75],
                    fillColor: [248, 250, 255],
                  },
                });
              } else {
                row.push({
                  content: "-",
                  styles: {
                    halign: "center",
                    valign: "middle",
                    font: "Roboto",
                    fontSize: 10,
                    textColor: [148, 163, 184],
                  },
                });
              }
            }
            bodyRows.push(row);
          });

          const calculatedMinCellHeight = Math.min(
            26,
            Math.max(18, Math.floor(128 / Math.max(1, activeDays.length))),
          );

          autoTable(pdf, {
            startY: 32,
            head: [headers],
            body: bodyRows,
            theme: "grid",
            styles: {
              font: "Roboto",
              fontSize: 8.5,
              cellPadding: 2,
              textColor: [15, 23, 42],
              lineColor: [148, 163, 184],
              lineWidth: 0.25,
              valign: "middle",
              halign: "center",
              minCellHeight: calculatedMinCellHeight,
              overflow: "linebreak",
            },
            headStyles: {
              font: "Roboto",
              fillColor: [241, 245, 249],
              textColor: [30, 41, 59],
              fontStyle: "bold",
              lineColor: [100, 116, 139],
              lineWidth: 0.35,
              minCellHeight: 11,
            },
            columnStyles: colStyles,
            margin: { left: 10, right: 10, top: 32, bottom: 22 },
          });

          // Add Signatures for each page
          const finalY = (pdf as any).lastAutoTable?.finalY || 160;
          const signatureY = Math.min(
            pageHeight - 14,
            Math.max(finalY + 10, pageHeight - 22),
          );

          pdf.setFont("Roboto", "bold");
          pdf.setFontSize(9);
          pdf.setTextColor(30, 41, 59);

          const leftSigX = 35;
          pdf.text("Müdür Yardımcısı", leftSigX, signatureY, {
            align: "center",
          });
          pdf.setFont("Roboto", "normal");
          pdf.setFontSize(8);
          pdf.setTextColor(100, 116, 139);
          pdf.text(
            schoolInfo.vicePrincipal || "...........................",
            leftSigX,
            signatureY + 5,
            { align: "center" },
          );

          const rightSigX = pageWidth - 35;
          pdf.setFont("Roboto", "bold");
          pdf.setFontSize(9);
          pdf.setTextColor(30, 41, 59);
          pdf.text("Okul Müdürü", rightSigX, signatureY, { align: "center" });
          pdf.setFont("Roboto", "normal");
          pdf.setFontSize(8);
          pdf.setTextColor(100, 116, 139);
          pdf.text(
            schoolInfo.principal || "...........................",
            rightSigX,
            signatureY + 5,
            { align: "center" },
          );
        });
      }

      if (exportType === "school") {
        // Add Signatures cleanly on the final page (new page if not enough bottom room)
        let finalY = (pdf as any).lastAutoTable?.finalY || 160;
        if (finalY + 18 > pageHeight - 8) {
          pdf.addPage();
          finalY = 18;
        }
        const signatureY = Math.min(pageHeight - 13, finalY + 11);

        pdf.setFont("Roboto", "bold");
        pdf.setFontSize(9);
        pdf.setTextColor(30, 41, 59);

        const leftSigX = 42;
        pdf.text("Müdür Yardımcısı", leftSigX, signatureY, { align: "center" });
        pdf.setFont("Roboto", "normal");
        pdf.setFontSize(8);
        pdf.setTextColor(100, 116, 139);
        pdf.text(
          schoolInfo.vicePrincipal || "...........................",
          leftSigX,
          signatureY + 5,
          { align: "center" },
        );

        const rightSigX = pageWidth - 42;
        pdf.setFont("Roboto", "bold");
        pdf.setFontSize(9);
        pdf.setTextColor(30, 41, 59);
        pdf.text("Okul Müdürü", rightSigX, signatureY, { align: "center" });
        pdf.setFont("Roboto", "normal");
        pdf.setFontSize(8);
        pdf.setTextColor(100, 116, 139);
        pdf.text(
          schoolInfo.principal || "...........................",
          rightSigX,
          signatureY + 5,
          { align: "center" },
        );
      }

      if (exportType === "school") {
        const scopeSlug =
          schoolViewScope === "teacher" ? "Ogretmen" : "Sinif";
        const schoolSlug = (schoolInfo.name || "Okul").replace(
          /[^a-zA-Z0-9çÇğĞıİöÖşŞüÜ_-]/g,
          "_",
        );
        pdf.save(
          `${schoolSlug}_${scopeSlug}_Carsaf_Liste_${schoolPaperSize.toUpperCase()}.pdf`,
        );
      } else {
        const safeEntity = (
          selectedEntities.length > 1
            ? "Toplu_Cikti"
            : selectedEntities[0] || "Program"
        ).replace(/[^a-zA-Z0-9çÇğĞıİöÖşŞüÜ_-]/g, "_");
        pdf.save(`Program_${exportType}_${safeEntity}.pdf`);
      }
    } catch (error) {
      console.error("PDF generation failed:", error);
    } finally {
      setIsExportingPDF(false);
    }
  };

  // 2. High Resolution Image Export
  const downloadImage = async () => {
    setIsExportingImage(true);
    try {
      const canvas = await createRenderedCanvas();
      if (!canvas) {
        setIsExportingImage(false);
        return;
      }

      const link = document.createElement("a");
      if (exportType === "school") {
        const scopeSlug =
          schoolViewScope === "teacher" ? "Ogretmen" : "Sinif";
        const schoolSlug = (schoolInfo.name || "Okul").replace(
          /[^a-zA-Z0-9çÇğĞıİöÖşŞüÜ_-]/g,
          "_",
        );
        link.download = `${schoolSlug}_${scopeSlug}_Carsaf_Liste.png`;
      } else {
        const safeEntity = (selectedEntities[0] || "Program").replace(
          /[^a-zA-Z0-9çÇğĞıİöÖşŞüÜ_-]/g,
          "_",
        );
        link.download = `Program_${exportType}_${safeEntity}.png`;
      }
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Canvas image export error:", error);
    } finally {
      setIsExportingImage(false);
    }
  };

  const handlePreviewPNG = async (entityName?: string) => {
    const target =
      entityName ||
      selectedEntities[0] ||
      (exportType === "school" ? "Okul_Genel" : "Program");
    try {
      const canvas = await createRenderedCanvas();
      if (canvas) {
        setPreviewImageTarget(target);
        setPreviewImageModalUrl(canvas.toDataURL("image/png"));
      }
    } catch (err) {
      console.error("Preview PNG error:", err);
    }
  };

  const handleDownloadPNGDirect = async (entityName?: string) => {
    const target =
      entityName ||
      selectedEntities[0] ||
      (exportType === "school" ? "Okul_Genel" : "Program");
    try {
      const canvas = await createRenderedCanvas();
      if (!canvas) return;
      const link = document.createElement("a");
      const safeEntity = target.replace(/[^a-zA-Z0-9çÇğĞıİöÖşŞüÜ_-]/g, "_");
      link.download = `Program_${exportType}_${safeEntity}.png`;
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Direct download PNG error:", err);
    }
  };

  // 3. Professional Excel Export with ExcelJS (Full Turkish Unicode UTF-8 & Rich Styling)
  const generateExcel = async () => {
    const ExcelJS = await loadExcelJS();
    const wb = new ExcelJS.Workbook();
    wb.creator = "Ders Programı & Nöbet Sistemi";
    wb.lastModifiedBy = (schoolInfo?.name && schoolInfo.name !== 'Belirtilmedi' ? schoolInfo.name : 'Kuantum Pro');
    wb.created = new Date();
    wb.modified = new Date();

    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };

    if (exportType === "school") {
      const targetEntities =
        filteredSchoolEntities.length > 0
          ? filteredSchoolEntities
          : schoolAllEntities;
      const sheetTabTitle =
        schoolViewScope === "teacher"
          ? "Öğretmen Çarşaf Liste"
          : "Sınıf Çarşaf Liste";
      const ws = wb.addWorksheet(sheetTabTitle, {
        pageSetup: {
          orientation: "landscape",
          paperSize: (schoolPaperSize === "a3" ? 8 : 9) as ExcelJS.PaperSize,
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,
          printTitlesRow: "1:5",
        },
        views: [{ state: "frozen", xSplit: 2, ySplit: 5 }],
      });

      const totalPeriodsCount = visibleSchoolDays.reduce(
        (acc, d) => acc + d.periods,
        0,
      );
      const totalCols = 2 + totalPeriodsCount;

      const daySeparatorCols = new Set<number>([2]);
      let sepPtr = 2;
      visibleSchoolDays.forEach((day, dIdx) => {
        sepPtr += day.periods;
        if (dIdx < visibleSchoolDays.length - 1) {
          daySeparatorCols.add(sepPtr);
        }
      });

      const getBorderForCol = (colIndex: number): Partial<ExcelJS.Borders> => ({
        top: { style: "thin", color: { argb: "FFCBD5E1" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: daySeparatorCols.has(colIndex)
          ? { style: "medium", color: { argb: "FF475569" } }
          : { style: "thin", color: { argb: "FFCBD5E1" } },
      });

      // Title Row 1
      const titleRow1 = ws.addRow([
        `${(schoolInfo.name || "OKUL ADI").toLocaleUpperCase("tr-TR")} — ${schoolInfo.year || "2026-2027"} EĞİTİM ÖĞRETİM YILI`,
      ]);
      ws.mergeCells(1, 1, 1, totalCols);
      titleRow1.height = 24;
      titleRow1.font = {
        name: "Calibri",
        size: 13,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      titleRow1.alignment = { horizontal: "center", vertical: "middle" };
      titleRow1.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0F172A" },
      };

      // Title Row 2
      const subtitleExcel = schoolDayFilterLabel
        ? `${schoolScopeHeaderTitle} (${schoolDayFilterLabel.toLocaleUpperCase("tr-TR")})`
        : schoolScopeHeaderTitle;
      const titleRow2 = ws.addRow([subtitleExcel]);
      ws.mergeCells(2, 1, 2, totalCols);
      titleRow2.height = 19;
      titleRow2.font = {
        name: "Calibri",
        size: 10.5,
        bold: true,
        color: { argb: "FF312E81" },
      };
      titleRow2.alignment = { horizontal: "center", vertical: "middle" };
      titleRow2.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" },
      };

      // Spacer (Row 3)
      const spacer = ws.addRow([]);
      spacer.height = 6;

      // Day Header Row (Row 4) & Period Header Row (Row 5)
      const dayHeaderRow = ws.addRow([
        schoolViewScope === "teacher" ? "ÖĞRETMEN" : "SINIF",
        "SAAT",
      ]);
      const periodHeaderRow = ws.addRow(["", ""]);
      ws.mergeCells(4, 1, 5, 1);
      ws.mergeCells(4, 2, 5, 2);

      let colPtr = 3;
      visibleSchoolDays.forEach((day) => {
        const startCol = colPtr;
        const endCol = colPtr + day.periods - 1;

        dayHeaderRow.getCell(startCol).value =
          day.name.toLocaleUpperCase("tr-TR");
        if (day.periods > 1) {
          ws.mergeCells(4, startCol, 4, endCol);
        }

        for (let p = 0; p < day.periods; p++) {
          const tStart = schoolSettings?.lessonTimes?.[p]?.start;
          periodHeaderRow.getCell(colPtr).value = tStart
            ? `${p + 1}.Ders\n${tStart}`
            : `${p + 1}.Ders`;
          colPtr++;
        }
      });

      dayHeaderRow.height = 20;
      periodHeaderRow.height = 22;

      for (let c = 1; c <= totalCols; c++) {
        const c1 = dayHeaderRow.getCell(c);
        c1.font = {
          name: "Calibri",
          size: 9.5,
          bold: true,
          color: { argb: "FFFFFFFF" },
        };
        c1.alignment = { horizontal: "center", vertical: "middle" };
        c1.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: c <= 2 ? "FF0F172A" : "FF1E293B" },
        };
        c1.border = getBorderForCol(c);

        const c2 = periodHeaderRow.getCell(c);
        c2.font = {
          name: "Calibri",
          size: 8,
          bold: true,
          color: { argb: c <= 2 ? "FFFFFFFF" : "FF334155" },
        };
        c2.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true,
        };
        c2.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: c <= 2 ? "FF0F172A" : "FFE2E8F0" },
        };
        c2.border = getBorderForCol(c);
      }

      // Data Rows
      targetEntities.forEach((entity, eIdx) => {
        const entityHours = calculateSchoolEntityHours(
          entity,
          schoolViewScope,
          visibleSchoolDays,
          schedules,
          classSchedules,
        );
        const rowVals: any[] = [entity, entityHours];
        for (let i = 0; i < totalPeriodsCount; i++) {
          rowVals.push("·");
        }
        const r = ws.addRow(rowVals);
        r.height = isCompactSchoolView ? 24 : 28;
        const isEven = eIdx % 2 === 0;

        // Name & Hours cells
        const nameCell = r.getCell(1);
        nameCell.font = {
          name: "Calibri",
          size: 9,
          bold: true,
          color: { argb: "FF0F172A" },
        };
        nameCell.alignment = {
          horizontal: "left",
          vertical: "middle",
          wrapText: true,
        };
        nameCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF8FAFC" },
        };
        nameCell.border = getBorderForCol(1);

        const hoursCell = r.getCell(2);
        hoursCell.font = {
          name: "Calibri",
          size: 8.5,
          bold: true,
          color: { argb: "FF334155" },
        };
        hoursCell.alignment = { horizontal: "center", vertical: "middle" };
        hoursCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF8FAFC" },
        };
        hoursCell.border = getBorderForCol(2);

        let curCol = 3;
        visibleSchoolDays.forEach((day) => {
          const segments = buildSchoolDaySegments(
            entity,
            day,
            schoolViewScope,
            schedules,
            classSchedules,
            parseCellData,
            schoolMergeBlocks,
          );

          segments.forEach((seg) => {
            const startCol = curCol;
            const endCol = curCol + seg.colSpan - 1;
            const cell = r.getCell(startCol);

            if (seg.data) {
              const sub = formatSchoolSubject(
                seg.data.subject,
                shortNames,
                schoolDisplayMode,
              );
              const sec = formatSchoolSecondary(
                seg.data,
                schoolViewScope,
                shortNames,
                schoolDisplayMode,
              );
              const colorTheme = getCellColorTheme(
                seg.data.subject,
                seg.data.classes,
                seg.data.teachers,
                seg.data.teacher,
                seg.data.isElective,
                "school",
              );
              const bgArgb = `FF${colorTheme.hexBg.replace("#", "").toUpperCase()}`;
              const textArgb = `FF${colorTheme.hexText.replace("#", "").toUpperCase()}`;

              cell.value = sec ? `${sub}\n${sec}` : sub;
              if (seg.colSpan > 1) {
                ws.mergeCells(r.number, startCol, r.number, endCol);
              }
              for (let c = startCol; c <= endCol; c++) {
                const subCell = r.getCell(c);
                subCell.font = {
                  name: "Calibri",
                  size: 8,
                  bold: true,
                  color: { argb: textArgb },
                };
                subCell.alignment = {
                  horizontal: "center",
                  vertical: "middle",
                  wrapText: true,
                };
                subCell.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: bgArgb },
                };
                subCell.border = getBorderForCol(c);
              }
            } else {
              cell.value = "·";
              cell.font = {
                name: "Calibri",
                size: 8.5,
                color: { argb: "FFCBD5E1" },
              };
              cell.alignment = { horizontal: "center", vertical: "middle" };
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: isEven ? "FFFFFFFF" : "FFF8FAFC" },
              };
              cell.border = getBorderForCol(startCol);
            }

            curCol += seg.colSpan;
          });
        });
      });

      // Signature rows
      const sigSpacer = ws.addRow([]);
      sigSpacer.height = 12;
      const sigRow1 = ws.addRow([]);
      sigRow1.getCell(2).value = "Müdür Yardımcısı";
      sigRow1.getCell(Math.max(4, totalCols - 2)).value = "Okul Müdürü";
      sigRow1.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FF1E293B" } };
      const sigRow2 = ws.addRow([]);
      sigRow2.getCell(2).value =
        schoolInfo.vicePrincipal || "...........................";
      sigRow2.getCell(Math.max(4, totalCols - 2)).value =
        schoolInfo.principal || "...........................";
      sigRow2.font = { name: "Calibri", size: 9, color: { argb: "FF64748B" } };

      // Column widths
      ws.getColumn(1).width = schoolViewScope === "teacher" ? 24 : 14;
      ws.getColumn(2).width = 6.5;
      for (let c = 3; c <= totalCols; c++) {
        ws.getColumn(c).width =
          schoolDisplayMode === "abbr" ? 10.5 : 14.5;
      }

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      const scopeSlug = schoolViewScope === "teacher" ? "Ogretmen" : "Sinif";
      link.download = `${(schoolInfo.name || "Okul").replace(/[^a-zA-Z0-9çÇğĞıİöÖşŞüÜ_-]/g, "_")}_${scopeSlug}_Carsaf_Liste.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    } else {
      const isTeacher = exportType === "teacher";

      selectedEntities.forEach((entity) => {
        const entityName = entity || (isTeacher ? "Öğretmen" : "Sınıf");
        const sheetName = entityName
          .replace(/[:\\/?*\[\]]/g, "")
          .substring(0, 31);
        const ws = wb.addWorksheet(sheetName, {
          pageSetup: {
            orientation: "landscape",
            paperSize: 9,
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
          },
        });

        const totalCols = 1 + maxPeriods;

        // Title Row 1
        const titleRow1 = ws.addRow([
          (schoolInfo.name || "OKUL ADI").toLocaleUpperCase("tr-TR"),
        ]);
        ws.mergeCells(1, 1, 1, totalCols);
        titleRow1.height = 24;
        titleRow1.font = {
          name: "Calibri",
          size: 13,
          bold: true,
          color: { argb: "FFFFFFFF" },
        };
        titleRow1.alignment = { horizontal: "center", vertical: "middle" };
        titleRow1.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF0F172A" },
        };

        // Title Row 2
        const subTitle = isTeacher
          ? `${entityName.toLocaleUpperCase("tr-TR")} HAFTALIK DERS PROGRAMI (${schoolInfo.year || ""})`
          : `${entityName.toLocaleUpperCase("tr-TR")} SINIFI HAFTALIK DERS PROGRAMI (${schoolInfo.year || ""})`;
        const titleRow2 = ws.addRow([subTitle]);
        ws.mergeCells(2, 1, 2, totalCols);
        titleRow2.height = 19;
        titleRow2.font = {
          name: "Calibri",
          size: 11,
          bold: true,
          color: { argb: "FF1E293B" },
        };
        titleRow2.alignment = { horizontal: "center", vertical: "middle" };
        titleRow2.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF1F5F9" },
        };

        // Spacer
        const spacer = ws.addRow([]);
        spacer.height = 6;

        // Header Row
        const headerVals = ["GÜN"];
        for (let p = 0; p < maxPeriods; p++) {
          const time = schoolSettings?.lessonTimes?.[p]
            ? ` (${schoolSettings.lessonTimes[p].start}-${schoolSettings.lessonTimes[p].end})`
            : "";
          headerVals.push(`${p + 1}. DERS${time}`);
        }
        const headerRow = ws.addRow(headerVals);
        headerRow.height = 22;

        for (let c = 1; c <= totalCols; c++) {
          const cell = headerRow.getCell(c);
          cell.font = {
            name: "Calibri",
            size: 9.5,
            bold: true,
            color: { argb: "FFFFFFFF" },
          };
          cell.alignment = {
            horizontal: "center",
            vertical: "middle",
            wrapText: true,
          };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF1E293B" },
          };
          cell.border = thinBorder;
        }

        // Day Rows
        activeDays.forEach((day: any, dIdx: number) => {
          const rowVals: any[] = [day.name.toLocaleUpperCase("tr-TR")];
          for (let p = 0; p < maxPeriods; p++) {
            const val = isTeacher
              ? schedules[entity]?.[day.id - 1]?.[p]
              : classSchedules[entity]?.[day.id - 1]?.[p];
            const parsed = parseCellData(val);

            if (parsed) {
              const extra = isTeacher
                ? parsed.classes?.join(", ")
                : parsed.teachers?.join(", ");
              const room =
                parsed.rooms && parsed.rooms.length > 0
                  ? ` [${parsed.rooms.join(", ")}]`
                  : "";
              rowVals.push(`${parsed.subject}\n${extra || ""}${room}`);
            } else {
              rowVals.push("-");
            }
          }
          const r = ws.addRow(rowVals);
          r.height = 36;
          const isEven = dIdx % 2 === 0;

          for (let c = 1; c <= totalCols; c++) {
            const cell = r.getCell(c);
            cell.font = {
              name: "Calibri",
              size: 9,
              bold: c === 1,
              color: { argb: c === 1 ? "FF0F172A" : "FF1E293B" },
            };
            cell.alignment = {
              horizontal: "center",
              vertical: "middle",
              wrapText: true,
            };
            cell.border = thinBorder;
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: {
                argb: c === 1 ? "FFF1F5F9" : isEven ? "FFFFFFFF" : "FFF8FAFC",
              },
            };
          }
        });

        // Signature Row
        const sigSpacer = ws.addRow([]);
        sigSpacer.height = 14;
        const sigRow1 = ws.addRow([
          "",
          "Müdür Yardımcısı",
          ...Array(Math.max(0, totalCols - 3)).fill(""),
          "Okul Müdürü",
        ]);
        sigRow1.height = 18;
        sigRow1.font = {
          name: "Calibri",
          size: 9.5,
          bold: true,
          color: { argb: "FF1E293B" },
        };
        sigRow1.alignment = { horizontal: "center", vertical: "middle" };
        const sigRow2 = ws.addRow([
          "",
          schoolInfo.vicePrincipal || "...........................",
          ...Array(Math.max(0, totalCols - 3)).fill(""),
          schoolInfo.principal || "...........................",
        ]);
        sigRow2.height = 18;
        sigRow2.font = {
          name: "Calibri",
          size: 9,
          color: { argb: "FF64748B" },
        };
        sigRow2.alignment = { horizontal: "center", vertical: "middle" };

        // Column widths
        ws.getColumn(1).width = 18;
        for (let c = 2; c <= totalCols; c++) {
          ws.getColumn(c).width = 17;
        }
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      const safeName =
        selectedEntities.length > 1
          ? "Toplu_Program"
          : (selectedEntities[0] || (isTeacher ? "Ogretmen" : "Sinif")).replace(
              /[^a-zA-Z0-9çÇğĞıİöÖşŞüÜ_-]/g,
              "_",
            );
      link.download = `Program_${exportType}_${safeName}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    }
  };

  // 4. Clean Isolated System Printing (Hidden Iframe — Zero Modal Clipping, Exact A3/A4 Layout)
  const handlePrint = () => {
    if (exportType === "school") {
      const targetEntities =
        filteredSchoolEntities.length > 0
          ? filteredSchoolEntities
          : schoolAllEntities;
      const html = buildMasterSheetPrintHtml({
        schoolName: schoolInfo?.name || "OKUL ADI",
        schoolYear: schoolInfo?.year || "2026-2027",
        principal: schoolInfo?.principal || "",
        vicePrincipal: schoolInfo?.vicePrincipal || "",
        logoUrl: schoolLogoUrl,
        scope: schoolViewScope,
        paperSize: schoolPaperSize,
        displayMode: schoolDisplayMode,
        mergeBlocks: schoolMergeBlocks,
        isCompact: isCompactSchoolView,
        days: visibleSchoolDays,
        entities: targetEntities,
        schedules,
        classSchedules,
        shortNames,
        lessonTimes: schoolSettings?.lessonTimes,
        parseCellData,
        getCellColors: (cell) => {
          const theme = getCellColorTheme(
            cell.subject,
            cell.classes,
            cell.teachers,
            cell.teacher,
            cell.isElective,
            "school",
          );
          return {
            hexBg: theme.hexBg,
            hexText: theme.hexText,
            hexBorder: theme.hexBorder,
          };
        },
        dayFilterLabel: schoolDayFilterLabel,
        studioPrefs: printStudioPrefs,
      });
      printHtmlViaHiddenIframe(html);
      return;
    }

    const html = buildSingleSchedulesPrintHtml({
      schoolName: schoolInfo?.name || "OKUL ADI",
      schoolYear: schoolInfo?.year || "2026-2027",
      principal: schoolInfo?.principal || "",
      vicePrincipal: schoolInfo?.vicePrincipal || "",
      logoUrl: schoolLogoUrl,
      exportType: exportType === "class" ? "class" : "teacher",
      entities: selectedEntities,
      days: activeDays,
      maxPeriods,
      schedules,
      classSchedules,
      lessonTimes: schoolSettings?.lessonTimes,
      parseCellData,
      getCellColors: (cell) => {
        const theme = getCellColorTheme(
          cell.subject,
          cell.classes,
          cell.teachers,
          cell.teacher,
          cell.isElective,
          exportType,
        );
        return {
          hexBg: theme.hexBg,
          hexText: theme.hexText,
          hexBorder: theme.hexBorder,
        };
      },
      studioPrefs: printStudioPrefs,
    });
    printHtmlViaHiddenIframe(html);
  };

  // 4b. 1-Click Bulk Print / Save-as-PDF Package (all classes or all teachers, page-broken)
  const handleBulkPrintPackage = (scope: "class" | "teacher") => {
    const bulkEntities = scope === "class" ? classes : teachers;
    if (bulkEntities.length === 0) return;
    const html = buildSingleSchedulesPrintHtml({
      schoolName: schoolInfo?.name || "OKUL ADI",
      schoolYear: schoolInfo?.year || "2026-2027",
      principal: schoolInfo?.principal || "",
      vicePrincipal: schoolInfo?.vicePrincipal || "",
      logoUrl: schoolLogoUrl,
      exportType: scope,
      entities: bulkEntities,
      days: activeDays,
      maxPeriods,
      schedules,
      classSchedules,
      lessonTimes: schoolSettings?.lessonTimes,
      parseCellData,
      getCellColors: (cell) => {
        const theme = getCellColorTheme(
          cell.subject,
          cell.classes,
          cell.teachers,
          cell.teacher,
          cell.isElective,
          scope,
        );
        return {
          hexBg: theme.hexBg,
          hexText: theme.hexText,
          hexBorder: theme.hexBorder,
        };
      },
      studioPrefs: printStudioPrefs,
    });
    printHtmlViaHiddenIframe(html);
  };

  const getWhatsAppShareText = (
    entityName: string,
    type: "teacher" | "class" = exportType === "class" ? "class" : "teacher",
  ) => {
    if (!entityName) return "";
    const schoolNameStr = schoolInfo?.name || "OKUL DERS PROGRAMI";
    let text = `📚 *${schoolNameStr.toLocaleUpperCase("tr-TR")}*\n`;
    if (type === "teacher") {
      text += `👨‍🏫 *Öğretmen:* ${entityName}\n`;
    } else {
      text += `🏫 *Sınıf:* ${entityName}\n`;
    }
    text += `📅 *Haftalık Ders Programı*\n`;
    text += `────────────────────\n\n`;

    activeDays.forEach((day: any) => {
      const dIdx = day.id - 1;
      const dayLessons: string[] = [];
      for (let p = 0; p < day.periods; p++) {
        const val =
          type === "teacher"
            ? schedules[entityName]?.[dIdx]?.[p]
            : classSchedules[entityName]?.[dIdx]?.[p];
        if (val) {
          const parsed = parseCellData(val);
          if (parsed && parsed.subject) {
            const timeStr = parsed.time ? ` (${parsed.time})` : "";
            const targetStr =
              type === "teacher"
                ? parsed.classes && parsed.classes.length
                  ? ` - Sınıf: ${parsed.classes.join(", ")}`
                  : ""
                : parsed.teacher
                  ? ` - Öğr: ${parsed.teacher}`
                  : "";
            const roomStr = parsed.room ? ` [Derslik: ${parsed.room}]` : "";
            dayLessons.push(
              `${p + 1}. Ders${timeStr}: *${parsed.subject}*${targetStr}${roomStr}`,
            );
          }
        }
      }
      if (dayLessons.length > 0) {
        text += `📌 *${day.name.toLocaleUpperCase("tr-TR")}*\n`;
        dayLessons.forEach((l) => {
          text += `  ${l}\n`;
        });
        text += `\n`;
      }
    });

    text += `────────────────────`;
    return text;
  };

  const handleShareWhatsApp = (
    entityName?: string,
    type?: "teacher" | "class",
  ) => {
    const target = entityName || selectedEntities[0];
    const targetType = type || (exportType === "class" ? "class" : "teacher");
    if (!target) return;
    const text = getWhatsAppShareText(target, targetType);
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    const win = window.open(url, "_blank");
    if (!win) {
      window.location.href = url;
    }
  };

  const handleCopyWhatsAppText = (
    entityName?: string,
    type?: "teacher" | "class",
  ) => {
    const target = entityName || selectedEntities[0];
    const targetType = type || (exportType === "class" ? "class" : "teacher");
    if (!target) return;
    const text = getWhatsAppShareText(target, targetType);
    navigator.clipboard.writeText(text);
    setCopiedTextNotification(true);
    setTimeout(() => setCopiedTextNotification(false), 2000);
  };

  const handleShareWhatsAppImage = async (
    entityName?: string,
    type?: "teacher" | "class",
  ) => {
    const target = entityName || selectedEntities[0];
    const targetType = type || (exportType === "class" ? "class" : "teacher");
    if (!target) return;

    setIsSharingPNG(true);
    try {
      const canvas = await createRenderedCanvas();
      if (!canvas) {
        setIsSharingPNG(false);
        return;
      }

      const safeEntity = target.replace(/[^a-zA-Z0-9çÇğĞıİöÖşŞüÜ_-]/g, "_");
      const filename = `Program_${targetType}_${safeEntity}.png`;

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!blob) {
        setIsSharingPNG(false);
        return;
      }

      const file = new File([blob], filename, { type: "image/png" });
      const shareText = getWhatsAppShareText(target, targetType);

      // Check if Web Share API with files is supported
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `${target} Haftalık Ders Programı`,
            text: shareText,
          });
          return;
        } catch (shareErr: any) {
          if (shareErr?.name === "AbortError") {
            // User cancelled share sheet
            return;
          }
          console.log("Native file share fallback:", shareErr);
        }
      }

      // Fallback for browsers without direct file share API:
      // 1. Download PNG image to device
      const link = document.createElement("a");
      link.download = filename;
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // 2. Try copying PNG image to clipboard if supported
      try {
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
        }
      } catch (clipErr) {
        console.log("Clipboard image copy info:", clipErr);
      }

      // 3. Open WhatsApp with summary text
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(
        shareText +
          `\n\n📌 *Not:* PNG Program Resmi cihazınıza indirildi. WhatsApp sohbetinde ataç/resim butonuna dokunarak görseli gönderebilirsiniz.`,
      )}`;
      const win = window.open(url, "_blank");
      if (!win) {
        window.location.href = url;
      }
    } catch (err) {
      console.error("PNG WhatsApp sharing error:", err);
    } finally {
      setIsSharingPNG(false);
    }
  };

  if (!isOpen && !isInline) return null;

  const currentList = exportType === "teacher" ? teachers : classes;

  const innerContent = (
    <div
      className={
        isInline
          ? "bg-white dark:bg-[#0D111A] w-full flex-1 flex flex-col h-full overflow-hidden min-h-0"
          : "bg-white dark:bg-[#141926] rounded-t-2xl md:rounded-2xl shadow-xl w-full md:max-w-6xl flex flex-col h-[92vh] overflow-hidden border border-slate-200 dark:border-[#242C3F] relative min-h-0"
      }
    >
      {/* Mobile Drag Handle (Modal only) */}
      {!isInline && (
        <div className="w-full flex justify-center pt-3 pb-2 md:hidden shrink-0 touch-none bg-slate-50 dark:bg-[#101521]">
          <div className="w-12 h-1.5 bg-slate-300 dark:bg-[#37435C] rounded-full"></div>
        </div>
      )}

      {/* Top Header / Toolbar */}
      <div className="flex flex-col border-b border-slate-200/90 dark:border-[#242C3F] bg-white dark:bg-[#141926] shrink-0">
        {/* Header Title Row (shown in modal mode; inline mode uses AppShell header) */}
        {!isInline && (
          <div className="flex items-center justify-between px-4 py-3 md:px-6 bg-white dark:bg-[#141926] border-b border-slate-100 dark:border-[#242C3F]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-[#1E2A45] border border-indigo-200/80 dark:border-[#344878] flex items-center justify-center text-indigo-700 dark:text-[#9DB2F2] shrink-0">
                {activeTab === "qr" ? <QrCode className="w-4 h-4" /> : <Printer className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm md:text-base font-bold text-slate-900 dark:text-[#E8EDF7] leading-tight truncate">
                  {activeTab === "qr"
                    ? "Mobil QR & WhatsApp Paylaşım Merkezi"
                    : exportType === "teacher"
                      ? "Öğretmen Programı Önizleme"
                      : exportType === "class"
                        ? "Sınıf Programı Önizleme"
                        : schoolViewScope === "teacher"
                          ? "Okul Geneli Öğretmen Çarşaf Listesi"
                          : "Okul Geneli Sınıf Çarşaf Listesi"}
                </h2>
                <p className="text-xs text-slate-500 leading-tight mt-0.5 truncate">
                  {schoolInfo.name || "Okul"} · {activeTab === "qr" ? "Mobil Erişim & Paylaşım" : (schoolInfo.year || "2026-2027")}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 hover:bg-slate-100 rounded-lg flex items-center justify-center transition-colors text-slate-500 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Primary Type Switcher & Export Bar */}
        <div className="px-3 py-2.5 md:px-5 bg-white dark:bg-[#141926] flex flex-wrap gap-2 items-center justify-between">
          {/* Segmented Type Controls */}
          <div className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:flex-nowrap bg-slate-100/90 dark:bg-[#0D111A] p-1 rounded-xl border border-slate-200/80 dark:border-[#242C3F] gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setExportType("teacher");
                setActiveTab("print");
              }}
              className={`flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg font-semibold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                exportType === "teacher" && activeTab === "print"
                  ? "bg-white text-indigo-800 border border-slate-200/90 font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <Users className={`w-3.5 h-3.5 shrink-0 ${exportType === "teacher" && activeTab === "print" ? "text-indigo-700" : "text-slate-400"}`} />
              <span>Öğretmenler</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExportType("class");
                setActiveTab("print");
              }}
              className={`flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg font-semibold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                exportType === "class" && activeTab === "print"
                  ? "bg-white text-indigo-800 border border-slate-200/90 font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <Book className={`w-3.5 h-3.5 shrink-0 ${exportType === "class" && activeTab === "print" ? "text-indigo-700" : "text-slate-400"}`} />
              <span>Sınıflar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExportType("school");
                setActiveTab("print");
              }}
              className={`flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg font-semibold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                exportType === "school" && activeTab === "print"
                  ? "bg-white text-indigo-800 border border-slate-200/90 font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <Building2 className={`w-3.5 h-3.5 shrink-0 ${exportType === "school" && activeTab === "print" ? "text-indigo-700" : "text-slate-400"}`} />
              <span>Çarşaf Liste</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("qr")}
              className={`flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg font-semibold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === "qr"
                  ? "bg-white text-indigo-800 border border-slate-200/90 font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <QrCode className={`w-3.5 h-3.5 shrink-0 ${activeTab === "qr" ? "text-indigo-700" : "text-slate-400"}`} />
              <span className="hidden lg:inline">Mobil QR &amp; WhatsApp</span>
              <span className="lg:hidden">QR &amp; Paylaşım</span>
            </button>
          </div>

          {/* Unified Clean Action Buttons (1 Primary Indigo + 3 Calm Outlined) */}
          {activeTab === "print" && (
            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={generatePDF}
                disabled={isExportingPDF}
                className="h-9 shrink-0 whitespace-nowrap flex items-center gap-1.5 bg-[#26356B] hover:bg-[#1B2652] text-white px-3.5 rounded-lg text-xs font-semibold disabled:opacity-60 cursor-pointer transition-colors btn-tactile"
                title={
                  exportType === "school"
                    ? `${schoolPaperSize.toUpperCase()} Yatay Vektörel PDF İndir`
                    : "Vektörel PDF Olarak İndir"
                }
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isExportingPDF
                    ? "Hazırlanıyor..."
                    : exportType === "school"
                      ? `PDF (${schoolPaperSize.toUpperCase()})`
                      : "PDF İndir"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowPrintStudio((prev) => !prev)}
                className={`h-9 shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  showPrintStudio
                    ? "bg-[#EDF0FA] dark:bg-[#1E2A45] text-[#26356B] dark:text-[#DCE5FA] border-[#26356B] dark:border-[#5E7CE2]"
                    : "bg-white dark:bg-[#182032] hover:bg-slate-50 dark:hover:bg-[#1F2940] text-slate-800 dark:text-[#E8EDF7] border-slate-200 dark:border-[#2C364D]"
                }`}
                title="Çarşaf liste ve PDF çıktı tasarım stüdyosunu aç/kapat"
              >
                <Palette className="w-3.5 h-3.5 text-[#26356B] dark:text-[#9DB2F2] shrink-0" />
                <span>Tasarım Stüdyosu</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="h-9 shrink-0 whitespace-nowrap flex items-center gap-1.5 bg-white dark:bg-[#182032] hover:bg-slate-50 dark:hover:bg-[#1F2940] text-slate-800 dark:text-[#E8EDF7] border border-slate-200 dark:border-[#2C364D] hover:border-slate-300 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                title="Doğrudan Yazıcıya Gönder"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-[#9AA5BE] shrink-0" />
                <span>Yazdır</span>
              </button>

              <button
                type="button"
                onClick={generateExcel}
                className="h-9 shrink-0 whitespace-nowrap flex items-center gap-1.5 bg-white dark:bg-[#182032] hover:bg-emerald-50 dark:hover:bg-[#123026] text-emerald-800 dark:text-[#6EE7B7] border border-emerald-200 dark:border-[#1E5240] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                title="Excel (XLSX) Formatında İndir"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399] shrink-0" />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={downloadImage}
                disabled={isExportingImage}
                className="h-9 shrink-0 whitespace-nowrap flex items-center gap-1.5 bg-white dark:bg-[#182032] hover:bg-slate-50 dark:hover:bg-[#1F2940] text-slate-700 dark:text-[#E8EDF7] border border-slate-200 dark:border-[#2C364D] px-3 rounded-lg text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                title="Yüksek Çözünürlüklü PNG İndir"
              >
                <ImageIcon className="w-3.5 h-3.5 text-slate-500 dark:text-[#9AA5BE] shrink-0" />
                <span>{isExportingImage ? "Hazırlanıyor..." : "PNG"}</span>
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Print & Master Sheet Design Studio */}
        {activeTab === "print" && showPrintStudio && (
          <PrintStudioPanel
            schoolInfo={schoolInfo}
            teacherCount={teachers.length}
            classCount={classes.length}
            onBulkPrintPackage={handleBulkPrintPackage}
          />
        )}

        {/* Secondary Sub-Controls Bar (Entity Selectors / Stepper / Search / View Modes) */}
        {activeTab === "print" && (
          <div className="px-3 py-2.5 md:px-5 bg-slate-50/70 dark:bg-[#101521] border-t border-slate-200/80 dark:border-[#242C3F] flex flex-wrap items-center justify-between gap-2.5">
            {/* When viewing Teacher or Class: Selection */}
            {(exportType === "teacher" || exportType === "class") && (
              <>
                {/* Desktop View: Multi-Select (Collapsible) */}
                <div className="hidden sm:flex flex-col w-full max-w-3xl border border-slate-300 bg-white rounded-xl shadow-sm overflow-hidden">
                  {/* Header */}
                  <div 
                    className="flex justify-between items-center px-3 py-2.5 bg-white cursor-pointer hover:bg-slate-50 transition-colors"
                    onClick={() => setIsMultiSelectOpen(!isMultiSelectOpen)}
                  >
                    <div className="flex flex-col gap-0.5">
                      <div className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                        {exportType === "teacher"
                          ? "Öğretmen Seçimi"
                          : "Sınıf Seçimi"}
                        <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-md font-bold">
                          Çoklu Seçim
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-medium">
                        {selectedEntities.length} kayıt seçildi. Seçimleri görmek ve düzenlemek için tıklayın.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEntities(
                            exportType === "teacher"
                              ? [...teachers]
                              : [...classes],
                          );
                        }}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shadow-2xs active:scale-95"
                      >
                        Tümünü Seç
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEntities([]);
                        }}
                        className="text-xs font-bold text-slate-500 hover:text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shadow-2xs active:scale-95"
                      >
                        Temizle
                      </button>
                      <div className="text-slate-400 ml-1">
                        {isMultiSelectOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </div>
                    </div>
                  </div>

                  {/* Content (Collapsible) */}
                  <AnimatePresence>
                    {isMultiSelectOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="border-t border-slate-200 bg-slate-50/50"
                      >
                        <div className="p-3">
                          <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto custom-scrollbar">
                            {(exportType === "teacher" ? teachers : classes).map(
                              (item) => (
                                <button
                                  key={item}
                                  onClick={() => {
                                    setSelectedEntities((prev) =>
                                      prev.includes(item)
                                        ? prev.filter((i) => i !== item)
                                        : [...prev, item],
                                    );
                                  }}
                                  className={`px-3 py-1.5 text-[11px] rounded-lg font-extrabold transition-all shadow-2xs cursor-pointer ${
                                    selectedEntities.includes(item)
                                      ? "bg-[#26356B] text-white shadow-xs ring-2 ring-[#C7D0EE] ring-offset-1"
                                      : "bg-white border border-[#D5D0C5] hover:bg-[#EDF0FA] hover:border-[#C7D0EE] text-[#141926] font-bold"
                                  }`}
                                >
                                  {item}
                                </button>
                              ),
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 font-semibold mt-3 flex items-center gap-1">
                            <Info className="w-3.5 h-3.5 shrink-0" />
                            <span>Önizlemede (ve sistemden yazdırmada) sadece 1. seçili kayıt görünür. Çoklu dışa aktarım için "PDF/Excel İndir"i kullanın.</span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Mobile View: Single Select for Preview + Mode Selector */}
                <div className="flex sm:hidden flex-col w-full gap-2">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-xs font-bold text-[#141926] flex items-center gap-1.5">
                      {exportType === "teacher" ? "Öğretmen Seçimi" : "Sınıf Seçimi"}
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#717889] tabular-nums">
                      <span className="font-semibold text-[#26356B]">
                        {selectedEntities[0] ? calculateEntityTotalHours(selectedEntities[0]) : 0} Saat
                      </span>
                      <span>·</span>
                      <span>
                        {currentEntityIndex >= 0 ? currentEntityIndex + 1 : 1}/{currentEntityList.length}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 w-full">
                    <button
                      type="button"
                      onClick={handlePrevEntity}
                      title="Önceki"
                      className="p-2.5 rounded-xl border border-[#D5D0C5] bg-white hover:bg-[#F7F6F2] text-[#141926] transition-colors shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer btn-tactile"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <div className="relative flex-1 min-w-0">
                      <select
                        className="w-full appearance-none bg-white border border-[#D5D0C5] rounded-xl pl-3.5 pr-9 py-2.5 text-xs font-bold text-[#141926] focus:outline-none focus:ring-2 focus:ring-[#26356B]/20 focus:border-[#26356B] truncate min-h-[44px]"
                        value={selectedEntities[0] || ""}
                        onChange={(e) => setSelectedEntities([e.target.value])}
                      >
                        <option value="" disabled>
                          Seçiniz...
                        </option>
                        {(exportType === "teacher" ? teachers : classes).map(
                          (item) => (
                            <option key={item} value={item}>
                              {item} ({calculateEntityTotalHours(item)} Saat)
                            </option>
                          ),
                        )}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#717889]">
                        <ChevronDown className="w-4 h-4" />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleNextEntity}
                      title="Sonraki"
                      className="p-2.5 rounded-xl border border-[#D5D0C5] bg-white hover:bg-[#F7F6F2] text-[#141926] transition-colors shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer btn-tactile"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Mobil Görünüm Modu Seçici (Kartlar / Tablo) */}
                  <div className="grid grid-cols-2 bg-[#F0EFEA] border border-[#E6E3DC] p-1 rounded-xl gap-1 mt-0.5">
                    <button
                      type="button"
                      onClick={() => setMobileScheduleViewMode("cards")}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg font-bold text-xs transition-colors min-h-[40px] ${
                        mobileScheduleViewMode === "cards"
                          ? "bg-[#26356B] text-white shadow-xs"
                          : "text-[#4B5263] hover:text-[#141926]"
                      }`}
                    >
                      <LayoutList className="w-4 h-4" />
                      <span>Kartlar (Saat Saat)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileScheduleViewMode("table")}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg font-bold text-xs transition-colors min-h-[40px] ${
                        mobileScheduleViewMode === "table"
                          ? "bg-[#26356B] text-white shadow-xs"
                          : "text-[#4B5263] hover:text-[#141926]"
                      }`}
                    >
                      <TableIcon className="w-4 h-4" />
                      <span>Tablo (Tüm Hafta)</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* When viewing School Master Sheet: Scope, Filter, Display & Print Settings */}
            {exportType === "school" && (
              <div className="w-full flex flex-col gap-2.5">
                {/* Row 1: Scope Switcher + Search + Day Filter */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Öğretmen / Sınıf Çarşafı Segmented Control */}
                    <div className="inline-flex items-center bg-slate-200/80 p-0.5 rounded-lg shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSchoolViewScope("teacher");
                          setSchoolSearchQuery("");
                        }}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          schoolViewScope === "teacher"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>Öğretmen Çarşafı</span>
                        <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                          ({teachers.length})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSchoolViewScope("class");
                          setSchoolSearchQuery("");
                        }}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          schoolViewScope === "class"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Book className="w-3.5 h-3.5 shrink-0" />
                        <span>Sınıf Çarşafı</span>
                        <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                          ({classes.length})
                        </span>
                      </button>
                    </div>

                    {/* Live Search Input */}
                    <div className="relative min-w-[180px] sm:min-w-[220px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={schoolSearchQuery}
                        onChange={(e) => setSchoolSearchQuery(e.target.value)}
                        placeholder={
                          schoolViewScope === "teacher"
                            ? "Öğretmen ara..."
                            : "Sınıf ara (örn. 7C)..."
                        }
                        className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                      />
                      {schoolSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setSchoolSearchQuery("")}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          title="Aramayı temizle"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Day Filter */}
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <select
                        value={schoolDayFilter === "all" ? "all" : String(schoolDayFilter)}
                        onChange={(e) =>
                          setSchoolDayFilter(
                            e.target.value === "all" ? "all" : Number(e.target.value),
                          )
                        }
                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 cursor-pointer"
                        title="Önizleme ve çıktı için gün filtresi"
                      >
                        <option value="all">
                          Tüm Hafta ({schoolActiveDays.length} Gün)
                        </option>
                        {schoolActiveDays.map((d) => (
                          <option key={d.id} value={String(d.id)}>
                            Sadece {d.name} ({d.periods} Ders)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Quiet Unboxed Summary Metadata */}
                  <div className="text-xs text-slate-500 font-medium tabular-nums flex items-center gap-1.5">
                    <span>
                      {filteredSchoolEntities.length}{" "}
                      {schoolViewScope === "teacher" ? "öğretmen" : "sınıf"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{visibleSchoolDays.length} gün</span>
                    <span aria-hidden="true">·</span>
                    <span>{schoolTotalVisiblePeriods} sütun</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-700 font-semibold">
                      {schoolPaperSize.toUpperCase()} Yatay
                    </span>
                  </div>
                </div>

                {/* Row 2: Display & Print Format Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Subject Display Mode */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Ders Adı:
                      </span>
                      <div className="inline-flex bg-slate-200/80 p-0.5 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setSchoolDisplayMode("abbr")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            schoolDisplayMode === "abbr"
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          Kısaltmalı
                        </button>
                        <button
                          type="button"
                          onClick={() => setSchoolDisplayMode("full")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            schoolDisplayMode === "full"
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          Tam Ad
                        </button>
                      </div>
                    </div>

                    {/* Consecutive Block Merge Toggle */}
                    <button
                      type="button"
                      onClick={() => setSchoolMergeBlocks((prev) => !prev)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        schoolMergeBlocks
                          ? "bg-indigo-50 border-indigo-300 text-indigo-800"
                          : "bg-white border-slate-300 text-slate-600 hover:bg-slate-100"
                      }`}
                      title="Aynı gün ardışık aynı ders saatlerini tek blok hücrede birleştirir"
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>Blok Birleştir</span>
                    </button>

                    {/* Compact vs Standard Density */}
                    <div className="inline-flex bg-slate-200/80 p-0.5 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setIsCompactSchoolView(false)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          !isCompactSchoolView
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Normal
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCompactSchoolView(true)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          isCompactSchoolView
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Kompakt
                      </button>
                    </div>

                    {/* Paper Size for Print & PDF */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Kağıt:
                      </span>
                      <div className="inline-flex bg-slate-200/80 p-0.5 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setSchoolPaperSize("a3")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            schoolPaperSize === "a3"
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                          title="Tüm haftalık çarşaf liste için en okunaklı boyut"
                        >
                          A3 Yatay
                        </button>
                        <button
                          type="button"
                          onClick={() => setSchoolPaperSize("a4")}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            schoolPaperSize === "a4"
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          A4 Yatay
                        </button>
                      </div>
                    </div>
                  </div>

                  {schoolPaperSize === "a4" && schoolTotalVisiblePeriods > 30 && (
                    <div className="text-[11px] text-amber-700 font-medium flex items-center gap-1">
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Tüm hafta baskısında A3 Yatay veya gün filtresi daha net okunur.
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div
        className={`flex-1 min-h-0 w-full overflow-y-auto overscroll-y-contain ${
          activeTab === "qr"
            ? "bg-slate-100/90 custom-scrollbar p-2 sm:p-4 pb-48 sm:pb-12"
            : "bg-slate-100 custom-scrollbar p-2 sm:p-4 md:p-6 pb-48 sm:pb-12 print:p-0 print:bg-white print:overflow-visible"
        }`}
        style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
      >
          {/* TAB 1: Print / Preview */}
          {activeTab === "print" && (
            <div
              ref={printRef}
              id="printable-schedule-area"
              className={`bg-white p-2 sm:p-5 md:p-6 shadow-none sm:shadow-sm rounded-none sm:rounded-xl border border-slate-200/80 print:shadow-none print:border-none print:p-0 print:m-0 w-full mx-auto min-h-0 ${
                exportType === "school" ? "max-w-[1680px]" : "max-w-7xl"
              }`}
            >
              {/* Embedded Print CSS */}
                <style>{`
                @media print {
                @page {
                  size: landscape;
                  margin: 8mm;
                }
                body {
                  background: white !important;
                  color: #0f172a !important;
                  font-family: "Plus Jakarta Sans", "Inter", "Segoe UI", system-ui, -apple-system, sans-serif !important;
                  -webkit-font-smoothing: antialiased !important;
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }
                .no-print {
                  display: none !important;
                }
                #printable-schedule-area {
                  width: 100% !important;
                  max-width: 100% !important;
                  padding: 0 !important;
                  margin: 0 !important;
                  border: none !important;
                  box-shadow: none !important;
                  font-family: "Plus Jakarta Sans", "Inter", "Segoe UI", system-ui, -apple-system, sans-serif !important;
                }
                #printable-schedule-area .print-no-truncate {
                  overflow: visible !important;
                  text-overflow: clip !important;
                  white-space: normal !important;
                  -webkit-line-clamp: unset !important;
                }
                .print-matrix-table {
                  display: table !important;
                  width: 100% !important;
                  table-layout: fixed !important;
                  border-collapse: collapse !important;
                }
                .print-matrix-table th, .print-matrix-table td {
                  border: 1px solid #94a3b8 !important;
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }
                .print-matrix-table td {
                  height: 22mm !important;
                  vertical-align: middle !important;
                  padding: 1mm !important;
                  overflow: hidden !important;
                }
                .cell-subject {
                  font-weight: 800 !important;
                  line-height: 1.1 !important;
                  word-break: break-word !important;
                }
                .cell-secondary {
                  font-weight: 700 !important;
                  line-height: 1.1 !important;
                  word-break: break-word !important;
                }
              }
            `}</style>

              {/* Header Document Banner (Live Studio Theme & Logo Alignment) */}
              <div
                className={
                  printStudioPrefs.logoPosition === "center"
                    ? "flex flex-col items-center gap-2 border-b-2 pb-2.5 mb-2.5 sm:pb-3 sm:mb-3 md:pb-4 md:mb-4"
                    : "grid grid-cols-[44px_1fr_44px] sm:grid-cols-[64px_1fr_64px] items-center gap-2 sm:gap-4 border-b-2 pb-2.5 mb-2.5 sm:pb-3 sm:mb-3 md:pb-4 md:mb-4"
                }
                style={{ borderColor: printThemeTokens.headerBorder }}
              >
                {printStudioPrefs.logoPosition === "center" ? (
                  printStudioPrefs.showLogo && (
                    <img
                      src={schoolLogoUrl}
                      alt={`${schoolInfo.name || "Okul"} Logosu`}
                      className="w-10 h-10 sm:w-14 sm:h-14 print:w-12 print:h-12 object-contain"
                    />
                  )
                ) : (
                  <div className="flex items-center justify-start">
                    {printStudioPrefs.showLogo && printStudioPrefs.logoPosition === "left" && (
                      <img
                        src={schoolLogoUrl}
                        alt={`${schoolInfo.name || "Okul"} Logosu`}
                        className="w-10 h-10 sm:w-14 sm:h-14 print:w-12 print:h-12 object-contain"
                      />
                    )}
                  </div>
                )}
                <div className="flex flex-col items-center text-center min-w-0">
                  <h1 className="text-sm sm:text-lg md:text-xl font-black text-slate-900 uppercase tracking-wider">
                    {schoolInfo.name || "OKUL ADI"}
                  </h1>
                  <h2 className="text-[10px] sm:text-xs font-bold text-slate-600 mt-0.5">
                    {schoolInfo.year || "2026-2027"} EĞİTİM ÖĞRETİM YILI
                  </h2>
                  <div
                    className="mt-1.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 text-center max-w-full"
                    style={{ color: printThemeTokens.badgeColor }}
                  >
                    <span className="truncate max-w-[260px] sm:max-w-none print:whitespace-normal print:overflow-visible print:text-clip print:max-w-none">
                      {exportType === "teacher"
                        ? `${(selectedEntities[0] || "ÖĞRETMEN").toLocaleUpperCase("tr-TR")} HAFTALIK DERS PROGRAMI`
                        : exportType === "class"
                          ? `${(selectedEntities[0] || "SINIF").toLocaleUpperCase("tr-TR")} SINIFI HAFTALIK DERS PROGRAMI`
                          : `${schoolScopeHeaderTitle}${
                              schoolDayFilterLabel
                                ? ` — ${schoolDayFilterLabel.toLocaleUpperCase("tr-TR")}`
                                : ""
                            }`}
                    </span>
                    {(exportType === "teacher" || exportType === "class") && (
                      <span className="text-xs font-bold text-slate-500 tabular-nums shrink-0">
                        ·{" "}
                        {selectedEntities[0]
                          ? calculateEntityTotalHours(selectedEntities[0])
                          : 0}{" "}
                        Saat
                      </span>
                    )}
                  </div>
                  {printStudioPrefs.customSubtitle.trim() && (
                    <div className="mt-0.5 text-[11px] font-semibold text-slate-600">
                      {printStudioPrefs.customSubtitle.trim()}
                    </div>
                  )}
                </div>
                {printStudioPrefs.logoPosition !== "center" && (
                  <div className="flex items-center justify-end">
                    {printStudioPrefs.showLogo && printStudioPrefs.logoPosition === "right" && (
                      <img
                        src={schoolLogoUrl}
                        alt={`${schoolInfo.name || "Okul"} Logosu`}
                        className="w-10 h-10 sm:w-14 sm:h-14 print:w-12 print:h-12 object-contain"
                      />
                    )}
                  </div>
                )}
              </div>

              {/* VIEW A: OKUL GENELİ ÖĞRETMEN & SINIF ÇARŞAF LİSTESİ */}
              {exportType === "school" && (() => {
                const nameColPx =
                  schoolViewScope === "class"
                    ? isCompactSchoolView
                      ? 84
                      : 96
                    : isCompactSchoolView
                      ? 148
                      : 176;
                const hoursColPx = 44;
                const periodColPx =
                  visibleSchoolDays.length === 1
                    ? isCompactSchoolView
                      ? 96
                      : 118
                    : schoolDisplayMode === "abbr"
                      ? isCompactSchoolView
                        ? 54
                        : 68
                      : isCompactSchoolView
                        ? 74
                        : 92;
                const totalTableWidthPx =
                  nameColPx + hoursColPx + schoolTotalVisiblePeriods * periodColPx;

                return (
                  <div className="flex flex-col gap-2">
                    <div
                      className="overflow-auto max-h-[66vh] custom-scrollbar border border-slate-300 rounded-xl bg-white"
                      style={{ WebkitOverflowScrolling: "touch" }}
                    >
                      <table
                        className="border-collapse table-fixed"
                        style={{ width: `${totalTableWidthPx}px`, minWidth: "100%" }}
                      >
                        <colgroup>
                          <col style={{ width: `${nameColPx}px` }} />
                          <col style={{ width: `${hoursColPx}px` }} />
                          {visibleSchoolDays.flatMap((day) =>
                            Array.from({ length: day.periods }).map((_, p) => (
                              <col
                                key={`col-${day.id}-${p}`}
                                style={{ width: `${periodColPx}px` }}
                              />
                            )),
                          )}
                        </colgroup>
                        <thead className="sticky top-0 z-30">
                          {/* Row 1: Entity Header + Hours + Day Groupings */}
                          <tr>
                            <th
                              rowSpan={2}
                              style={{
                                backgroundColor: printThemeTokens.cornerBg,
                                color: printThemeTokens.cornerText,
                                borderColor: printThemeTokens.daySepColor,
                              }}
                              className="sticky left-0 z-40 border-r border-b-2 px-3 py-2 font-extrabold text-xs text-left tracking-wide"
                            >
                              {schoolViewScope === "teacher" ? "ÖĞRETMEN" : "SINIF"}
                            </th>
                            <th
                              rowSpan={2}
                              style={{
                                left: `${nameColPx}px`,
                                backgroundColor: printThemeTokens.cornerBg,
                                color: printThemeTokens.cornerText,
                                borderColor: printThemeTokens.daySepColor,
                              }}
                              className="sticky z-40 border-r-2 border-b-2 px-1 py-2 font-bold text-[10px] text-center tracking-wide shadow-[2px_0_4px_-1px_rgba(20,25,38,0.16)]"
                            >
                              SAAT
                            </th>
                            {visibleSchoolDays.map((day, dIdx) => (
                              <th
                                key={day.id}
                                colSpan={day.periods}
                                style={{
                                  backgroundColor: printThemeTokens.dayBg,
                                  color: printThemeTokens.dayText,
                                  borderColor: printThemeTokens.daySepColor,
                                }}
                                className={`border-b py-1.5 px-2 font-extrabold text-[11px] text-center tracking-wider uppercase ${
                                  dIdx < visibleSchoolDays.length - 1
                                    ? "border-r-2"
                                    : "border-r"
                                }`}
                              >
                                {day.name}
                              </th>
                            ))}
                          </tr>
                          {/* Row 2: Period Numbers & Times */}
                          <tr>
                            {visibleSchoolDays.map((day, dIdx) =>
                              Array.from({ length: day.periods }).map((_, p) => {
                                const isDayEnd =
                                  p === day.periods - 1 &&
                                  dIdx < visibleSchoolDays.length - 1;
                                const startTime =
                                  schoolSettings?.lessonTimes?.[p]?.start;
                                return (
                                  <th
                                    key={`${day.id}-${p}`}
                                    style={{
                                      backgroundColor: printThemeTokens.periodBg,
                                      color: printThemeTokens.periodText,
                                      borderBottomColor: printThemeTokens.daySepColor,
                                    }}
                                    className={`border-b-2 border-r text-center py-1 px-0.5 ${
                                      isDayEnd
                                        ? "border-r-2 border-r-slate-400"
                                        : "border-r-slate-200"
                                    }`}
                                  >
                                    <div className="text-[11px] font-black tabular-nums leading-none">
                                      {p + 1}
                                    </div>
                                    {printStudioPrefs.showBellTimes && startTime && (
                                      <div className="text-[9px] font-medium opacity-75 tabular-nums leading-none mt-0.5 whitespace-nowrap">
                                        {startTime}
                                      </div>
                                    )}
                                  </th>
                                );
                              }),
                            )}
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-200">
                          {filteredSchoolEntities.length === 0 ? (
                            <tr>
                              <td
                                colSpan={2 + schoolTotalVisiblePeriods}
                                className="p-10 text-center text-slate-500 text-sm font-medium"
                              >
                                Arama kriterine uyan{" "}
                                {schoolViewScope === "teacher" ? "öğretmen" : "sınıf"}{" "}
                                bulunamadı.
                              </td>
                            </tr>
                          ) : (
                            filteredSchoolEntities.map((entity, eIdx) => {
                              const entityHours = calculateSchoolEntityHours(
                                entity,
                                schoolViewScope,
                                visibleSchoolDays,
                                schedules,
                                classSchedules,
                              );
                              const rowStripe =
                                printStudioPrefs.zebraStriping && eIdx % 2 === 1
                                  ? "bg-slate-50/75"
                                  : "bg-white";
                              const stickyBg =
                                printStudioPrefs.zebraStriping && eIdx % 2 === 1
                                  ? "bg-slate-100/90"
                                  : "bg-slate-50";

                              return (
                                <tr
                                  key={entity}
                                  className={`${rowStripe} hover:bg-indigo-50/30 transition-colors`}
                                >
                                  {/* Sticky Left Column: Teacher or Class Name */}
                                  <td
                                    className={`sticky left-0 z-20 ${stickyBg} border-r border-slate-300 px-2.5 py-1.5 font-extrabold text-slate-900 text-left align-middle`}
                                    title={entity}
                                  >
                                    <div
                                      className={`truncate ${
                                        isCompactSchoolView
                                          ? "text-[11px]"
                                          : "text-xs"
                                      }`}
                                    >
                                      {entity}
                                    </div>
                                  </td>

                                  {/* Sticky Total Hours Column */}
                                  <td
                                    style={{ left: `${nameColPx}px` }}
                                    className={`sticky z-20 ${stickyBg} border-r-2 border-slate-400 px-1 py-1.5 text-center align-middle font-bold text-slate-700 tabular-nums shadow-[2px_0_4px_-1px_rgba(15,23,42,0.06)] ${
                                      isCompactSchoolView
                                        ? "text-[10.5px]"
                                        : "text-[11px]"
                                    }`}
                                  >
                                    {entityHours}
                                  </td>

                                  {/* Schedule Cells (Merged Blocks per Day) */}
                                  {visibleSchoolDays.map((day, dIdx) => {
                                    const segments = buildSchoolDaySegments(
                                      entity,
                                      day,
                                      schoolViewScope,
                                      schedules,
                                      classSchedules,
                                      parseCellData,
                                      schoolMergeBlocks,
                                    );

                                    return segments.map((seg) => {
                                      const sepBorder =
                                        seg.isDayEnd &&
                                        dIdx < visibleSchoolDays.length - 1
                                          ? "border-r-2 border-r-slate-400"
                                          : "border-r border-r-slate-200";

                                      if (!seg.data) {
                                        return (
                                          <td
                                            key={`${day.id}-${seg.startPeriod}`}
                                            colSpan={seg.colSpan}
                                            className={`${sepBorder} text-center align-middle ${
                                              isCompactSchoolView ? "h-9" : "h-11"
                                            }`}
                                          >
                                            <span className="text-slate-300 text-xs select-none">
                                              ·
                                            </span>
                                          </td>
                                        );
                                      }

                                      const colorTheme = getCellColorTheme(
                                        seg.data.subject,
                                        seg.data.classes,
                                        seg.data.teachers,
                                        seg.data.teacher,
                                        seg.data.isElective,
                                        "school",
                                      );
                                      const subDisplay = formatSchoolSubject(
                                        seg.data.subject,
                                        shortNames,
                                        schoolDisplayMode,
                                      );
                                      const secDisplay = formatSchoolSecondary(
                                        seg.data,
                                        schoolViewScope,
                                        shortNames,
                                        schoolDisplayMode,
                                      );
                                      const fullSecondary =
                                        schoolViewScope === "teacher"
                                          ? seg.data.classes?.join(", ") ||
                                            seg.data.className ||
                                            ""
                                          : seg.data.teachers?.join(", ") ||
                                            seg.data.teacher ||
                                            "";
                                      const roomInfo =
                                        seg.data.rooms && seg.data.rooms.length > 0
                                          ? ` • Derslik: ${seg.data.rooms.join(", ")}`
                                          : "";
                                      const periodRange =
                                        seg.colSpan > 1
                                          ? `${seg.startPeriod + 1}-${seg.startPeriod + seg.colSpan}. Ders`
                                          : `${seg.startPeriod + 1}. Ders`;
                                      const tooltipText = `${day.name} ${periodRange}\n${seg.data.subject}${
                                        fullSecondary ? ` — ${fullSecondary}` : ""
                                      }${roomInfo}`;

                                      const studioHeightClass =
                                        isCompactSchoolView || printStudioPrefs.cellPadding === "tight"
                                          ? "h-9"
                                          : printStudioPrefs.cellPadding === "spacious"
                                            ? "h-13"
                                            : "h-11";
                                      const studioCellClasses = printThemeTokens.useCellColors
                                        ? `${colorTheme.bg} ${colorTheme.hoverBg} ${colorTheme.accentBorder}`
                                        : printThemeTokens.minimalTint
                                          ? "bg-slate-50 border-t-2 border-t-slate-400"
                                          : "bg-white";
                                      const studioSubSize =
                                        printStudioPrefs.fontScale === "sm"
                                          ? "text-[9.5px]"
                                          : printStudioPrefs.fontScale === "lg"
                                            ? "text-[11.5px]"
                                            : isCompactSchoolView
                                              ? "text-[10px]"
                                              : seg.colSpan >= 2
                                                ? "text-[11px]"
                                                : "text-[10.5px]";

                                      return (
                                        <td
                                          key={`${day.id}-${seg.startPeriod}`}
                                          colSpan={seg.colSpan}
                                          title={tooltipText}
                                          className={`${sepBorder} ${studioCellClasses} text-center align-middle px-1 py-0.5 transition-colors ${studioHeightClass}`}
                                        >
                                          <div className="flex flex-col items-center justify-center min-w-0 leading-tight">
                                            <span
                                              className={`max-w-full truncate font-extrabold ${
                                                printThemeTokens.useCellColors ? colorTheme.text : "text-slate-900"
                                              } ${studioSubSize}`}
                                            >
                                              {subDisplay}
                                            </span>
                                            {secDisplay && (
                                              <span
                                                className={`max-w-full truncate font-semibold text-slate-700 mt-0.5 ${
                                                  printStudioPrefs.fontScale === "sm"
                                                    ? "text-[8.5px]"
                                                    : printStudioPrefs.fontScale === "lg"
                                                      ? "text-[10.5px]"
                                                      : isCompactSchoolView
                                                        ? "text-[9px]"
                                                        : "text-[10px]"
                                                }`}
                                              >
                                                {secDisplay}
                                                {printStudioPrefs.showRoom && seg.data.rooms?.length > 0
                                                  ? ` · ${seg.data.rooms.join(",")}`
                                                  : ""}
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                      );
                                    });
                                  })}
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {/* VIEW B: ÖĞRETMEN VEYA SINIF PROGRAMI */}
              {(exportType === "teacher" || exportType === "class") && (
                <>
                  {/* 1. MOBILE RESPONSIVE SCHEDULE SYSTEM */}
                  <div className={mobileScheduleViewMode === "cards" ? "space-y-3 block lg:hidden print:hidden" : "hidden"}>
                    {/* Day Selector Tabs */}
                    <div className="bg-slate-50/95 p-2 sm:p-2.5 rounded-2xl border border-slate-200/90 shadow-2xs">
                      <div className="flex items-center justify-between px-1 mb-2">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                          <span className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
                            GÜN SEÇİMİ
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const newIdx =
                                selectedDayIndex <= 0
                                  ? activeDays.length - 1
                                  : selectedDayIndex - 1;
                              setSelectedDayIndex(newIdx);
                            }}
                            className="p-1 rounded-md text-slate-500 hover:bg-slate-200 transition-colors cursor-pointer"
                            title="Önceki Gün"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 rounded-full">
                            {activeDays[selectedDayIndex]?.name || "PAZARTESİ"}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const newIdx =
                                (selectedDayIndex + 1) % activeDays.length;
                              setSelectedDayIndex(newIdx);
                            }}
                            className="p-1 rounded-md text-slate-500 hover:bg-slate-200 transition-colors cursor-pointer"
                            title="Sonraki Gün"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Flex wrapped day tabs */}
                      <div className="flex flex-wrap items-center justify-center gap-1.5 pb-1 pt-0.5 touch-manipulation">
                        {activeDays.map((day: any, idx: number) => {
                          const dIdx = day.id - 1;
                          let daySlotsCount = 0;
                          const totalDayPeriods = Math.max(day.periods || 0, 9);
                          for (let p = 0; p < totalDayPeriods; p++) {
                            const val =
                              exportType === "teacher"
                                ? schedules[selectedEntities[0]]?.[dIdx]?.[p]
                                : classSchedules[selectedEntities[0]]?.[
                                    dIdx
                                  ]?.[p];
                            if (val) daySlotsCount++;
                          }

                          const isSelected = selectedDayIndex === idx;

                          return (
                            <button
                              key={day.id}
                              type="button"
                              onClick={() => setSelectedDayIndex(idx)}
                              className={`flex-1 flex flex-col items-center justify-center py-1.5 px-1 rounded-xl border text-center transition-all cursor-pointer active:scale-95 touch-manipulation min-h-[48px] ${
                                isSelected
                                  ? "bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-400/30"
                                  : "bg-white text-slate-700 border-slate-200/90 hover:bg-slate-100/80 shadow-2xs"
                              }`}
                            >
                              <span className="font-black text-[11px] tracking-tight leading-tight">
                                {getShortDayName(day.name)}
                              </span>
                              <span
                                className={`text-[9px] font-black mt-1 px-1.5 py-0.5 rounded-full leading-none ${
                                  isSelected
                                    ? "bg-white/25 text-white"
                                    : daySlotsCount > 0
                                      ? "bg-indigo-50 text-indigo-700 border border-indigo-100"
                                      : "bg-slate-100 text-slate-400"
                                }`}
                              >
                                {daySlotsCount}D
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* GÜNLÜK 9 DERS SAATİ KARTLARI (TÜM PROGRAM) */}
                    {(() => {
                      const currentDay =
                        activeDays[selectedDayIndex] || activeDays[0];
                      if (!currentDay) return null;
                      const dIdx = currentDay.id - 1;

                      const getMobileCellData = (entityName: string, dayIndex: number, periodIndex: number) => {
                        if (!entityName) return null;
                        const normTarget = entityName.trim().toLowerCase();
                        if (exportType === "teacher") {
                          let val = schedules[entityName]?.[dayIndex]?.[periodIndex];
                          if (!val) {
                            for (const [tKey, tSched] of Object.entries(schedules || {})) {
                              if (tKey.trim().toLowerCase() === normTarget) {
                                val = tSched?.[dayIndex]?.[periodIndex];
                                if (val) break;
                              }
                            }
                          }
                          if (!val) {
                            for (const [cKey, cSched] of Object.entries(classSchedules || {})) {
                              const cCell = cSched?.[dayIndex]?.[periodIndex];
                              if (cCell) {
                                const cParsed = parseCellData(cCell);
                                if (cParsed && (
                                  cParsed.teachers?.some((t: string) => t?.trim().toLowerCase() === normTarget) ||
                                  (cParsed.teacher && cParsed.teacher.trim().toLowerCase() === normTarget)
                                )) {
                                  const existingClasses = [...(cParsed.classes || [])];
                                  if (!existingClasses.includes(cKey)) {
                                    existingClasses.push(cKey);
                                  }
                                  return { ...cParsed, classes: existingClasses };
                                }
                              }
                            }
                          }
                          return val ? parseCellData(val) : null;
                        } else {
                          let val = classSchedules[entityName]?.[dayIndex]?.[periodIndex];
                          if (!val) {
                            for (const [cKey, cSched] of Object.entries(classSchedules || {})) {
                              if (cKey.trim().toLowerCase() === normTarget) {
                                val = cSched?.[dayIndex]?.[periodIndex];
                                if (val) break;
                              }
                            }
                          }
                          if (!val) {
                            for (const [tKey, tSched] of Object.entries(schedules || {})) {
                              const tCell = tSched?.[dayIndex]?.[periodIndex];
                              if (tCell) {
                                const tParsed = parseCellData(tCell);
                                if (tParsed && (
                                  tParsed.classes?.some((c: string) => c?.trim().toLowerCase() === normTarget) ||
                                  (tParsed.className && tParsed.className.trim().toLowerCase() === normTarget)
                                )) {
                                  const existingTeachers = [...(tParsed.teachers || [])];
                                  if (!existingTeachers.includes(tKey)) {
                                    existingTeachers.push(tKey);
                                  }
                                  return { ...tParsed, teachers: existingTeachers };
                                }
                              }
                            }
                          }
                          return val ? parseCellData(val) : null;
                        }
                      };

                      const targetPeriods = Math.max(currentDay.periods || 0, maxPeriods, 9);
                      const daySlots: any[] = [];
                      let activeCount = 0;
                      for (let p = 0; p < targetPeriods; p++) {
                        const parsed = getMobileCellData(selectedEntities[0], dIdx, p);
                        if (parsed) activeCount++;
                        daySlots.push({
                          period: p,
                          time: schoolSettings?.lessonTimes?.[p],
                          data: parsed,
                        });
                      }

                      return (
                        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                          {/* Banner Header */}
                          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-3.5 flex items-center justify-between border-b border-indigo-950">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 flex items-center justify-center shrink-0">
                                {exportType === "teacher" ? (
                                  <Users className="w-5 h-5 text-indigo-300" />
                                ) : (
                                  <Book className="w-5 h-5 text-indigo-300" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="font-black text-sm sm:text-base tracking-tight truncate text-white">
                                  {selectedEntities[0]}
                                </div>
                                <div className="text-[11px] text-indigo-200/90 font-extrabold uppercase tracking-wider flex items-center gap-1.5 mt-0.5">
                                  <span className="text-amber-300">{currentDay.name} Günü</span>
                                  <span className="text-slate-400">•</span>
                                  <span>1 - {targetPeriods}. Ders Saatleri</span>
                                </div>
                              </div>
                            </div>
                            <div className="shrink-0 flex items-center gap-1.5">
                              <span
                                className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${
                                  activeCount > 0
                                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                                    : "bg-slate-800 text-slate-400 border-slate-700"
                                }`}
                              >
                                {activeCount > 0
                                  ? `${activeCount} Dolu / ${targetPeriods - activeCount} Boş`
                                  : "Tümü Boş"}
                              </span>
                            </div>
                          </div>

                          {/* 9 Lesson Periods Vertical Feed (Full Scrollable List) */}
                          <div className="p-2.5 sm:p-3 space-y-2.5 bg-slate-50/70">
                            {daySlots.map(({ period, time, data }) => {
                              const hasData = !!data;
                              const secondaryInfo =
                                exportType === "teacher"
                                  ? data?.classes?.join(", ") || ""
                                  : data?.teachers?.join(", ") || "";
                              const hasRoom = !!(
                                data?.rooms && data.rooms.length > 0
                              );

                              const colorTheme = hasData
                                ? getCellColorTheme(
                                    data.subject,
                                    data.classes,
                                    data.teachers,
                                    data.teacher,
                                    data.isElective,
                                    exportType
                                  )
                                : null;

                              return (
                                <div
                                  key={period}
                                  className={`rounded-xl border transition-all p-3 flex items-center justify-between gap-3 ${
                                    hasData && colorTheme
                                      ? `${colorTheme.bg} ${colorTheme.border} ${colorTheme.accentBorder} shadow-2xs`
                                      : "bg-slate-50/80 border-dashed border-slate-200 text-slate-400"
                                  }`}
                                >
                                  {/* Left: Period Badge and Time */}
                                  <div className={`flex flex-col items-center justify-center shrink-0 w-16 sm:w-20 py-1.5 px-1 rounded-lg border ${
                                    hasData && colorTheme
                                      ? `${colorTheme.tagBg} ${colorTheme.tagBorder} ${colorTheme.tagText}`
                                      : "bg-slate-100/90 border-slate-200/70 text-slate-500"
                                  }`}>
                                    <span className="text-xs font-black leading-none">
                                      {period + 1}. Ders
                                    </span>
                                    {time && (
                                      <span className="text-[9.5px] font-semibold tracking-tighter mt-1 leading-none opacity-80">
                                        {time.start} - {time.end}
                                      </span>
                                    )}
                                  </div>

                                  {/* Middle: Subject & Class/Teacher Assignment Information */}
                                  <div className="flex-1 min-w-0">
                                    {hasData && colorTheme ? (
                                      <div className="space-y-1">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className={`text-sm font-black ${colorTheme.text} tracking-tight leading-tight`}>
                                            {data.subject}
                                          </span>
                                          {hasRoom && (
                                            <span className="inline-flex items-center gap-0.5 bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] font-bold">
                                              <MapPin className="w-2.5 h-2.5 text-amber-600" />
                                              {data.rooms.join(", ")}
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                                          <span className="text-slate-500 font-bold text-[11px]">
                                            {exportType === "teacher"
                                              ? "Sınıf:"
                                              : "Öğretmen:"}
                                          </span>
                                          <span className={`${colorTheme.tagBg} ${colorTheme.tagText} font-black px-2 py-0.5 rounded-md border ${colorTheme.tagBorder} shadow-2xs text-xs`}>
                                            {secondaryInfo || "Belirtilmemiş"}
                                          </span>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-semibold text-slate-400 italic">
                                          Boş Saat (Ders Yok)
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  {/* Right: Status Pill */}
                                  <div className="shrink-0">
                                    {hasData && colorTheme ? (
                                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black ${colorTheme.tagBg} ${colorTheme.tagText} border ${colorTheme.tagBorder}`}>
                                        Dolu
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-400 bg-slate-100">
                                        Boş
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Footer */}
                          <div className="bg-slate-50 px-3.5 py-2.5 border-t border-slate-200 flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-600">
                              {currentDay.name} Toplam:{" "}
                              <strong className="text-indigo-900 font-extrabold">
                                {activeCount} saat ders
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleShareWhatsApp(selectedEntities[0])
                              }
                              className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl transition-all active:scale-95 cursor-pointer shadow-2xs"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                              <span>WhatsApp Paylaş</span>
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* 2. CLASSIC MATRIX TABLE VIEW (Active on desktop or when printing) */}
                  <div className={`w-full border border-slate-300 rounded-xl shadow-xs print:border-none print:shadow-none ${mobileScheduleViewMode === "table" ? "block" : "hidden lg:block"} print:block overflow-x-auto custom-scrollbar`} style={{ WebkitOverflowScrolling: "touch" }}>
                    {/* Mobile swipe hint */}
                    <div className="lg:hidden print:hidden bg-indigo-50 border-b border-indigo-100 px-3 py-1.5 text-[11px] font-bold text-indigo-800 flex items-center justify-center gap-1.5">
                      <span>↔ Tabloyu parmağınızla yana kaydırarak tüm gün ve ders saatlerini görebilirsiniz</span>
                    </div>
                    <table className="w-full min-w-[620px] sm:min-w-[720px] lg:min-w-full print:min-w-0 border-collapse table-fixed print-matrix-table leading-tight">
                      <thead>
                        <tr className="transition-colors hover:bg-slate-50/80">
                          <th
                            style={{ width: "12%" }}
                            className="sticky left-0 bg-slate-100 z-20 border-r-2 border-b-2 border-slate-400 p-1.5 sm:p-2.5 font-black text-slate-900 text-center shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] print:static text-[9px] sm:text-xs md:text-sm uppercase tracking-wider"
                          >
                            Gün
                          </th>
                          {Array.from({ length: maxPeriods }).map((_, i) => (
                            <th
                              key={i}
                              style={{ width: `${88 / maxPeriods}%` }}
                              className="border border-slate-300 bg-slate-100/90 p-1 sm:p-1.5 md:p-2 font-bold text-slate-700 text-center"
                            >
                              <span className="font-black text-[9px] sm:text-[11.5px] md:text-xs text-slate-850 leading-none block">
                                {i + 1}. Ders
                              </span>
                              <div className="text-[6.5px] sm:text-[8px] md:text-[8.5px] font-medium text-slate-500 mt-0.5 whitespace-normal sm:whitespace-nowrap leading-none">
                                {schoolSettings?.lessonTimes?.[i]?.start} -{" "}
                                {schoolSettings?.lessonTimes?.[i]?.end}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {activeDays.map((day: any) => {
                          const dIdx = day.id - 1;
                          return (
                            <tr key={day.id} className="hover:bg-slate-50/60 transition-colors">
                              <td className="sticky left-0 bg-slate-100 z-10 border-r-2 border-slate-400 p-1 sm:p-2.5 font-black text-slate-850 text-center shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)] print:static text-[9px] sm:text-xs md:text-sm">
                                {typeof window !== "undefined" && window.innerWidth < 640 ? day.name.substring(0, 3) : day.name}
                              </td>
                              {Array.from({ length: maxPeriods }).map(
                                (_, i) => {
                                  const val =
                                    exportType === "teacher"
                                      ? schedules[selectedEntities[0]]?.[
                                          dIdx
                                        ]?.[i]
                                      : classSchedules[selectedEntities[0]]?.[
                                          dIdx
                                        ]?.[i];
                                  const cellData = val
                                    ? parseCellData(val)
                                    : null;

                                  if (!cellData) {
                                    return (
                                      <td
                                        key={i}
                                        className="border border-slate-200 p-0.5 sm:p-1 text-center h-14 sm:h-18 md:h-20 print:h-[22mm] align-middle bg-slate-50/20"
                                      >
                                        <span className="text-slate-300 font-light text-sm select-none">
                                          -
                                        </span>
                                      </td>
                                    );
                                  }

                                  const secondary =
                                    exportType === "teacher"
                                      ? cellData.classes?.join(", ") || ""
                                      : cellData.teachers?.join(", ") || "";
                                  const hasRoom = !!(
                                    cellData.rooms && cellData.rooms.length > 0
                                  );

                                  const { subjectStyle, secondaryStyle } =
                                    getAdaptiveCellTypography(
                                      cellData.subject,
                                      secondary,
                                      hasRoom,
                                    );

                                  const colorTheme = getCellColorTheme(
                                    cellData.subject,
                                    cellData.classes,
                                    cellData.teachers,
                                    cellData.teacher,
                                    cellData.isElective,
                                    exportType
                                  );

                                  return (
                                    <td
                                      key={i}
                                      className={`border p-0.5 sm:p-1 md:p-1.5 text-center h-14 sm:h-18 md:h-20 print:h-[22mm] align-middle ${colorTheme.bg} ${colorTheme.hoverBg} ${colorTheme.border} ${colorTheme.accentBorder} transition-colors overflow-hidden`}
                                    >
                                      <div className="flex flex-col items-center justify-center gap-0.5 sm:gap-1 w-full h-full text-center overflow-hidden [word-break:break-word] [overflow-wrap:anywhere] hyphens-auto px-0.5">
                                        <span
                                          className={`${subjectStyle} ${colorTheme.text} cell-subject break-words max-w-full block line-clamp-3 print-no-truncate`}
                                          title={cellData.subject}
                                        >
                                          {cellData.subject}
                                        </span>
                                        {secondary && (
                                          <span
                                            className={`${secondaryStyle} cell-secondary break-words max-w-full inline-block line-clamp-2 print-no-truncate px-1.5 py-0.5 rounded-xs ${colorTheme.tagBg} ${colorTheme.tagText} font-bold border ${colorTheme.tagBorder} shadow-2xs mt-0.5`}
                                            title={secondary}
                                          >
                                            {secondary}
                                          </span>
                                        )}
                                        {hasRoom && (
                                          <span
                                            className="inline-flex items-center gap-0.5 text-[6.5px] xs:text-[7px] sm:text-[7.5px] md:text-[8.5px] text-amber-900 font-bold bg-amber-50 border border-amber-200/90 px-1 py-0.2 rounded-xs leading-none shrink-0 truncate print-no-truncate max-w-full shadow-2xs mt-0.5"
                                            title={`Derslik: ${cellData.rooms.join(", ")}`}
                                          >
                                            [{cellData.rooms.join(", ")}]
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                  );
                                },
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Document Footer Signatures (Live Print Studio Customization) */}
              <div className="mt-6 md:mt-8 hidden sm:flex print:flex justify-between items-end px-4 sm:px-10 text-xs md:text-sm font-bold text-slate-700 pt-3 border-t border-slate-200">
                <div className="text-center">
                  <p>{printStudioPrefs.leftSignerTitle.trim() || "Müdür Yardımcısı"}</p>
                  <p className="mt-1 font-normal text-slate-600">
                    {printStudioPrefs.leftSignerName.trim() ||
                      schoolInfo.vicePrincipal ||
                      "..................."}
                  </p>
                </div>
                <div className="text-center">
                  {printStudioPrefs.approvalNote.trim() && (
                    <p className="text-[11px] font-semibold text-slate-500 mb-1">
                      {printStudioPrefs.approvalNote.trim()}
                    </p>
                  )}
                  <p>{printStudioPrefs.rightSignerTitle.trim() || "Okul Müdürü"}</p>
                  <p className="mt-1 font-normal text-slate-600">
                    {printStudioPrefs.rightSignerName.trim() ||
                      schoolInfo.principal ||
                      "..................."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Mobile QR & WhatsApp Paylaşım Merkezi */}
          {activeTab === "qr" && (
            <div className="flex items-start justify-center w-full py-1 sm:py-6">
              <div className="w-full max-w-md bg-white rounded-2xl shadow-sm sm:shadow-xl border border-slate-200/90 p-3 sm:p-6 flex flex-col items-center text-center my-0">
                {/* Header Banner */}
                <div className="flex items-center gap-2 mb-3 w-full pb-2.5 border-b border-slate-100 sm:border-0 sm:pb-0 sm:flex-col sm:mb-4">
                  <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 shadow-xs">
                    <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div className="text-left sm:text-center flex-1 min-w-0">
                    <h3 className="font-black text-xs sm:text-lg text-slate-900 leading-tight">
                      WhatsApp & Mobil QR Paylaşım
                    </h3>
                    <p className="text-[10px] sm:text-xs text-slate-500 leading-tight sm:mt-1 truncate sm:whitespace-normal">
                      Öğretmen ve sınıfların programlarını WhatsApp'tan anında iletin
                    </p>
                  </div>
                </div>

                {/* Type Switcher: Öğretmenler vs Sınıflar */}
                <div className="flex bg-[#F0EFEA] border border-[#E6E3DC] p-1 rounded-xl w-full mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setExportType("teacher");
                      if (teachers.length > 0)
                        setSelectedEntities([teachers[0]]);
                    }}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer min-h-[40px] ${
                      exportType === "teacher"
                        ? "bg-[#26356B] text-white shadow-xs"
                        : "text-[#4B5263] hover:text-[#141926]"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Öğretmenler ({teachers.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportType("class");
                      if (classes.length > 0) setSelectedEntities([classes[0]]);
                    }}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer min-h-[40px] ${
                      exportType === "class"
                        ? "bg-[#26356B] text-white shadow-xs"
                        : "text-[#4B5263] hover:text-[#141926]"
                    }`}
                  >
                    <Book className="w-3.5 h-3.5" />
                    <span>Sınıflar ({classes.length})</span>
                  </button>
                </div>

                {/* Entity Picker with Prev/Next Controls */}
                <div className="w-full mb-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold text-[#717889] uppercase tracking-wide">
                      {exportType === "teacher" ? "Öğretmen Seçimi" : "Sınıf Seçimi"}
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#717889] tabular-nums">
                      <span className="font-semibold text-[#26356B]">
                        {selectedEntities[0] ? calculateEntityTotalHours(selectedEntities[0]) : 0} Saat
                      </span>
                      <span>·</span>
                      <span>
                        {currentEntityIndex >= 0 ? currentEntityIndex + 1 : 1}/{currentEntityList.length}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 w-full">
                    <button
                      type="button"
                      onClick={handlePrevEntity}
                      title="Önceki"
                      className="p-2.5 rounded-xl border border-[#D5D0C5] bg-[#F7F6F2] hover:bg-[#F0EFEA] text-[#141926] transition-colors shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer btn-tactile"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <div className="relative flex-1 min-w-0">
                      <select
                        value={selectedEntities[0] || ""}
                        onChange={(e) => setSelectedEntities([e.target.value])}
                        className="w-full p-2.5 pr-8 rounded-xl border border-[#D5D0C5] text-xs sm:text-sm font-bold text-[#141926] bg-white focus:ring-2 focus:ring-[#26356B]/20 focus:border-[#26356B] cursor-pointer appearance-none truncate min-h-[44px]"
                      >
                        {exportType === "teacher"
                          ? teachers.map((t) => (
                              <option key={t} value={t}>
                                {t} ({calculateEntityTotalHours(t)}s)
                              </option>
                            ))
                          : classes.map((c) => (
                              <option key={c} value={c}>
                                {c} ({calculateEntityTotalHours(c)}s)
                              </option>
                            ))}
                      </select>
                      <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#717889] text-xs">
                        ▼
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleNextEntity}
                      title="Sonraki"
                      className="p-2.5 rounded-xl border border-[#D5D0C5] bg-[#F7F6F2] hover:bg-[#F0EFEA] text-[#141926] transition-colors shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer btn-tactile"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Primary WhatsApp Action Buttons (Right below picker for immediate mobile access) */}
                <div className="w-full flex flex-col gap-2 mb-3">
                  {/* Primary Action 1: WhatsApp PNG Image Share Button */}
                  <button
                    type="button"
                    onClick={() => handleShareWhatsAppImage()}
                    disabled={isSharingPNG}
                    className="w-full py-3 px-3.5 bg-[#15694B] hover:bg-[#10533B] text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition-colors btn-tactile cursor-pointer disabled:opacity-60 min-h-[46px]"
                  >
                    {isSharingPNG ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                    ) : (
                      <ImageIcon className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">WhatsApp ile PNG Görsel Paylaş</span>
                  </button>

                  {/* Primary Action 2: Direct WhatsApp Text Share Button */}
                  <button
                    type="button"
                    onClick={() => handleShareWhatsApp()}
                    className="w-full py-2.5 px-3.5 bg-[#26356B] hover:bg-[#1B2652] text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors btn-tactile cursor-pointer min-h-[44px] shadow-xs"
                  >
                    <MessageCircle className="w-4 h-4 text-[#A7F3D0] shrink-0" />
                    <span className="truncate">WhatsApp ile Ders Listesi Metni Paylaş</span>
                  </button>

                  {/* Secondary Action Buttons Row: Copy Text & Direct PNG Preview */}
                  <div className="grid grid-cols-2 gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => handlePreviewPNG(selectedEntities[0])}
                      className="py-2 px-2 bg-[#EDF0FA] hover:bg-[#E1E7F7] border border-[#C7D0EE] text-[#26356B] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors btn-tactile cursor-pointer min-h-[42px]"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#26356B] shrink-0" />
                      <span className="truncate">PNG Görseli Önizle</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyWhatsAppText()}
                      className="py-2 px-2 bg-[#F7F6F2] hover:bg-[#F0EFEA] border border-[#D5D0C5] text-[#141926] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors btn-tactile cursor-pointer min-h-[42px]"
                    >
                      {copiedTextNotification ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      )}
                      <span className="truncate">
                        {copiedTextNotification
                          ? "Metin Kopyalandı"
                          : "Metni Kopyala"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* WhatsApp Message Preview Collapsible Box */}
                {selectedEntities.length > 0 && (
                  <div className="w-full text-left bg-slate-900 text-slate-200 rounded-xl p-3 border border-slate-800 text-[11px] font-mono leading-relaxed relative">
                    <button
                      type="button"
                      onClick={() => setShowWhatsAppPreview(!showWhatsAppPreview)}
                      className="w-full flex items-center justify-between font-sans text-[10px] font-bold text-slate-400 hover:text-slate-200 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Mesaj Önizlemesi
                      </span>
                      <span className="flex items-center gap-1 text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-0.5 rounded transition-colors">
                        {showWhatsAppPreview ? "Gizle" : "Metni Gör"}
                        {showWhatsAppPreview ? (
                          <ChevronUp className="w-3 h-3 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        )}
                      </span>
                    </button>

                    {showWhatsAppPreview && (
                      <div className="mt-2.5 pt-2 border-t border-slate-800">
                        <div className="flex justify-end mb-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyWhatsAppText()}
                            className="text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2 py-0.5 rounded text-[10px] transition-colors cursor-pointer flex items-center gap-1 font-sans"
                          >
                            <Copy className="w-2.5 h-2.5" />
                            {copiedTextNotification ? "Kopyalandı!" : "Metni Kopyala"}
                          </button>
                        </div>
                        <pre className="whitespace-pre-wrap font-mono text-[10px] text-slate-300 max-h-48 overflow-y-auto overscroll-y-contain custom-scrollbar select-all">
                          {getWhatsAppShareText(
                            selectedEntities[0],
                            exportType === "class" ? "class" : "teacher",
                          )}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PNG IMAGE PREVIEW LIGHTBOX MODAL */}
          {previewImageModalUrl && (
            <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-slate-950/85 backdrop-blur-md p-2 sm:p-4 md:p-6 overflow-hidden animate-fadeIn">
              <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-5xl max-h-[95vh] flex flex-col overflow-hidden shadow-2xl">
                {/* Lightbox Header */}
                <div className="flex items-center justify-between px-4 py-3 bg-slate-800/90 border-b border-slate-700">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 flex items-center justify-center shrink-0">
                      <ImageIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-black text-white truncate">
                        {previewImageTarget || selectedEntities[0]} - PNG Program Görseli
                      </h3>
                      <p className="text-[10px] text-slate-400 font-medium">
                        2x Yüksek Çözünürlük • Galeri ve Baskı Uyumlu
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDownloadPNGDirect(previewImageTarget || selectedEntities[0])}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Görseli İndir</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShareWhatsAppImage(previewImageTarget || selectedEntities[0])}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-800 text-white rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewImageModalUrl(null)}
                      className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700/80 rounded-lg transition-colors cursor-pointer"
                      title="Kapat"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Lightbox Image Body */}
                <div className="flex-1 overflow-auto p-3 sm:p-6 flex items-center justify-center bg-slate-950/60 min-h-0">
                  <img
                    src={previewImageModalUrl}
                    alt="Ders Programı PNG Önizleme"
                    className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-lg border border-slate-800 bg-white"
                  />
                </div>

                {/* Lightbox Footer Note */}
                <div className="px-4 py-2 bg-slate-800/60 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <span>💡 Bu görseli doğrudan indirebilir, galerinize kaydedebilir veya WhatsApp'tan gönderebilirsiniz.</span>
                  <button
                    type="button"
                    onClick={() => setPreviewImageModalUrl(null)}
                    className="text-indigo-400 hover:text-indigo-300 font-bold ml-2 shrink-0 cursor-pointer"
                  >
                    Kapat
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );

  if (isInline) {
    return innerContent;
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 md:p-4 overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 50 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 50 }}
          className="w-full md:max-w-6xl h-full md:h-auto"
        >
          {innerContent}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
