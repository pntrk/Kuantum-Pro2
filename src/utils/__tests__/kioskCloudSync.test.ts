import { describe, expect, it } from 'vitest';
import { detectKioskUrlMode } from '../kioskShareUtils';
import {
  computeKioskSyncFingerprint,
  fromFirestoreBoardDoc,
} from '../../services/kioskCloudSyncService';

describe('kioskCloudSync & URL mode detection', () => {
  it('detects ?pano=okul&id=<boardId> and ?pano=canli&id=<boardId> as cloud mode', () => {
    expect(
      detectKioskUrlMode({ search: '?pano=okul&id=knt_a1b2c3d4', hash: '' } as Location)
    ).toEqual({ kind: 'cloud', boardId: 'knt_a1b2c3d4' });

    expect(
      detectKioskUrlMode({ search: '?pano=canli&id=knt_99887766', hash: '' } as Location)
    ).toEqual({ kind: 'cloud', boardId: 'knt_99887766' });

    expect(detectKioskUrlMode({ search: '?pano=okul', hash: '' } as Location)).toEqual({
      kind: 'okul',
    });
  });

  it('ignores invalid boardId characters and falls back safely', () => {
    expect(
      detectKioskUrlMode({ search: '?pano=okul&id=bad$id!', hash: '' } as Location)
    ).toEqual({ kind: 'okul' });

    expect(
      detectKioskUrlMode({ search: '?pano=canli&id=ab', hash: '' } as Location)
    ).toEqual({ kind: 'none' });
  });

  it('reconstructs KioskBroadcastPayload cleanly from Firestore doc without nested arrays', () => {
    const reconstructed = fromFirestoreBoardDoc({
      v: 1,
      boardId: 'knt_demo1234',
      ownerUid: 'uid_1',
      isPublished: true,
      ts: 1700000000000,
      schoolName: 'Atatürk Ortaokulu',
      academicYear: '2025-2026',
      dateIso: '2026-12-18',
      weekDayId: 5,
      isHoliday: false,
      isWeekend: false,
      todayAdmin: 'Ahmet Yılmaz',
      todayAdminRole: 'Müdür Yardımcısı',
      locations: ['Bahçe', '1. Kat'],
      dutyGroups: [
        { location: 'Bahçe', teachers: ['Ali Kaya'] },
        { location: '1. Kat', teachers: ['Ayşe Demir'] },
      ],
      dutyTeacherCount: 2,
      totalTeachers: 25,
      absentStatusMap: { 'Mehmet Can': 'Raporlu' },
      coverRows: [
        {
          period: 1,
          absentTeacher: 'Mehmet Can',
          status: 'Raporlu',
          lessonInfo: '5A · Matematik',
          coverTeacher: 'Ali Kaya',
        },
      ],
      announcements: [],
      activeDays: [{ id: 1, name: 'Pazartesi', periods: 2 }],
      periods: [1, 2],
      periodTimes: { '1': { start: '08:30', end: '09:10' } },
      radarTeachers: ['Ali Kaya'],
      radarClasses: ['5A'],
      radarSlots: { '0_0_0': 'Matematik\tAli Kaya\t101' },
    });

    expect(reconstructed.shifted).toEqual([['Ali Kaya'], ['Ayşe Demir']]);
    expect(reconstructed.periodTimes[1]).toEqual({ start: '08:30', end: '09:10' });
    expect(reconstructed.radar?.classSlots[0][0][0]).toBe('Matematik\tAli Kaya\t101');

    const fp1 = computeKioskSyncFingerprint(reconstructed);
    const fp2 = computeKioskSyncFingerprint({ ...reconstructed, ts: reconstructed.ts + 99999 });
    expect(fp1).toBe(fp2);
  });
});
