import QRCode from 'qrcode';
import type { TeacherProfile } from '@/lib/teacherProfile';

const QR_OPTIONS: QRCode.QRCodeToDataURLOptions = {
  errorCorrectionLevel: 'M',
  margin: 2,
  width: 220,
  color: {
    dark: '#123b32',
    light: '#ffffff',
  },
};

export function teacherSignaturePayload(profile: TeacherProfile): string {
  return JSON.stringify({
    type: '7KAIH_DIGITAL_SIGNATURE',
    version: 1,
    role: 'wali_kelas',
    nama_lengkap_guru: profile.nama_guru,
    nip_guru: profile.nip,
    nama_sekolah: profile.nama_madrasah,
    kelas: profile.kelas,
  });
}

export function headmasterSignaturePayload(profile: TeacherProfile): string {
  return JSON.stringify({
    type: '7KAIH_DIGITAL_SIGNATURE',
    version: 1,
    role: 'kepala_sekolah',
    nama_kepala_sekolah: profile.nama_kepala_sekolah,
    nip_kepala_sekolah: profile.nip_kepala_sekolah,
    nama_sekolah: profile.nama_madrasah,
  });
}

export async function createTeacherQrCodes(profile: TeacherProfile): Promise<{ guru: string; kepala: string }> {
  const [guru, kepala] = await Promise.all([
    QRCode.toDataURL(teacherSignaturePayload(profile), QR_OPTIONS),
    QRCode.toDataURL(headmasterSignaturePayload(profile), QR_OPTIONS),
  ]);
  return { guru, kepala };
}
