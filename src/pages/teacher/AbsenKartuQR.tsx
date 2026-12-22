import { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import QRCode from 'qrcode';
import { supabase } from '@/lib/supabase';
import { Card, SectionTitle, Alert, Spinner, EmptyState, Button } from '@/components/ui';
import {
  QrCode,
  Printer,
  Camera,
  CameraOff,
  CheckCircle2,
  Sun,
  Moon,
  MessageCircle,
  Users,
  ClipboardList,
  CalendarOff,
  Plus,
  Trash2,
  Download,
  Upload,
} from 'lucide-react';
import { formatDateID, todayJakarta } from '@/lib/weeks';
import type { TeacherProfile } from '@/lib/teacherProfile';

interface StudentCardRow {
  id: string;
  nama_murid: string;
  kelas: string;
  nama_madrasah: string;
  wa_ortu: string;
}

interface ExtraMuridInfo {
  ttl?: string;
  nisn?: string;
  agama?: string;
}

type AbsenMode = 'masuk' | 'pulang';
type StatusAbsen = 'H' | 'S' | 'I';

interface CatatanAbsen {
  status: StatusAbsen;
  jamMasuk?: string;
  jamPulang?: string;
}

interface HariLiburItem {
  id: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  jenis: 'Libur Semester' | 'Libur Fakultatif' | 'Libur Lainnya';
  keterangan: string;
}

const LIBUR_NASIONAL_ID: Record<string, string> = {
  '2025-01-01': 'Tahun Baru Masehi',
  '2025-01-27': 'Isra Mikraj',
  '2025-01-29': 'Tahun Baru Imlek',
  '2025-03-29': 'Hari Suci Nyepi',
  '2025-03-31': 'Idul Fitri',
  '2025-04-01': 'Idul Fitri',
  '2025-04-18': 'Wafat Yesus Kristus',
  '2025-05-01': 'Hari Buruh Internasional',
  '2025-05-12': 'Hari Raya Waisak',
  '2025-05-29': 'Kenaikan Yesus Kristus',
  '2025-06-01': 'Hari Lahir Pancasila',
  '2025-06-06': 'Idul Adha',
  '2025-06-27': 'Tahun Baru Islam',
  '2025-08-17': 'Hari Kemerdekaan RI',
  '2025-09-05': 'Maulid Nabi Muhammad SAW',
  '2025-12-25': 'Hari Raya Natal',
  '2026-01-01': 'Tahun Baru Masehi',
  '2026-01-16': 'Isra Mikraj',
  '2026-02-17': 'Tahun Baru Imlek',
  '2026-03-19': 'Hari Suci Nyepi',
  '2026-03-20': 'Idul Fitri',
  '2026-03-21': 'Idul Fitri',
  '2026-04-03': 'Wafat Yesus Kristus',
  '2026-05-01': 'Hari Buruh Internasional',
  '2026-05-14': 'Kenaikan Yesus Kristus',
  '2026-05-27': 'Idul Adha',
  '2026-05-31': 'Hari Raya Waisak',
  '2026-06-01': 'Hari Lahir Pancasila',
  '2026-06-16': 'Tahun Baru Islam',
  '2026-08-17': 'Hari Kemerdekaan RI',
  '2026-08-25': 'Maulid Nabi Muhammad SAW',
  '2026-12-25': 'Hari Raya Natal',
  '2027-01-01': 'Tahun Baru Masehi',
  '2027-01-05': 'Isra Mikraj',
  '2027-02-06': 'Tahun Baru Imlek',
  '2027-03-08': 'Hari Suci Nyepi',
  '2027-03-10': 'Idul Fitri',
  '2027-03-11': 'Idul Fitri',
  '2027-03-26': 'Wafat Yesus Kristus',
  '2027-05-01': 'Hari Buruh Internasional',
  '2027-05-06': 'Kenaikan Yesus Kristus',
  '2027-05-17': 'Idul Adha',
  '2027-05-20': 'Hari Raya Waisak',
  '2027-06-01': 'Hari Lahir Pancasila',
  '2027-06-06': 'Tahun Baru Islam',
  '2027-08-17': 'Hari Kemerdekaan RI',
  '2027-08-15': 'Maulid Nabi Muhammad SAW',
  '2027-12-25': 'Hari Raya Natal',
};

const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const NAMA_HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function getExtraMurid(studentId: string, rawMadrasah?: string): ExtraMuridInfo {
  if (rawMadrasah && rawMadrasah.includes('__EXTRA__')) {
    try {
      return JSON.parse(rawMadrasah.split('__EXTRA__')[1]) || { agama: 'Islam' };
    } catch {
      // Lanjut cek localStorage
    }
  }
  try {
    const raw = localStorage.getItem('kaih_murid_extra_v1');
    if (!raw) return { agama: 'Islam' };
    return JSON.parse(raw)[studentId] || { agama: 'Islam' };
  } catch {
    return { agama: 'Islam' };
  }
}

function buatSalamPembuka(agama?: string, jamStr?: string): string {
  if (!agama || agama.trim().toLowerCase() === 'islam') {
    return "Assalamu'alaikum Wr. Wb.";
  }
  const jamAngka = jamStr ? Number(jamStr.split(/[.:]/)[0]) : new Date().getHours();
  if (jamAngka >= 4 && jamAngka < 11) return 'Selamat Pagi';
  if (jamAngka >= 11 && jamAngka < 15) return 'Selamat Siang';
  if (jamAngka >= 15 && jamAngka < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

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

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}
export default function AbsenKartuQR() {
  const [subTab, setSubTab] = useState<'scan' | 'kartu' | 'rekap'>('scan');
  const [students, setStudents] = useState<StudentCardRow[]>([]);
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [qrTtd, setQrTtd] = useState<{ kepsek: string; guru: string }>({ kepsek: '', guru: '' });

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

  const todayStr = todayJakarta();
  const [rekapMode, setRekapMode] = useState<'bulanan' | 'harian'>('bulanan');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedMonth, setSelectedMonth] = useState<number>(() => Number(todayStr.slice(5, 7)));
  const [selectedYear, setSelectedYear] = useState<number>(() => Number(todayStr.slice(0, 4)));

  const [absenMap, setAbsenMap] = useState<Record<string, Record<string, CatatanAbsen>>>({});
  const [liburList, setLiburList] = useState<HariLiburItem[]>([]);
  const [showLiburForm, setShowLiburForm] = useState(false);
  const [liburMulai, setLiburMulai] = useState(todayStr);
  const [liburSelesai, setLiburSelesai] = useState(todayStr);
  const [liburJenis, setLiburJenis] = useState<'Libur Semester' | 'Libur Fakultatif' | 'Libur Lainnya'>('Libur Semester');
  const [liburKet, setLiburKet] = useState('');
  const [notifRekap, setNotifRekap] = useState('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const cooldownRef = useRef<string>('');
  const absenMapRef = useRef<Record<string, Record<string, CatatanAbsen>>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    absenMapRef.current = absenMap;
  }, [absenMap]);

  const storageKeyAbsen = useMemo(() => `kaih_absensi_v1_${profile?.id || 'default'}`, [profile?.id]);
  const storageKeyLibur = useMemo(() => `kaih_hari_libur_v1_${profile?.id || 'default'}`, [profile?.id]);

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
      const tData = (tRes.data as TeacherProfile | null) ?? null;
      setStudents(list);
      setProfile(tData);
      setLogos({ tikep, tutwuri });

      if (tData?.id) {
        const [attRes, holRes] = await Promise.all([
          supabase.from('qr_attendance').select('student_id, tanggal, status, jam_masuk, jam_pulang').eq('teacher_id', tData.id),
          supabase.from('school_holidays').select('id, tanggal_mulai, tanggal_selesai, jenis, keterangan').eq('teacher_id', tData.id).order('created_at', { ascending: false }),
        ]);

        if (active && attRes.data) {
          const mapCloud: Record<string, Record<string, CatatanAbsen>> = {};
          for (const row of attRes.data) {
            if (!mapCloud[row.tanggal]) mapCloud[row.tanggal] = {};
            mapCloud[row.tanggal][row.student_id] = {
              status: row.status as StatusAbsen,
              jamMasuk: row.jam_masuk || undefined,
              jamPulang: row.jam_pulang || undefined,
            };
          }
          setAbsenMap(mapCloud);
          try {
            localStorage.setItem(`kaih_absensi_v1_${tData.id}`, JSON.stringify(mapCloud));
          } catch {}
        }

        if (active && holRes.data) {
          const liburCloud: HariLiburItem[] = holRes.data.map((h) => ({
            id: h.id,
            tanggalMulai: h.tanggal_mulai,
            tanggalSelesai: h.tanggal_selesai,
            jenis: h.jenis as HariLiburItem['jenis'],
            keterangan: h.keterangan,
          }));
          setLiburList(liburCloud);
          try {
            localStorage.setItem(`kaih_hari_libur_v1_${tData.id}`, JSON.stringify(liburCloud));
          } catch {}
        }
      }

      const generated: Record<string, string> = {};
      for (const s of list) {
        generated[s.id] = await QRCode.toDataURL(s.id, { width: 160, margin: 1 });
      }
      const sekolahLabel = tData?.nama_madrasah || list[0]?.nama_madrasah || 'SD NEGERI 2 INDONESIANA';
      const teksQrKepsek = `SAH - Dokumen Rekap Absensi ${sekolahLabel}\nDisahkan oleh Kepala Sekolah:\n${tData?.nama_kepala_sekolah || '-'}\nNIP. ${tData?.nip_kepala_sekolah || '-'}`;
      const teksQrGuru = `SAH - Dokumen Rekap Absensi Kelas ${tData?.kelas || '-'}\nWali Kelas:\n${tData?.nama_guru || '-'}\nNIP. ${tData?.nip || '-'}`;

      const [qrKepsekUrl, qrGuruUrl] = await Promise.all([
        QRCode.toDataURL(teksQrKepsek, { width: 140, margin: 1 }),
        QRCode.toDataURL(teksQrGuru, { width: 140, margin: 1 }),
      ]);

      if (active) {
        setQrMap(generated);
        setQrTtd({ kepsek: qrKepsekUrl, guru: qrGuruUrl });
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  function simpanAbsenKeStorage(nextData: Record<string, Record<string, CatatanAbsen>>) {
    setAbsenMap(nextData);
    try {
      localStorage.setItem(storageKeyAbsen, JSON.stringify(nextData));
    } catch {}
  }

  function simpanLiburKeStorage(nextLibur: HariLiburItem[]) {
    setLiburList(nextLibur);
    try {
      localStorage.setItem(storageKeyLibur, JSON.stringify(nextLibur));
    } catch {}

    if (profile?.id) {
      supabase
        .from('school_holidays')
        .delete()
        .eq('teacher_id', profile.id)
        .then(() => {
          if (nextLibur.length > 0) {
            supabase.from('school_holidays').insert(
              nextLibur.map((item) => ({
                teacher_id: profile.id,
                tanggal_mulai: item.tanggalMulai,
                tanggal_selesai: item.tanggalSelesai,
                jenis: item.jenis,
                keterangan: item.keterangan,
              }))
            );
          }
        });
    }
  }

  function catatScanOtomatis(studentId: string, currentMode: AbsenMode, jam: string) {
    const tgl = todayJakarta();
    const prevTgl = absenMapRef.current[tgl] ?? {};
    const prevStudent = prevTgl[studentId];

    const updatedStudent: CatatanAbsen =
      currentMode === 'masuk'
        ? { status: 'H', jamMasuk: jam, jamPulang: prevStudent?.jamPulang }
        : { status: prevStudent?.status || 'H', jamMasuk: prevStudent?.jamMasuk, jamPulang: jam };

    simpanAbsenKeStorage({
      ...absenMapRef.current,
      [tgl]: { ...prevTgl, [studentId]: updatedStudent },
    });

    if (profile?.id) {
      supabase
        .from('qr_attendance')
        .upsert(
          {
            teacher_id: profile.id,
            student_id: studentId,
            tanggal: tgl,
            status: updatedStudent.status,
            jam_masuk: updatedStudent.jamMasuk ?? null,
            jam_pulang: updatedStudent.jamPulang ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'teacher_id,student_id,tanggal' }
        )
        .then(() => {});
    }
  }

  function ubahStatusManual(tanggal: string, studentId: string, statusBaru: StatusAbsen | 'CLEAR') {
    const prevTgl = { ...(absenMap[tanggal] ?? {}) };
    if (statusBaru === 'CLEAR') {
      delete prevTgl[studentId];
      simpanAbsenKeStorage({ ...absenMap, [tanggal]: prevTgl });

      if (profile?.id) {
        supabase
          .from('qr_attendance')
          .delete()
          .eq('teacher_id', profile.id)
          .eq('student_id', studentId)
          .eq('tanggal', tanggal)
          .then(() => {});
      }
    } else {
      const existing = prevTgl[studentId];
      const nextRec: CatatanAbsen = {
        status: statusBaru,
        jamMasuk: statusBaru === 'H' ? existing?.jamMasuk || '-' : undefined,
        jamPulang: statusBaru === 'H' ? existing?.jamPulang : undefined,
      };
      prevTgl[studentId] = nextRec;
      simpanAbsenKeStorage({ ...absenMap, [tanggal]: prevTgl });

      if (profile?.id) {
        supabase
          .from('qr_attendance')
          .upsert(
            {
              teacher_id: profile.id,
              student_id: studentId,
              tanggal,
              status: nextRec.status,
              jam_masuk: nextRec.jamMasuk ?? null,
              jam_pulang: nextRec.jamPulang ?? null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'teacher_id,student_id,tanggal' }
          )
          .then(() => {});
      }
    }
  }

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, []);

  function buildWaUrl(student: StudentCardRow, currentMode: AbsenMode, jam: string): string {
    const kelasLabel = profile?.kelas || student.kelas || '-';
const extra = getExtraMurid(student.id, student.nama_madrasah);
    const salam = buatSalamPembuka(extra.agama, jam);
    const pesan =
      currentMode === 'masuk'
        ? `${salam} Yth. Orang Tua/Wali dari ${student.nama_murid} (Kelas ${kelasLabel}), menginformasikan bahwa Putra/Putri Bapak/Ibu saat ini sudah berada di Sekolah pada pukul ${jam}. Terima kasih.`
        : `${salam} Yth. Orang Tua/Wali dari ${student.nama_murid} (Kelas ${kelasLabel}), menginformasikan bahwa Putra/Putri Bapak/Ibu sudah pulang dari sekolah pada pukul ${jam}. Terima kasih.`;
    const cleanWa = student.wa_ortu.replace(/[^0-9]/g, '');
    return ['https://wa.me', cleanWa + '?text=' + encodeURIComponent(pesan)].join('/');
  }

  function ucapkanSuaraAbsen(namaMurid: string, currentMode: AbsenMode, onSelesai?: () => void) {
    let sudahPindah = false;
    const lanjutkan = () => {
      if (sudahPindah) return;
      sudahPindah = true;
      if (onSelesai) onSelesai();
    };

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (onSelesai) setTimeout(lanjutkan, 800);
      return;
    }

    try {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) {
        synth.cancel();
      }
      synth.resume();

      const kalimat =
        currentMode === 'masuk'
          ? `Scan berhasil, ananda ${namaMurid}, sudah berada di sekolah`
          : `Scan berhasil, ananda ${namaMurid}, sudah pulang dari sekolah`;

      const ucapan = new SpeechSynthesisUtterance(kalimat);
      ucapan.lang = 'id-ID';
      ucapan.rate = 0.95;
      ucapan.pitch = 1.05;

      const daftarSuara = synth.getVoices();
      const suaraIndo = daftarSuara.find((v) => v.lang.toLowerCase().includes('id'));
      if (suaraIndo) ucapan.voice = suaraIndo;

      const timerCadangan = setTimeout(lanjutkan, 6000);

      ucapan.onend = () => {
        clearTimeout(timerCadangan);
        setTimeout(lanjutkan, 300);
      };

      ucapan.onerror = () => {
        clearTimeout(timerCadangan);
        lanjutkan();
      };

      setTimeout(() => {
        synth.resume();
        synth.speak(ucapan);
      }, 150);
    } catch {
      lanjutkan();
    }
  }
  async function startScanner() {
    setScanError('');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
      window.speechSynthesis.getVoices();
    }

    try {
      const html5Qr = new Html5Qrcode('qr-reader-box', {
        verbose: false,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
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

          const tglHariIni = todayJakarta();
          const catatanHariIni = absenMapRef.current[tglHariIni]?.[matched.id];

          if (mode === 'masuk' && catatanHariIni?.jamMasuk && catatanHariIni.jamMasuk !== '-') {
            cooldownRef.current = key;
            setTimeout(() => {
              cooldownRef.current = '';
            }, 3000);
            setScanError(
              `Ananda ${matched.nama_murid} sudah melakukan Absen Masuk hari ini pada pukul ${catatanHariIni.jamMasuk}. Tidak bisa scan masuk 2 kali, silakan ubah ke Absen Pulang.`
            );
            return;
          }

          if (mode === 'pulang' && catatanHariIni?.jamPulang && catatanHariIni.jamPulang !== '-') {
            cooldownRef.current = key;
            setTimeout(() => {
              cooldownRef.current = '';
            }, 3000);
            setScanError(
              `Ananda ${matched.nama_murid} sudah melakukan Absen Pulang hari ini pada pukul ${catatanHariIni.jamPulang}. Tidak bisa scan pulang 2 kali.`
            );
            return;
          }

          cooldownRef.current = key;
          setTimeout(() => {
            cooldownRef.current = '';
          }, 4000);

          const jam = jamSekarangWita();
          catatScanOtomatis(matched.id, mode, jam);

          const waUrl = matched.wa_ortu ? buildWaUrl(matched, mode, jam) : '';
          setScanError('');
          setLastScan({ student: matched, mode, jam, waUrl });

          html5Qr.stop().catch(() => {});
          scannerRef.current = null;
          setScanning(false);

          ucapkanSuaraAbsen(matched.nama_murid, mode, () => {
            if (waUrl) {
              window.location.href = waUrl;
            }
          });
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

  function cekStatusHari(tanggalStr: string): { isLibur: boolean; alasan: string; isMinggu: boolean } {
    const [y, m, d] = tanggalStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getDay() === 0) return { isLibur: true, alasan: 'Hari Minggu', isMinggu: true };
    if (LIBUR_NASIONAL_ID[tanggalStr]) {
      return { isLibur: true, alasan: `Libur Nasional: ${LIBUR_NASIONAL_ID[tanggalStr]}`, isMinggu: false };
    }
    for (const item of liburList) {
      if (tanggalStr >= item.tanggalMulai && tanggalStr <= item.tanggalSelesai) {
        return { isLibur: true, alasan: `${item.jenis}: ${item.keterangan}`, isMinggu: false };
      }
    }
    return { isLibur: false, alasan: '', isMinggu: false };
  }

  const dataBulanIni = useMemo(() => {
    const jumlahHari = new Date(selectedYear, selectedMonth, 0).getDate();
    const daftarTanggal: {
      tglNum: number;
      tanggalStr: string;
      hariSingkat: string;
      isLibur: boolean;
      isMinggu: boolean;
      alasan: string;
      sudahLewatAtauHariIni: boolean;
    }[] = [];

    let hariEfektif = 0;
    let totalLibur = 0;

    for (let d = 1; d <= jumlahHari; d++) {
      const tanggalStr = `${selectedYear}-${pad2(selectedMonth)}-${pad2(d)}`;
      const dt = new Date(selectedYear, selectedMonth - 1, d);
      const infoLibur = cekStatusHari(tanggalStr);
      if (infoLibur.isLibur) totalLibur++;
      else hariEfektif++;

      daftarTanggal.push({
        tglNum: d,
        tanggalStr,
        hariSingkat: NAMA_HARI_SINGKAT[dt.getDay()],
        isLibur: infoLibur.isLibur,
        isMinggu: infoLibur.isMinggu,
        alasan: infoLibur.alasan,
        sudahLewatAtauHariIni: tanggalStr <= todayStr,
      });
    }

    return { jumlahHari, daftarTanggal, hariEfektif, totalLibur };
  }, [selectedYear, selectedMonth, liburList, todayStr]);

  function tambahHariLibur() {
    if (!liburMulai || !liburSelesai) return;
    const mulai = liburMulai <= liburSelesai ? liburMulai : liburSelesai;
    const selesai = liburMulai <= liburSelesai ? liburSelesai : liburMulai;
    const baru: HariLiburItem = {
      id: `${Date.now()}`,
      tanggalMulai: mulai,
      tanggalSelesai: selesai,
      jenis: liburJenis,
      keterangan: liburKet.trim() || liburJenis,
    };
    simpanLiburKeStorage([baru, ...liburList]);
    setLiburKet('');
    setShowLiburForm(false);
    setNotifRekap('Jadwal libur berhasil ditambahkan dan hari efektif otomatis diperbarui.');
    setTimeout(() => setNotifRekap(''), 4000);
  }

  function hapusHariLibur(id: string) {
    simpanLiburKeStorage(liburList.filter((item) => item.id !== id));
  }

  function exportBackupJson() {
    const payload = { aplikasi: 'Jurnal 7 KAIH - Rekap Absensi', exportedAt: new Date().toISOString(), absenMap, liburList };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_Absensi_7KAIH_${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importBackupJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.absenMap) simpanAbsenKeStorage(parsed.absenMap);
        if (parsed.liburList) simpanLiburKeStorage(parsed.liburList);
        setNotifRekap('Data cadangan absensi berhasil dipulihkan!');
        setTimeout(() => setNotifRekap(''), 4000);
      } catch {
        setNotifRekap('File cadangan tidak valid.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  if (loading) return <Spinner />;

  const statusHariTerpilih = cekStatusHari(selectedDate);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 print:hidden">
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
        <Button
          variant={subTab === 'rekap' ? 'primary' : 'secondary'}
          onClick={() => {
            stopScanner();
            setSubTab('rekap');
          }}
        >
          <ClipboardList className="w-4 h-4" /> Rekap Absensi (PDF)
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
              onClick={() => {
                setMode('masuk');
                setScanError('');
              }}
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
              onClick={() => {
                setMode('pulang');
                setScanError('');
              }}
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
                  Berhasil Scan: {lastScan.student.nama_murid} (Kelas {profile?.kelas || lastScan.student.kelas || '-'})
                </p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Status: {lastScan.mode === 'masuk' ? 'Absen Masuk (Pagi) — Tercatat Hadir (•)' : 'Absen Pulang (Siang)'} · Pukul {lastScan.jam}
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
        <Card className="print:!border-0 print:!shadow-none print:!p-0 print:!bg-transparent">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 print:hidden">
            <SectionTitle
              icon={<QrCode className="w-5 h-5" />}
              title="Cetak Kartu Pelajar & QR Absen"
              subtitle="Format 2 kartu per baris (10 kartu per lembar A4) siap gunting dan laminating."
            />
            <Button variant="primary" onClick={() => setTimeout(() => window.print(), 300)}>
              <Printer className="w-4 h-4" /> Cetak Semua Kartu (PDF)
            </Button>
          </div>

          {students.length === 0 ? (
            <EmptyState icon={<Users className="w-7 h-7" />} title="Belum ada data murid" subtitle="Tambahkan murid terlebih dahulu di tab Data Murid." />
          ) : (
            <div className="area-cetak-kartu">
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
                @page {
                  size: A4 portrait;
                  margin: 6mm;
                }
                @media print {
                  body * {
                    visibility: hidden !important;
                  }
                  .area-cetak-kartu, .area-cetak-kartu * {
                    visibility: visible !important;
                  }
                  .area-cetak-kartu {
                    position: absolute !important;
                    top: 0 !important;
                    left: 0 !important;
                    width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    height: auto !important;
                    overflow: visible !important;
                  }
                  .grid-kartu-pelajar {
                    display: grid !important;
                    grid-template-columns: repeat(2, 1fr) !important;
                    gap: 5px 8px !important;
                    max-width: 100% !important;
                    height: auto !important;
                    overflow: visible !important;
                  }
                  .item-kartu-pelajar {
                    padding: 6px 8px !important;
                    height: 52.5mm !important;
                    display: flex !important;
                    flex-direction: column !important;
                    justify-content: space-between !important;
                  }
                }
              `}</style>
              <div className="grid-kartu-pelajar">
                {students.map((s) => {
               const extra = getExtraMurid(s.id, s.nama_madrasah);

                  return (
                    <div
                      key={s.id}
                      style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                      className="item-kartu-pelajar border-2 border-slate-800 rounded-xl p-2 bg-white text-black shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-1.5 border-b-2 border-double border-black pb-1 mb-0.5">
                        <img src={logos.tikep} alt="Tidore" className="w-7 h-7 object-contain shrink-0" />
                        <div className="text-center flex-1 leading-tight">
                          <p className="text-[7.5px] font-bold">PEMERINTAH KOTA TIDORE KEPULAUAN</p>
                          <p className="text-[8.5px] font-bold tracking-widest">DINAS PENDIDIKAN</p>
                          <p className="text-[8.5px] font-extrabold uppercase">{profile?.nama_madrasah || s.nama_madrasah || 'SEKOLAH'}</p>
                          <p className="text-[6.5px] text-slate-700 line-clamp-1">{profile?.alamat_sekolah || '-'}</p>
                        </div>
                        <img src={logos.tutwuri} alt="Tut Wuri" className="w-7 h-7 object-contain shrink-0" />
                      </div>

                      <p className="text-center font-bold text-[8.5px] underline my-0.5">KARTU PELAJAR &amp; ABSENSI QR</p>

                      <div className="flex items-center justify-between gap-2">
                        <div className="grid grid-cols-[54px_1fr] gap-x-1 text-[8px] leading-tight">
                          <span className="font-semibold">Nama Murid</span>
                          <span className="font-bold">: {s.nama_murid}</span>
                          <span className="font-semibold">TTL</span>
                          <span>: {extra.ttl || '-'}</span>
                          <span className="font-semibold">NISN</span>
                          <span>: {extra.nisn || '-'}</span>
                          <span className="font-semibold">Agama</span>
                          <span>: {extra.agama || 'Islam'}</span>
                          <span className="font-semibold">Kelas</span>
                          <span>: {profile?.kelas || s.kelas || '-'}</span>
                        </div>

                        <div className="flex flex-col items-center shrink-0">
                          {qrMap[s.id] && (
                            <img src={qrMap[s.id]} alt={`QR ${s.nama_murid}`} className="w-16 h-16 border border-slate-300 p-0.5" />
                          )}
                          <span className="text-[6.5px] text-slate-500">Scan Absen</span>
                        </div>
                      </div>

                      <div className="mt-0.5 pt-0.5 border-t border-slate-200 flex justify-end">
                        <div className="text-center text-[7px] leading-tight">
                          <p>Tidore, {formatDateID(todayJakarta())}</p>
                          <p>Kepala Sekolah,</p>
                          <p className="font-bold underline mt-2.5">{profile?.nama_kepala_sekolah || '.........................'}</p>
                          <p>NIP. {profile?.nip_kepala_sekolah || '-'}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      )}
      {subTab === 'rekap' && (
        <div className="space-y-4">
          <Card className="print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <SectionTitle
                icon={<ClipboardList className="w-5 h-5" />}
                title="Rekapitulasi Kehadiran Murid"
                subtitle="Scan datang otomatis terisi tanda titik (•). Guru dapat memberi tanda Sakit (S) atau Izin (I)."
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setShowLiburForm((v) => !v)}
                  className="!text-amber-700 !border-amber-300 !bg-amber-50"
                >
                  <CalendarOff className="w-4 h-4" /> Atur Hari Libur ({liburList.length})
                </Button>
                <Button variant="primary" onClick={() => setTimeout(() => window.print(), 250)}>
                  <Printer className="w-4 h-4" /> Simpan / Cetak PDF
                </Button>
              </div>
            </div>

            {notifRekap && <Alert kind="success" message={notifRekap} />}

            {showLiburForm && (
              <div className="my-4 p-4 rounded-2xl border border-amber-200 bg-amber-50/70 space-y-3">
                <p className="font-bold text-sm text-amber-900">
                  Pengaturan Hari Libur Sekolah (Selain Minggu &amp; Libur Nasional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Mulai</label>
                    <input
                      type="date"
                      value={liburMulai}
                      onChange={(e) => setLiburMulai(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Selesai</label>
                    <input
                      type="date"
                      value={liburSelesai}
                      onChange={(e) => setLiburSelesai(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Libur</label>
                    <select
                      value={liburJenis}
                      onChange={(e) => setLiburJenis(e.target.value as HariLiburItem['jenis'])}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="Libur Semester">Libur Semester</option>
                      <option value="Libur Fakultatif">Libur Fakultatif</option>
                      <option value="Libur Lainnya">Libur Lainnya</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Contoh: Libur Semester Ganjil"
                        value={liburKet}
                        onChange={(e) => setLiburKet(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <Button variant="primary" onClick={tambahHariLibur} className="!px-3 shrink-0">
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                {liburList.length > 0 && (
                  <div className="pt-2 border-t border-amber-200 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700">Daftar Libur Khusus Tersimpan:</p>
                    <div className="flex flex-wrap gap-2">
                      {liburList.map((item) => (
                        <span
                          key={item.id}
                          className="inline-flex items-center gap-2 rounded-lg bg-white border border-amber-300 px-2.5 py-1 text-xs text-slate-800"
                        >
                          <span>
                            <strong>{item.jenis}</strong> ({item.tanggalMulai} s.d. {item.tanggalSelesai}) - {item.keterangan}
                          </span>
                          <button
                            type="button"
                            onClick={() => hapusHariLibur(item.id)}
                            className="text-rose-600 hover:text-rose-800"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex gap-2">
                <Button
                  variant={rekapMode === 'bulanan' ? 'primary' : 'secondary'}
                  onClick={() => setRekapMode('bulanan')}
                  className="!text-xs"
                >
                  Rekap Bulanan (Matriks 1–31)
                </Button>
                <Button
                  variant={rekapMode === 'harian' ? 'primary' : 'secondary'}
                  onClick={() => setRekapMode('harian')}
                  className="!text-xs"
                >
                  Absensi &amp; Input S/I Harian
                </Button>
              </div>

              {rekapMode === 'bulanan' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    {NAMA_BULAN.map((nama, idx) => (
                      <option key={nama} value={idx + 1}>
                        {nama}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    {[2025, 2026, 2027].map((th) => (
                      <option key={th} value={th}>
                        {th}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Pilih Tanggal:</span>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  />
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={exportBackupJson}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  title="Simpan cadangan data absensi ke file"
                >
                  <Download className="w-3.5 h-3.5" /> Backup Data
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  title="Pulihkan data absensi dari file backup"
                >
                  <Upload className="w-3.5 h-3.5" /> Pulihkan
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={importBackupJson}
                  className="hidden"
                />
              </div>
            </div>
          </Card>

          <Card>
            <div className="printable-report !block !static bg-white text-black">
              <style>{`
                @media print {
                  @page {
                    size: ${rekapMode === 'bulanan' ? 'A4 landscape' : 'A4 portrait'};
                    margin: 10mm;
                  }
                  body {
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                  }
                }
              `}</style>

              <div className="flex items-center justify-between gap-3 border-b-4 border-double border-black pb-2 mb-3">
                <img src={logos.tikep} alt="Lambang Kota Tidore Kepulauan" className="w-14 h-14 object-contain shrink-0" />
                <div className="text-center flex-1 leading-tight">
                  <p className="text-xs font-bold">PEMERINTAH KOTA TIDORE KEPULAUAN</p>
                  <p className="text-sm font-extrabold tracking-widest">DINAS PENDIDIKAN</p>
                  <p className="text-sm font-extrabold uppercase">
                    {profile?.nama_madrasah || students[0]?.nama_madrasah || 'SATUAN PENDIDIKAN'}
                  </p>
                  <p className="text-[10px] text-slate-700">{profile?.alamat_sekolah || 'Kota Tidore Kepulauan'}</p>
                </div>
                <img src={logos.tutwuri} alt="Logo Tut Wuri Handayani" className="w-14 h-14 object-contain shrink-0" />
              </div>

              <div className="text-center mb-3">
                <h2 className="text-sm font-extrabold uppercase underline">
                  {rekapMode === 'bulanan'
                    ? `REKAPITULASI ABSENSI HARIAN MURID — BULAN ${NAMA_BULAN[selectedMonth - 1].toUpperCase()} ${selectedYear}`
                    : `DAFTAR HADIR MURID HARIAN — ${formatDateID(selectedDate).toUpperCase()}`}
                </h2>
                <p className="text-xs mt-1">
                  Kelas: <strong>{profile?.kelas || students[0]?.kelas || '-'}</strong> &nbsp;|&nbsp; Wali Kelas:{' '}
                  <strong>{profile?.nama_guru || '-'}</strong>
                  {rekapMode === 'bulanan' && (
                    <>
                      {' '}
                      &nbsp;|&nbsp; Jumlah Hari Efektif: <strong>{dataBulanIni.hariEfektif} Hari</strong> (Hari Libur:{' '}
                      {dataBulanIni.totalLibur} Hari)
                    </>
                  )}
                </p>
              </div>
              {students.length === 0 ? (
                <EmptyState
                  icon={<Users className="w-7 h-7" />}
                  title="Belum ada data murid"
                  subtitle="Tambahkan data murid di tab Data Murid terlebih dahulu."
                />
              ) : rekapMode === 'bulanan' ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-black text-[10px]">
                    <thead>
                      <tr className="bg-slate-100">
                        <th rowSpan={2} className="border border-black px-1.5 py-1 text-center w-7">No</th>
                        <th rowSpan={2} className="border border-black px-2 py-1 text-left min-w-[140px]">Nama Murid</th>
                        <th colSpan={dataBulanIni.jumlahHari} className="border border-black py-1 text-center">
                          Tanggal ({NAMA_BULAN[selectedMonth - 1]} {selectedYear})
                        </th>
                        <th colSpan={4} className="border border-black py-1 text-center bg-sky-50">Jumlah</th>
                      </tr>
                      <tr className="bg-slate-100">
                        {dataBulanIni.daftarTanggal.map((t) => (
                          <th
                            key={t.tglNum}
                            title={t.alasan || `${t.hariSingkat}, ${t.tanggalStr}`}
                            className={`border border-black px-0.5 py-0.5 text-center min-w-[18px] ${
                              t.isLibur ? 'bg-rose-200 text-rose-900' : ''
                            }`}
                          >
                            <div>{t.tglNum}</div>
                            <div className="text-[7px] font-normal">{t.hariSingkat[0]}</div>
                          </th>
                        ))}
                        <th className="border border-black px-1 py-0.5 text-center bg-emerald-100 font-bold w-7" title="Hadir">H</th>
                        <th className="border border-black px-1 py-0.5 text-center bg-amber-100 font-bold w-7" title="Sakit">S</th>
                        <th className="border border-black px-1 py-0.5 text-center bg-sky-100 font-bold w-7" title="Izin">I</th>
                        <th className="border border-black px-1 py-0.5 text-center bg-rose-100 font-bold w-7" title="Tanpa Keterangan (Alpa)">TK</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((s, idx) => {
                        let countH = 0;
                        let countS = 0;
                        let countI = 0;
                        let countTK = 0;

                        return (
                          <tr key={s.id} className="hover:bg-slate-50">
                            <td className="border border-black px-1 py-1 text-center">{idx + 1}</td>
                            <td className="border border-black px-2 py-1 font-semibold whitespace-nowrap">{s.nama_murid}</td>
                            {dataBulanIni.daftarTanggal.map((t) => {
                              if (t.isLibur) {
                                return (
                                  <td key={t.tglNum} title={t.alasan} className="border border-black text-center bg-rose-100 text-rose-700 font-bold">
                                    -
                                  </td>
                                );
                              }

                              const rec = absenMap[t.tanggalStr]?.[s.id];
                              if (rec?.status === 'H') {
                                countH++;
                                return (
                                  <td key={t.tglNum} title={`Hadir (${rec.jamMasuk || 'Scan QR'})`} className="border border-black text-center font-extrabold text-sm leading-none text-emerald-800">
                                    •
                                  </td>
                                );
                              }
                              if (rec?.status === 'S') {
                                countS++;
                                return (
                                  <td key={t.tglNum} className="border border-black text-center font-bold bg-amber-100 text-amber-900">
                                    S
                                  </td>
                                );
                              }
                              if (rec?.status === 'I') {
                                countI++;
                                return (
                                  <td key={t.tglNum} className="border border-black text-center font-bold bg-sky-100 text-sky-900">
                                    I
                                  </td>
                                );
                              }

                              if (t.sudahLewatAtauHariIni) {
                                countTK++;
                                return (
                                  <td key={t.tglNum} title="Tanpa Keterangan" className="border border-black text-center font-bold text-rose-600">
                                    A
                                  </td>
                                );
                              }

                              return <td key={t.tglNum} className="border border-black text-center text-slate-300"></td>;
                            })}
                            <td className="border border-black px-1 py-1 text-center font-bold bg-emerald-50">{countH}</td>
                            <td className="border border-black px-1 py-1 text-center font-bold bg-amber-50">{countS}</td>
                            <td className="border border-black px-1 py-1 text-center font-bold bg-sky-50">{countI}</td>
                            <td className="border border-black px-1 py-1 text-center font-bold bg-rose-50 text-rose-700">{countTK}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (

                <div>
                  {statusHariTerpilih.isLibur && (
                    <div className="mb-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                      Tanggal {formatDateID(selectedDate)} adalah HARI LIBUR ({statusHariTerpilih.alasan}). Tidak dihitung sebagai hari efektif.
                    </div>
                  )}

                  <table className="w-full border-collapse border border-black text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-black px-2 py-1.5 text-center w-10">No</th>
                        <th className="border border-black px-3 py-1.5 text-left">Nama Murid</th>
                        <th className="border border-black px-2 py-1.5 text-center w-24">Jam Masuk</th>
                        <th className="border border-black px-2 py-1.5 text-center w-24">Jam Pulang</th>
                        <th className="border border-black px-2 py-1.5 text-center w-36">Status Kehadiran</th>
                        <th className="border border-black px-2 py-1.5 text-center w-44 print:hidden">Keterangan Guru (S / I)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((s, idx) => {
                        const rec = absenMap[selectedDate]?.[s.id];
                        let labelStatus = 'Tanpa Keterangan (A)';
                        let badgeClass = 'text-rose-700 font-bold';

                        if (statusHariTerpilih.isLibur) {
                          labelStatus = 'Libur';
                          badgeClass = 'text-slate-500';
                        } else if (rec?.status === 'H') {
                          labelStatus = '• Hadir';
                          badgeClass = 'text-emerald-700 font-bold';
                        } else if (rec?.status === 'S') {
                          labelStatus = 'S (Sakit)';
                          badgeClass = 'text-amber-700 font-bold';
                        } else if (rec?.status === 'I') {
                          labelStatus = 'I (Izin)';
                          badgeClass = 'text-sky-700 font-bold';
                        }

                        return (
                          <tr key={s.id}>
                            <td className="border border-black px-2 py-1.5 text-center">{idx + 1}</td>
                            <td className="border border-black px-3 py-1.5 font-semibold">{s.nama_murid}</td>
                            <td className="border border-black px-2 py-1.5 text-center">{rec?.jamMasuk || '-'}</td>
                            <td className="border border-black px-2 py-1.5 text-center">{rec?.jamPulang || '-'}</td>
                            <td className={`border border-black px-2 py-1.5 text-center ${badgeClass}`}>{labelStatus}</td>
                            <td className="border border-black px-2 py-1.5 text-center print:hidden">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => ubahStatusManual(selectedDate, s.id, 'H')}
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                    rec?.status === 'H'
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                                  }`}
                                  title="Tandai Hadir (•)"
                                >
                                  •
                                </button>
                                <button
                                  type="button"
                                  onClick={() => ubahStatusManual(selectedDate, s.id, 'S')}
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                    rec?.status === 'S'
                                      ? 'bg-amber-500 text-white border-amber-500'
                                      : 'bg-white text-slate-700 border-slate-300 hover:bg-amber-50'
                                  }`}
                                  title="Tandai Sakit"
                                >
                                  S
                                </button>
                                <button
                                  type="button"
                                  onClick={() => ubahStatusManual(selectedDate, s.id, 'I')}
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                    rec?.status === 'I'
                                      ? 'bg-sky-600 text-white border-sky-600'
                                      : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
                                  }`}
                                  title="Tandai Izin"
                                >
                                  I
                                </button>
                                {rec && (
                                  <button
                                    type="button"
                                    onClick={() => ubahStatusManual(selectedDate, s.id, 'CLEAR')}
                                    className="px-1.5 py-0.5 rounded text-[10px] text-rose-600 border border-rose-200 hover:bg-rose-50"
                                    title="Reset ke Tanpa Keterangan"
                                  >
                                    ×
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-3 text-[10px] flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-bold">Keterangan:</p>
                  <p>
                    <strong>•</strong> = Hadir (Scan QR) &nbsp;|&nbsp; <strong>S</strong> = Sakit &nbsp;|&nbsp;{' '}
                    <strong>I</strong> = Izin &nbsp;|&nbsp; <strong>A / TK</strong> = Tanpa Keterangan &nbsp;|&nbsp;{' '}
                    <strong>-</strong> = Hari Libur (Minggu / Nasional / Sekolah)
                  </p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-8 text-xs text-center" style={{ breakInside: 'avoid' }}>
                <div className="flex flex-col items-center">
                  <p>Mengetahui,</p>
                  <p>Kepala Sekolah</p>
                  {qrTtd.kepsek ? (
                    <img
                      src={qrTtd.kepsek}
                      alt="QR Tanda Tangan Kepala Sekolah"
                      className="w-16 h-16 my-1.5 border border-slate-300 p-0.5 bg-white"
                    />
                  ) : (
                    <div className="h-14" />
                  )}
                  <p className="font-bold underline">{profile?.nama_kepala_sekolah || '........................................'}</p>
                  <p>NIP. {profile?.nip_kepala_sekolah || '-'}</p>
                </div>
                <div className="flex flex-col items-center">
                  <p>Tidore, {formatDateID(todayStr)}</p>
                  <p>Guru / Wali Kelas</p>
                  {qrTtd.guru ? (
                    <img
                      src={qrTtd.guru}
                      alt="QR Tanda Tangan Guru Kelas"
                      className="w-16 h-16 my-1.5 border border-slate-300 p-0.5 bg-white"
                    />
                  ) : (
                    <div className="h-14" />
                  )}
                  <p className="font-bold underline">{profile?.nama_guru || '........................................'}</p>
                  <p>NIP. {profile?.nip || '-'}</p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
