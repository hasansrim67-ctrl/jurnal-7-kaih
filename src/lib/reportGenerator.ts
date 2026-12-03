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
  const maxDays = activeDaysCount(data.weekStart, data.firstUsedDate);
  const maxTotal = maxDays * 7;
  const best = highlightBest(data.scores);
  const greeting = `Assalamu'alaikum. Berikut laporan pemantauan Tujuh Kebiasaan Anak Indonesia Hebat untuk ${data.studentName}`;
  const period = ` (Kelas ${data.className || '-'}, ${data.madrasah || '-'}) periode ${weekRangeLabel(data.weekStart, data.firstUsedDate)}.`;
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
  const closing =
    ' Terima kasih atas dukungan Bapak/Ibu di rumah. Mari terus bimbing anak menjadi Anak Indonesia Hebat yang cerdas, berakhlak, dan sehat. Barakallahu fiikum.';
  return `${greeting}${period}${totalLine}${bestLine}${weakLine} Rincian — ${detail}.${closing}`;
}

export { buildNarrative, strengthPhrase };
export type { ReportData, Scores };
