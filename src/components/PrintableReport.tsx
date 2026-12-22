import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { HABITS, formatDateID, weekRangeLabel } from '@/lib/weeks';
import type { TeacherProfile } from '@/lib/teacherProfile';
import type { Scores } from '@/lib/reportGenerator';

interface StudentInfo {
  id?: string;
  nama_murid: string;
  kelas: string;
  nama_madrasah?: string;
}

interface ReportInfo {
  week_start: string;
  scores: Scores;
  total_score: number;
  narrative: string;
}

export interface PrintableReportData {
  profile: TeacherProfile;
  qrCodes: { guru: string; kepala: string } | null;
  student: StudentInfo;
  report: ReportInfo | null;
  dailyDate: string;
  recommendation: string;
}

function getAgamaFromStudent(student: StudentInfo): string {
  if (student.nama_madrasah && student.nama_madrasah.includes('__EXTRA__')) {
    try {
      return JSON.parse(student.nama_madrasah.split('__EXTRA__')[1])?.agama || 'Islam';
    } catch {
      // Lanjut cek localStorage
    }
  }
  if (student.id) {
    try {
      const raw = localStorage.getItem('kaih_murid_extra_v1');
      if (raw) return JSON.parse(raw)[student.id]?.agama || 'Islam';
    } catch {
      // Abaikan
    }
  }
  return 'Islam';
}

function salamSesuaiJam(): string {
  const jam = new Date().getHours();
  if (jam >= 4 && jam < 11) return 'Selamat Pagi';
  if (jam >= 11 && jam < 15) return 'Selamat Siang';
  if (jam >= 15 && jam < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

function bersihkanSalamNonIslam(teks: string, agama: string): string {
  if (!teks) return '';
  if (!agama || agama.trim().toLowerCase() === 'islam') return teks;
  const salam = salamSesuaiJam();
  return teks
    .replace(/Assalamu['’`]?alaikum\s*(Wr\.?\s*Wb\.?)?/gi, salam)
    .replace(/insya\s+Allah/gi, 'semoga')
    .replace(/Barakallahu\s+fiikum\.?/gi, 'Terima kasih atas kerja samanya.');
}

async function imageToDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string) || url);
    reader.onerror = () => resolve(url);
    reader.readAsDataURL(blob);
  });
}

export function PrintableReport({ data }: { data: PrintableReportData }) {
  const { profile, qrCodes, student, report, dailyDate, recommendation } = data;
  const [logos, setLogos] = useState<{ tikep: string; tutwuri: string }>({
    tikep: '/LAMBANG_TIKEP.png',
    tutwuri: '/Tutwuri.png',
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      imageToDataUrl('/LAMBANG_TIKEP.png').catch(() => '/LAMBANG_TIKEP.png'),
      imageToDataUrl('/Tutwuri.png').catch(() => '/Tutwuri.png'),
    ]).then(([tikep, tutwuri]) => {
      if (active) setLogos({ tikep, tutwuri });
    });
    return () => {
      active = false;
    };
  }, []);

  const agama = getAgamaFromStudent(student);
  const cleanNarrative = report ? bersihkanSalamNonIslam(report.narrative, agama) : '';
  const cleanRecommendation = bersihkanSalamNonIslam(recommendation, agama);

  const reportContent = (
    <>
      <style>{`
        @media screen {
          .portal-print-sheet {
            display: none !important;
          }
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            overflow: visible !important;
          }
          #root {
            display: none !important;
          }
          .portal-print-sheet {
            display: block !important;
            position: static !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            visibility: visible !important;
          }
          .portal-print-sheet * {
            visibility: visible !important;
          }
        }
      `}</style>

      <article className="printable-report portal-print-sheet">
        <div className="print-kop-row">
          <img
            src={logos.tikep}
            alt="Lambang Kota Tidore Kepulauan"
            className="print-kop-logo"
          />

          <div className="print-report-heading" style={{ flex: 1, textAlign: 'center' }}>
            <p className="print-report-kicker">PEMERINTAH KOTA TIDORE KEPULAUAN</p>
            <p className="print-report-department">D I N A S&nbsp;&nbsp;P E N D I D I K A N</p>
            <p className="print-report-school">{profile.nama_madrasah}</p>
            <p className="print-report-address">{profile.alamat_sekolah || '-'}</p>
          </div>

          <img
            src={logos.tutwuri}
            alt="Lambang Tut Wuri Handayani"
            className="print-kop-logo"
          />
        </div>

        <div className="print-report-rule" />
        <h1 className="print-report-title">LAPORAN JURNAL PEMANTAUAN TUJUH KEBIASAAN ANAK INDONESIA HEBAT</h1>

        <section className="print-report-student">
          <div><span>Nama Murid</span><strong>{student.nama_murid}</strong></div>
          <div><span>Kelas</span><strong>{student.kelas || profile.kelas}</strong></div>
          <div><span>Tanggal Cetak</span><strong>{formatDateID(dailyDate)}</strong></div>
          <div><span>Periode Mingguan</span><strong>{report ? weekRangeLabel(report.week_start) : 'Belum diarsipkan'}</strong></div>
        </section>

        <section className="print-report-section">
          <div className="print-report-section-title">
            <h2>Laporan Mingguan</h2>
            <strong>{report ? `${report.total_score}/49 poin` : 'Belum tersedia'}</strong>
          </div>
          {report ? (
            <>
              <div className="print-score-grid">
                {HABITS.map((habit, index) => (
                  <div key={habit}><span>{habit}</span><strong>{report.scores[String(index + 1)] ?? 0}/7</strong></div>
                ))}
              </div>
              <p className="print-report-narrative">{cleanNarrative}</p>
            </>
          ) : (
            <p className="print-report-muted">Laporan mingguan belum dibuat. Guru dapat membuat arsip dari menu Laporan Mingguan.</p>
          )}
        </section>

        <section className="print-report-section">
          <div className="print-report-section-title">
            <h2>Rekomendasi AI</h2>
            <strong>Evaluasi &amp; Saran Pembinaan</strong>
          </div>
          <div className="print-report-recommendation">{cleanRecommendation || 'Belum ada rekomendasi.'}</div>
        </section>

        <section className="print-signature-section">
          <div className="print-signature-block">
            <p>Mengetahui,</p>
            <p className="print-signature-role">Kepala Sekolah</p>
            {qrCodes?.kepala && <img src={qrCodes.kepala} alt="QR tanda tangan Kepala Sekolah" className="print-signature-qr" />}
            <strong>{profile.nama_kepala_sekolah}</strong>
            <span>NIP. {profile.nip_kepala_sekolah || '-'}</span>
          </div>
          <div className="print-signature-block">
            <p>{profile.nama_madrasah}, {formatDateID(dailyDate)}</p>
            <p className="print-signature-role">Wali Kelas</p>
            {qrCodes?.guru && <img src={qrCodes.guru} alt="QR tanda tangan Wali Kelas" className="print-signature-qr" />}
            <strong>{profile.nama_guru}</strong>
            <span>NIP. {profile.nip || '-'}</span>
          </div>
        </section>
        <p className="print-report-footer">Dokumen ini memuat QR-Code validasi tanda tangan digital. Hak Cipta Dilindungi 2026.</p>
      </article>
    </>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(reportContent, document.body);
}
