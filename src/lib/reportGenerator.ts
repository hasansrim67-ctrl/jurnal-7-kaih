import { HABITS, weekRangeLabel, activeDaysCount } from '@/lib/weeks';

interface Scores {
  [habitIndex: string]: number;
}

interface ReportData {
  studentName: string;
  className: string;
  madrasah: string;
  weekStart: string;
  firstUsedDate?: string | null;
  scores: Scores;
  total: number;
  narrative: string;
  agama?: string;
}

function salamSesuaiJam(): string {
  const jam = new Date().getHours();
  if (jam >= 4 && jam < 11) return 'Selamat Pagi';
  if (jam >= 11 && jam < 15) return 'Selamat Siang';
  if (jam >= 15 && jam < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

function strengthPhrase(score: number, maxDays = 7): string {
  const ratio = maxDays > 0 ? score / maxDays : 0;
  if (ratio >= 0.85) return 'sangat konsisten dan patut dijadikan teladan';
  if (ratio >= 0.55) return 'sudah cukup baik dan semakin membaik';
  if (ratio >= 0.25) return 'sudah mulai tampak, mari terus ditingkatkan';
  if (score >= 1) return 'baru sesekali terlihat, masih perlu pendampingan';
  return 'belum tercatat minggu ini';
}

function highlightBest(scores: Scores): { habit: string; score: number } | null {
  let best: { habit: string; score: number } | null = null;
  HABITS.forEach((h, i) => {
    const s = scores[String(i + 1)] ?? 0;
    if (!best || s > best.score) best = { habit: h, score: s };
  });
  return best && (best as { habit: string; score: number }).score > 0
    ? (best as { habit: string; score: number })
    : null;
}

function buildNarrative(data: Omit<ReportData, 'narrative'>): string {
  const isIslam = !data.agama || data.agama.trim().toLowerCase() === 'islam';
  const cleanSekolah = (data.madrasah || '-').split('__EXTRA__')[0] || '-';
  const maxDays = activeDaysCount(data.weekStart, data.firstUsedDate);
  const maxTotal = maxDays * 7;
  const best = highlightBest(data.scores);
  const greeting = isIslam
    ? `Assalamu'alaikum. Berikut laporan pemantauan Tujuh Kebiasaan Anak Indonesia Hebat untuk ${data.studentName}`
    : `${salamSesuaiJam()}. Berikut laporan pemantauan Tujuh Kebiasaan Anak Indonesia Hebat untuk ${data.studentName}`;
  const period = ` (Kelas ${data.className || '-'}, ${cleanSekolah}) periode ${weekRangeLabel(data.weekStart, data.firstUsedDate)}.`;
  const totalLine = ` Total pencapaian periode ini: ${data.total} dari ${maxTotal} poin.`;
  const detail = HABITS.map((h, i) => `${h}: ${data.scores[String(i + 1)] ?? 0}/${maxDays}`).join('; ');
  const bestLine = best
    ? ` Kebiasaan paling menonjol adalah ${best.habit} (${best.score} dari ${maxDays} hari), ${strengthPhrase(best.score, maxDays)}.`
    : ' Periode ini belum ada kebiasaan yang tercatat. Mari mulai dengan semangat baru!';
  const threshold = Math.max(1, Math.floor(maxDays * 0.35));
  const weak = HABITS.filter((h, i) => (data.scores[String(i + 1)] ?? 0) <= threshold);
  const weakLine =
    weak.length > 0
      ? ` Kebiasaan yang perlu didampingi di rumah: ${weak.slice(0, 3).join(', ')}${weak.length > 3 ? ', dan lainnya' : ''}.`
      : ' Luar biasa, semua kebiasaan berjalan baik. Pertahankan!';
  const closing = isIslam
    ? ' Terima kasih atas dukungan Bapak/Ibu di rumah. Mari terus bimbing anak menjadi Anak Indonesia Hebat yang cerdas, berakhlak, dan sehat. Barakallahu fiikum.'
    : ' Terima kasih atas dukungan Bapak/Ibu di rumah. Mari terus bimbing anak menjadi Anak Indonesia Hebat yang cerdas, berakhlak, dan sehat. Terima kasih atas kerja samanya.';
  return `${greeting}${period}${totalLine}${bestLine}${weakLine} Rincian — ${detail}.${closing}`;
}

export { buildNarrative, strengthPhrase };
export type { ReportData, Scores };
