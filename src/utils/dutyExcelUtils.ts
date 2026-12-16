import type ExcelJS from 'exceljs';
import { CORPORATE_EXCEL_PALETTE, loadExcelJS, triggerBlobDownload } from './exportLoaders';
import { getAcademicWeekIndex, getShiftedTeachersForDay, getAdminForDutyDate, isOfficialHoliday } from './dutyRotationUtils';

interface ExportRangeOptions {
  schoolName?: string;
  startDate: string;
  endDate: string;
  dutyLocations: string[];
  dutyAssignments: Record<string, string[]>;
  dutyAdmins: string[];
  adminRoles: Record<string, string>;
  adminSchedule: Record<number, string>;
  activeDays: { id: number; name: string }[];
  rotateTeachers: boolean;
  alternateAdmins: boolean;
  showWeekends: boolean;
  markHolidays: boolean;
  userHolidays: string[];
  excludedHolidays?: string[];
  academicYearStartDate?: string;
  principalName?: string;
  principalTitle?: string;
  generalRules?: string;
  attentionRules?: string;
}

interface ExportWeeklyOptions {
  schoolName?: string;
  activeDays: { id: number; name: string }[];
  dutyLocations: string[];
  dutyAssignments: Record<string, string[]>;
  dutyAdmins: string[];
  adminRoles: Record<string, string>;
  adminSchedule: Record<number, string>;
  principalName?: string;
  principalTitle?: string;
  generalRules?: string;
  attentionRules?: string;
}

// Corporate Warm Porcelain & Deep Indigo-Navy Presentation Palette
const PALETTE = {
  headerBg: CORPORATE_EXCEL_PALETTE.headerBg,
  headerText: CORPORATE_EXCEL_PALETTE.headerText,
  subHeaderBg: CORPORATE_EXCEL_PALETTE.subHeaderBg,
  titleBg: CORPORATE_EXCEL_PALETTE.titleBg,
  accentYellow: 'FEF3C7',
  accentYellowBorder: 'B45309',
  weekendBg: CORPORATE_EXCEL_PALETTE.weekendBg,
  weekendText: CORPORATE_EXCEL_PALETTE.weekendText,
  holidayBg: CORPORATE_EXCEL_PALETTE.holidayBg,
  holidayText: CORPORATE_EXCEL_PALETTE.holidayText,
  borderDark: CORPORATE_EXCEL_PALETTE.borderDark,
  borderMedium: CORPORATE_EXCEL_PALETTE.borderMedium,
  borderLight: CORPORATE_EXCEL_PALETTE.borderLight,
  zebraRowBg: CORPORATE_EXCEL_PALETTE.zebraRowBg,
  adminBg: CORPORATE_EXCEL_PALETTE.accentWarmBg,
};

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

const mediumBorder: Partial<ExcelJS.Borders> = {
  top: { style: 'medium', color: { argb: 'FF26356B' } },
  left: { style: 'thin', color: { argb: 'FF26356B' } },
  bottom: { style: 'medium', color: { argb: 'FF26356B' } },
  right: { style: 'thin', color: { argb: 'FF26356B' } },
};

/**
 * Professional Range Duty Schedule Excel Export
 */
export async function exportDutyRangeToExcel({
  schoolName = '',
  startDate,
  endDate,
  dutyLocations,
  dutyAssignments,
  dutyAdmins,
  adminRoles,
  adminSchedule,
  activeDays,
  rotateTeachers,
  alternateAdmins,
  showWeekends,
  markHolidays,
  userHolidays,
  excludedHolidays = [],
  academicYearStartDate,
  principalName = '',
  principalTitle = 'Okul Müdürü',
  generalRules = '',
  attentionRules = ''
}: ExportRangeOptions) {
  const ExcelJS = await loadExcelJS();
  const resolvedSchoolTitle =
    schoolName && schoolName.trim() && schoolName.trim() !== 'Belirtilmedi'
      ? schoolName.trim().toLocaleUpperCase('tr-TR')
      : 'OKUL MÜDÜRLÜĞÜ';
  const dayNamesTR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  const isPrincipal = (name: string) => {
    if (!name) return false;
    const n = name.trim().toLocaleLowerCase('tr-TR');
    if (principalName && n === principalName.trim().toLocaleLowerCase('tr-TR')) return true;
    if (adminRoles[name] === 'Okul Müdürü') return true;
    const role = (adminRoles[name] || '').toLocaleLowerCase('tr-TR');
    if (role.includes('müdür') && !role.includes('yardımc')) return true;
    return false;
  };

  const eligibleDutyAdmins = dutyAdmins.filter(adm => !isPrincipal(adm));

  const dStart = new Date(startDate);
  const dEnd = new Date(endDate);
  if (isNaN(dStart.getTime()) || isNaN(dEnd.getTime())) return;

  const s = new Date(Math.min(dStart.getTime(), dEnd.getTime()));
  const e = new Date(Math.max(dStart.getTime(), dEnd.getTime()));

  const startFormatted = `${String(s.getDate()).padStart(2, '0')}.${String(s.getMonth() + 1).padStart(2, '0')}.${s.getFullYear()}`;
  const endFormatted = `${String(e.getDate()).padStart(2, '0')}.${String(e.getMonth() + 1).padStart(2, '0')}.${e.getFullYear()}`;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = resolvedSchoolTitle;
  workbook.lastModifiedBy = 'Kuantum Pro Nöbet Sistemi';
  workbook.created = new Date();

  const ws = workbook.addWorksheet('Nöbet Çizelgesi', {
    views: [{ showGridLines: true, state: 'frozen', ySplit: 4 }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '1:4',
      margins: {
        left: 0.3,
        right: 0.3,
        top: 0.4,
        bottom: 0.4,
        header: 0.2,
        footer: 0.2
      }
    }
  });

  const totalCols = 2 + dutyLocations.length + 1; // Tarih + Gün + Locations + Nöbetçi Md. Yrd.

  // 1. Title Row 1: Dynamic School Title
  const titleRow1 = ws.addRow([`${resolvedSchoolTitle} NÖBET ÇİZELGESİ`]);
  ws.mergeCells(1, 1, 1, totalCols);
  titleRow1.height = 26;
  titleRow1.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  titleRow1.alignment = { horizontal: 'center', vertical: 'middle' };
  titleRow1.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF' + PALETTE.titleBg }
  };

  // 2. Title Row 2: Date Range Subtitle
  const titleRow2 = ws.addRow([`${startFormatted} - ${endFormatted} TARİH ARALIĞI NÖBET DAĞITIM LİSTESİ`]);
  ws.mergeCells(2, 1, 2, totalCols);
  titleRow2.height = 20;
  titleRow2.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF1D2A59' } };
  titleRow2.alignment = { horizontal: 'center', vertical: 'middle' };
  titleRow2.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF' + PALETTE.subHeaderBg }
  };

  // Empty Spacer Row
  const spacerRow = ws.addRow([]);
  spacerRow.height = 6;

  // 3. Table Column Headers
  const headerCols = ['TARİH', 'GÜN', ...dutyLocations, 'NÖBETÇİ MÜDÜR YARDIMCISI'];
  const headerRow = ws.addRow(headerCols);
  headerRow.height = 22;

  headerCols.forEach((colName, colIdx) => {
    const cell = headerRow.getCell(colIdx + 1);
    const isLocation = colIdx >= 2 && colIdx < totalCols - 1;
    const isYellowCol = isLocation && (
      colIdx === 2 || colIdx === 3 || colIdx === 6 || 
      colName.toUpperCase().includes('BAHÇE') || 
      colName.toUpperCase().includes('KAT2') || 
      colName.toUpperCase().includes('EK BİNA')
    );
    const isAdminCol = colIdx === totalCols - 1;

    cell.font = {
      name: 'Calibri',
      size: 9.5,
      bold: true,
      color: { argb: isYellowCol ? 'FF000000' : 'FFFFFFFF' }
    };
    cell.alignment = {
      horizontal: 'center',
      vertical: 'middle',
      wrapText: true
    };
    cell.border = mediumBorder;

    if (isYellowCol) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF' + PALETTE.accentYellow }
      };
    } else if (isAdminCol) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF334155' } // Deep slate for Admin
      };
    } else {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF' + PALETTE.headerBg }
      };
    }
  });

  // 4. Data Rows
  let overallDayIndex = 0;
  let rowIndex = 5;
  const curr = new Date(s);

  while (curr <= e) {
    const jsDay = curr.getDay();
    const weekDayId = jsDay === 0 ? 7 : jsDay;
    const dayStr = `${String(curr.getDate()).padStart(2, '0')}.${String(curr.getMonth() + 1).padStart(2, '0')}.${curr.getFullYear()}`;
    const dayName = dayNamesTR[jsDay].toUpperCase();

    const isActive = activeDays.some(ad => ad.id === weekDayId);
    const isWeekend = jsDay === 0 || jsDay === 6;
    const isoDate = `${curr.getFullYear()}-${String(curr.getMonth() + 1).padStart(2, '0')}-${String(curr.getDate()).padStart(2, '0')}`;
    const isHoliday = markHolidays && isOfficialHoliday(isoDate, userHolidays, excludedHolidays);

    if (showWeekends || !isWeekend) {
      if (isHoliday) {
        // Holiday Row: Merged across locations
        const holidayRow = ws.addRow([dayStr, dayName, 'RESMİ TATİL']);
        holidayRow.height = 18;
        ws.mergeCells(rowIndex, 3, rowIndex, totalCols);

        for (let c = 1; c <= totalCols; c++) {
          const cell = ws.getCell(rowIndex, c);
          cell.border = thinBorder;
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF' + PALETTE.holidayBg }
          };
          if (c === 1 || c === 2) {
            cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF' + PALETTE.holidayText } };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
          } else if (c === 3) {
            cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF' + PALETTE.holidayText } };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
          }
        }
        rowIndex++;
      } else if (!isActive || isWeekend) {
        // Weekend / Inactive Row
        const resolvedWeekendAdmin = getAdminForDutyDate({
          date: curr,
          weekDayId,
          adminSchedule,
          eligibleDutyAdmins,
          activeDays,
          rotateAdmins: alternateAdmins,
          academicYearStartDate,
          isPrincipal,
          isHoliday: false,
          isWeekend: true
        });
        const weekendAdmin = resolvedWeekendAdmin || '-';

        const rowValues = [dayStr, dayName, ...Array(dutyLocations.length).fill('-'), weekendAdmin];
        const row = ws.addRow(rowValues);
        row.height = 17;

        for (let c = 1; c <= totalCols; c++) {
          const cell = row.getCell(c);
          cell.border = thinBorder;
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF' + PALETTE.weekendBg }
          };
          cell.font = { name: 'Calibri', size: 8.5, bold: c <= 2 || c === totalCols, color: { argb: 'FF' + PALETTE.weekendText } };
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        }

        overallDayIndex++;
        rowIndex++;
      } else {
        // Regular School Day Row
        const resolvedCurrentAdmin = getAdminForDutyDate({
          date: curr,
          weekDayId,
          adminSchedule,
          eligibleDutyAdmins,
          activeDays,
          rotateAdmins: alternateAdmins,
          academicYearStartDate,
          isPrincipal,
          isHoliday: false,
          isWeekend: false
        });
        const currentAdmin = resolvedCurrentAdmin || '-';

        const academicWeekIdx = getAcademicWeekIndex(curr, academicYearStartDate);

        const shiftedTeachers = getShiftedTeachersForDay({
          dutyLocations,
          dutyAssignments,
          weekDayId,
          weekIndex: academicWeekIdx,
          rotateTeachers,
          isPrincipal
        });

        const teacherCols = shiftedTeachers.map(tList => tList.join('\n') || '-');
        const maxTeachersInCell = Math.max(1, ...shiftedTeachers.map(tList => tList.length));
        const rowValues = [dayStr, dayName, ...teacherCols, currentAdmin];
        const row = ws.addRow(rowValues);
        row.height = Math.max(20, maxTeachersInCell * 14 + 4);

        const isEven = overallDayIndex % 2 === 0;

        for (let c = 1; c <= totalCols; c++) {
          const cell = row.getCell(c);
          cell.border = thinBorder;
          cell.alignment = {
            horizontal: 'center',
            vertical: 'middle',
            wrapText: true
          };

          if (c === 1 || c === 2) {
            // Date / Day
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: isEven ? 'FFF1F5F9' : 'FFE2E8F0' }
            };
            cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF0F172A' } };
          } else if (c === totalCols) {
            // Admin
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: isEven ? 'FFFEFCE8' : 'FFFEF9C3' }
            };
            cell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: 'FF0F172A' } };
          } else {
            // Teachers
            const locIdx = c - 3;
            const isYellowCol = locIdx === 0 || locIdx === 1 || locIdx === 4 || locIdx === 6 || (
              dutyLocations[locIdx] && (
                dutyLocations[locIdx].toUpperCase().includes('BAHÇE') ||
                dutyLocations[locIdx].toUpperCase().includes('KAT2') ||
                dutyLocations[locIdx].toUpperCase().includes('EK BİNA')
              )
            );

            if (isYellowCol) {
              cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: isEven ? 'FFFFFBEB' : 'FFFEF3C7' }
              };
            } else if (!isEven) {
              cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF' + PALETTE.zebraRowBg }
              };
            }

            cell.font = { name: 'Calibri', size: 8.5, bold: false, color: { argb: 'FF000000' } };
          }
        }

        overallDayIndex++;
        rowIndex++;
      }
    }

    curr.setDate(curr.getDate() + 1);
  }

  // 5. Spacer Row
  const spacer2 = ws.addRow([]);
  spacer2.height = 10;
  rowIndex++;

  // 6. Rules and Signature Footer Section
  const rulesStartRow = rowIndex;
  const splitCol = Math.max(3, Math.floor(totalCols * 0.65));

  const generalRulesText = generalRules || '1. Nöbet görevi ilk dersten 20 dakika önce başlar, son ders bitiminden 20 dakika sonra biter.\n2. Nöbetçi öğretmen nöbet bölgesindeki öğrencilerin güvenliğini sağlar.\n3. Nöbetçi müdür yardımcısına olağanüstü durumları derhal bildirir.';
  const attentionRulesText = attentionRules || '1. Nöbet yerini izinsiz terk etmeyiniz.\n2. Teneffüslerde nöbet yerinde aktif olarak bulununuz.\n3. Nöbet defterini gün sonunda imzalayınız.';

  const fullRulesContent = `GENEL NÖBET GÖREVLERİ:\n${generalRulesText}\n\nDİKKAT EDİLECEK HUSUSLAR:\n${attentionRulesText}`;

  // Merge left side for Rules
  ws.mergeCells(rulesStartRow, 1, rulesStartRow + 5, splitCol);
  const rulesCell = ws.getCell(rulesStartRow, 1);
  rulesCell.value = fullRulesContent;
  rulesCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
  rulesCell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  rulesCell.border = thinBorder;
  rulesCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF8FAFC' }
  };

  // Merge right side for Signature
  ws.mergeCells(rulesStartRow, splitCol + 1, rulesStartRow + 5, totalCols);
  const signatureCell = ws.getCell(rulesStartRow, splitCol + 1);
  const todayFormatted = new Date().toLocaleDateString('tr-TR');
  const resolvedPrincipal = (principalName || '').trim().toLocaleUpperCase('tr-TR') || 'OKUL MÜDÜRÜ';
  const signatureContent = `... UYGUNDUR ...\n${todayFormatted}\n\n\n${resolvedPrincipal}\n${principalTitle || 'Okul Müdürü'}`;
  signatureCell.value = signatureContent;
  signatureCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF141926' } };
  signatureCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  signatureCell.border = thinBorder;
  signatureCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFFFFF' }
  };

  // 7. Auto / Defined Column Widths
  ws.columns = [
    { width: 14 }, // Tarih
    { width: 14 }, // Gün
    ...dutyLocations.map(loc => ({
      width: Math.max(18, Math.min(26, loc.length + 5))
    })),
    { width: 26 }  // Nöbetçi Md. Yrd.
  ];

  // Write and trigger download in browser
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  triggerBlobDownload(blob, `Nobet_Cizelgesi_${startFormatted}_${endFormatted}.xlsx`);
}

/**
 * Professional Weekly Duty Schedule Excel Export
 */
export async function exportWeeklyDutyToExcel({
  schoolName = '',
  activeDays,
  dutyLocations,
  dutyAssignments,
  dutyAdmins,
  adminRoles,
  adminSchedule,
  principalName = '',
  principalTitle = 'Okul Müdürü',
  generalRules = '',
  attentionRules = ''
}: ExportWeeklyOptions) {
  const ExcelJS = await loadExcelJS();
  const resolvedSchoolTitle =
    schoolName && schoolName.trim() && schoolName.trim() !== 'Belirtilmedi'
      ? schoolName.trim().toLocaleUpperCase('tr-TR')
      : 'OKUL MÜDÜRLÜĞÜ';

  const isPrincipal = (name: string) => {
    if (!name) return false;
    const n = name.trim().toLocaleLowerCase('tr-TR');
    if (principalName && n === principalName.trim().toLocaleLowerCase('tr-TR')) return true;
    if (adminRoles[name] === 'Okul Müdürü') return true;
    const role = (adminRoles[name] || '').toLocaleLowerCase('tr-TR');
    if (role.includes('müdür') && !role.includes('yardımc')) return true;
    return false;
  };

  const workbook = new ExcelJS.Workbook();
  workbook.creator = resolvedSchoolTitle;
  workbook.lastModifiedBy = 'Kuantum Pro Nöbet Sistemi';
  workbook.created = new Date();

  const ws = workbook.addWorksheet('Haftalık Nöbet', {
    views: [{ showGridLines: true, state: 'frozen', ySplit: 4 }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '1:4',
      margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }
    }
  });

  const totalCols = 1 + activeDays.length; // Nöbet Yeri + Günler

  // 1. Title Row 1
  const title1 = ws.addRow([resolvedSchoolTitle]);
  ws.mergeCells(1, 1, 1, totalCols);
  title1.height = 26;
  title1.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  title1.alignment = { horizontal: 'center', vertical: 'middle' };
  title1.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF' + PALETTE.titleBg }
  };

  // 2. Title Row 2
  const title2 = ws.addRow(['HAFTALIK NÖBET DAĞITIM ÇİZELGESİ']);
  ws.mergeCells(2, 1, 2, totalCols);
  title2.height = 20;
  title2.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1D2A59' } };
  title2.alignment = { horizontal: 'center', vertical: 'middle' };
  title2.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF' + PALETTE.subHeaderBg }
  };

  const spacer1 = ws.addRow([]);
  spacer1.height = 6;

  // 3. Headers
  const headerCols = ['NÖBET YERİ / GÖREVİ', ...activeDays.map(d => d.name.toUpperCase())];
  const headerRow = ws.addRow(headerCols);
  headerRow.height = 24;

  headerCols.forEach((colName, colIdx) => {
    const cell = headerRow.getCell(colIdx + 1);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = mediumBorder;
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF' + PALETTE.headerBg }
    };
  });

  // 4. Admin Row
  const adminValues = ['NÖBETÇİ MÜDÜR YARDIMCISI'];
  activeDays.forEach(day => {
    const rawAdm = adminSchedule[day.id];
    const adm = (rawAdm && !isPrincipal(rawAdm)) ? rawAdm : null;
    const admText = adm ? `${adm}${adminRoles[adm] ? ` (${adminRoles[adm]})` : ' (Müdür Yrd.)'}` : '-';
    adminValues.push(admText);
  });

  const adminRow = ws.addRow(adminValues);
  adminRow.height = 20;
  for (let c = 1; c <= totalCols; c++) {
    const cell = adminRow.getCell(c);
    cell.border = thinBorder;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFEFCE8' }
    };
    cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF854D0E' } };
  }

  // 5. Locations Rows
  let curRowIdx = 6;
  dutyLocations.forEach((loc, idx) => {
    const locValues = [loc];
    let maxLines = 1;
    activeDays.forEach(day => {
      const key = `${loc}_${day.id}`;
      const assigned = (dutyAssignments[key] || []).filter(t => !isPrincipal(t));
      maxLines = Math.max(maxLines, assigned.length);
      locValues.push(assigned.join('\n') || '-');
    });

    const row = ws.addRow(locValues);
    row.height = Math.max(20, maxLines * 14 + 4);
    const isEven = idx % 2 === 0;

    for (let c = 1; c <= totalCols; c++) {
      const cell = row.getCell(c);
      cell.border = thinBorder;
      cell.alignment = {
        horizontal: c === 1 ? 'left' : 'center',
        vertical: 'middle',
        wrapText: true
      };

      if (c === 1) {
        cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF141926' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isEven ? 'FFEDF0FA' : 'FFE3E8F6' }
        };
      } else {
        cell.font = { name: 'Calibri', size: 9, bold: false, color: { argb: 'FF141926' } };
        if (!isEven) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF' + PALETTE.zebraRowBg }
          };
        }
      }
    }
    curRowIdx++;
  });

  // 6. Spacer
  const spacer2 = ws.addRow([]);
  spacer2.height = 10;
  curRowIdx++;

  // 7. Rules and Signature Footer Section
  const rulesStartRow = curRowIdx;
  const splitCol = Math.max(2, Math.floor(totalCols * 0.65));

  const generalRulesText = generalRules || '1. Nöbet görevi ilk dersten 20 dakika önce başlar, son ders bitiminden 20 dakika sonra biter.\n2. Nöbetçi öğretmen nöbet bölgesindeki öğrencilerin güvenliğini sağlar.\n3. Nöbetçi müdür yardımcısına olağanüstü durumları derhal bildirir.';
  const attentionRulesText = attentionRules || '1. Nöbet yerini izinsiz terk etmeyiniz.\n2. Teneffüslerde nöbet yerinde aktif olarak bulununuz.\n3. Nöbet defterini gün sonunda imzalayınız.';

  const fullRulesContent = `GENEL NÖBET GÖREVLERİ:\n${generalRulesText}\n\nDİKKAT EDİLECEK HUSUSLAR:\n${attentionRulesText}`;

  ws.mergeCells(rulesStartRow, 1, rulesStartRow + 5, splitCol);
  const rulesCell = ws.getCell(rulesStartRow, 1);
  rulesCell.value = fullRulesContent;
  rulesCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
  rulesCell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  rulesCell.border = thinBorder;
  rulesCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF9F8F5' }
  };

  ws.mergeCells(rulesStartRow, splitCol + 1, rulesStartRow + 5, totalCols);
  const signatureCell = ws.getCell(rulesStartRow, splitCol + 1);
  const todayFormatted = new Date().toLocaleDateString('tr-TR');
  const resolvedPrincipal = (principalName || '').trim().toLocaleUpperCase('tr-TR') || 'OKUL MÜDÜRÜ';
  const signatureContent = `... UYGUNDUR ...\n${todayFormatted}\n\n\n${resolvedPrincipal}\n${principalTitle || 'Okul Müdürü'}`;
  signatureCell.value = signatureContent;
  signatureCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF141926' } };
  signatureCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  signatureCell.border = thinBorder;
  signatureCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFFFFF' }
  };

  // Column widths
  ws.columns = [
    { width: 28 }, // Nöbet Yeri
    ...activeDays.map(() => ({ width: 22 }))
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  triggerBlobDownload(blob, 'Haftalik_Nobet_Dagilim_Cizelgesi.xlsx');
}
