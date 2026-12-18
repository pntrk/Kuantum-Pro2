export type MebSchoolLevel = 'ilkokul' | 'ortaokul' | 'iho' | 'anadolu_lisesi';

export interface MebSubjectRow {
  subject: string;
  hours: number;
  split: string;
  category: 'zorunlu' | 'secmeli';
}

export interface MebGradeTemplate {
  id: string;
  level: MebSchoolLevel;
  levelLabel: string;
  grade: number;
  gradeLabel: string;
  totalRecommendedHours: number;
  courses: MebSubjectRow[];
}

export const MEB_LEVEL_META: Record<MebSchoolLevel, { label: string; grades: number[]; description: string }> = {
  ilkokul: {
    label: 'İlkokul',
    grades: [1, 2, 3, 4],
    description: '1–4. sınıflar · 30 saat haftalık ders çizelgesi',
  },
  ortaokul: {
    label: 'Ortaokul',
    grades: [5, 6, 7, 8],
    description: '5–8. sınıflar · 35 saat zorunlu + seçmeli dağılım',
  },
  iho: {
    label: 'İmam Hatip Ortaokulu',
    grades: [5, 6, 7, 8],
    description: '5–8. sınıflar · 36 saat temel + meslek dersleri',
  },
  anadolu_lisesi: {
    label: 'Anadolu Lisesi',
    grades: [9, 10, 11, 12],
    description: '9–12. sınıflar · 40 saat haftalık lise çizelgesi',
  },
};

export const MEB_CURRICULUM_TEMPLATES: MebGradeTemplate[] = [
  // İLKOKUL
  {
    id: 'ilkokul-1',
    level: 'ilkokul',
    levelLabel: 'İlkokul',
    grade: 1,
    gradeLabel: '1. Sınıf',
    totalRecommendedHours: 30,
    courses: [
      { subject: 'TÜRKÇE', hours: 10, split: '2+2+2+2+2', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'HAYAT BİLGİSİ', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'MÜZİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'OYUN VE FİZİKİ ETKİNLİKLER', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'SERBEST ETKİNLİKLER', hours: 4, split: '2+2', category: 'zorunlu' },
    ],
  },
  {
    id: 'ilkokul-2',
    level: 'ilkokul',
    levelLabel: 'İlkokul',
    grade: 2,
    gradeLabel: '2. Sınıf',
    totalRecommendedHours: 30,
    courses: [
      { subject: 'TÜRKÇE', hours: 10, split: '2+2+2+2+2', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'HAYAT BİLGİSİ', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'MÜZİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'OYUN VE FİZİKİ ETKİNLİKLER', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'SERBEST ETKİNLİKLER', hours: 2, split: '2', category: 'zorunlu' },
    ],
  },
  {
    id: 'ilkokul-3',
    level: 'ilkokul',
    levelLabel: 'İlkokul',
    grade: 3,
    gradeLabel: '3. Sınıf',
    totalRecommendedHours: 30,
    courses: [
      { subject: 'TÜRKÇE', hours: 8, split: '2+2+2+2', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'HAYAT BİLGİSİ', hours: 3, split: '2+1', category: 'zorunlu' },
      { subject: 'FEN BİLİMLERİ', hours: 3, split: '2+1', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'MÜZİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'OYUN VE FİZİKİ ETKİNLİKLER', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'SERBEST ETKİNLİKLER', hours: 2, split: '2', category: 'zorunlu' },
    ],
  },
  {
    id: 'ilkokul-4',
    level: 'ilkokul',
    levelLabel: 'İlkokul',
    grade: 4,
    gradeLabel: '4. Sınıf',
    totalRecommendedHours: 30,
    courses: [
      { subject: 'TÜRKÇE', hours: 8, split: '2+2+2+2', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'FEN BİLİMLERİ', hours: 3, split: '2+1', category: 'zorunlu' },
      { subject: 'SOSYAL BİLGİLER', hours: 3, split: '2+1', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'İNSAN HAKLARI VE DEMOKRASİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'TRAFİK GÜVENLİĞİ', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'MÜZİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'OYUN VE FİZİKİ ETKİNLİKLER', hours: 2, split: '2', category: 'zorunlu' },
    ],
  },

  // ORTAOKUL (5-8)
  {
    id: 'ortaokul-5',
    level: 'ortaokul',
    levelLabel: 'Ortaokul',
    grade: 5,
    gradeLabel: '5. Sınıf',
    totalRecommendedHours: 35,
    courses: [
      { subject: 'TÜRKÇE', hours: 6, split: '2+2+2', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'FEN BİLİMLERİ', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'SOSYAL BİLGİLER', hours: 3, split: '2+1', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 3, split: '2+1', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BİLİŞİM TEKNOLOJİLERİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BEDEN EĞİTİMİ VE SPOR', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'MÜZİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'SEÇMELİ MATEMATİK UYGULAMALARI', hours: 2, split: '2', category: 'secmeli' },
      { subject: 'SEÇMELİ PEYGAMBERİMİZİN HAYATI', hours: 2, split: '2', category: 'secmeli' },
      { subject: 'SEÇMELİ OKUMA BECERİLERİ', hours: 2, split: '2', category: 'secmeli' },
    ],
  },
  {
    id: 'ortaokul-6',
    level: 'ortaokul',
    levelLabel: 'Ortaokul',
    grade: 6,
    gradeLabel: '6. Sınıf',
    totalRecommendedHours: 35,
    courses: [
      { subject: 'TÜRKÇE', hours: 6, split: '2+2+2', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'FEN BİLİMLERİ', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'SOSYAL BİLGİLER', hours: 3, split: '2+1', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 3, split: '2+1', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BİLİŞİM TEKNOLOJİLERİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BEDEN EĞİTİMİ VE SPOR', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'MÜZİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'SEÇMELİ MATEMATİK UYGULAMALARI', hours: 2, split: '2', category: 'secmeli' },
      { subject: 'SEÇMELİ BİLİM UYGULAMALARI', hours: 2, split: '2', category: 'secmeli' },
      { subject: 'SEÇMELİ ÇEVRE EĞİTİMİ', hours: 2, split: '2', category: 'secmeli' },
    ],
  },
  {
    id: 'ortaokul-7',
    level: 'ortaokul',
    levelLabel: 'Ortaokul',
    grade: 7,
    gradeLabel: '7. Sınıf',
    totalRecommendedHours: 35,
    courses: [
      { subject: 'TÜRKÇE', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'FEN BİLİMLERİ', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'SOSYAL BİLGİLER', hours: 3, split: '2+1', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'TEKNOLOJİ VE TASARIM', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BEDEN EĞİTİMİ VE SPOR', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'MÜZİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'SEÇMELİ MATEMATİK UYGULAMALARI', hours: 2, split: '2', category: 'secmeli' },
      { subject: 'SEÇMELİ YABANCI DİL', hours: 2, split: '2', category: 'secmeli' },
      { subject: 'SEÇMELİ AHLAK VE YURTTAŞLIK', hours: 2, split: '2', category: 'secmeli' },
    ],
  },
  {
    id: 'ortaokul-8',
    level: 'ortaokul',
    levelLabel: 'Ortaokul',
    grade: 8,
    gradeLabel: '8. Sınıf',
    totalRecommendedHours: 35,
    courses: [
      { subject: 'TÜRKÇE', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'FEN BİLİMLERİ', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'T.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'TEKNOLOJİ VE TASARIM', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BEDEN EĞİTİMİ VE SPOR', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'MÜZİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'REHBERLİK VE KARİYER PLANLAMA', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'SEÇMELİ MATEMATİK UYGULAMALARI', hours: 2, split: '2', category: 'secmeli' },
      { subject: 'SEÇMELİ BİLİM UYGULAMALARI', hours: 2, split: '2', category: 'secmeli' },
      { subject: 'SEÇMELİ YAZARLIK VE YAZMA BECERİLERİ', hours: 2, split: '2', category: 'secmeli' },
    ],
  },

  // İMAM HATİP ORTAOKULU
  ...[5, 6, 7, 8].map((grade): MebGradeTemplate => ({
    id: `iho-${grade}`,
    level: 'iho',
    levelLabel: 'İmam Hatip Ortaokulu',
    grade,
    gradeLabel: `${grade}. Sınıf`,
    totalRecommendedHours: 36,
    courses: [
      { subject: 'TÜRKÇE', hours: grade <= 6 ? 6 : 5, split: grade <= 6 ? '2+2+2' : '2+2+1', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'FEN BİLİMLERİ', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: grade === 8 ? 'T.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK' : 'SOSYAL BİLGİLER', hours: grade === 8 ? 2 : 3, split: grade === 8 ? '2' : '2+1', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: grade <= 6 ? 3 : 4, split: grade <= 6 ? '2+1' : '2+2', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: "KUR'AN-I KERİM", hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'ARAPÇA', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'PEYGAMBERİMİZİN HAYATI', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'TEMEL DİNİ BİLGİLER', hours: 1, split: '1', category: 'zorunlu' },
      { subject: grade <= 6 ? 'BİLİŞİM TEKNOLOJİLERİ' : 'TEKNOLOJİ VE TASARIM', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BEDEN EĞİTİMİ VE SPOR', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'MÜZİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'SEÇMELİ MATEMATİK UYGULAMALARI', hours: 2, split: '2', category: 'secmeli' },
    ],
  })),

  // ANADOLU LİSESİ (9-12)
  {
    id: 'lise-9',
    level: 'anadolu_lisesi',
    levelLabel: 'Anadolu Lisesi',
    grade: 9,
    gradeLabel: '9. Sınıf',
    totalRecommendedHours: 40,
    courses: [
      { subject: 'TÜRK DİLİ VE EDEBİYATI', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 6, split: '2+2+2', category: 'zorunlu' },
      { subject: 'FİZİK', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'KİMYA', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BİYOLOJİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'TARİH', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'COĞRAFYA', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'ALMANCA', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BEDEN EĞİTİMİ VE SPOR', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR / MÜZİK', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'SAĞLIK BİLGİSİ VE TRAFİK', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'REHBERLİK VE YÖNLENDİRME', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'SEÇMELİ BİLİŞİM / PROJE', hours: 3, split: '2+1', category: 'secmeli' },
      { subject: 'SEÇMELİ DEMOKRASİ VE İNSAN HAKLARI', hours: 2, split: '2', category: 'secmeli' },
    ],
  },
  {
    id: 'lise-10',
    level: 'anadolu_lisesi',
    levelLabel: 'Anadolu Lisesi',
    grade: 10,
    gradeLabel: '10. Sınıf',
    totalRecommendedHours: 40,
    courses: [
      { subject: 'TÜRK DİLİ VE EDEBİYATI', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'MATEMATİK', hours: 6, split: '2+2+2', category: 'zorunlu' },
      { subject: 'FİZİK', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'KİMYA', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BİYOLOJİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'TARİH', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'COĞRAFYA', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'FELSEFE', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'ALMANCA', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BEDEN EĞİTİMİ VE SPOR', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR / MÜZİK', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'REHBERLİK VE YÖNLENDİRME', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'SEÇMELİ MATEMATİK / FEN', hours: 4, split: '2+2', category: 'secmeli' },
    ],
  },
  {
    id: 'lise-11',
    level: 'anadolu_lisesi',
    levelLabel: 'Anadolu Lisesi',
    grade: 11,
    gradeLabel: '11. Sınıf',
    totalRecommendedHours: 40,
    courses: [
      { subject: 'TÜRK DİLİ VE EDEBİYATI', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'TARİH', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'FELSEFE', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'ALMANCA', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BEDEN EĞİTİMİ VE SPOR', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR / MÜZİK', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'REHBERLİK VE YÖNLENDİRME', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'SEÇMELİ MATEMATİK', hours: 6, split: '2+2+2', category: 'secmeli' },
      { subject: 'SEÇMELİ FİZİK', hours: 4, split: '2+2', category: 'secmeli' },
      { subject: 'SEÇMELİ KİMYA', hours: 4, split: '2+2', category: 'secmeli' },
      { subject: 'SEÇMELİ BİYOLOJİ', hours: 4, split: '2+2', category: 'secmeli' },
    ],
  },
  {
    id: 'lise-12',
    level: 'anadolu_lisesi',
    levelLabel: 'Anadolu Lisesi',
    grade: 12,
    gradeLabel: '12. Sınıf',
    totalRecommendedHours: 40,
    courses: [
      { subject: 'TÜRK DİLİ VE EDEBİYATI', hours: 5, split: '2+2+1', category: 'zorunlu' },
      { subject: 'T.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'İNGİLİZCE', hours: 4, split: '2+2', category: 'zorunlu' },
      { subject: 'ALMANCA', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'BEDEN EĞİTİMİ VE SPOR', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'GÖRSEL SANATLAR / MÜZİK', hours: 2, split: '2', category: 'zorunlu' },
      { subject: 'REHBERLİK VE YÖNLENDİRME', hours: 1, split: '1', category: 'zorunlu' },
      { subject: 'SEÇMELİ MATEMATİK', hours: 6, split: '2+2+2', category: 'secmeli' },
      { subject: 'SEÇMELİ FİZİK', hours: 4, split: '2+2', category: 'secmeli' },
      { subject: 'SEÇMELİ KİMYA', hours: 4, split: '2+2', category: 'secmeli' },
      { subject: 'SEÇMELİ BİYOLOJİ', hours: 4, split: '2+2', category: 'secmeli' },
      { subject: 'SEÇMELİ GEOMETRİ / PROJE', hours: 2, split: '2', category: 'secmeli' },
    ],
  },
];

export function defaultSplitForHours(hours: number): string {
  if (hours <= 0) return '1';
  if (hours === 1) return '1';
  if (hours === 2) return '2';
  if (hours === 3) return '2+1';
  if (hours === 4) return '2+2';
  if (hours === 5) return '2+2+1';
  if (hours === 6) return '2+2+2';
  if (hours === 8) return '2+2+2+2';
  if (hours === 10) return '2+2+2+2+2';
  const twos = Math.floor(hours / 2);
  const rem = hours % 2;
  const parts = Array.from({ length: twos }, () => '2');
  if (rem > 0) parts.push('1');
  return parts.join('+');
}
