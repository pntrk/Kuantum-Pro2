/**
 * On-demand cached dynamic loaders for heavy export/import libraries.
 * Keeps initial bundle lean while making subsequent PDF & Excel exports instant.
 */

let excelJsPromise: Promise<typeof import('exceljs')> | null = null;
let xlsxPromise: Promise<typeof import('xlsx')> | null = null;
let jsPdfPromise: Promise<typeof import('jspdf')> | null = null;
let autoTablePromise: Promise<typeof import('jspdf-autotable')> | null = null;
let turkishFontPromise: Promise<string> | null = null;

export const CORPORATE_EXCEL_PALETTE = {
  titleBg: '26356B',       // Deep Indigo-Navy (Brand Primary)
  headerBg: '1E2A56',      // Dark Indigo Header
  headerText: 'FFFFFF',
  subHeaderBg: 'EDF0FA',   // Soft Indigo Tint
  subHeaderText: '1D2A59',
  accentWarmBg: 'FEF7EC',  // Warm Amber Tint
  accentWarmText: '78350F',
  weekendBg: 'EFECE6',     // Warm Porcelain Muted
  weekendText: '5A6275',
  holidayBg: 'FEF2F2',     // Soft Crimson Tint
  holidayText: '991B1B',
  zebraRowBg: 'F9F8F5',    // Ultra-subtle Warm Porcelain Zebra
  surfaceWhite: 'FFFFFF',
  borderDark: '26356B',
  borderMedium: '94A3B8',
  borderLight: 'D5D0C5',
  textPrimary: '141926',
  textMuted: '5A6275',
  successBg: 'EDF6F0',
  successText: '14432E',
} as const;

export async function loadExcelJS() {
  if (!excelJsPromise) {
    excelJsPromise = import('exceljs');
  }
  const mod = await excelJsPromise;
  return (mod as any).default || mod;
}

export async function loadXLSX() {
  if (!xlsxPromise) {
    xlsxPromise = import('xlsx');
  }
  return xlsxPromise;
}

export async function loadPdfKit() {
  if (!jsPdfPromise) {
    jsPdfPromise = import('jspdf');
  }
  if (!autoTablePromise) {
    autoTablePromise = import('jspdf-autotable');
  }
  if (!turkishFontPromise) {
    turkishFontPromise = import('./turkishPdfFont').then((m) => m.ROBOTO_REGULAR_BASE64);
  }
  const [jsPdfMod, autoTableMod, robotoBase64] = await Promise.all([
    jsPdfPromise,
    autoTablePromise,
    turkishFontPromise,
  ]);

  return {
    jsPDF: jsPdfMod.default,
    autoTable: autoTableMod.default,
    robotoBase64,
  };
}

export function applyTurkishFontToDoc(doc: any, robotoBase64: string): void {
  if (!doc || !robotoBase64) return;
  try {
    doc.addFileToVFS('Roboto-Regular.ttf', robotoBase64);
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'bold');
    doc.setFont('Roboto', 'normal');
  } catch {
    // Font already registered on this instance
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}
