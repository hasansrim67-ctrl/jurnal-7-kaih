import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import QRCode from 'qrcode';
import { supabase } from '@/lib/supabase';
import { Card, SectionTitle, Alert, Spinner, EmptyState, Button } from '@/components/ui';
import { QrCode, Printer, Camera, CameraOff, CheckCircle2, Sun, Moon, MessageCircle, Users } from 'lucide-react';
import { formatDateID, todayJakarta } from '@/lib/weeks';
import type { TeacherProfile } from '@/lib/teacherProfile';

interface StudentCardRow {
  id: string;
  nama_murid: string;
  kelas: string;
  nama_madrasah: string;
  wa_ortu: string;
}

type AbsenMode = 'masuk' | 'pulang';

async function toDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string) || url);
    reader.onerror = () => resolve(url);
    reader.readAsDataURL(blob);
  });
}

function jamSekarangWita(): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

export default function AbsenKartuQR() {
  const [subTab, setSubTab] = useState<'scan' | 'kartu'>('scan');
  const [students, setStudents] = useState<StudentCardRow[]>([]);
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [logos, setLogos] = useState({ tikep: '/LAMBANG_TIKEP.png', tutwuri: '/Tutwuri.png' });
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState<AbsenMode>('masuk');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [lastScan, setLastScan] = useState<{
    student: StudentCardRow;
    mode: AbsenMode;
    jam: string;
    waUrl: string;
  } | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const cooldownRef = useRef<string>('');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [sRes, tRes, tikep, tutwuri] = await Promise.all([
        supabase.from('students').select('id, nama_murid, kelas, nama_madrasah, wa_ortu').order('nama_murid'),
        supabase
          .from('teachers')
          .select('id, nama_madrasah, alamat_sekolah, kelas, nama_guru, nip, nama_kepala_sekolah, nip_kepala_sekolah, class_code')
          .maybeSingle(),
        toDataUrl('/LAMBANG_TIKEP.png').catch(() => '/LAMBANG_TIKEP.png'),
        toDataUrl('/Tutwuri.png').catch(() => '/Tutwuri.png'),
      ]);

      if (!active) return;
      const list = (sRes.data ?? []) as StudentCardRow[];
      setStudents(list);
      setProfile((tRes.data as TeacherProfile | null) ?? null);
      setLogos({ tikep, tutwuri });

      const generated: Record<string, string> = {};
      for (const s of list) {
        generated[s.id] = await QRCode.toDataURL(s.id, { width: 160, margin: 1 });
      }
      if (active) {
        setQrMap(generated);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, []);

  function buildWaUrl(student: StudentCardRow, currentMode: AbsenMode, jam: string): string {
    const kelasLabel = student.kelas || profile?.kelas || '-';
    const pesan =
      currentMode === 'masuk'
        ? `Assalamu'alaikum Wr. Wb. Yth. Orang Tua/Wali dari ${student.nama_murid} (Kelas ${kelasLabel}), menginformasikan bahwa Putra/Putri Bapak/Ibu saat ini sudah berada di Sekolah pada pukul ${jam}. Terima kasih.`
        : `Assalamu'alaikum Wr. Wb. Yth. Orang Tua/Wali dari ${student.nama_murid} (Kelas ${kelasLabel}), menginformasikan bahwa Putra/Putri Bapak/Ibu sudah pulang dari sekolah pada pukul ${jam}. Terima kasih.`;
const cleanWa = student.wa_ortu.replace(/[^0-9]/g, '');
    return ['https://wa.me', cleanWa + '?text=' + encodeURIComponent(pesan)].join('/');

  }

  async function startScanner() {
    setScanError('');
    try {
      const html5Qr = new Html5Qrcode('qr-reader-box', {
        verbose: false,
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true,
        },
      });
      scannerRef.current = html5Qr;
      setScanning(true);

      await html5Qr.start(
        { facingMode: 'environment' },
        {
          fps: 15,
          qrbox: { width: 220, height: 220 },
          videoConstraints: {
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 },
            focusMode: 'continuous',
          } as MediaTrackConstraints,
        },
        (decodedText) => {
          const cleanCode = decodedText.trim();
          const key = `${cleanCode}_${mode}`;
          if (cooldownRef.current === key) return;

          const matched = students.find((s) => s.id === cleanCode);
          if (!matched) {
            setScanError(`QR terbaca (${cleanCode.slice(0, 8)}...), tetapi tidak cocok dengan murid di kelas ini.`);
            return;
          }

          cooldownRef.current = key;
          setTimeout(() => {
            cooldownRef.current = '';
          }, 4000);

          const jam = jamSekarangWita();
          const waUrl = matched.wa_ortu ? buildWaUrl(matched, mode, jam) : '';
          setScanError('');
          setLastScan({ student: matched, mode, jam, waUrl });

          html5Qr.stop().catch(() => {});
          scannerRef.current = null;
          setScanning(false);

          if (waUrl) {
            window.location.href = waUrl;
          }
        },
        () => {}
      );
    } catch (err) {
      setScanning(false);
      setScanError(err instanceof Error ? err.message : 'Kamera tidak dapat diakses. Pastikan izin kamera diaktifkan.');
    }
  }

  async function stopScanner() {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setScanning(false);
  }
  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button
          variant={subTab === 'scan' ? 'primary' : 'secondary'}
          onClick={() => setSubTab('scan')}
        >
          <Camera className="w-4 h-4" /> Scan Absen QR
        </Button>
        <Button
          variant={subTab === 'kartu' ? 'primary' : 'secondary'}
          onClick={() => {
            stopScanner();
            setSubTab('kartu');
          }}
        >
          <Printer className="w-4 h-4" /> Cetak Kartu Pelajar QR
        </Button>
      </div>

      {subTab === 'scan' && (
        <Card>
          <SectionTitle
            icon={<QrCode className="w-5 h-5" />}
            title="Absen Online Scan QR-Code"
            subtitle="Pilih mode absen lalu arahkan kartu QR murid ke kamera."
          />

          <div className="grid grid-cols-2 gap-3 my-4">
            <button
              type="button"
              onClick={() => setMode('masuk')}
              className={`flex items-center justify-center gap-2 rounded-2xl border-2 p-3.5 text-sm font-bold transition ${
                mode === 'masuk'
                  ? 'border-sky-600 bg-sky-50 text-sky-800 shadow-sm'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Sun className="w-5 h-5 text-amber-500" /> Absen Masuk (Pagi)
            </button>
            <button
              type="button"
              onClick={() => setMode('pulang')}
              className={`flex items-center justify-center gap-2 rounded-2xl border-2 p-3.5 text-sm font-bold transition ${
                mode === 'pulang'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800 shadow-sm'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Moon className="w-5 h-5 text-indigo-600" /> Absen Pulang (Siang)
            </button>
          </div>

          {scanError && <Alert kind="error" message={scanError} />}

          <div className="flex flex-col items-center gap-4 my-4">
            <div
              id="qr-reader-box"
              className="w-full max-w-sm min-h-[260px] rounded-2xl overflow-hidden border-2 border-dashed border-sky-300 bg-slate-900 flex items-center justify-center text-xs text-slate-300"
            >
              {!scanning && 'Kamera belum aktif. Tekan tombol Mulai Scan di bawah.'}
            </div>

            {!scanning ? (
              <Button variant="primary" onClick={startScanner}>
                <Camera className="w-4 h-4" /> Mulai Scan Kamera ({mode === 'masuk' ? 'Masuk Pagi' : 'Pulang Siang'})
              </Button>
            ) : (
              <Button variant="secondary" onClick={stopScanner} className="!text-rose-600 !border-rose-200">
                <CameraOff className="w-4 h-4" /> Hentikan Kamera
              </Button>
            )}
          </div>

          {lastScan && (
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-emerald-900 flex items-center gap-1.5 text-sm sm:text-base">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  Berhasil Scan: {lastScan.student.nama_murid} (Kelas {lastScan.student.kelas || profile?.kelas || '-'})
                </p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Status: {lastScan.mode === 'masuk' ? 'Absen Masuk (Pagi)' : 'Absen Pulang (Siang)'} · Pukul {lastScan.jam}
                </p>
              </div>
              {lastScan.waUrl ? (
                <a href={lastScan.waUrl} target="_blank" rel="noopener noreferrer">
                  <Button variant="primary" className="!bg-[#25D366] hover:!bg-[#1da851] !text-white !text-xs">
                    <MessageCircle className="w-4 h-4" /> Kirim Ulang WA Ortu
                  </Button>
                </a>
              ) : (
                <span className="text-xs font-semibold text-rose-600">Nomor WA Orang Tua belum diisi</span>
              )}
            </div>
          )}
        </Card>
      )}

      {subTab === 'kartu' && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <SectionTitle
              icon={<QrCode className="w-5 h-5" />}
              title="Cetak Kartu Pelajar & QR Absen"
              subtitle="Format 2 kartu per baris siap gunting dan laminating."
            />
            <Button variant="primary" onClick={() => setTimeout(() => window.print(), 300)}>
              <Printer className="w-4 h-4" /> Cetak Semua Kartu (PDF)
            </Button>
          </div>

          {students.length === 0 ? (
            <EmptyState icon={<Users className="w-7 h-7" />} title="Belum ada data murid" subtitle="Tambahkan murid terlebih dahulu di tab Data Murid." />
          ) : (
                     <div className="printable-report !static">
              <style>{`
                .grid-kartu-pelajar {
                  display: grid !important;
                  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                  gap: 12px !important;
                  width: 100% !important;
                  max-width: 760px !important;
                }
                @media (max-width: 640px) {
                  .grid-kartu-pelajar {
                    grid-template-columns: 1fr !important;
                  }
                }
                @media print {
                  .grid-kartu-pelajar {
                    display: grid !important;
                    grid-template-columns: repeat(2, 1fr) !important;
                    gap: 10px !important;
                    max-width: 100% !important;
                  }
                }
              `}</style>
              <div className="grid-kartu-pelajar">
                {students.map((s, index) => (
                  <div
                    key={s.id}
                    style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                    className="border-2 border-slate-800 rounded-xl p-2.5 bg-white text-black shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-1.5 border-b-2 border-double border-black pb-1.5 mb-1.5">
                      <img src={logos.tikep} alt="Tidore" className="w-9 h-9 object-contain shrink-0" />
                      <div className="text-center flex-1 leading-tight">
                        <p className="text-[8px] font-bold">PEMERINTAH KOTA TIDORE KEPULAUAN</p>
                        <p className="text-[9px] font-bold tracking-widest">DINAS PENDIDIKAN</p>
                        <p className="text-[9px] font-extrabold uppercase">{profile?.nama_madrasah || s.nama_madrasah || 'SEKOLAH'}</p>
                        <p className="text-[7px] text-slate-700 line-clamp-1">{profile?.alamat_sekolah || '-'}</p>
                      </div>
                      <img src={logos.tutwuri} alt="Tut Wuri" className="w-9 h-9 object-contain shrink-0" />
                    </div>

                    <p className="text-center font-bold text-[9px] underline mb-1.5">KARTU PELAJAR &amp; ABSENSI QR</p>

                    <div className="flex items-center justify-between gap-2">
                      <table className="text-[8.5px] leading-snug">
                        <tbody>
                          <tr>
                            <td className="pr-1.5 font-semibold whitespace-nowrap">No. Urut</td>
                            <td>: {index + 1}</td>
                          </tr>
                          <tr>
                            <td className="pr-1.5 font-semibold whitespace-nowrap">Nama Murid</td>
                            <td className="font-bold">: {s.nama_murid}</td>
                          </tr>
                          <tr>
                            <td className="pr-1.5 font-semibold whitespace-nowrap">Kelas</td>
                            <td>: {s.kelas || profile?.kelas || '-'}</td>
                          </tr>
                          <tr>
                            <td className="pr-1.5 font-semibold whitespace-nowrap">ID Kartu</td>
                            <td>: {s.id.slice(0, 8).toUpperCase()}</td>
                          </tr>
                        </tbody>
                      </table>

                      <div className="flex flex-col items-center shrink-0">
                        {qrMap[s.id] && (
                                                  <img src={qrMap[s.id]} alt={`QR ${s.nama_murid}`} className="w-20 h-20 border border-slate-300 p-0.5" />

                        )}
                        <span className="text-[7px] text-slate-500 mt-0.5">Scan Absen</span>
                      </div>
                    </div>

                    <div className="mt-1.5 pt-1 border-t border-slate-200 flex justify-end">
                      <div className="text-center text-[7.5px] leading-tight">
                        <p>Tidore, {formatDateID(todayJakarta())}</p>
                        <p>Kepala Sekolah,</p>
                        <p className="font-bold underline mt-4">{profile?.nama_kepala_sekolah || '.........................'}</p>
                        <p>NIP. {profile?.nip_kepala_sekolah || '-'}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          )}
        </Card>
      )}
    </div>
  );
}
