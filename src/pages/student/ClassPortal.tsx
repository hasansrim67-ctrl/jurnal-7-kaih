import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Card, Spinner, Alert, EmptyState, Button } from '@/components/ui';
import { Users, ArrowRight, ShieldCheck, Lock, X } from 'lucide-react';

interface RosterItem {
  id: string;
  nama_murid: string;
  kelas: string;
  nama_madrasah: string;
  wa_ortu?: string;
}

export default function ClassPortal() {
  const { classCode = '' } = useParams();
  const navigate = useNavigate();
  const [roster, setRoster] = useState<RosterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<RosterItem | null>(null);
  const [firstName, setFirstName] = useState('');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.rpc('get_class_roster', { p_class_code: classCode });
      if (error) setError(error.message);
      else setRoster(data ?? []);
      setLoading(false);
    })();
  }, [classCode]);

  async function handleVerifyPin(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudent) return;
    setPinError('');

    const inputFirst = firstName.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
    const dbFirst = selectedStudent.nama_murid.trim().split(/\s+/)[0]?.toLowerCase() ?? '';

    if (!inputFirst) {
      setPinError('Masukkan nama depan murid terlebih dahulu.');
      return;
    }
    if (inputFirst !== dbFirst) {
      setPinError('Nama depan murid tidak sesuai. Periksa kembali ejaan nama depan anak.');
      return;
    }
    if (pin.trim().length !== 4) {
      setPinError('Masukkan tepat 4 digit terakhir nomor WA Orang Tua.');
      return;
    }

    setVerifying(true);
    try {
      // Ambil 4 digit terakhir nomor WA dari data murid yang dipilih
      let rawWa = selectedStudent.wa_ortu ?? '';
      if (!rawWa) {
        const { data: stData } = await supabase
          .from('students')
          .select('wa_ortu')
          .eq('id', selectedStudent.id)
          .maybeSingle();
        rawWa = stData?.wa_ortu ?? '';
      }

      const cleanWa = rawWa.replace(/\D/g, '');
      const cleanPin = pin.replace(/\D/g, '');

      if (cleanWa.length >= 4 && cleanWa.slice(-4) !== cleanPin) {
        setPinError('4 digit terakhir nomor WA tidak cocok. Pastikan sesuai nomor WA yang didaftarkan ke guru.');
        setVerifying(false);
        return;
      }

      sessionStorage.setItem(`verified_student_${selectedStudent.id}`, 'true');
      navigate(`/lapor/${selectedStudent.id}`);
    } catch {
      setPinError('Gagal memeriksa data. Silakan coba lagi.');
    } finally {
      setVerifying(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-emerald-50/50 flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-emerald-50">
      <header className="max-w-lg mx-auto px-4 pt-5 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 pt-1">
          <div className="w-11 h-11 rounded-2xl bg-white border border-emerald-200 p-1 shadow-md shrink-0">
            <img
              src="/LAMBANG_TIKEP.png"
              alt="Lambang Kota Tidore Kepulauan"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <div className="leading-tight min-w-0">
            <p className="font-bold text-slate-900 text-base">7 KAIH</p>
            <p className="text-[11px] text-slate-500">Jurnal Pemantauan</p>
          </div>
        </div>

        <div className="flex flex-col items-center text-center shrink-0 w-[132px]">
          <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-white shadow-md ring-1 ring-emerald-200 bg-red-50">
            <img
              src="/JAMIL_HADI,_S.Pd..png"
              alt="Jamil Hadi, S.Pd."
              className="w-full h-full object-cover object-top"
            />
          </div>
          <p className="mt-1.5 text-[10px] leading-tight text-slate-500">
            Kepala Dinas Pendidikan Kota Tidore Kepulauan
          </p>
          <p className="mt-0.5 text-xs font-bold leading-tight text-slate-900">Jamil Hadi, S.Pd.</p>
          <p className="mt-1 text-[9px] leading-tight text-slate-400">Hak Cipta Dilindungi 2026</p>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 pt-6 pb-10">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-extrabold text-slate-900">Jurnal 7 KAIH</h1>
          <p className="text-sm text-slate-500 mt-1">
            {roster[0]?.nama_madrasah || 'Kelas'} · Pilih nama kamu untuk mulai mencatat kebiasaan hari ini.
          </p>
        </div>

        {error && <Alert kind="error" message={error} />}

        {!error && roster.length === 0 && (
          <Card>
            <EmptyState
              icon={<Users className="w-7 h-7" />}
              title="Daftar murid belum tersedia"
              subtitle="Link tidak valid atau guru belum menginput murid. Minta guru untuk membagikan Link Khusus Kelas yang benar."
            />
          </Card>
        )}

        <div className="space-y-2.5">
          {roster.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                setSelectedStudent(s);
                setFirstName('');
                setPin('');
                setPinError('');
              }}
              className="w-full flex items-center justify-between gap-3 bg-white rounded-2xl border border-emerald-100 px-5 py-4 shadow-sm hover:border-emerald-300 hover:shadow-md transition group text-left"
            >
              <div>
                <p className="font-bold text-slate-900">{s.nama_murid}</p>
                <p className="text-xs text-slate-500">Kelas {s.kelas || '-'}</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition">
                <ArrowRight className="w-4.5 h-4.5" />
              </span>
            </button>
          ))}
        </div>

        <div className="mt-8 flex items-start gap-2 text-xs text-slate-400 justify-center">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <p>Privasi terjaga: setiap jurnal dilindungi kombinasi Nama Depan & 4 digit terakhir nomor WA Orang Tua.</p>
        </div>
      </div>

      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <h3 className="text-lg font-bold text-slate-900">Verifikasi Jurnal Anak</h3>
            <p className="text-xs text-slate-500 mt-1">
              Masukkan <strong>Nama Depan</strong> murid dan <strong>4 digit terakhir</strong> nomor WhatsApp Orang Tua yang terdaftar.
            </p>

            <form onSubmit={handleVerifyPin} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Depan Murid</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ketik nama depan anak"
                  autoFocus
                  className="w-full rounded-2xl border border-emerald-200 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">4 Digit Terakhir Nomor WA</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Contoh: 8899"
                  className="w-full text-center tracking-[0.4em] text-xl font-bold rounded-2xl border border-emerald-200 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              {pinError && <Alert kind="error" message={pinError} />}
              <Button type="submit" disabled={verifying} className="w-full">
                {verifying ? 'Memeriksa...' : 'Buka Jurnal Anak'}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
