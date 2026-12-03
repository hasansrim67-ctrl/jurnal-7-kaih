export const HABITS = [
  'Bangun Pagi',
  'Beribadah',
  'Berolahraga',
  'Gemar Belajar',
  'Makan Sehat dan Bergizi',
  'Bermasyarakat',
  'Tidur Cepat',
] as const;

export const MAX_PHOTOS_PER_HABIT = 3;
export const RESET_HOUR = 20;

export function jakartaNow(): Date {
  // Menggunakan waktu perangkat setempat (WITA / WIB / WIT)
  return new Date();
}

export function todayJakarta(): string {
  const j = jakartaNow();
  const y = j.getFullYear();
  const m = String(j.getMonth() + 1).padStart(2, '0');
  const d = String(j.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Senin sebagai patokan siklus mingguan. */
export function weekStartOf(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0=Minggu .. 6=Sabtu
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function currentWeekStart(): string {
  return weekStartOf(todayJakarta());
}

/** Menentukan tanggal awal efektif pada minggu berjalan (jika minggu pertama mulai di tengah minggu, mis. Kamis). */
export function effectiveStartDate(weekStart: string, firstUsedDate?: string | null): string {
  if (!firstUsedDate) return weekStart;
  const weekEnd = addDays(weekStart, 6);
  if (firstUsedDate > weekStart && firstUsedDate <= weekEnd) {
    return firstUsedDate;
  }
  return weekStart;
}

/** Menghitung jumlah hari aktif dalam minggu tersebut (misal Kamis-Minggu = 4 hari, minggu penuh = 7 hari). */
export function activeDaysCount(weekStart: string, firstUsedDate?: string | null): number {
  const start = effectiveStartDate(weekStart, firstUsedDate);
  const end = addDays(weekStart, 6);
  const [ys, ms, ds] = start.split('-').map(Number);
  const [ye, me, de] = end.split('-').map(Number);
  const dtStart = new Date(ys, ms - 1, ds);
  const dtEnd = new Date(ye, me - 1, de);
  const diff = Math.round((dtEnd.getTime() - dtStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(7, diff));
}

/** true jika sudah lewat Minggu pukul 20.00 waktu setempat. */
export function isPastWeeklyReset(): boolean {
  const j = jakartaNow();
  if (j.getDay() !== 0) return false;
  return j.getHours() >= RESET_HOUR;
}

/** Format tanggal Indonesia: dd/mm/yyyy. */
export function formatDateID(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

const DAYS_ID = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export function dayNameID(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return DAYS_ID[dt.getDay() === 0 ? 6 : dt.getDay() - 1];
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export interface WeekDayInfo {
  date: string;
  label: string;
  isToday: boolean;
  isFuture: boolean;
  isBeforeStart: boolean;
}

export function weekDays(weekStart: string, firstUsedDate?: string | null): WeekDayInfo[] {
  const today = todayJakarta();
  const startLimit = effectiveStartDate(weekStart, firstUsedDate);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    return {
      date,
      label: DAYS_ID[i],
      isToday: date === today,
      isFuture: date > today,
      isBeforeStart: date < startLimit,
    };
  });
}

export function weekRangeLabel(weekStart: string, firstUsedDate?: string | null): string {
  const actualStart = effectiveStartDate(weekStart, firstUsedDate);
  const [ys, ms, ds] = actualStart.split('-').map(Number);
  const [yw, mw, dw] = weekStart.split('-').map(Number);
  const start = new Date(ys, ms - 1, ds);
  const end = new Date(yw, mw - 1, dw + 6);
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${start.getDate()} ${months[start.getMonth()]} – ${end.getDate()} ${months[end.getMonth()]} ${end.getFullYear()}`;
}
