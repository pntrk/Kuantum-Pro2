/**
 * Centralized Editorial Harmonic Subject Palette
 * Supports Warm Porcelain Light Mode, Gece Çini Dark Mode,
 * preset color themes (pastel, corporate, contrast, monochrome),
 * and user-defined per-subject custom color overrides.
 */
import type { SubjectColorPreset } from '../hooks/useAppPreferences';

export interface SubjectColorSpec {
  /** Soft pastel/themed background + crisp hairline border + high-contrast text (for matrix cells & cards) */
  cardClass: string;
  /** Subtle indicator dot color for compact legends or minimal markers */
  dotClass: string;
  /** Muted secondary ink for subtitle (teacher / class name inside card) */
  subTextClass: string;
  /** Soft tinted surface for badge/duration counters inside the card */
  metaChipClass: string;
  /** Print/hex accent for PDF & preview themes */
  printBgHex?: string;
  printBorderHex?: string;
  printTextHex?: string;
}

export interface SubjectSwatchMeta {
  index: number;
  label: string;
  swatchHex: string;
  spec: SubjectColorSpec;
}

const CURATED_PASTELS: SubjectColorSpec[] = [
  // 0: Soft Cornflower (Matematik)
  {
    cardClass:
      'bg-[#EEF3FB] border-[#CFDDF4] text-[#172554] dark:bg-[#192642] dark:border-[#2C4270] dark:text-[#DBEAFE]',
    dotClass: 'bg-[#3B66B0] dark:bg-[#60A5FA]',
    subTextClass: 'text-[#314A7A] dark:text-[#93C5FD]',
    metaChipClass: 'bg-[#DCE7F8]/80 text-[#1E3A70] dark:bg-[#23375E] dark:text-[#BFDBFE]',
    printBgHex: '#EEF3FB',
    printBorderHex: '#B8CEF0',
    printTextHex: '#172554',
  },
  // 1: Muted Rosewater (Türkçe / Edebiyat)
  {
    cardClass:
      'bg-[#FBF0F1] border-[#F0D3D7] text-[#5C1A26] dark:bg-[#331B24] dark:border-[#5D2E3F] dark:text-[#FCE7F3]',
    dotClass: 'bg-[#B84A5E] dark:bg-[#F472B6]',
    subTextClass: 'text-[#7F3443] dark:text-[#F9A8D4]',
    metaChipClass: 'bg-[#F5DFE2]/85 text-[#6D2230] dark:bg-[#4A2534] dark:text-[#FBCFE8]',
    printBgHex: '#FBF0F1',
    printBorderHex: '#EAC4CA',
    printTextHex: '#5C1A26',
  },
  // 2: Botanical Sage (Fen / Fizik / Kimya / Biyoloji)
  {
    cardClass:
      'bg-[#EDF6F0] border-[#CAE4D4] text-[#14432E] dark:bg-[#142D25] dark:border-[#245344] dark:text-[#D1FAE5]',
    dotClass: 'bg-[#2E7D5B] dark:bg-[#34D399]',
    subTextClass: 'text-[#2B5E46] dark:text-[#6EE7B7]',
    metaChipClass: 'bg-[#D9EFE2]/85 text-[#174D36] dark:bg-[#1D4236] dark:text-[#A7F3D0]',
    printBgHex: '#EDF6F0',
    printBorderHex: '#B8DAC5',
    printTextHex: '#14432E',
  },
  // 3: Warm Apricot Sand (Sosyal / Tarih / Coğrafya / İnkılap)
  {
    cardClass:
      'bg-[#FBF4E8] border-[#EEDAB9] text-[#593310] dark:bg-[#322414] dark:border-[#5C4121] dark:text-[#FEF3C7]',
    dotClass: 'bg-[#B9722A] dark:bg-[#FBBF24]',
    subTextClass: 'text-[#7C4E1F] dark:text-[#FCD34D]',
    metaChipClass: 'bg-[#F4E6CE]/85 text-[#693D14] dark:bg-[#49341B] dark:text-[#FDE68A]',
    printBgHex: '#FBF4E8',
    printBorderHex: '#E6CCA2',
    printTextHex: '#593310',
  },
  // 4: Soft Wisteria (İngilizce / Yabancı Dil / Almanca)
  {
    cardClass:
      'bg-[#F3F0FA] border-[#DDD5F2] text-[#352363] dark:bg-[#251E3B] dark:border-[#44366B] dark:text-[#EDE9FE]',
    dotClass: 'bg-[#6A52A8] dark:bg-[#A78BFA]',
    subTextClass: 'text-[#523E85] dark:text-[#C4B5FD]',
    metaChipClass: 'bg-[#E5DFF6]/85 text-[#3F2A75] dark:bg-[#362B57] dark:text-[#DDD6FE]',
    printBgHex: '#F3F0FA',
    printBorderHex: '#D0C5EB',
    printTextHex: '#352363',
  },
  // 5: Calm Seafoam Teal (Din Kültürü / Ahlak)
  {
    cardClass:
      'bg-[#ECF6F6] border-[#C8E4E4] text-[#134447] dark:bg-[#142D31] dark:border-[#245259] dark:text-[#CCFBF1]',
    dotClass: 'bg-[#2C7E82] dark:bg-[#2DD4BF]',
    subTextClass: 'text-[#285F63] dark:text-[#5EEAD4]',
    metaChipClass: 'bg-[#D7ECEC]/85 text-[#184E52] dark:bg-[#1D4046] dark:text-[#99F6E4]',
    printBgHex: '#ECF6F6',
    printBorderHex: '#B6DBDB',
    printTextHex: '#134447',
  },
  // 6: Olive Meadow (Beden Eğitimi / Spor)
  {
    cardClass:
      'bg-[#F3F7EC] border-[#D8E5C5] text-[#2F4414] dark:bg-[#212D16] dark:border-[#3D5427] dark:text-[#ECFCCB]',
    dotClass: 'bg-[#668531] dark:bg-[#A3E635]',
    subTextClass: 'text-[#4B6127] dark:text-[#BEF264]',
    metaChipClass: 'bg-[#E5EED7]/85 text-[#384F19] dark:bg-[#30421F] dark:text-[#D9F99D]',
    printBgHex: '#F3F7EC',
    printBorderHex: '#C9DBA9',
    printTextHex: '#2F4414',
  },
  // 7: Dusty Orchid (Müzik / Görsel Sanatlar / Resim)
  {
    cardClass:
      'bg-[#F9EFF7] border-[#EBD2E6] text-[#561F4D] dark:bg-[#311B2E] dark:border-[#593053] dark:text-[#FAE8FF]',
    dotClass: 'bg-[#A64E95] dark:bg-[#E879F9]',
    subTextClass: 'text-[#77376C] dark:text-[#F0ABFC]',
    metaChipClass: 'bg-[#F1DDEC]/85 text-[#66265B] dark:bg-[#472643] dark:text-[#F5D0FE]',
    printBgHex: '#F9EFF7',
    printBorderHex: '#E0C0DA',
    printTextHex: '#561F4D',
  },
  // 8: Editorial Indigo Mist (Bilişim / Kodlama / Teknoloji)
  {
    cardClass:
      'bg-[#EEF0FA] border-[#D1D7F2] text-[#1D2859] dark:bg-[#1C2240] dark:border-[#343F73] dark:text-[#E0E7FF]',
    dotClass: 'bg-[#41539E] dark:bg-[#818CF8]',
    subTextClass: 'text-[#364580] dark:text-[#A5B4FC]',
    metaChipClass: 'bg-[#DFE4F7]/85 text-[#23316B] dark:bg-[#29325C] dark:text-[#C7D2FE]',
    printBgHex: '#EEF0FA',
    printBorderHex: '#C1CAE9',
    printTextHex: '#1D2859',
  },
  // 9: Soft Terracotta Clay (Rehberlik / Felsefe / Psikoloji)
  {
    cardClass:
      'bg-[#FAF1EC] border-[#ECD7CC] text-[#5B2917] dark:bg-[#332018] dark:border-[#5E3929] dark:text-[#FFEDD5]',
    dotClass: 'bg-[#B55C3D] dark:bg-[#FB923C]',
    subTextClass: 'text-[#7D432E] dark:text-[#FDBA74]',
    metaChipClass: 'bg-[#F3E1D7]/85 text-[#6A311D] dark:bg-[#4A2E21] dark:text-[#FED7AA]',
    printBgHex: '#FAF1EC',
    printBorderHex: '#E3C5B6',
    printTextHex: '#5B2917',
  },
  // 10: Powder Glacier (Seçmeli / Proje / Uygulama)
  {
    cardClass:
      'bg-[#EEF6F9] border-[#CEE3EC] text-[#153E52] dark:bg-[#152B36] dark:border-[#264F63] dark:text-[#E0F2FE]',
    dotClass: 'bg-[#347896] dark:bg-[#38BDF8]',
    subTextClass: 'text-[#2B5A70] dark:text-[#7DD3FC]',
    metaChipClass: 'bg-[#DCEBF2]/85 text-[#1A4960] dark:bg-[#1E3E4E] dark:text-[#BAE6FD]',
    printBgHex: '#EEF6F9',
    printBorderHex: '#BDD9E6',
    printTextHex: '#153E52',
  },
  // 11: Warm Linen Gold (Seçmeli / Özel Ders)
  {
    cardClass:
      'bg-[#F8F6EA] border-[#E6DFBE] text-[#4C3F11] dark:bg-[#2E2A15] dark:border-[#554D25] dark:text-[#FEF9C3]',
    dotClass: 'bg-[#9E8428] dark:bg-[#FACC15]',
    subTextClass: 'text-[#6D5D23] dark:text-[#FDE047]',
    metaChipClass: 'bg-[#EFE9CF]/85 text-[#5A4B16] dark:bg-[#433D1D] dark:text-[#FEF08A]',
    printBgHex: '#F8F6EA',
    printBorderHex: '#DCD3A8',
    printTextHex: '#4C3F11',
  },
];

const HIGH_CONTRAST_PALETTE: SubjectColorSpec[] = [
  { cardClass: 'bg-[#DBEAFE] border-[#2563EB] text-[#1E3A8A] dark:bg-[#1E3A8A]/75 dark:border-[#60A5FA] dark:text-white', dotClass: 'bg-[#2563EB]', subTextClass: 'text-[#1D4ED8] dark:text-[#BFDBFE]', metaChipClass: 'bg-[#BFDBFE] text-[#1E3A8A] dark:bg-[#1D4ED8] dark:text-white', printBgHex: '#DBEAFE', printBorderHex: '#2563EB', printTextHex: '#1E3A8A' },
  { cardClass: 'bg-[#FFE4E6] border-[#E11D48] text-[#881337] dark:bg-[#881337]/75 dark:border-[#FB7185] dark:text-white', dotClass: 'bg-[#E11D48]', subTextClass: 'text-[#BE123C] dark:text-[#FECDD3]', metaChipClass: 'bg-[#FECDD3] text-[#881337] dark:bg-[#BE123C] dark:text-white', printBgHex: '#FFE4E6', printBorderHex: '#E11D48', printTextHex: '#881337' },
  { cardClass: 'bg-[#D1FAE5] border-[#059669] text-[#064E3B] dark:bg-[#065F46]/75 dark:border-[#34D399] dark:text-white', dotClass: 'bg-[#059669]', subTextClass: 'text-[#047857] dark:text-[#A7F3D0]', metaChipClass: 'bg-[#A7F3D0] text-[#064E3B] dark:bg-[#047857] dark:text-white', printBgHex: '#D1FAE5', printBorderHex: '#059669', printTextHex: '#064E3B' },
  { cardClass: 'bg-[#FEF3C7] border-[#D97706] text-[#78350F] dark:bg-[#78350F]/75 dark:border-[#FBBF24] dark:text-white', dotClass: 'bg-[#D97706]', subTextClass: 'text-[#B45309] dark:text-[#FDE68A]', metaChipClass: 'bg-[#FDE68A] text-[#78350F] dark:bg-[#B45309] dark:text-white', printBgHex: '#FEF3C7', printBorderHex: '#D97706', printTextHex: '#78350F' },
  { cardClass: 'bg-[#EDE9FE] border-[#7C3AED] text-[#4C1D95] dark:bg-[#4C1D95]/75 dark:border-[#A78BFA] dark:text-white', dotClass: 'bg-[#7C3AED]', subTextClass: 'text-[#6D28D9] dark:text-[#DDD6FE]', metaChipClass: 'bg-[#DDD6FE] text-[#4C1D95] dark:bg-[#6D28D9] dark:text-white', printBgHex: '#EDE9FE', printBorderHex: '#7C3AED', printTextHex: '#4C1D95' },
  { cardClass: 'bg-[#CCFBF1] border-[#0D9488] text-[#134E4A] dark:bg-[#115E59]/75 dark:border-[#2DD4BF] dark:text-white', dotClass: 'bg-[#0D9488]', subTextClass: 'text-[#0F766E] dark:text-[#99F6E4]', metaChipClass: 'bg-[#99F6E4] text-[#134E4A] dark:bg-[#0F766E] dark:text-white', printBgHex: '#CCFBF1', printBorderHex: '#0D9488', printTextHex: '#134E4A' },
  { cardClass: 'bg-[#ECFCCB] border-[#65A30D] text-[#365314] dark:bg-[#3F6212]/75 dark:border-[#A3E635] dark:text-white', dotClass: 'bg-[#65A30D]', subTextClass: 'text-[#4D7C0F] dark:text-[#D9F99D]', metaChipClass: 'bg-[#D9F99D] text-[#365314] dark:bg-[#4D7C0F] dark:text-white', printBgHex: '#ECFCCB', printBorderHex: '#65A30D', printTextHex: '#365314' },
  { cardClass: 'bg-[#FAE8FF] border-[#C026D3] text-[#701A75] dark:bg-[#701A75]/75 dark:border-[#E879F9] dark:text-white', dotClass: 'bg-[#C026D3]', subTextClass: 'text-[#A21CAF] dark:text-[#F5D0FE]', metaChipClass: 'bg-[#F5D0FE] text-[#701A75] dark:bg-[#A21CAF] dark:text-white', printBgHex: '#FAE8FF', printBorderHex: '#C026D3', printTextHex: '#701A75' },
  { cardClass: 'bg-[#E0E7FF] border-[#4F46E5] text-[#312E81] dark:bg-[#312E81]/75 dark:border-[#818CF8] dark:text-white', dotClass: 'bg-[#4F46E5]', subTextClass: 'text-[#4338CA] dark:text-[#C7D2FE]', metaChipClass: 'bg-[#C7D2FE] text-[#312E81] dark:bg-[#4338CA] dark:text-white', printBgHex: '#E0E7FF', printBorderHex: '#4F46E5', printTextHex: '#312E81' },
  { cardClass: 'bg-[#FFEDD5] border-[#EA580C] text-[#7C2D12] dark:bg-[#7C2D12]/75 dark:border-[#FB923C] dark:text-white', dotClass: 'bg-[#EA580C]', subTextClass: 'text-[#C2410C] dark:text-[#FED7AA]', metaChipClass: 'bg-[#FED7AA] text-[#7C2D12] dark:bg-[#C2410C] dark:text-white', printBgHex: '#FFEDD5', printBorderHex: '#EA580C', printTextHex: '#7C2D12' },
  { cardClass: 'bg-[#E0F2FE] border-[#0284C7] text-[#0C4A6E] dark:bg-[#075985]/75 dark:border-[#38BDF8] dark:text-white', dotClass: 'bg-[#0284C7]', subTextClass: 'text-[#0369A1] dark:text-[#BAE6FD]', metaChipClass: 'bg-[#BAE6FD] text-[#0C4A6E] dark:bg-[#0369A1] dark:text-white', printBgHex: '#E0F2FE', printBorderHex: '#0284C7', printTextHex: '#0C4A6E' },
  { cardClass: 'bg-[#FEF9C3] border-[#CA8A04] text-[#713F12] dark:bg-[#713F12]/75 dark:border-[#FACC15] dark:text-white', dotClass: 'bg-[#CA8A04]', subTextClass: 'text-[#A16207] dark:text-[#FEF08A]', metaChipClass: 'bg-[#FEF08A] text-[#713F12] dark:bg-[#A16207] dark:text-white', printBgHex: '#FEF9C3', printBorderHex: '#CA8A04', printTextHex: '#713F12' },
];

const CORPORATE_SPEC: SubjectColorSpec = {
  cardClass:
    'bg-[#F4F6FB] border-[#C7D0EE] text-[#1B2652] dark:bg-[#1B243D] dark:border-[#324370] dark:text-[#E2E8F0]',
  dotClass: 'bg-[#26356B] dark:bg-[#8EA4F4]',
  subTextClass: 'text-[#44517A] dark:text-[#A5B4D4]',
  metaChipClass: 'bg-[#E3E8F7] text-[#1B2652] dark:bg-[#283559] dark:text-[#C7D2FE]',
  printBgHex: '#F4F6FB',
  printBorderHex: '#C7D0EE',
  printTextHex: '#1B2652',
};

const MONOCHROME_SPEC: SubjectColorSpec = {
  cardClass:
    'bg-[#F6F5F0] border-[#D8D4CB] text-[#141926] dark:bg-[#1C222E] dark:border-[#313B4F] dark:text-[#E2E8F0]',
  dotClass: 'bg-[#4B5263] dark:bg-[#94A3B8]',
  subTextClass: 'text-[#525A6B] dark:text-[#94A3B8]',
  metaChipClass: 'bg-[#E8E5DC] text-[#283040] dark:bg-[#283142] dark:text-[#CBD5E1]',
  printBgHex: '#F6F5F0',
  printBorderHex: '#D5D0C5',
  printTextHex: '#141926',
};

const NEUTRAL_PASTEL: SubjectColorSpec = {
  cardClass:
    'bg-[#F6F5F0] border-[#E4E1D8] text-[#1E2433] dark:bg-[#1E2534] dark:border-[#313C52] dark:text-[#E2E8F0]',
  dotClass: 'bg-[#6B7280] dark:bg-[#94A3B8]',
  subTextClass: 'text-[#525A6B] dark:text-[#94A3B8]',
  metaChipClass: 'bg-[#EAE7DF]/90 text-[#333A4A] dark:bg-[#2A3347] dark:text-[#CBD5E1]',
  printBgHex: '#F6F5F0',
  printBorderHex: '#E4E1D8',
  printTextHex: '#1E2433',
};

const SWATCH_LABELS = [
  { label: 'Mavi', hex: '#3B66B0' },
  { label: 'Gül', hex: '#B84A5E' },
  { label: 'Adaçayı', hex: '#2E7D5B' },
  { label: 'Kayısı', hex: '#B9722A' },
  { label: 'Mor', hex: '#6A52A8' },
  { label: 'Turkuaz', hex: '#2C7E82' },
  { label: 'Zeytin', hex: '#668531' },
  { label: 'Orkide', hex: '#A64E95' },
  { label: 'Lacivert', hex: '#41539E' },
  { label: 'Kiremit', hex: '#B55C3D' },
  { label: 'Buzul', hex: '#347896' },
  { label: 'Altın', hex: '#9E8428' },
];

export const SUBJECT_COLOR_SWATCHES: SubjectSwatchMeta[] = CURATED_PASTELS.map((spec, idx) => ({
  index: idx,
  label: SWATCH_LABELS[idx]?.label || `Renk ${idx + 1}`,
  swatchHex: SWATCH_LABELS[idx]?.hex || '#64748B',
  spec,
}));

export interface SubjectColorOptions {
  colorPreset?: SubjectColorPreset;
  customSubjectColors?: Record<string, number>;
}

export function resolveDefaultPaletteIndex(subjectName?: string, isElective?: boolean): number {
  if (isElective) return 11;
  if (!subjectName || !subjectName.trim()) return -1;

  const norm = subjectName.toLocaleLowerCase('tr-TR').trim();
  if (norm.includes('matematik') || norm.includes('mat') || norm.includes('geometri')) return 0;
  if (norm.includes('türkçe') || norm.includes('edebiyat') || norm.includes('okuma') || norm.includes('yazarlık')) return 1;
  if (norm.includes('fen') || norm.includes('fizik') || norm.includes('kimya') || norm.includes('biyoloji') || norm.includes('doğa')) return 2;
  if (norm.includes('sosyal') || norm.includes('tarih') || norm.includes('coğrafya') || norm.includes('inkılap') || norm.includes('vatandaşlık')) return 3;
  if (norm.includes('ingilizce') || norm.includes('yabancı') || norm.includes('almanca') || norm.includes('fransızca') || norm.includes('arapça')) return 4;
  if (norm.includes('din') || norm.includes('ahlak') || norm.includes("kur'an") || norm.includes('peygamber')) return 5;
  if (norm.includes('beden') || norm.includes('spor') || norm.includes('oyun')) return 6;
  if (norm.includes('müzik') || norm.includes('görsel') || norm.includes('resim') || norm.includes('sanat') || norm.includes('drama')) return 7;
  if (norm.includes('bilişim') || norm.includes('kodlama') || norm.includes('teknoloji') || norm.includes('robotik') || norm.includes('tasarım')) return 8;
  if (norm.includes('rehberlik') || norm.includes('felsefe') || norm.includes('psikoloji') || norm.includes('sosyoloji')) return 9;
  if (norm.includes('seçmeli') || norm.includes('proje')) return 10;

  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = norm.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % CURATED_PASTELS.length;
}

export function getSubjectColorSpec(
  subjectName?: string,
  isElective?: boolean,
  options?: SubjectColorOptions
): SubjectColorSpec {
  const preset = options?.colorPreset || 'pastel';
  if (preset === 'monochrome') return MONOCHROME_SPEC;

  const norm = (subjectName || '').toLocaleLowerCase('tr-TR').trim();
  const customIdx =
    norm && options?.customSubjectColors && typeof options.customSubjectColors[norm] === 'number'
      ? options.customSubjectColors[norm]
      : undefined;

  if (preset === 'corporate' && customIdx === undefined) {
    return CORPORATE_SPEC;
  }

  const idx = customIdx !== undefined ? customIdx : resolveDefaultPaletteIndex(subjectName, isElective);
  if (idx < 0 || idx >= CURATED_PASTELS.length) return NEUTRAL_PASTEL;

  return preset === 'contrast' ? HIGH_CONTRAST_PALETTE[idx] : CURATED_PASTELS[idx];
}

export function getSubjectCardClasses(
  subjectName?: string,
  isElective?: boolean,
  options?: SubjectColorOptions
): string {
  return getSubjectColorSpec(subjectName, isElective, options).cardClass;
}
