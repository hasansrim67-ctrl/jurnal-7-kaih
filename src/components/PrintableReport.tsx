import { HABITS, formatDateID, weekRangeLabel } from '@/lib/weeks';
import type { TeacherProfile } from '@/lib/teacherProfile';
import type { Scores } from '@/lib/reportGenerator';
import lambangTikep from '../assets/LAMBANG_TIKEP.png';
import lambangTutwuri from '../assets/Tutwuri.png';

interface StudentInfo {
  nama_murid: string;
  kelas: string;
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

export function PrintableReport({ data }: { data: PrintableReportData }) {
  const { profile, qrCodes, student, report, dailyDate, recommendation } = data;

  return (
    <article className="printable-report">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 12mm;
          }
          body, html {
            height: auto !important;
            overflow: visible !important;
          }
          .printable-report {
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
        }
      `}</style>

      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          width: '100%',
          paddingBottom: '8px',
        }}
      >
        <img
          src={lambangTikep}
          alt="Lambang Kota Tidore Kepulauan"
          style={{
            display: 'block',
            width: '68px',
            height: '68px',
            objectFit: 'contain',
            flexShrink: 0,
          }}
        />

        <div className="print-report-heading" style={{ flex: 1, textAlign: 'center' }}>
          <p className="print-report-kicker">PEMERINTAH KOTA TIDORE KEPULAUAN</p>
          <p className="print-report-department">D I N A S&nbsp;&nbsp;P E N D I D I K A N</p>
          <p className="print-report-school">{profile.nama_madrasah}</p>
          <p className="print-report-address">{profile.alamat_sekolah || '-'}</p>
        </div>

        <img
          src={lambangTutwuri}
          alt="Lambang Tut Wuri Handayani"
          style={{
            display: 'block',
            width: '68px',
            height: '68px',
            objectFit: 'contain',
            flexShrink: 0,
          }}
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
            <p className="print-report-narrative">{report.narrative}</p>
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
        <div className="print-report-recommendation">{recommendation || 'Belum ada rekomendasi.'}</div>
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
  );
}
