import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { Card, SectionTitle, Alert, Spinner, EmptyState, Button } from '@/components/ui';
import { BarChart3, MessageCircle, Lock, CheckCircle2, Users, CalendarCheck, AlertCircle, Bell, RotateCcw, Eye, X, Printer, Sparkles } from 'lucide-react';
import { HABITS, currentWeekStart, todayJakarta, isPastWeeklyReset, weekRangeLabel, addDays } from '@/lib/weeks';
import { buildNarrative } from '@/lib/reportGenerator';
import { buildRecommendation } from '@/lib/recommendation';
import type { Scores } from '@/lib/reportGenerator';
import { PrintableReport } from '@/components/PrintableReport';
import type { PrintableReportData } from '@/components/PrintableReport';
import { createTeacherQrCodes } from '@/lib/qr';
import type { TeacherProfile } from '@/lib/teacherProfile';

interface StudentRow {
  id: string;
  nama_murid: string;
  kelas: string;
  nama_madrasah: string;
  wa_ortu: string;
  teacher_id: string;
}

interface StoredReport {
  id: string;
  student_id: string;
  week_start: string;
  scores: Scores;
  total_score: number;
  narrative: string;
}

interface DailyEntry {
  id: string;
  student_id: string;
  habit_index: number;
  photo_path: string;
  entry_date: string;
}

interface RowView {
  student: StudentRow;
  report: StoredReport | null;
  ready: boolean;
  missingWa: boolean;
}

function getAgamaMurid(studentId: string, rawMadrasah?: string): string {
  if (rawMadrasah && rawMadrasah.includes('__EXTRA__')) {
    try {
      return JSON.parse(rawMadrasah.split('__EXTRA__')[1])?.agama || 'Islam';
    } catch {
      // Lanjut cek localStorage
    }
  }
  try {
    const raw = localStorage.getItem('kaih_murid_extra_v1');
    if (!raw) return 'Islam';
    return JSON.parse(raw)[studentId]?.agama || 'Islam';
  } catch {
    return 'Islam';
  }
}
  try {
    const raw = localStorage.getItem('kaih_murid_extra_v1');
    if (!raw) return 'Islam';
    return JSON.parse(raw)[studentId]?.agama || 'Islam';
  } catch {
    return 'Islam';
  }
}

function buatSalamPembuka(agama?: string): string {
  if (!agama || agama.trim().toLowerCase() === 'islam') {
    return "Assalamu'alaikum Wr. Wb.";
  }
  const jam = new Date().getHours();
  if (jam >= 4 && jam < 11) return 'Selamat Pagi';
  if (jam >= 11 && jam < 15) return 'Selamat Siang';
  if (jam >= 15 && jam < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

function sesuaikanSalamNarasi(teks: string, agama?: string): string {
  if (!teks) return '';
  if (!agama || agama.trim().toLowerCase() === 'islam') return teks;
  const salam = buatSalamPembuka(agama);
  return teks.replace(/Assalamu['’`]?alaikum\s*(Wr\.?\s*Wb\.?)?/gi, salam);
}

export default function LaporanMingguan() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [reports, setReports] = useState<StoredReport[]>([]);
  const [dailyEntries, setDailyEntries] = useState<DailyEntry[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; title: string } | null>(null);
  const [resettingKey, setResettingKey] = useState<string | null>(null);
  const [monitorDate, setMonitorDate] = useState<string>(todayJakarta());
  const [loading, setLoading] = useState(true);
  const [archiving, setArchiving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(null);
  const [teacherQrCodes, setTeacherQrCodes] = useState<{ guru: string; kepala: string } | null>(null);
  const [printTarget, setPrintTarget] = useState<PrintableReportData | null>(null);
  const [recommendations, setRecommendations] = useState<Record<string, string>>({});

  const isReady = isPastWeeklyReset();
  const thisWeek = currentWeekStart();
  const targetWeek = isReady ? thisWeek : addDays(thisWeek, -7);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [sRes, rRes, eRes, tRes] = await Promise.all([
      supabase.from('students').select('id, nama_murid, kelas, nama_madrasah, wa_ortu, teacher_id'),
      supabase.from('weekly_reports').select('id, student_id, week_start, scores, total_score, narrative'),
      supabase
        .from('habit_entries')
        .select('id, student_id, habit_index, photo_path, entry_date')
        .gte('entry_date', thisWeek)
        .lt('entry_date', addDays(thisWeek, 7)),
      supabase
        .from('teachers')
        .select('id, nama_madrasah, alamat_sekolah, kelas, nama_guru, nip, nama_kepala_sekolah, nip_kepala_sekolah, class_code')
        .maybeSingle(),
    ]);
    if (sRes.error) setError(sRes.error.message);
    else setStudents(sRes.data ?? []);
    if (rRes.error) setError(rRes.error.message);
    else setReports(rRes.data ?? []);
    if (eRes.error) setError(eRes.error.message);
    else setDailyEntries(eRes.data ?? []);
    if (tRes.error) setError(tRes.error.message);
    else setTeacherProfile(tRes.data as TeacherProfile | null);
    setLoading(false);
  }, [thisWeek]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const entriesForDate = dailyEntries.filter((e) => e.entry_date === monitorDate && e.photo_path);
      const next: Record<string, string> = {};
      for (const e of entriesForDate) {
        if (photoUrls[e.photo_path]) {
          next[e.photo_path] = photoUrls[e.photo_path];
          continue;
        }
        const { data } = await supabase.storage.from('student-photos').createSignedUrl(e.photo_path, 3600);
        if (data?.signedUrl) next[e.photo_path] = data.signedUrl;
      }
      if (!cancelled) setPhotoUrls((prev) => ({ ...prev, ...next }));
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyEntries, monitorDate]);

  useEffect(() => {
    let cancelled = false;
    if (!teacherProfile) {
      setTeacherQrCodes(null);
      return () => {
        cancelled = true;
      };
    }
    createTeacherQrCodes(teacherProfile).then((codes) => {
      if (!cancelled) setTeacherQrCodes(codes);
    }).catch(() => {
      if (!cancelled) setError('QR-Code tanda tangan belum dapat dibuat.');
    });
    return () => {
      cancelled = true;
    };
  }, [teacherProfile]);

  useEffect(() => {
    const clearPrintTarget = () => setPrintTarget(null);
    window.addEventListener('afterprint', clearPrintTarget);
    return () => window.removeEventListener('afterprint', clearPrintTarget);
  }, []);

  async function handleResetHabitPhotos(student: StudentRow, habitIndex: number) {
    const habitName = HABITS[habitIndex - 1] ?? `Kebiasaan ${habitIndex}`;
    const confirmReset = window.confirm(
      `Reset foto "${habitName}" milik ${student.nama_murid} pada tanggal ${monitorDate}? Foto akan dihapus agar murid bisa mengirim ulang foto yang sesuai.`
    );
    if (!confirmReset) return;

    const key = `${student.id}_${habitIndex}`;
    setResettingKey(key);
    setError('');
    setMessage('');

    try {
      const toDelete = dailyEntries.filter(
        (e) => e.student_id === student.id && e.habit_index === habitIndex && e.entry_date === monitorDate
      );
      if (toDelete.length === 0) return;

      const paths = toDelete.map((e) => e.photo_path).filter(Boolean);
      if (paths.length > 0) {
        await supabase.storage.from('student-photos').remove(paths);
      }

      const ids = toDelete.map((e) => e.id);
      const { error: delErr } = await supabase.from('habit_entries').delete().in('id', ids);
      if (delErr) throw delErr;

      setDailyEntries((prev) => prev.filter((e) => !ids.includes(e.id)));
      setMessage(`Foto "${habitName}" milik ${student.nama_murid} berhasil direset. Orang tua/murid kini dapat mengirim ulang foto yang sesuai.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mereset foto kebiasaan.');
    } finally {
      setResettingKey(null);
    }
  }

  const dailySummary = useMemo(() => {
    return students.map((s) => {
      const mine = dailyEntries.filter((e) => e.student_id === s.id && e.entry_date === monitorDate);
      const uniqueHabits = new Set(mine.map((m) => m.habit_index));
      const groupedByHabit: { habitIndex: number; habitName: string; photos: DailyEntry[] }[] = [];
      HABITS.forEach((hName, idx) => {
        const hIdx = idx + 1;
        const photos = mine.filter((m) => m.habit_index === hIdx);
        if (photos.length > 0) {
          groupedByHabit.push({ habitIndex: hIdx, habitName: hName, photos });
        }
      });

      return {
        student: s,
        totalPhotos: mine.length,
        habitsCompleted: uniqueHabits.size,
        groupedByHabit,
      };
    });
  }, [students, dailyEntries, monitorDate]);

  const rows: RowView[] = useMemo(() => {
    return students.map((s) => {
    const agama = getAgamaMurid(s.id, s.nama_madrasah);

      const rawReport = reports.find((r) => r.student_id === s.id && r.week_start === targetWeek) ?? null;
      const report = rawReport
        ? { ...rawReport, narrative: sesuaikanSalamNarasi(rawReport.narrative, agama) }
        : null;
      return { student: s, report, ready: !!report, missingWa: !s.wa_ortu };
    });
  }, [students, reports, targetWeek]);

  function buildLiveScores(studentId: string, onlyDate?: string): { scores: Scores; total: number } {
    const filtered = dailyEntries.filter(
      (e) => e.student_id === studentId && (!onlyDate || e.entry_date <= onlyDate)
    );
    const uniqueDaily = new Set<string>();
    const raw: Scores = {};
    for (const e of filtered) {
      const key = `${e.habit_index}_${e.entry_date}`;
      if (uniqueDaily.has(key)) continue;
      uniqueDaily.add(key);
      raw[String(e.habit_index)] = (raw[String(e.habit_index)] ?? 0) + 1;
    }
    const scores: Scores = {};
    let total = 0;
    HABITS.forEach((_, idx) => {
      const val = Math.min(raw[String(idx + 1)] ?? 0, 7);
      scores[String(idx + 1)] = val;
      total += val;
    });
    return { scores, total };
  }

  function ensureRecommendation(student: StudentRow, report: StoredReport | null, onlyDate?: string): string {
    const agama = getAgamaMurid(student.id, student.nama_madrasah);
    const existing = recommendations[student.id];
    if (existing !== undefined && existing.trim() !== '') {
      return sesuaikanSalamNarasi(existing, agama);
    }
    let rawReco = '';
    if (report) {
      rawReco = buildRecommendation({
        studentName: student.nama_murid,
        scores: report.scores,
        total: report.total_score,
      });
    } else {
      const live = buildLiveScores(student.id, onlyDate);
      rawReco = buildRecommendation({
        studentName: student.nama_murid,
        scores: live.scores,
        total: live.total,
      });
    }
    return sesuaikanSalamNarasi(rawReco, agama);
  }

  function generateRecommendation(student: StudentRow, report: StoredReport | null, mode: 'harian' | 'mingguan' = 'mingguan') {
    const agama = getAgamaMurid(student.id, student.nama_madrasah);
    let rawText = '';
    if (mode === 'harian') {
      const liveWeekly = buildLiveScores(student.id, monitorDate);
      rawText = buildRecommendation({
        studentName: student.nama_murid,
        scores: liveWeekly.scores,
        total: liveWeekly.total,
      });
    } else if (report) {
      rawText = buildRecommendation({
        studentName: student.nama_murid,
        scores: report.scores,
        total: report.total_score,
      });
    } else {
      const liveWeekly = buildLiveScores(student.id);
      rawText = buildRecommendation({
        studentName: student.nama_murid,
        scores: liveWeekly.scores,
        total: liveWeekly.total,
      });
    }

    const text = sesuaikanSalamNarasi(rawText, agama);
    setRecommendations((prev) => ({ ...prev, [student.id]: text }));
    setError('');
    setMessage(
      `Rekomendasi AI (${mode === 'harian' ? `Harian ${monitorDate}` : 'Mingguan'}) untuk ${student.nama_murid} telah dibuat. Anda dapat menyunting teksnya.`
    );
  }
  function printReport(student: StudentRow, report: StoredReport | null) {
    if (!teacherProfile) {
      setError('Profil Wali Kelas belum diisi. Lengkapi Data Guru terlebih dahulu.');
      return;
    }
  const agama = getAgamaMurid(student.id, student.nama_madrasah);

    const adjustedReport = report
      ? { ...report, narrative: sesuaikanSalamNarasi(report.narrative, agama) }
      : null;

    const target: PrintableReportData = {
      profile: teacherProfile,
      qrCodes: teacherQrCodes,
      student,
      report: adjustedReport,
      dailyDate: monitorDate,
      recommendation: ensureRecommendation(student, adjustedReport),
    };
    setPrintTarget(target);
    setTimeout(() => window.print(), 350);
  }

  function reminderWaLink(s: StudentRow, habitsDone: number): string {
   const agama = getAgamaMurid(s.id, s.nama_madrasah);

    const salam = buatSalamPembuka(agama);
    const statusText =
      habitsDone === 0
        ? `belum mengirimkan foto kegiatan 7 Kebiasaan Anak Indonesia Hebat (7 KAIH) untuk tanggal ${monitorDate}`
        : `baru melaporkan ${habitsDone} dari 7 kebiasaan (7 KAIH) untuk tanggal ${monitorDate}`;
    const text = `${salam} Bapak/Ibu Orang Tua dari *${s.nama_murid}* (Kelas ${s.kelas || teacherProfile?.kelas || '-'}).\n\nMengingatkan dengan hormat, ananda ${statusText}. Mohon berkenan mendampingi ananda untuk memotret dan mengirim laporan kegiatannya hari ini. Terima kasih.`;
    const cleanWa = s.wa_ortu.replace(/[^0-9]/g, '');
    return ['https://wa.me', cleanWa + '?text=' + encodeURIComponent(text)].join('/');
  }

const agama = getAgamaMurid(row.student.id, row.student.nama_madrasah);
    const agama = getAgamaMurid(row.student.id);
    const salam = buatSalamPembuka(agama);
    const reco = ensureRecommendation(row.student, row.report);
    const recoText = reco ? `\n*Rekomendasi Pembinaan:*\n${reco}` : '';
    const narasi = sesuaikanSalamNarasi(row.report?.narrative ?? '', agama);
    const text = `${salam}\n\n*Laporan Mingguan 7 KAIH*\n${row.student.nama_murid} — Minggu ${weekRangeLabel(targetWeek)}\n\n${narasi}${recoText}`;
    const cleanWa = row.student.wa_ortu.replace(/[^0-9]/g, '');
    return ['https://wa.me', cleanWa + '?text=' + encodeURIComponent(text)].join('/');
  }

  function dailyReportWaLink(item: {
    student: StudentRow;
    habitsCompleted: number;
    totalPhotos: number;
    groupedByHabit: { habitIndex: number; habitName: string }[];
  }): string {
 const agama = getAgamaMurid(item.student.id, item.student.nama_madrasah);

    const salam = buatSalamPembuka(agama);
    const doneList =
      item.groupedByHabit.length > 0
        ? item.groupedByHabit.map((g) => `✅ ${g.habitIndex}. ${g.habitName}`).join('\n')
        : '_Belum ada kegiatan yang dilaporkan pada tanggal ini._';
    const liveWeekly = buildLiveScores(item.student.id, monitorDate);
    const recoText = ensureRecommendation(item.student, null);
    const waliName = teacherProfile?.nama_guru
      ? `\n\nHormat kami,\nWali Kelas ${item.student.kelas || teacherProfile.kelas || '-'}\n*${teacherProfile.nama_guru}*`
      : '';
    const text =
      `${salam}\n\n` +
      `*Laporan Harian & Akumulasi Mingguan 7 KAIH*\n` +
      `Nama Murid: *${item.student.nama_murid}*\n` +
      `Kelas: ${item.student.kelas || teacherProfile?.kelas || '-'}\n` +
      `Tanggal Pantauan: ${monitorDate}\n` +
      `Capaian Hari Ini: *${item.habitsCompleted}/7 Kebiasaan* (${item.totalPhotos} foto)\n` +
      `Akumulasi Minggu Ini: *${liveWeekly.total}/49 Poin*\n\n` +
      `*Kegiatan Terlaksana (${monitorDate}):*\n${doneList}\n\n` +
      `*Rekomendasi Pembinaan AI (s.d. ${monitorDate}):*\n${recoText}${waliName}`;
    const cleanWa = item.student.wa_ortu.replace(/[^0-9]/g, '');
    return ['https://wa.me', cleanWa + '?text=' + encodeURIComponent(text)].join('/');
  }

  async function archiveNow() {
    setArchiving(true);
    setError('');
    setMessage('');
    try {
      const weekToArchive = currentWeekStart();
      const { data: entries, error: eErr } = await supabase
        .from('habit_entries')
        .select('student_id, habit_index, entry_date')
        .gte('entry_date', weekToArchive)
        .lt('entry_date', addDays(weekToArchive, 7));
      if (eErr) throw eErr;

      const uniqueDaily = new Set<string>();
      const byStudent = new Map<string, Scores>();
      for (const e of entries ?? []) {
        const dayKey = `${e.student_id}_${e.habit_index}_${e.entry_date}`;
        if (uniqueDaily.has(dayKey)) continue;
        uniqueDaily.add(dayKey);
        const cur = byStudent.get(e.student_id) ?? {};
        cur[String(e.habit_index)] = (cur[String(e.habit_index)] ?? 0) + 1;
        byStudent.set(e.student_id, cur);
      }

      let saved = 0;
      for (const s of students) {
   const agama = getAgamaMurid(s.id, s.nama_madrasah);

        const scores = byStudent.get(s.id) ?? {};
        const capped: Scores = {};
        let total = 0;
        HABITS.forEach((_, i) => {
          const v = Math.min(scores[String(i + 1)] ?? 0, 7);
          capped[String(i + 1)] = v;
          total += v;
        });
        const rawNarrative = buildNarrative({
          studentName: s.nama_murid,
          className: s.kelas || teacherProfile?.kelas || '-',
          madrasah: s.nama_madrasah || teacherProfile?.nama_madrasah || '-',
          weekStart: weekToArchive,
          scores: capped,
          total,
        });
        const narrative = sesuaikanSalamNarasi(rawNarrative, agama);
        const { error: uErr } = await supabase.from('weekly_reports').upsert(
          { student_id: s.id, week_start: weekToArchive, scores: capped, total_score: total, narrative },
          { onConflict: 'student_id,week_start' }
        );
        if (uErr) throw uErr;
        saved++;
      }
      setMessage(`Arsip laporan mingguan dibuat untuk ${saved} murid. Foto minggu ini akan direset otomatis setelah Minggu pukul 20.00.`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat arsip.');
    } finally {
      setArchiving(false);
    }
  }
  if (loading) return <Spinner />;

  const alreadySentCount = dailySummary.filter((d) => d.habitsCompleted > 0).length;

  return (
    <div className="space-y-6">
      {message && <Alert kind="success" message={message} />}
      {error && <Alert kind="error" message={error} />}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <SectionTitle
            icon={<CalendarCheck className="w-5 h-5" />}
            title="Pantauan Kirim Foto Harian"
            subtitle={`Sudah lapor hari ini: ${alreadySentCount} dari ${students.length} murid`}
          />
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={monitorDate}
              onChange={(e) => setMonitorDate(e.target.value)}
              className="rounded-xl border border-emerald-200 px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <Button variant="secondary" onClick={load} className="!px-3 !py-1.5 !text-xs">
              Segarkan
            </Button>
          </div>
        </div>

        {dailySummary.length === 0 ? (
          <EmptyState icon={<Users className="w-7 h-7" />} title="Belum ada murid" subtitle="Tambahkan murid di menu Data Murid terlebih dahulu." />
        ) : (
          <div className="space-y-3">
            {dailySummary.map((item) => {
              const hasSent = item.habitsCompleted > 0;
              const isComplete = item.habitsCompleted === 7;
              return (
                <div
                  key={item.student.id}
                  className={`rounded-xl border p-4 ${
                    isComplete
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : hasSent
                        ? 'border-amber-200 bg-amber-50/40'
                        : 'border-rose-200 bg-rose-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900 flex items-center gap-2 text-sm sm:text-base">
                        {item.student.nama_murid}
                        {isComplete ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-100 rounded-full px-2 py-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Lengkap 7/7
                          </span>
                        ) : hasSent ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-100 rounded-full px-2 py-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {item.habitsCompleted}/7 Kebiasaan ({item.totalPhotos} foto)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-100 rounded-full px-2 py-0.5">
                            <AlertCircle className="w-3.5 h-3.5" /> Belum Kirim Foto
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Kelas {item.student.kelas || teacherProfile?.kelas || '-'} · {item.student.wa_ortu ? `WA: ${item.student.wa_ortu}` : 'Nomor WA belum diisi'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        onClick={() => generateRecommendation(item.student, rows.find((row) => row.student.id === item.student.id)?.report ?? null, 'harian')}
                        className="!text-xs !px-3 !py-2"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Rekomendasi AI
                      </Button>

                      <Button variant="secondary" onClick={() => printReport(item.student, rows.find((row) => row.student.id === item.student.id)?.report ?? null)} className="!text-xs !px-3 !py-2">
                        <Printer className="w-3.5 h-3.5" /> Cetak PDF
                      </Button>
                      {!isComplete && item.student.wa_ortu && (
                        <a
                          href={reminderWaLink(item.student, item.habitsCompleted)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0"
                        >
                          <Button
                            variant="secondary"
                            className="!bg-amber-500 hover:!bg-amber-600 !text-white !border-0 !text-xs !px-3 !py-2"
                          >
                            <Bell className="w-3.5 h-3.5" /> Ingatkan via WA
                          </Button>
                        </a>
                      )}
                      {item.student.wa_ortu && (
                        <a
                          href={dailyReportWaLink(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0"
                        >
                          <Button
                            variant="primary"
                            className="!bg-[#25D366] hover:!bg-[#1da851] !text-white !text-xs !px-3 !py-2"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> Kirim WA
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>

                  {item.groupedByHabit.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200/70 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {item.groupedByHabit.map((grp) => {
                        const isResetting = resettingKey === `${item.student.id}_${grp.habitIndex}`;
                        return (
                          <div
                            key={grp.habitIndex}
                            className="bg-white rounded-xl border border-slate-200 p-2.5 flex flex-col justify-between gap-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-800 truncate">
                                {grp.habitIndex}. {grp.habitName}
                              </span>
                              <button
                                type="button"
                                disabled={isResetting}
                                onClick={() => handleResetHabitPhotos(item.student, grp.habitIndex)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2 py-1 rounded-lg border border-rose-200 transition shrink-0"
                              >
                                <RotateCcw className={`w-3 h-3 ${isResetting ? 'animate-spin' : ''}`} />
                                {isResetting ? 'Mereset...' : 'Reset'}
                              </button>
                            </div>

                            <div className="flex gap-1.5 flex-wrap">
                              {grp.photos.map((p) => {
                                const imgUrl = photoUrls[p.photo_path];
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() =>
                                      imgUrl &&
                                      setPreviewPhoto({
                                        url: imgUrl,
                                        title: `${item.student.nama_murid} — ${grp.habitIndex}. ${grp.habitName}`,
                                      })
                                    }
                                    className="relative w-16 h-16 rounded-lg overflow-hidden border border-emerald-100 group bg-slate-100"
                                  >
                                    {imgUrl ? (
                                      <>
                                        <img src={imgUrl} alt={grp.habitName} className="w-full h-full object-cover" />
                                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center">
                                          <Eye className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition" />
                                        </span>
                                      </>
                                    ) : (
                                      <span className="text-[10px] text-slate-400">Memuat...</span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {recommendations[item.student.id] !== undefined && (
                    <div className="mt-3 pt-3 border-t border-slate-200/70">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-sky-600" /> Rekomendasi AI (dapat disunting)
                      </p>
                            <textarea
                        rows={4}
                        value={recommendations[item.student.id] ?? ''}
                        onChange={(e) =>
                          setRecommendations((prev) => ({ ...prev, [item.student.id]: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {!isReady && (
        <Alert kind="info" message={`Laporan mingguan disiapkan otomatis setiap Minggu pukul 20.00. Saat ini tampil arsip minggu ${weekRangeLabel(targetWeek)}.`} />
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <SectionTitle
            icon={<BarChart3 className="w-5 h-5" />}
            title={`Laporan Mingguan ${weekRangeLabel(targetWeek)}`}
            subtitle="Kirim evaluasi ke orang tua lewat WhatsApp dengan satu klik."
          />
          <Button variant="secondary" onClick={archiveNow} disabled={archiving} className="!text-xs">
            {archiving ? 'Menyusun Laporan...' : 'Buat Arsip Minggu Ini Sekarang'}
          </Button>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={<Users className="w-7 h-7" />} title="Belum ada murid" subtitle="Tambahkan murid di menu Data Murid terlebih dahulu." />
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <div key={row.student.id} className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900 flex items-center gap-2">
                      {row.student.nama_murid}
                      {row.ready ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-100 rounded-full px-2 py-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Laporan siap
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 bg-slate-100 rounded-full px-2 py-0.5">
                          <Lock className="w-3.5 h-3.5" /> Belum tersedia
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Kelas {row.student.kelas || teacherProfile?.kelas || '-'} · Total {row.report?.total_score ?? 0}/49
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {row.report && (
                      <>
                        <Button variant="secondary" onClick={() => generateRecommendation(row.student, row.report)} className="!text-xs">
                          <Sparkles className="w-4 h-4" /> Rekomendasi AI
                        </Button>
                        <Button variant="secondary" onClick={() => printReport(row.student, row.report)} className="!text-xs">
                          <Printer className="w-4 h-4" /> Cetak PDF
                        </Button>
                      </>
                    )}
                    {row.report && !row.missingWa && (
                      <a href={waLink(row)} target="_blank" rel="noopener noreferrer" className="shrink-0">
                        <Button variant="primary" className="!bg-[#25D366] hover:!bg-[#1da851] !text-white">
                          <MessageCircle className="w-4 h-4" /> Kirim ke WA Orang Tua
                        </Button>
                      </a>
                    )}
                  </div>
                </div>
                {row.report && (
                  <div className="mt-3">
                    <div className="grid grid-cols-7 gap-1.5 mb-3">
                      {HABITS.map((h, i) => {
                        const v = row.report?.scores[String(i + 1)] ?? 0;
                        return (
                          <div key={h} className="text-center">
                            <div className="h-14 rounded-lg bg-white border border-emerald-100 flex flex-col items-center justify-center">
                              <span className={`text-sm font-bold ${v >= 5 ? 'text-emerald-600' : v >= 3 ? 'text-amber-500' : 'text-slate-400'}`}>{v}</span>
                              <span className="text-[10px] text-slate-400">/7</span>
                            </div>
                            <p className="text-[9px] leading-tight text-slate-500 mt-1 line-clamp-2">{h}</p>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-xs text-slate-600 bg-white rounded-lg p-3 border border-emerald-100 whitespace-pre-line">
                      {row.report.narrative}
                    </p>
                    <div className="mt-3">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-sky-600" /> Rekomendasi AI (dapat disunting)
                      </p>
                      <textarea
                        rows={5}
                        value={recommendations[row.student.id] ?? ''}
                        onChange={(e) =>
                          setRecommendations((prev) => ({ ...prev, [row.student.id]: e.target.value }))
                        }
                        placeholder="Klik tombol Rekomendasi AI untuk membuat saran pembinaan, lalu sunting di sini bila perlu."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {printTarget && <PrintableReport data={printTarget} />}

      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-800 truncate">{previewPhoto.title}</p>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={previewPhoto.url} alt={previewPhoto.title} className="w-full max-h-[75vh] object-contain bg-black" />
          </div>
        </div>
      )}
    </div>
  );
}
