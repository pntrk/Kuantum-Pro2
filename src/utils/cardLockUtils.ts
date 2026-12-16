/**
 * Atomik Ders Bloğu Kilitleme Yardımcıları (cardLockUtils.ts)
 *
 * Bir ders bloğu kilitlendiğinde ilgili tüm öğretmen, sınıf ve dersliklerin
 * bloğa ait tüm saatleri tek bir atomik birim olarak kilitlenir ve açılır.
 * Görünümler arası (Öğretmen / Sınıf / Derslik) kilit tutarsızlığını sıfırlar.
 */

export interface LockableCardLike {
  id?: string;
  subject?: string;
  teachers?: string[];
  classes?: string[];
  rooms?: string[];
  hours?: number;
  span?: number;
}

export type LockMap = Record<string, boolean>;

/**
 * Bir ders kartına bağlı tüm varlık adlarını (öğretmen, sınıf, derslik ve gerekirse fallback)
 * tekrarsız liste olarak döndürür.
 */
export function collectCardEntities(
  cardData: LockableCardLike | null | undefined,
  fallbackEntity?: string
): string[] {
  const set = new Set<string>();
  if (cardData) {
    if (Array.isArray(cardData.teachers)) {
      cardData.teachers.forEach((t) => {
        if (t && typeof t === 'string' && t.trim()) set.add(t);
      });
    }
    if (Array.isArray(cardData.classes)) {
      cardData.classes.forEach((c) => {
        if (c && typeof c === 'string' && c.trim()) set.add(c);
      });
    }
    if (Array.isArray(cardData.rooms)) {
      cardData.rooms.forEach((r) => {
        if (r && typeof r === 'string' && r.trim()) set.add(r);
      });
    }
  }
  if (fallbackEntity && typeof fallbackEntity === 'string' && fallbackEntity.trim()) {
    set.add(fallbackEntity);
  }
  return Array.from(set);
}

/**
 * Bir satır grid'inde (entityGrid[dayIdx]) verilen hücrenin başlangıç periyodunu ve
 * kesintisiz blok uzunluğunu (saat) güvenle tespit eder.
 */
export function resolveContiguousBlockBounds(
  entityGrid: string[][] | undefined,
  dayIdx: number,
  periodIdx: number,
  maxPeriods = 15,
  fallbackSpan = 1
): { startP: number; blockSize: number; cellStr: string } {
  const dayRow = entityGrid?.[dayIdx];
  const cellStr = dayRow?.[periodIdx] || '';
  if (!dayRow || !cellStr) {
    return {
      startP: periodIdx,
      blockSize: Math.max(1, fallbackSpan),
      cellStr,
    };
  }

  let startP = periodIdx;
  while (startP > 0 && dayRow[startP - 1] === cellStr) {
    startP--;
  }

  let blockSize = 1;
  while (startP + blockSize < maxPeriods && dayRow[startP + blockSize] === cellStr) {
    blockSize++;
  }

  return { startP, blockSize, cellStr };
}

/**
 * Verilen ders bloğunun herhangi bir varlığında (öğretmen, sınıf, derslik, fallback)
 * veya eski '_' biçimli anahtarlarında kilit olup olmadığını kontrol eder.
 */
export function isCardBlockLocked(
  lockedCells: LockMap | null | undefined,
  cardData: LockableCardLike | null | undefined,
  dayIdx: number,
  startP: number,
  blockSize = 1,
  fallbackEntity?: string
): boolean {
  if (!lockedCells) return false;
  const entities = collectCardEntities(cardData, fallbackEntity);
  const safeSpan = Math.max(1, blockSize);

  for (let i = 0; i < safeSpan; i++) {
    const p = startP + i;
    for (let ei = 0; ei < entities.length; ei++) {
      const ent = entities[ei];
      if (lockedCells[`${ent}-${dayIdx}-${p}`] === true || lockedCells[`${ent}_${dayIdx}_${p}`] === true) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Verilen ders bloğunu (tüm öğretmen, sınıf ve derslikleriyle birlikte) atomik olarak
 * kilitler veya kilidini açar. `forceLocked` belirtilmezse mevcut durumun tersine çevirir.
 */
export function setCardBlockLock(
  lockedCells: LockMap,
  cardData: LockableCardLike | null | undefined,
  dayIdx: number,
  startP: number,
  blockSize = 1,
  fallbackEntity?: string,
  forceLocked?: boolean
): { nextLockedCells: LockMap; nowLocked: boolean; affectedKeys: number } {
  const entities = collectCardEntities(cardData, fallbackEntity);
  const safeSpan = Math.max(1, blockSize);
  const currentlyLocked = isCardBlockLocked(lockedCells, cardData, dayIdx, startP, safeSpan, fallbackEntity);
  const targetLocked = forceLocked !== undefined ? forceLocked : !currentlyLocked;

  const nextLockedCells: LockMap = { ...lockedCells };
  let affectedKeys = 0;

  for (let i = 0; i < safeSpan; i++) {
    const p = startP + i;
    for (let ei = 0; ei < entities.length; ei++) {
      const ent = entities[ei];
      const canonicalKey = `${ent}-${dayIdx}-${p}`;
      const legacyKey = `${ent}_${dayIdx}_${p}`;

      if (legacyKey in nextLockedCells) {
        delete nextLockedCells[legacyKey];
      }

      if (targetLocked) {
        if (!nextLockedCells[canonicalKey]) affectedKeys++;
        nextLockedCells[canonicalKey] = true;
      } else {
        if (canonicalKey in nextLockedCells) {
          delete nextLockedCells[canonicalKey];
          affectedKeys++;
        }
      }
    }
  }

  return { nextLockedCells, nowLocked: targetLocked, affectedKeys };
}

/**
 * Bir ders bloğuna ait tüm kilit anahtarlarını siler (ör. kart silindiğinde veya havuza alındığında).
 */
export function clearCardBlockLocks(
  lockedCells: LockMap,
  cardData: LockableCardLike | null | undefined,
  dayIdx: number,
  startP: number,
  blockSize = 1,
  fallbackEntity?: string
): LockMap {
  return setCardBlockLock(lockedCells, cardData, dayIdx, startP, blockSize, fallbackEntity, false).nextLockedCells;
}

/**
 * Tüm programdaki benzersiz kilitli ders bloklarının sayısını hesaplar.
 */
export function countLockedLessonBlocks(
  schedules: Record<string, string[][]> | undefined,
  classSchedules: Record<string, string[][]> | undefined,
  roomSchedules: Record<string, string[][]> | undefined,
  lockedCells: LockMap | null | undefined,
  parseCard: (val: string) => LockableCardLike | null
): number {
  if (!lockedCells || Object.keys(lockedCells).length === 0) return 0;

  const seenLockedBlocks = new Set<string>();

  const scanMap = (map: Record<string, string[][]> | undefined) => {
    if (!map) return;
    Object.keys(map).forEach((entity) => {
      const grid = map[entity];
      if (!Array.isArray(grid)) return;
      for (let d = 0; d < grid.length; d++) {
        const dayRow = grid[d];
        if (!Array.isArray(dayRow)) continue;
        let p = 0;
        while (p < dayRow.length) {
          const val = dayRow[p];
          if (val && val.trim() !== '') {
            let span = 1;
            while (p + span < dayRow.length && dayRow[p + span] === val) {
              span++;
            }
            const parsed = parseCard(val);
            if (parsed) {
              const blockKey = `${parsed.id || val}_${d}_${p}`;
              if (!seenLockedBlocks.has(blockKey) && isCardBlockLocked(lockedCells, parsed, d, p, span, entity)) {
                seenLockedBlocks.add(blockKey);
              }
            }
            p += span;
          } else {
            p++;
          }
        }
      }
    });
  };

  scanMap(schedules);
  scanMap(classSchedules);
  scanMap(roomSchedules);

  return seenLockedBlocks.size;
}
