import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Card, Button, Alert, Spinner, EmptyState } from '@/components/ui';
import { HABITS, currentWeekStart, todayJakarta, weekDays, MAX_PHOTOS_PER_HABIT } from '@/lib/weeks';
import { Camera, X, RefreshCw, ChevronLeft, Sprout, ImageOff, Trash2, Loader2 } from 'lucide-react';

interface Entry {
  id: string;
  habit_index: number;
  photo_path: string;
  entry_date: string;
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export default function StudentReport() {
  const { studentId = '' } = useParams();
  const navigate = useNavigate();
  const [student, setStudent] = useState<{ id: string; nama_murid: string; kelas: string; nama_madrasah: string } | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayJakarta());
  const [activeHabit, setActiveHabit] = useState<number | null>(null);
  const [cameraMode, setCameraMode] = useState<'live' | 'fallback' | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [uploading, setUploading] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const weekStart = currentWeekStart();
  const days = weekDays(weekStart);

  const loadRoster = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_class_roster_by_student', { p_student_id: studentId });
    if (error || !data || data.length === 0) {
      setError('Murid tidak ditemukan. Pastikan membuka halaman ini dari Link Khusus Kelas.');
      setLoading(false);
      return;
    }
    setStudent(data[0]);
  }, [studentId]);

  const loadEntries = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_student_week', {
      p_student_id: studentId,
      p_week_start: weekStart,
    });
    if (error) {
      setError(error.message);
    } else {
      setEntries(data ?? []);
    }
    setLoading(false);
  }, [studentId, weekStart]);

  useEffect(() => {
    if (!studentId) {
      setError('Halaman tidak valid.');
      setLoading(false);
      return;
    }
    loadRoster();
    loadEntries();
  }, [studentId, loadRoster, loadEntries]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      for (const e of entries) {
        if (urls[e.photo_path]) {
          next[e.photo_path] = urls[e.photo_path];
          continue;
        }
        const { data } = await supabase.storage.from('student-photos').createSignedUrl(e.photo_path, 3600);
        if (data?.signedUrl) next[e.photo_path] = data.signedUrl;
      }
      if (!cancelled) setUrls(next);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function countFor(habit: number, date: string): number {
    return entries.filter((e) => e.habit_index === habit && e.entry_date === date).length;
  }

  async function openCameraStream(mode: 'environment' | 'user') {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false,
    });
    streamRef.current = stream;
    setCameraMode('live');
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => undefined);
    }
  }

  async function startCamera(habit: number) {
    setError('');
    setNotice('');
    setActiveHabit(habit);
    setCameraBusy(true);
    try {
      await openCameraStream(facingMode);
    } catch {
      streamRef.current = null;
      setCameraMode('fallback');
      requestAnimationFrame(() => fileInputRef.current?.click());
    } finally {
      setCameraBusy(false);
    }
  }

  async function switchCamera() {
    if (cameraBusy) return;
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setCameraBusy(true);
    try {
      await openCameraStream(nextMode);
      setFacingMode(nextMode);
    } catch {
      setError('Gagal mengganti kamera. Pastikan HP memiliki kamera depan & belakang.');
    } finally {
      setCameraBusy(false);
    }
  }

  useEffect(() => {
    if (cameraMode !== 'live' || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    videoRef.current.play().catch(() => undefined);
  }, [cameraMode]);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraMode(null);
    setActiveHabit(null);
  }

  async function uploadBlob(blob: Blob, habit: number) {
    if (!student) return;
    setUploading(true);
    setError('');
    try {
      const path = `${student.id}/${selectedDate}/habit${habit}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error: upErr } = await supabase.storage.from('student-photos').upload(path, blob, {
        contentType: 'image/jpeg',
        upsert: false,
      });
      if (upErr) throw upErr;
      const { data: logged, error: logErr } = await supabase.rpc('log_student_entry', {
        p_student_id: student.id,
        p_habit_index: habit,
        p_photo_path: path,
        p_entry_date: selectedDate,
      });
      if (logErr) {
        await supabase.storage.from('student-photos').remove([path]);
        throw logErr;
      }
      setEntries((prev) => [
        ...prev,
        { id: logged as string, habit_index: habit, photo_path: path, entry_date: selectedDate },
      ]);
      setNotice('Foto kegiatan tersimpan. Terima kasih, terus semangat!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan foto.');
    } finally {
      setUploading(false);
    }
  }

  async function handleCapture() {
    if (!activeHabit || !videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const size = Math.min(video.videoWidth || 640, video.videoHeight || 640);
    canvas.width = Math.min(1080, size);
    canvas.height = Math.min(1080, size);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sx = ((video.videoWidth || 0) - canvas.width) / 2;
    const sy = ((video.videoHeight || 0) - canvas.height) / 2;
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.82));
    if (!blob) {
      setError('Gagal memproses foto. Coba lagi.');
      return;
    }
    stopCamera();
    await uploadBlob(blob, activeHabit);
  }

  async function handleFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeHabit) return;
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) {
      setError('Format foto tidak didukung.');
      return;
    }
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1080 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.82));
    bitmap.close();
    if (!blob) return;
    await uploadBlob(blob, activeHabit);
  }

  async function handleDelete(entry: Entry) {
    setError('');
    const { error } = await supabase.rpc('remove_student_entry', {
      p_entry_id: entry.id,
      p_student_id: studentId,
    });
    if (error) {
      setError(error.message);
      return;
    }
    setEntries((prev) => prev.filter((e) => e.id !== entry.id));
  }
  if (loading) {
    return (
      <div className="min-h-screen bg-emerald-50/50 flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (error && !student) {
    return (
      <div className="min-h-screen bg-emerald-50/50 flex items-center justify-center px-4">
        <Card className="max-w-md w-full">
          <EmptyState icon={<ImageOff className="w-7 h-7" />} title="Halaman tidak ditemukan" subtitle={error} />
          <div className="text-center">
            <Link to="/">
              <Button variant="secondary">Kembali ke Halaman Utama</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-emerald-50 pb-16">
      <header className="bg-white border-b border-emerald-100 sticky top-0 z-20 shadow-sm">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 rounded-xl text-slate-500 hover:bg-emerald-50 transition"
            title="Kembali"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
           <div className="w-10 h-10 rounded-xl bg-white border border-emerald-200 p-1 shadow shrink-0">
            <img
              src="/LAMBANG_TIKEP.png"
              alt="Lambang Kota Tidore Kepulauan"
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
         <div className="leading-tight min-w-0">
            <p className="font-bold text-slate-900 truncate">{student?.nama_murid}</p>
            <p className="text-xs text-slate-500">Kelas {student?.kelas || '-'} · {student?.nama_madrasah || ''}</p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-6 space-y-5">
        {error && <Alert kind="error" message={error} />}
        {notice && <Alert kind="success" message={notice} />}

        <Card>
          <p className="text-sm font-semibold text-slate-700 mb-3">Pilih hari dalam minggu ini</p>
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => (
              <button
                key={d.date}
                onClick={() => {
                  if (!d.isFuture) setSelectedDate(d.date);
                }}
                disabled={d.isFuture}
                className={`rounded-xl py-2 text-xs font-semibold transition ${
                  d.isFuture
                    ? 'bg-slate-50 text-slate-300 cursor-not-allowed'
                    : selectedDate === d.date
                      ? 'bg-emerald-600 text-white shadow'
                      : d.isToday
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-white border border-emerald-100 text-slate-600 hover:bg-emerald-50'
                }`}
              >
                <span className="block">{d.label.slice(0, 3)}</span>
                <span className="block text-[10px] opacity-75">{d.date.slice(8)}/{d.date.slice(5, 7)}</span>
              </button>
            ))}
          </div>
        </Card>

        <div className="space-y-3">
          {HABITS.map((habit, i) => {
            const habitIndex = i + 1;
            const count = countFor(habitIndex, selectedDate);
            const done = count >= MAX_PHOTOS_PER_HABIT;
            const dayLabel = DAY_NAMES[new Date(selectedDate + 'T00:00:00').getDay()];
            const habitEntries = entries.filter((e) => e.habit_index === habitIndex && e.entry_date === selectedDate);
            return (
              <Card key={habit} className="!p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold text-sm ${done ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-700'}`}>
                      {done ? '✓' : habitIndex}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm sm:text-base truncate">{habit}</p>
                      <p className="text-xs text-slate-500">{count}/{MAX_PHOTOS_PER_HABIT} foto · {dayLabel}</p>
                    </div>
                  </div>
                  <Button
                    variant={done ? 'success' : 'primary'}
                    disabled={done || uploading}
                    onClick={() => startCamera(habitIndex)}
                    className="shrink-0 !px-3 !py-2 !text-xs"
                  >
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                    {done ? 'Selesai' : 'Foto Kegiatan'}
                  </Button>
                </div>
                {habitEntries.length > 0 && (
                  <div className="mt-3 flex gap-2 flex-wrap">
                    {habitEntries.map((e) => (
                      <div key={e.id} className="relative w-20 h-20 rounded-xl overflow-hidden border border-emerald-100 group">
                        {urls[e.photo_path] ? (
                          <img src={urls[e.photo_path]} alt={`Foto ${habit}`} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-emerald-50 flex items-center justify-center">
                            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                          </div>
                        )}
                        <button
                          onClick={() => handleDelete(e)}
                          className="absolute top-1 right-1 w-6 h-6 rounded-lg bg-black/55 text-white flex items-center justify-center hover:bg-red-600 transition"
                          title="Hapus foto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        <p className="text-xs text-slate-400 text-center leading-relaxed px-4">
          Foto hanya dari kamera langsung saat kegiatan berlangsung — bukan dari galeri. Maksimal {MAX_PHOTOS_PER_HABIT} foto per kebiasaan per hari.
          Semua foto dihapus otomatis setiap Minggu pukul 20.00; catatan laporan mingguan tetap tersimpan.
        </p>
      </main>

      {activeHabit !== null && cameraMode === 'live' && (
        <div className="fixed inset-0 z-40 bg-black/90 flex flex-col items-center justify-center px-4">
          <div className="relative w-full max-w-md">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full rounded-2xl ${facingMode === 'user' ? '-scale-x-100' : ''}`}
            />
            <button
              type="button"
              onClick={switchCamera}
              disabled={cameraBusy}
              className="absolute top-3 right-3 px-3 py-2 rounded-xl bg-black/60 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-black/80 transition backdrop-blur-sm border border-white/20"
            >
              <RefreshCw className={`w-4 h-4 ${cameraBusy ? 'animate-spin' : ''}`} />
              {facingMode === 'environment' ? 'Kamera Depan' : 'Kamera Belakang'}
            </button>
          </div>
          <div className="mt-5 flex gap-3">
            <Button variant="secondary" onClick={stopCamera} className="!bg-white/10 !text-white !border-white/30">
              <X className="w-4 h-4" /> Batal
            </Button>
            <Button onClick={handleCapture} disabled={uploading || cameraBusy}>
              <Camera className="w-4 h-4" /> Ambil Foto
            </Button>
          </div>
        </div>
      )}
      {activeHabit !== null && cameraMode === 'fallback' && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center px-4">
          <div className="bg-white rounded-2xl p-5 max-w-xs w-full text-center">
            <Camera className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
            <p className="text-sm text-slate-700 mb-4">Membuka kamera… Jika izin kamera muncul, pilih "Izinkan".</p>
            <Button variant="secondary" onClick={stopCamera} className="w-full">
              <RefreshCw className="w-4 h-4" /> Tutup
            </Button>
          </div>
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChosen}
      />
    </div>
  );
}
