/**
 * Centralized Editorial Harmonic Pastel Subject Palette
 * Tuned for Warm Porcelain (#F7F6F2) & Deep Indigo-Navy (#26356B) aesthetics.
 * Provides consistent, WCAG-AA readable, low-fatigue subject styling across
 * Desktop Matrix, Course Pool, Mobile Daily Cards, and Teacher Portal.
 */

export interface SubjectColorSpec {
  /** Soft pastel background + crisp hairline border + high-contrast text (for matrix cells & cards) */
  cardClass: string;
  /** Subtle indicator dot color for compact legends or minimal markers */
  dotClass: string;
  /** Muted secondary ink for subtitle (teacher / class name inside pastel card) */
  subTextClass: string;
  /** Soft tinted surface for badge/duration counters inside the card */
  metaChipClass: string;
}

const CURATED_PASTELS: SubjectColorSpec[] = [
  // 0: Soft Cornflower (Matematik)
  {
    cardClass: 'bg-[#EEF3FB] border-[#CFDDF4] text-[#172554]',
    dotClass: 'bg-[#3B66B0]',
    subTextClass: 'text-[#314A7A]',
    metaChipClass: 'bg-[#DCE7F8]/80 text-[#1E3A70]',
  },
  // 1: Muted Rosewater (Türkçe / Edebiyat)
  {
    cardClass: 'bg-[#FBF0F1] border-[#F0D3D7] text-[#5C1A26]',
    dotClass: 'bg-[#B84A5E]',
    subTextClass: 'text-[#7F3443]',
    metaChipClass: 'bg-[#F5DFE2]/85 text-[#6D2230]',
  },
  // 2: Botanical Sage (Fen / Fizik / Kimya / Biyoloji)
  {
    cardClass: 'bg-[#EDF6F0] border-[#CAE4D4] text-[#14432E]',
    dotClass: 'bg-[#2E7D5B]',
    subTextClass: 'text-[#2B5E46]',
    metaChipClass: 'bg-[#D9EFE2]/85 text-[#174D36]',
  },
  // 3: Warm Apricot Sand (Sosyal / Tarih / Coğrafya / İnkılap)
  {
    cardClass: 'bg-[#FBF4E8] border-[#EEDAB9] text-[#593310]',
    dotClass: 'bg-[#B9722A]',
    subTextClass: 'text-[#7C4E1F]',
    metaChipClass: 'bg-[#F4E6CE]/85 text-[#693D14]',
  },
  // 4: Soft Wisteria (İngilizce / Yabancı Dil / Almanca)
  {
    cardClass: 'bg-[#F3F0FA] border-[#DDD5F2] text-[#352363]',
    dotClass: 'bg-[#6A52A8]',
    subTextClass: 'text-[#523E85]',
    metaChipClass: 'bg-[#E5DFF6]/85 text-[#3F2A75]',
  },
  // 5: Calm Seafoam Teal (Din Kültürü / Ahlak)
  {
    cardClass: 'bg-[#ECF6F6] border-[#C8E4E4] text-[#134447]',
    dotClass: 'bg-[#2C7E82]',
    subTextClass: 'text-[#285F63]',
    metaChipClass: 'bg-[#D7ECEC]/85 text-[#184E52]',
  },
  // 6: Olive Meadow (Beden Eğitimi / Spor)
  {
    cardClass: 'bg-[#F3F7EC] border-[#D8E5C5] text-[#2F4414]',
    dotClass: 'bg-[#668531]',
    subTextClass: 'text-[#4B6127]',
    metaChipClass: 'bg-[#E5EED7]/85 text-[#384F19]',
  },
  // 7: Dusty Orchid (Müzik / Görsel Sanatlar / Resim)
  {
    cardClass: 'bg-[#F9EFF7] border-[#EBD2E6] text-[#561F4D]',
    dotClass: 'bg-[#A64E95]',
    subTextClass: 'text-[#77376C]',
    metaChipClass: 'bg-[#F1DDEC]/85 text-[#66265B]',
  },
  // 8: Editorial Indigo Mist (Bilişim / Kodlama / Teknoloji)
  {
    cardClass: 'bg-[#EEF0FA] border-[#D1D7F2] text-[#1D2859]',
    dotClass: 'bg-[#41539E]',
    subTextClass: 'text-[#364580]',
    metaChipClass: 'bg-[#DFE4F7]/85 text-[#23316B]',
  },
  // 9: Soft Terracotta Clay (Rehberlik / Felsefe / Psikoloji)
  {
    cardClass: 'bg-[#FAF1EC] border-[#ECD7CC] text-[#5B2917]',
    dotClass: 'bg-[#B55C3D]',
    subTextClass: 'text-[#7D432E]',
    metaChipClass: 'bg-[#F3E1D7]/85 text-[#6A311D]',
  },
  // 10: Powder Glacier (Seçmeli / Proje / Uygulama)
  {
    cardClass: 'bg-[#EEF6F9] border-[#CEE3EC] text-[#153E52]',
    dotClass: 'bg-[#347896]',
    subTextClass: 'text-[#2B5A70]',
    metaChipClass: 'bg-[#DCEBF2]/85 text-[#1A4960]',
  },
  // 11: Warm Linen Gold (Seçmeli / Özel Ders)
  {
    cardClass: 'bg-[#F8F6EA] border-[#E6DFBE] text-[#4C3F11]',
    dotClass: 'bg-[#9E8428]',
    subTextClass: 'text-[#6D5D23]',
    metaChipClass: 'bg-[#EFE9CF]/85 text-[#5A4B16]',
  },
];

const NEUTRAL_PASTEL: SubjectColorSpec = {
  cardClass: 'bg-[#F6F5F0] border-[#E4E1D8] text-[#1E2433]',
  dotClass: 'bg-[#6B7280]',
  subTextClass: 'text-[#525A6B]',
  metaChipClass: 'bg-[#EAE7DF]/90 text-[#333A4A]',
};

export function getSubjectColorSpec(subjectName?: string, isElective?: boolean): SubjectColorSpec {
  if (isElective) return CURATED_PASTELS[11];
  if (!subjectName || !subjectName.trim()) return NEUTRAL_PASTEL;

  const norm = subjectName.toLocaleLowerCase('tr-TR').trim();

  if (norm.includes('matematik') || norm.includes('mat') || norm.includes('geometri')) return CURATED_PASTELS[0];
  if (norm.includes('türkçe') || norm.includes('edebiyat') || norm.includes('okuma') || norm.includes('yazarlık')) return CURATED_PASTELS[1];
  if (norm.includes('fen') || norm.includes('fizik') || norm.includes('kimya') || norm.includes('biyoloji') || norm.includes('doğa')) return CURATED_PASTELS[2];
  if (norm.includes('sosyal') || norm.includes('tarih') || norm.includes('coğrafya') || norm.includes('inkılap') || norm.includes('vatandaşlık')) return CURATED_PASTELS[3];
  if (norm.includes('ingilizce') || norm.includes('yabancı') || norm.includes('almanca') || norm.includes('fransızca') || norm.includes('arapça')) return CURATED_PASTELS[4];
  if (norm.includes('din') || norm.includes('ahlak') || norm.includes('kur\'an') || norm.includes('peygamber')) return CURATED_PASTELS[5];
  if (norm.includes('beden') || norm.includes('spor') || norm.includes('oyun')) return CURATED_PASTELS[6];
  if (norm.includes('müzik') || norm.includes('görsel') || norm.includes('resim') || norm.includes('sanat') || norm.includes('drama')) return CURATED_PASTELS[7];
  if (norm.includes('bilişim') || norm.includes('kodlama') || norm.includes('teknoloji') || norm.includes('robotik') || norm.includes('tasarım')) return CURATED_PASTELS[8];
  if (norm.includes('rehberlik') || norm.includes('felsefe') || norm.includes('psikoloji') || norm.includes('sosyoloji')) return CURATED_PASTELS[9];
  if (norm.includes('seçmeli') || norm.includes('proje')) return CURATED_PASTELS[10];

  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = norm.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CURATED_PASTELS[Math.abs(hash) % CURATED_PASTELS.length];
}

export function getSubjectCardClasses(subjectName?: string, isElective?: boolean): string {
  return getSubjectColorSpec(subjectName, isElective).cardClass;
}
