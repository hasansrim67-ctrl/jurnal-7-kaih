import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { Button, Input, Alert } from '@/components/ui';
import { Sprout, LogIn, UserPlus, GraduationCap, ShieldCheck, Camera, BarChart3 } from 'lucide-react';

type Mode = 'login' | 'register';

export default function Landing() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setMessage('Pendaftaran berhasil! Silakan masuk dengan akun Anda.');
        setMode('login');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate('/guru');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-emerald-50">
      <header className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6 flex items-start justify-between gap-3 sm:gap-6">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pt-1">
          <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-white border border-emerald-200 p-1 shadow-md shrink-0">
            <img
              src="/LAMBANG_TIKEP.png"
              alt="Lambang Kota Tidore Kepulauan"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <div className="leading-tight min-w-0">
            <p className="font-bold text-slate-900 text-base sm:text-lg">7 KAIH</p>
            <p className="text-[11px] sm:text-xs text-slate-500">Jurnal Pemantauan</p>
          </div>
        </div>
        <div className="flex flex-col items-center text-center shrink-0 w-[132px] sm:w-[190px]">
          <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-white shadow-md ring-1 ring-emerald-200 bg-red-50">
            <img
              src="/JAMIL_HADI,_S.Pd..png"
              alt="Jamil Hadi, S.Pd."
              className="w-full h-full object-cover object-top"
            />
          </div>
          <p className="mt-1.5 text-[10px] sm:text-xs leading-tight text-slate-500">
            Kepala Dinas Pendidikan Kota Tidore Kepulauan
          </p>
          <p className="mt-0.5 text-xs sm:text-sm font-bold leading-tight text-slate-900">Jamil Hadi, S.Pd.</p>
          <p className="mt-1 text-[9px] sm:text-[10px] leading-tight text-slate-400">Hak Cipta Dilindungi 2026</p>
          {session && (
            <Button variant="secondary" onClick={() => navigate('/guru')} className="mt-2 !px-2.5 !py-1.5 !text-[10px] sm:!text-xs">
              Ke Dashboard
            </Button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <section className="grid lg:grid-cols-2 gap-10 items-center pt-10 sm:pt-16">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold px-3 py-1.5 mb-4">
              <GraduationCap className="w-4 h-4" /> Gerakan Tujuh Kebiasaan Anak Indonesia Hebat
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 leading-tight">
              Jurnal Pemantauan{' '}
              <span className="text-emerald-600">Tujuh Kebiasaan</span> Anak Indonesia Hebat
            </h1>
            <p className="mt-4 text-slate-600 leading-relaxed">
              Platform pencatatan kebiasaan harian murid untuk guru TK-PAUD, SD, dan SMP. Orang tua memotret
              kegiatan anak langsung lewat kamera, guru memantau rekap mingguan, dan laporan
              evaluasi terkirim ke WhatsApp dengan satu klik.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                { icon: <ShieldCheck className="w-5 h-5" />, text: 'Data setiap guru terisolasi dan aman' },
                { icon: <Camera className="w-5 h-5" />, text: 'Foto langsung dari kamera, tanpa galeri' },
                { icon: <BarChart3 className="w-5 h-5" />, text: 'Rekap mingguan otomatis & laporan bermotivasi' },
              ].map((f, i) => (
                <li key={i} className="flex items-center gap-3 text-sm text-slate-700">
                  <span className="w-9 h-9 rounded-xl bg-white border border-emerald-100 text-emerald-600 flex items-center justify-center shadow-sm">
                    {f.icon}
                  </span>
                  {f.text}
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-3xl shadow-xl border border-emerald-100 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <LogIn className="w-5 h-5 text-emerald-600" /> Portal Guru
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Masuk untuk mengelola data kelas dan memantau kebiasaan murid.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2 p-1 bg-emerald-50 rounded-xl">
              {(['login', 'register'] as Mode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setMode(m);
                    setError('');
                    setMessage('');
                  }}
                  className={`rounded-lg py-2 text-sm font-semibold transition ${
                    mode === m ? 'bg-emerald-600 text-white shadow' : 'text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  {m === 'login' ? 'Masuk' : 'Daftar'}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <Input label="Email" type="email" value={email} onChange={setEmail} placeholder="guru@madrasah.sch.id" />
              <Input
                label="Kata Sandi"
                type="password"
                value={password}
                onChange={setPassword}
                placeholder="Minimal 6 karakter"
              />
              {error && <Alert kind="error" message={error} />}
              {message && <Alert kind="success" message={message} />}
              <Button type="submit" disabled={busy} className="w-full">
                <UserPlus className="w-4 h-4" />
                {busy ? 'Memproses...' : mode === 'login' ? 'Masuk Portal Guru' : 'Daftar Akun Guru'}
              </Button>
            </form>

            <p className="mt-4 text-xs text-slate-400 text-center">
              Murid / orang tua? Buka Link Khusus Kelas yang dibagikan guru — tidak perlu akun.
            </p>
          </div>
        </section>

        <section className="mt-16 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            'Bangun Pagi',
            'Beribadah',
            'Berolahraga',
            'Gemar Belajar',
            'Makan Sehat dan Bergizi',
            'Bermasyarakat',
            'Tidur Cepat',
          ].map((h, i) => (
            <div
              key={h}
              className="flex items-center gap-3 bg-white rounded-2xl border border-emerald-100 px-4 py-3.5 shadow-sm"
            >
              <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white text-sm font-bold flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              <span className="text-sm font-semibold text-slate-800">{h}</span>
            </div>
          ))}
          <div className="flex items-center gap-3 bg-emerald-600 rounded-2xl px-4 py-3.5 shadow-sm">
            <Sprout className="w-6 h-6 text-white shrink-0" />
            <span className="text-sm font-bold text-white">Anak Indonesia Hebat</span>
          </div>
        </section>

        <p className="mt-12 text-center text-sm text-slate-400">
          Guru? <Link to="/guru" className="text-emerald-600 font-semibold hover:underline">Masuk ke dashboard</Link>
        </p>
      </main>
    </div>
  );
}
