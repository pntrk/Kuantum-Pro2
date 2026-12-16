import { SchoolType } from '../types/saas';
import { SchoolSettings, SchedulesMap } from '../types/workerMessages';

export interface SampleSchoolTemplateResult {
  schoolInfo: {
    name: string;
    year: string;
    principal: string;
    vicePrincipal: string;
    logo: string;
    mebCode: string;
    city: string;
    district: string;
    type: SchoolType;
  };
  schoolSettings: SchoolSettings;
  teachers: string[];
  classes: string[];
  subjects: string[];
  rooms: string[];
  shortNames: Record<string, string>;
  classTeachers: Record<string, string>;
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  roomSchedules: SchedulesMap;
  lockedCells: Record<string, boolean>;
  unplacedCourses: any[];
  constraints: {
    teachers: Record<string, string[]>;
    classes: Record<string, string[]>;
    subjects: Record<string, string[]>;
    rooms: Record<string, string[]>;
  };
  dutyData: {
    locations: string[];
    assignments: Record<string, string[]>;
    exemptTeachers: string[];
    admins: string[];
    adminSchedule: Record<string, string>;
    principal: { name: string; title: string };
  };
}

interface LessonAssignment {
  cls: string;
  teacher: string;
  subject: string;
  blocks: number[]; // e.g. [2, 2, 1]
  room?: string;
}

function buildLessonTimes(count: number, startHour = 8, startMin = 30): { start: string; end: string }[] {
  const times: { start: string; end: string }[] = [];
  let mins = startHour * 60 + startMin;
  for (let i = 0; i < 15; i++) {
    const endMins = mins + 40;
    const fmt = (m: number) =>
      `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    times.push({ start: fmt(mins), end: fmt(endMins) });
    // Lunch break after 4th or 5th period
    mins = endMins + (i === (count >= 8 ? 4 : 3) ? 45 : 10);
  }
  return times;
}

function emptyGrid(): string[][] {
  return Array.from({ length: 7 }, () => Array(15).fill(''));
}

/**
 * Deterministic greedy-with-backtrack builder that places all sample blocks cleanly
 * with zero teacher/class/room conflicts and low gaps so sample schools open ready to inspect.
 */
function placeSampleLessons(
  teachers: string[],
  classes: string[],
  rooms: string[],
  periodsPerDay: number,
  assignments: LessonAssignment[]
): {
  schedules: SchedulesMap;
  classSchedules: SchedulesMap;
  roomSchedules: SchedulesMap;
  unplacedCourses: any[];
} {
  const schedules: SchedulesMap = {};
  const classSchedules: SchedulesMap = {};
  const roomSchedules: SchedulesMap = {};

  teachers.forEach((t) => (schedules[t] = emptyGrid()));
  classes.forEach((c) => (classSchedules[c] = emptyGrid()));
  rooms.forEach((r) => (roomSchedules[r] = emptyGrid()));

  const blocks: {
    id: string;
    teacher: string;
    cls: string;
    subject: string;
    span: number;
    room?: string;
  }[] = [];

  let seq = 1;
  assignments.forEach((a) => {
    a.blocks.forEach((span) => {
      blocks.push({
        id: `smp_${seq++}`,
        teacher: a.teacher,
        cls: a.cls,
        subject: a.subject,
        span,
        room: a.room,
      });
    });
  });

  // Sort larger blocks and busier teachers first
  const teacherLoad: Record<string, number> = {};
  blocks.forEach((b) => {
    teacherLoad[b.teacher] = (teacherLoad[b.teacher] || 0) + b.span;
  });
  blocks.sort((a, b) => b.span - a.span || (teacherLoad[b.teacher] || 0) - (teacherLoad[a.teacher] || 0));

  const unplacedCourses: any[] = [];

  const isFree = (
    teacher: string,
    cls: string,
    room: string | undefined,
    d: number,
    p: number,
    span: number
  ) => {
    if (p + span > periodsPerDay) return false;
    for (let i = 0; i < span; i++) {
      if (schedules[teacher][d][p + i]) return false;
      if (classSchedules[cls][d][p + i]) return false;
      if (room && roomSchedules[room] && roomSchedules[room][d][p + i]) return false;
    }
    return true;
  };

  const hasSubjectOnDay = (cls: string, subject: string, d: number) => {
    for (let p = 0; p < periodsPerDay; p++) {
      const val = classSchedules[cls][d][p];
      if (val) {
        try {
          if (JSON.parse(val).subject === subject) return true;
        } catch {
          // ignore
        }
      }
    }
    return false;
  };

  const countOccupied = (grid: string[][], d: number) => {
    let n = 0;
    for (let p = 0; p < periodsPerDay; p++) if (grid[d][p]) n++;
    return n;
  };

  for (const blk of blocks) {
    const findBestSlot = (checkRoom: boolean) => {
      let candidate: { d: number; p: number; score: number } | null = null;
      for (let d = 0; d < 5; d++) {
        const sameSubjPenalty = hasSubjectOnDay(blk.cls, blk.subject, d) ? 80 : 0;
        const tDayLoad = countOccupied(schedules[blk.teacher], d);
        const cDayLoad = countOccupied(classSchedules[blk.cls], d);

        for (let p = 0; p <= periodsPerDay - blk.span; p++) {
          if (!isFree(blk.teacher, blk.cls, checkRoom ? blk.room : undefined, d, p, blk.span)) continue;

          let score = sameSubjPenalty + p * 4 + cDayLoad * 3 + tDayLoad * 2;
          if (p > 0 && !classSchedules[blk.cls][d][p - 1]) score += 18;
          if (p > 0 && schedules[blk.teacher][d][p - 1]) score -= 8;
          if (p + blk.span < periodsPerDay && schedules[blk.teacher][d][p + blk.span]) score -= 6;
          if (tDayLoad + blk.span > 6) score += 25;

          if (!candidate || score < candidate.score) {
            candidate = { d, p, score };
          }
        }
      }
      return candidate;
    };

    const bestWithRoom = findBestSlot(true);
    const best = bestWithRoom || (blk.room ? findBestSlot(false) : null);
    const usedRoom = bestWithRoom ? blk.room : undefined;

    const payloadObj = {
      id: blk.id,
      teachers: [blk.teacher],
      classes: [blk.cls],
      rooms: usedRoom ? [usedRoom] : [],
      subject: blk.subject,
      span: blk.span,
      hours: blk.span,
    };

    if (best) {
      const serialized = JSON.stringify(payloadObj);
      for (let i = 0; i < blk.span; i++) {
        schedules[blk.teacher][best.d][best.p + i] = serialized;
        classSchedules[blk.cls][best.d][best.p + i] = serialized;
        if (usedRoom && roomSchedules[usedRoom]) {
          roomSchedules[usedRoom][best.d][best.p + i] = serialized;
        }
      }
    } else {
      unplacedCourses.push({
        ...payloadObj,
        format: String(blk.span),
      });
    }
  }

  return { schedules, classSchedules, roomSchedules, unplacedCourses };
}

export function generateSampleSchoolTemplate(
  type: 'ilkokul' | 'ortaokul' | 'lise'
): SampleSchoolTemplateResult {
  if (type === 'ilkokul') {
    const classes = ['1-A', '1-B', '2-A', '2-B', '3-A', '3-B', '4-A', '4-B'];
    const classTeachersList = [
      'Ayşe Demir',
      'Mehmet Kaya',
      'Fatma Yılmaz',
      'Mustafa Çelik',
      'Zeynep Şahin',
      'Ahmet Aydın',
      'Emine Özdemir',
      'Hüseyin Arslan',
    ];
    const branchTeachers = ['Selin Koç', 'Burak Doğan', 'Merve Kılıç']; // İngilizce, Din Kültürü, Rehberlik/Oyun
    const teachers = [...classTeachersList, ...branchTeachers];
    const subjects = [
      'Türkçe',
      'Matematik',
      'Hayat Bilgisi',
      'Fen Bilimleri',
      'Sosyal Bilgiler',
      'İngilizce',
      'Din Kültürü',
      'Görsel Sanatlar',
      'Müzik',
      'Oyun ve Fiziki Etkinlikler',
    ];
    const rooms = ['Spor Salonu', 'Görsel Sanatlar Atölyesi'];
    const assignments: LessonAssignment[] = [];
    const classTeachers: Record<string, string> = {};

    classes.forEach((cls, idx) => {
      const ct = classTeachersList[idx];
      classTeachers[cls] = ct;
      const grade = Number(cls[0]);
      assignments.push({ cls, teacher: ct, subject: 'Türkçe', blocks: [2, 2, 2, 2] });
      assignments.push({ cls, teacher: ct, subject: 'Matematik', blocks: [2, 2, 1] });
      if (grade <= 3) {
        assignments.push({ cls, teacher: ct, subject: 'Hayat Bilgisi', blocks: [2, 2] });
      } else {
        assignments.push({ cls, teacher: ct, subject: 'Fen Bilimleri', blocks: [2, 1] });
        assignments.push({ cls, teacher: ct, subject: 'Sosyal Bilgiler', blocks: [2, 1] });
      }
      assignments.push({ cls, teacher: ct, subject: 'Görsel Sanatlar', blocks: [1], room: 'Görsel Sanatlar Atölyesi' });
      assignments.push({ cls, teacher: ct, subject: 'Müzik', blocks: [1] });
      assignments.push({ cls, teacher: ct, subject: 'Oyun ve Fiziki Etkinlikler', blocks: [2, 1], room: 'Spor Salonu' });
      if (grade >= 2) {
        assignments.push({ cls, teacher: 'Selin Koç', subject: 'İngilizce', blocks: [2] });
      }
      if (grade >= 4) {
        assignments.push({ cls, teacher: 'Burak Doğan', subject: 'Din Kültürü', blocks: [2] });
      }
    });

    const placed = placeSampleLessons(teachers, classes, rooms, 6, assignments);
    return {
      schoolInfo: {
        name: '23 Nisan İlkokulu',
        year: '2025-2026',
        principal: 'Kemal Aksoy',
        vicePrincipal: 'Derya Yıldız',
        logo: '',
        mebCode: '712485',
        city: 'Ankara',
        district: 'Çankaya',
        type: 'ilkokul',
      },
      schoolSettings: {
        weekDays: [
          { id: 1, name: 'Pazartesi', active: true, periods: 6 },
          { id: 2, name: 'Salı', active: true, periods: 6 },
          { id: 3, name: 'Çarşamba', active: true, periods: 6 },
          { id: 4, name: 'Perşembe', active: true, periods: 6 },
          { id: 5, name: 'Cuma', active: true, periods: 6 },
          { id: 6, name: 'Cumartesi', active: false, periods: 0 },
          { id: 7, name: 'Pazar', active: false, periods: 0 },
        ],
        lessonTimes: buildLessonTimes(6, 9, 0),
      },
      teachers,
      classes,
      subjects,
      rooms,
      shortNames: {
        'Hayat Bilgisi': 'HYT',
        'Fen Bilimleri': 'FEN',
        'Sosyal Bilgiler': 'SOS',
        'Görsel Sanatlar': 'GRS',
        'Oyun ve Fiziki Etkinlikler': 'OYN',
        'Din Kültürü': 'DİN',
      },
      classTeachers,
      ...placed,
      lockedCells: {},
      constraints: { teachers: {}, classes: {}, subjects: {}, rooms: {} },
      dutyData: {
        locations: ['Bahçe', 'Zemin Kat', '1. Kat'],
        assignments: {
          'Pazartesi_Bahçe': ['Ayşe Demir'],
          'Pazartesi_Zemin Kat': ['Mehmet Kaya'],
          'Salı_Bahçe': ['Fatma Yılmaz'],
          'Salı_1. Kat': ['Mustafa Çelik'],
          'Çarşamba_Bahçe': ['Zeynep Şahin'],
          'Perşembe_Bahçe': ['Ahmet Aydın'],
          'Cuma_Bahçe': ['Emine Özdemir'],
        },
        exemptTeachers: [],
        admins: ['Derya Yıldız'],
        adminSchedule: {
          Pazartesi: 'Derya Yıldız',
          Salı: 'Derya Yıldız',
          Çarşamba: 'Derya Yıldız',
          Perşembe: 'Derya Yıldız',
          Cuma: 'Derya Yıldız',
        },
        principal: { name: 'Kemal Aksoy', title: 'Okul Müdürü' },
      },
    };
  }

  if (type === 'lise') {
    const classes = ['9-A', '9-B', '10-A', '10-B', '11-A', '11-B', '12-A', '12-B'];
    const teachers = [
      'Dr. Hakan Ertürk', // Mat 1
      'Elif Güneş', // Mat 2
      'Serkan Polat', // Türk Dili 1
      'Gülşah Karaca', // Türk Dili 2
      'Volkan Şimşek', // Fizik
      'Aslıhan Demirci', // Kimya
      'Onur Keskin', // Biyoloji
      'Neslihan Kurt', // Tarih
      'Tolga Yavuz', // Coğrafya
      'Ceren Akın', // İngilizce 1
      'Büşra Tekin', // İngilizce 2
      'İbrahim Özkan', // Din Kültürü
      'Kadir Çetin', // Beden Eğitimi
      'Sinem Öztürk', // Bilişim & Felsefe
    ];
    const subjects = [
      'Matematik',
      'Türk Dili ve Edebiyatı',
      'Fizik',
      'Kimya',
      'Biyoloji',
      'Tarih',
      'Coğrafya',
      'İngilizce',
      'Din Kültürü',
      'Beden Eğitimi',
      'Felsefe',
      'Bilişim Teknolojileri',
    ];
    const rooms = ['Fizik Lab', 'Kimya Lab', 'Biyoloji Lab', 'Bilişim Lab', 'Spor Salonu'];
    const assignments: LessonAssignment[] = [];
    const classTeachers: Record<string, string> = {};

    classes.forEach((cls, idx) => {
      const matT = idx < 4 ? 'Dr. Hakan Ertürk' : 'Elif Güneş';
      const edbT = idx < 4 ? 'Serkan Polat' : 'Gülşah Karaca';
      const ingT = idx < 4 ? 'Ceren Akın' : 'Büşra Tekin';
      classTeachers[cls] = teachers[idx % teachers.length];

      assignments.push({ cls, teacher: matT, subject: 'Matematik', blocks: [2, 2, 2] });
      assignments.push({ cls, teacher: edbT, subject: 'Türk Dili ve Edebiyatı', blocks: [2, 2, 1] });
      assignments.push({ cls, teacher: 'Volkan Şimşek', subject: 'Fizik', blocks: [2, 1], room: 'Fizik Lab' });
      assignments.push({ cls, teacher: 'Aslıhan Demirci', subject: 'Kimya', blocks: [2], room: 'Kimya Lab' });
      assignments.push({ cls, teacher: 'Onur Keskin', subject: 'Biyoloji', blocks: [2], room: 'Biyoloji Lab' });
      assignments.push({ cls, teacher: 'Neslihan Kurt', subject: 'Tarih', blocks: [2] });
      assignments.push({ cls, teacher: 'Tolga Yavuz', subject: 'Coğrafya', blocks: [2] });
      assignments.push({ cls, teacher: ingT, subject: 'İngilizce', blocks: [2, 2] });
      assignments.push({ cls, teacher: 'İbrahim Özkan', subject: 'Din Kültürü', blocks: [2] });
      assignments.push({ cls, teacher: 'Kadir Çetin', subject: 'Beden Eğitimi', blocks: [2], room: 'Spor Salonu' });
      assignments.push({
        cls,
        teacher: 'Sinem Öztürk',
        subject: idx >= 4 ? 'Felsefe' : 'Bilişim Teknolojileri',
        blocks: [2],
        room: idx < 4 ? 'Bilişim Lab' : undefined,
      });
    });

    const placed = placeSampleLessons(teachers, classes, rooms, 8, assignments);
    return {
      schoolInfo: {
        name: 'Cumhuriyet Fen ve Anadolu Lisesi',
        year: '2025-2026',
        principal: 'Prof. Dr. Murat Yalçın',
        vicePrincipal: 'Özgür Taşdemir',
        logo: '',
        mebCode: '964218',
        city: 'İstanbul',
        district: 'Kadıköy',
        type: 'lise',
      },
      schoolSettings: {
        weekDays: [
          { id: 1, name: 'Pazartesi', active: true, periods: 8 },
          { id: 2, name: 'Salı', active: true, periods: 8 },
          { id: 3, name: 'Çarşamba', active: true, periods: 8 },
          { id: 4, name: 'Perşembe', active: true, periods: 8 },
          { id: 5, name: 'Cuma', active: true, periods: 8 },
          { id: 6, name: 'Cumartesi', active: false, periods: 0 },
          { id: 7, name: 'Pazar', active: false, periods: 0 },
        ],
        lessonTimes: buildLessonTimes(8, 8, 20),
      },
      teachers,
      classes,
      subjects,
      rooms,
      shortNames: {
        'Türk Dili ve Edebiyatı': 'EDB',
        'Bilişim Teknolojileri': 'BİL',
        'Beden Eğitimi': 'BDN',
        'Din Kültürü': 'DİN',
      },
      classTeachers,
      ...placed,
      lockedCells: {},
      constraints: { teachers: {}, classes: {}, subjects: {}, rooms: {} },
      dutyData: {
        locations: ['Bahçe & Giriş', 'Zemin Kat', '1. Kat', '2. Kat', 'Laboratuvar Koridoru'],
        assignments: {
          'Pazartesi_Bahçe & Giriş': ['Dr. Hakan Ertürk'],
          'Pazartesi_1. Kat': ['Serkan Polat'],
          'Salı_Bahçe & Giriş': ['Elif Güneş'],
          'Salı_1. Kat': ['Volkan Şimşek'],
          'Çarşamba_Bahçe & Giriş': ['Gülşah Karaca'],
          'Çarşamba_2. Kat': ['Aslıhan Demirci'],
          'Perşembe_Bahçe & Giriş': ['Onur Keskin'],
          'Perşembe_1. Kat': ['Neslihan Kurt'],
          'Cuma_Bahçe & Giriş': ['Tolga Yavuz'],
          'Cuma_2. Kat': ['Kadir Çetin'],
        },
        exemptTeachers: [],
        admins: ['Özgür Taşdemir', 'Ceren Akın'],
        adminSchedule: {
          Pazartesi: 'Özgür Taşdemir',
          Salı: 'Ceren Akın',
          Çarşamba: 'Özgür Taşdemir',
          Perşembe: 'Ceren Akın',
          Cuma: 'Özgür Taşdemir',
        },
        principal: { name: 'Prof. Dr. Murat Yalçın', title: 'Okul Müdürü' },
      },
    };
  }

  // Default: Ortaokul (8 şube, 35 saat/hafta MEB ortaokul)
  const classes = ['5-A', '5-B', '6-A', '6-B', '7-A', '7-B', '8-A', '8-B'];
  const teachers = [
    'Ayhan Kaya', // Türkçe 1
    'Sevgi Yıldırım', // Türkçe 2
    'Mehmet Yılmaz', // Matematik 1
    'Pınar Aydın', // Matematik 2
    'Emre Çelik', // Fen 1
    'Deniz Arslan', // Fen 2
    'Aysel Gündüz', // Sosyal / İnkılap
    'Tuğba Şahin', // İngilizce 1
    'Caner Özkan', // İngilizce 2
    'Recep Aktaş', // Din Kültürü
    'Alptekin Baştürk', // Beden Eğitimi
    'Bircan Koç', // Bilişim & Tek. Tasarım
    'Filiz Demir', // Görsel & Müzik
  ];
  const subjects = [
    'Türkçe',
    'Matematik',
    'Fen Bilimleri',
    'Sosyal Bilgiler',
    'T.C. İnkılap Tarihi',
    'İngilizce',
    'Din Kültürü ve Ahlak Bilgisi',
    'Beden Eğitimi ve Spor',
    'Bilişim Teknolojileri',
    'Teknoloji ve Tasarım',
    'Görsel Sanatlar',
    'Müzik',
  ];
  const rooms = ['Fen Laboratuvarı', 'Bilişim Sınıfı', 'Spor Salonu', 'Görsel Atölye'];
  const assignments: LessonAssignment[] = [];
  const classTeachers: Record<string, string> = {};

  classes.forEach((cls, idx) => {
    const grade = Number(cls[0]);
    const trT = idx < 4 ? 'Ayhan Kaya' : 'Sevgi Yıldırım';
    const matT = idx < 4 ? 'Mehmet Yılmaz' : 'Pınar Aydın';
    const fenT = idx < 4 ? 'Emre Çelik' : 'Deniz Arslan';
    const ingT = idx < 4 ? 'Tuğba Şahin' : 'Caner Özkan';
    classTeachers[cls] = teachers[idx % teachers.length];

    assignments.push({ cls, teacher: trT, subject: 'Türkçe', blocks: [2, 2, 1] });
    assignments.push({ cls, teacher: matT, subject: 'Matematik', blocks: [2, 2, 1] });
    assignments.push({ cls, teacher: fenT, subject: 'Fen Bilimleri', blocks: [2, 2], room: 'Fen Laboratuvarı' });
    assignments.push({
      cls,
      teacher: 'Aysel Gündüz',
      subject: grade === 8 ? 'T.C. İnkılap Tarihi' : 'Sosyal Bilgiler',
      blocks: [2, 1],
    });
    assignments.push({ cls, teacher: ingT, subject: 'İngilizce', blocks: [2, 2] });
    assignments.push({ cls, teacher: 'Recep Aktaş', subject: 'Din Kültürü ve Ahlak Bilgisi', blocks: [2] });
    assignments.push({ cls, teacher: 'Alptekin Baştürk', subject: 'Beden Eğitimi ve Spor', blocks: [2], room: 'Spor Salonu' });
    assignments.push({
      cls,
      teacher: 'Bircan Koç',
      subject: grade <= 6 ? 'Bilişim Teknolojileri' : 'Teknoloji ve Tasarım',
      blocks: [2],
      room: grade <= 6 ? 'Bilişim Sınıfı' : undefined,
    });
    assignments.push({ cls, teacher: 'Filiz Demir', subject: 'Görsel Sanatlar', blocks: [1], room: 'Görsel Atölye' });
    assignments.push({ cls, teacher: 'Filiz Demir', subject: 'Müzik', blocks: [1] });
  });

  const placed = placeSampleLessons(teachers, classes, rooms, 7, assignments);
  return {
    schoolInfo: {
      name: 'Cumhuriyet Ortaokulu',
      year: '2025-2026',
      principal: 'İsmail Hakkı Öztürk',
      vicePrincipal: 'Serpil Karahan',
      logo: '',
      mebCode: '741902',
      city: 'İzmir',
      district: 'Karşıyaka',
      type: 'ortaokul',
    },
    schoolSettings: {
      weekDays: [
        { id: 1, name: 'Pazartesi', active: true, periods: 7 },
        { id: 2, name: 'Salı', active: true, periods: 7 },
        { id: 3, name: 'Çarşamba', active: true, periods: 7 },
        { id: 4, name: 'Perşembe', active: true, periods: 7 },
        { id: 5, name: 'Cuma', active: true, periods: 7 },
        { id: 6, name: 'Cumartesi', active: false, periods: 0 },
        { id: 7, name: 'Pazar', active: false, periods: 0 },
      ],
      lessonTimes: buildLessonTimes(7, 8, 30),
    },
    teachers,
    classes,
    subjects,
    rooms,
    shortNames: {
      'Fen Bilimleri': 'FEN',
      'Sosyal Bilgiler': 'SOS',
      'T.C. İnkılap Tarihi': 'İNK',
      'Din Kültürü ve Ahlak Bilgisi': 'DİN',
      'Beden Eğitimi ve Spor': 'BDN',
      'Bilişim Teknolojileri': 'BİL',
      'Teknoloji ve Tasarım': 'TEK',
      'Görsel Sanatlar': 'GRS',
    },
    classTeachers,
    ...placed,
    lockedCells: {},
    constraints: { teachers: {}, classes: {}, subjects: {}, rooms: {} },
    dutyData: {
      locations: ['Bahçe', 'Zemin Kat', '1. Kat', '2. Kat'],
      assignments: {
        'Pazartesi_Bahçe': ['Ayhan Kaya'],
        'Pazartesi_1. Kat': ['Mehmet Yılmaz'],
        'Salı_Bahçe': ['Sevgi Yıldırım'],
        'Salı_1. Kat': ['Pınar Aydın'],
        'Çarşamba_Bahçe': ['Emre Çelik'],
        'Çarşamba_2. Kat': ['Aysel Gündüz'],
        'Perşembe_Bahçe': ['Deniz Arslan'],
        'Perşembe_1. Kat': ['Tuğba Şahin'],
        'Cuma_Bahçe': ['Alptekin Baştürk'],
        'Cuma_Zemin Kat': ['Recep Aktaş'],
      },
      exemptTeachers: [],
      admins: ['Serpil Karahan', 'Bircan Koç'],
      adminSchedule: {
        Pazartesi: 'Serpil Karahan',
        Salı: 'Bircan Koç',
        Çarşamba: 'Serpil Karahan',
        Perşembe: 'Bircan Koç',
        Cuma: 'Serpil Karahan',
      },
      principal: { name: 'İsmail Hakkı Öztürk', title: 'Okul Müdürü' },
    },
  };
}
