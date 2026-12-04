import type { DailyTextEntry, ReadProgressRecord } from '../types/dailyText';

export interface ReadingStats {
  totalDays: number;
  readCount: number;
  percentComplete: number;
  currentStreak: number;
  longestStreak: number;
}

function addDays2027(dateIso: string, delta: number): string | null {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  if (dt.getUTCFullYear() !== 2027) return null;
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `2027-${mm}-${dd}`;
}

export function calculateReadingStats(
  entries: DailyTextEntry[],
  readMap: Record<string, ReadProgressRecord>,
  activeDate: string
): ReadingStats {
  const totalDays = entries.length || 365;
  const readDates = Object.keys(readMap).filter((d) => d.startsWith('2027-'));
  const readCount = readDates.length;
  const percentComplete = Math.round((readCount / totalDays) * 1000) / 10;

  // Current streak: backwards from activeDate (or activeDate - 1 if activeDate isn't read yet)
  let currentStreak = 0;
  let cursor: string | null = readMap[activeDate]
    ? activeDate
    : addDays2027(activeDate, -1);

  while (cursor && readMap[cursor]) {
    currentStreak += 1;
    cursor = addDays2027(cursor, -1);
  }

  // Longest streak across 2027
  let longestStreak = 0;
  let running = 0;
  for (const entry of entries) {
    if (readMap[entry.data]) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  return {
    totalDays,
    readCount,
    percentComplete,
    currentStreak,
    longestStreak,
  };
}

export interface WeekDayStatus {
  date: string;
  shortLabel: string;
  dayNumber: number;
  isRead: boolean;
}

export interface SundaySevenDayStatus {
  isSunday: boolean;
  isFullWeekRead: boolean;
  weekDays: WeekDayStatus[];
}

const WEEKDAY_LABELS_MON_TO_SUN = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function isLocalIsoSunday(isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  return new Date(y, m - 1, d).getDay() === 0;
}

export function getSundaySevenDayStatus(
  activeTodayDate: string,
  deviceDateIso: string,
  isSimulatedDate: boolean,
  readMap: Record<string, ReadProgressRecord>
): SundaySevenDayStatus {
  const sundayCheckIso = isSimulatedDate ? activeTodayDate : deviceDateIso;
  const isSunday = isLocalIsoSunday(sundayCheckIso);

  const weekDays: WeekDayStatus[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const targetIso = addDays2027(activeTodayDate, offset);
    if (!targetIso) {
      return {
        isSunday,
        isFullWeekRead: false,
        weekDays: [],
      };
    }
    const dayNumber = Number(targetIso.split('-')[2]) || 0;
    weekDays.push({
      date: targetIso,
      shortLabel: WEEKDAY_LABELS_MON_TO_SUN[offset + 6],
      dayNumber,
      isRead: Boolean(readMap[targetIso]),
    });
  }

  const isFullWeekRead =
    isSunday && weekDays.length === 7 && weekDays.every((day) => day.isRead);

  return {
    isSunday,
    isFullWeekRead,
    weekDays,
  };
}
