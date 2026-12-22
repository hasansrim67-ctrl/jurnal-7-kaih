import { HABITS } from '@/lib/weeks';
import type { Scores } from '@/lib/reportGenerator';

const COACHING_TIPS: Record<string, string> = {
  'Bangun Pagi': 'biasakan jam tidur dan bangun yang tetap, dampingi ananda menata agenda pagi agar tidak terburu-buru',
  Beribadah: 'dampingi ananda beribadah bersama keluarga dan beri pujian setiap kali ananda melakukannya dengan sendirinya',
  Berolahraga: 'ajak ananda bergerak aktif minimal 15 menit setiap hari, misalnya bermain di luar rumah atau bersepeda',
  'Gemar Belajar': 'sediakan waktu membaca bersama di rumah dan biasakan menanyakan hal baru yang ananda pelajari hari ini',
  'Makan Sehat dan Bergizi': 'siapkan makanan bergizi seimbang dan biasakan sarapan sebelum berangkat sekolah',
  Bermasyarakat: 'libatkan ananda dalam kegiatan keluarga dan ajak membantu tetangga atau teman yang membutuhkan',
  'Tidur Cepat': 'batasi gawai sebelum tidur dan tetapkan jam tidur malam yang konsisten agar ananda cukup istirahat',
};

interface RecommendationData {
  studentName: string;
  scores: Scores;
  total: number;
  agama?: string;
}

function habitScore(scores: Scores, index: number): number {
  return scores[String(index + 1)] ?? 0;
}

function salamSesuaiJam(): string {
  const jam = new Date().getHours();
  if (jam >= 4 && jam < 11) return 'Selamat Pagi';
  if (jam >= 11 && jam < 15) return 'Selamat Siang';
  if (jam >= 15 && jam < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

export function buildRecommendation(data: RecommendationData): string {
  const isIslam = !data.agama || data.agama.trim().toLowerCase() === 'islam';
  const salamPembuka = isIslam ? "Assalamu'alaikum" : salamSesuaiJam();
  const ucapanSyukur = isIslam ? 'Alhamdulillah, kebiasaan' : 'Puji syukur, kebiasaan';
  const harapanPenutup = isIslam
    ? 'Dengan kerja sama sekolah dan keluarga, insya Allah ananda akan tumbuh menjadi Anak Indonesia Hebat yang cerdas, berakhlak, dan sehat. Barakallahu fiikum.'
    : 'Dengan kerja sama sekolah dan keluarga, semoga ananda tumbuh menjadi Anak Indonesia Hebat yang cerdas, berakhlak, dan sehat. Terima kasih atas kerja samanya.';

  const strong = HABITS.filter((_, i) => habitScore(data.scores, i) >= 5);
  const growing = HABITS.filter((_, i) => {
    const s = habitScore(data.scores, i);
    return s >= 2 && s <= 4;
  });
  const needsSupport = HABITS.filter((_, i) => habitScore(data.scores, i) <= 1);

  const parts: string[] = [];
  parts.push(
    `${salamPembuka}. Berikut evaluasi dan rekomendasi pembinaan untuk ananda ${data.studentName} berdasarkan capaian 7 Kebiasaan Anak Indonesia Hebat pekan ini (total ${data.total} poin dari 49).`
  );

  if (strong.length > 0) {
    parts.push(
      `${ucapanSyukur} yang sudah sangat baik dan patut dipertahankan: ${strong.join(', ')}. Pertahankan semangat hebat ini di rumah, ya!`
    );
  } else if (data.total > 0) {
    parts.push('Semua kebiasaan masih berjalan perlahan, namun setiap langkah kecil ananda sudah sangat berharga. Mari terus semangat!');
  } else {
    parts.push('Pekan ini belum banyak kegiatan yang tercatat. Tidak apa-apa, mari kita mulai kembali dengan semangat baru pekan depan.');
  }

  if (growing.length > 0) {
    parts.push(
      `Kebiasaan yang sedang tumbuh dan perlu terus didampingi: ${growing.join(', ')}. Konsistensi kecil setiap hari akan membuat ananda semakin mahir.`
    );
  }

  const supportHabits = (needsSupport.length > 0 ? needsSupport : growing).slice(0, 3);
  if (supportHabits.length > 0) {
    const tips = supportHabits.map((h) => `${h} — ${COACHING_TIPS[h] ?? 'dampingi dan motivasi ananda setiap hari'}`).join('; ');
    parts.push(`Saran pembinaan di rumah: ${tips}.`);
  }

  parts.push(`Dampingi ananda dengan penuh kesabaran dan kehangatan, serta berikan pujian untuk setiap usahanya. ${harapanPenutup}`);

  return parts.join(' ');
}
