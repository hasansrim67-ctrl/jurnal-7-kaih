export interface TeacherProfile {
  id: string;
  nama_madrasah: string;
  alamat_sekolah: string;
  kelas: string;
  nama_guru: string;
  nip: string;
  nama_kepala_sekolah: string;
  nip_kepala_sekolah: string;
  class_code: string;
}

export interface TeacherFormState {
  nama_madrasah: string;
  alamat_sekolah: string;
  kelas: string;
  nama_guru: string;
  nip: string;
  nama_kepala_sekolah: string;
  nip_kepala_sekolah: string;
}

export const emptyTeacherForm: TeacherFormState = {
  nama_madrasah: '',
  alamat_sekolah: '',
  kelas: '',
  nama_guru: '',
  nip: '',
  nama_kepala_sekolah: '',
  nip_kepala_sekolah: '',
};

export function teacherFormFromProfile(profile: TeacherProfile): TeacherFormState {
  return {
    nama_madrasah: profile.nama_madrasah,
    alamat_sekolah: profile.alamat_sekolah,
    kelas: profile.kelas,
    nama_guru: profile.nama_guru,
    nip: profile.nip,
    nama_kepala_sekolah: profile.nama_kepala_sekolah,
    nip_kepala_sekolah: profile.nip_kepala_sekolah,
  };
}
