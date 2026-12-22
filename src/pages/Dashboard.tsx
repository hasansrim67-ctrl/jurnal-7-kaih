import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth, useSignOut } from '@/hooks/useAuth';
import { Spinner } from '@/components/ui';
import DataGuru from '@/pages/teacher/DataGuru';
import DataMurid from '@/pages/teacher/DataMurid';
import LaporanMingguan from '@/pages/teacher/LaporanMingguan';
import AbsenKartuQR from '@/pages/teacher/AbsenKartuQR';
import { Users, UserSquare2, BarChart3, QrCode, LogOut } from 'lucide-react';

type Tab = 'guru' | 'murid' | 'laporan' | 'absen';

export default function Dashboard() {
  const { session, loading } = useAuth();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('guru');

  if (loading) {
    return (
      <div className="min-h-screen bg-emerald-50/50 flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!session) return <Navigate to="/" replace />;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'guru', label: 'Data Guru', icon: <UserSquare2 className="w-4 h-4" /> },
    { id: 'murid', label: 'Data Murid', icon: <Users className="w-4 h-4" /> },
    { id: 'laporan', label: 'Laporan Mingguan & Harian', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'absen', label: 'Kartu & Absen QR', icon: <QrCode className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-emerald-50/50">
      <header className="bg-white border-b border-emerald-100 sticky top-0 z-30 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-start justify-between gap-3 sm:gap-6">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pt-1">
            <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-white border border-emerald-200 p-1 shadow-md shrink-0">
              <img
                src="/LAMBANG_TIKEP.png"
                alt="Lambang Kota Tidore Kepulauan"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div className="leading-tight min-w-0">
              <p className="font-bold text-slate-900 text-sm sm:text-lg">Portal Guru 7 KAIH</p>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">{session.user.email}</p>
              <p className="text-[10px] font-mono text-emerald-700">ID: {session.user.id.slice(0, 8)}</p>
            </div>
          </div>

          <div className="flex flex-col items-center text-center shrink-0 w-[132px] sm:w-[190px]">
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-white shadow-md ring-1 ring-emerald-200 bg-red-50">
              <img
                src="/JAMIL_HADI,_S.Pd..png"
                alt="Jamil Hadi, S.Pd."
                className="w-full h-full object-cover object-top"
              />
            </div>
            <p className="mt-1 text-[9px] sm:text-[11px] leading-tight text-slate-500">
              Kepala Dinas Pendidikan Kota Tidore Kepulauan
            </p>
            <p className="mt-0.5 text-[11px] sm:text-xs font-bold leading-tight text-slate-900">Jamil Hadi, S.Pd.</p>
            <p className="mt-0.5 text-[8px] sm:text-[10px] leading-tight text-slate-400">Hak Cipta Dilindungi 2026</p>
            <button
              onClick={async () => {
                await signOut();
                navigate('/');
              }}
              className="mt-2 inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar
            </button>
          </div>
        </div>

        <nav className="max-w-6xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto -mb-px border-t border-emerald-50">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-emerald-600'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-20">
        {tab === 'guru' && <DataGuru />}
        {tab === 'murid' && <DataMurid />}
        {tab === 'laporan' && <LaporanMingguan />}
        {tab === 'absen' && <AbsenKartuQR />}
      </main>
    </div>
  );
}
