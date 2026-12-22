import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { Card, Button, Input, SectionTitle, Alert, EmptyState, Spinner } from '@/components/ui';
import { Users, Plus, Trash2, Pencil, Save, X, Copy, Check, ExternalLink } from 'lucide-react';

interface Student {
  id: string;
  nama_murid: string;
  kelas: string;
  nama_madrasah: string;
  wa_ortu: string;
}

interface Row {
  nama_murid: string;
  ttl: string;
  nisn: string;
  agama: string;
  wa_ortu: string;
}

interface ExtraMuridInfo {
  ttl?: string;
  nisn?: string;
  agama?: string;
}

interface TeacherRef {
  id: string;
  class_code: string;
  kelas?: string;
  nama_madrasah?: string;
}

const AGAMA_OPTIONS = [
  'Islam',
  'Kristen Protestan',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
];

const EXTRA_STORAGE_KEY = 'kaih_murid_extra_v1';

function encodeExtraToMadrasah(baseMadrasah: string, info: ExtraMuridInfo): string {
  const payload = JSON.stringify({
    ttl: info.ttl || '',
    nisn: info.nisn || '',
    agama: info.agama || 'Islam',
  });
  return `${baseMadrasah}__EXTRA__${payload}`;
}

export function parseExtraFromMadrasah(rawMadrasah?: string, studentId?: string): ExtraMuridInfo {
  if (rawMadrasah && rawMadrasah.includes('__EXTRA__')) {
    try {
      const jsonPart = rawMadrasah.split('__EXTRA__')[1];
      const parsed = JSON.parse(jsonPart);
      return {
        ttl: parsed.ttl || '',
        nisn: parsed.nisn || '',
        agama: parsed.agama || 'Islam',
      };
    } catch {
      // Lanjut cek localStorage
    }
  }
  if (studentId) {
    try {
      const raw = localStorage.getItem(EXTRA_STORAGE_KEY);
      if (raw) return JSON.parse(raw)[studentId] || { agama: 'Islam' };
    } catch {
      // Abaikan
    }
  }
  return { agama: 'Islam' };
}

function readExtraMap(): Record<string, ExtraMuridInfo> {
  try {
    const raw = localStorage.getItem(EXTRA_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeExtraMap(nextMap: Record<string, ExtraMuridInfo>) {
  try {
    localStorage.setItem(EXTRA_STORAGE_KEY, JSON.stringify(nextMap));
  } catch {
    // Abaikan
  }
}

const emptyRow: Row = { nama_murid: '', ttl: '', nisn: '', agama: 'Islam', wa_ortu: '' };

export default function DataMurid() {
  const [students, setStudents] = useState<Student[]>([]);
  const [extraMap, setExtraMap] = useState<Record<string, ExtraMuridInfo>>(() => readExtraMap());
  const [teachers, setTeachers] = useState<TeacherRef[]>([]);
  const [teacherId, setTeacherId] = useState<string>('');
  const [rows, setRows] = useState<Row[]>([{ ...emptyRow }]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRow, setEditRow] = useState<Row>(emptyRow);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [copied, setCopied] = useState(false);

  const activeTeacher = useMemo(() => teachers.find((t) => t.id === teacherId), [teachers, teacherId]);

  const load = useCallback(async () => {
    setLoading(true);
    const [tRes, sRes] = await Promise.all([
      supabase.from('teachers').select('*').order('created_at'),
      supabase.from('students').select('id, nama_murid, kelas, nama_madrasah, wa_ortu').order('nama_murid'),
    ]);
    if (tRes.error) setError(tRes.error.message);
    else {
      setTeachers(tRes.data ?? []);
      if (tRes.data?.length && !teacherId) setTeacherId(tRes.data[0].id);
    }
    if (sRes.error) {
      setError(sRes.error.message);
      setExtraMap(readExtraMap());
    } else {
      const list = sRes.data ?? [];
      setStudents(list);
      const mergedMap: Record<string, ExtraMuridInfo> = { ...readExtraMap() };
      for (const st of list) {
        mergedMap[st.id] = parseExtraFromMadrasah(st.nama_madrasah, st.id);
      }
      writeExtraMap(mergedMap);
      setExtraMap(mergedMap);
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function updateRow(i: number, key: keyof Row, value: string) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setOk('');
    if (!teacherId) {
      setError('Tambahkan Data Guru terlebih dahulu di menu Data Guru.');
      return;
    }
    const valid = rows.filter((r) => r.nama_murid.trim());
    if (valid.length === 0) {
      setError('Isi minimal satu nama murid.');
      return;
    }
    const badWa = valid.find((r) => r.wa_ortu && !/^62\d{8,13}$/.test(r.wa_ortu.replace(/[^0-9]/g, '')));
    if (badWa) {
      setError('Nomor WA Orang Tua harus format angka diawali 62, contoh: 6281234567890.');
      return;
    }
    setSaving(true);
    const baseSekolah = activeTeacher?.nama_madrasah?.trim() || '';
    const payload = valid.map((r) => {
      const info: ExtraMuridInfo = {
        ttl: r.ttl.trim(),
        nisn: r.nisn.replace(/[^0-9]/g, '').trim(),
        agama: r.agama || 'Islam',
      };
      return {
        teacher_id: teacherId,
        nama_murid: r.nama_murid.trim(),
        kelas: activeTeacher?.kelas?.trim() || '',
        nama_madrasah: encodeExtraToMadrasah(baseSekolah, info),
        wa_ortu: r.wa_ortu.replace(/[^0-9]/g, ''),
      };
    });
    const { data: inserted, error: err } = await supabase
      .from('students')
      .insert(payload)
      .select('id, nama_murid');
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }

    if (inserted && inserted.length > 0) {
      const nextMap = { ...readExtraMap() };
      inserted.forEach((item, idx) => {
        nextMap[item.id] = {
          ttl: valid[idx]?.ttl.trim() || '',
          nisn: valid[idx]?.nisn.replace(/[^0-9]/g, '').trim() || '',
          agama: valid[idx]?.agama || 'Islam',
        };
      });
      writeExtraMap(nextMap);
      setExtraMap(nextMap);
    }

    setRows([{ ...emptyRow }]);
    setOk(`${payload.length} murid berhasil disimpan.`);
    load();
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!editRow.nama_murid.trim() || !editingId) {
      setError('Nama murid wajib diisi.');
      return;
    }
    const wa = editRow.wa_ortu.replace(/[^0-9]/g, '');
    if (wa && !/^62\d{8,13}$/.test(wa)) {
      setError('Nomor WA Orang Tua harus format angka diawali 62, contoh: 6281234567890.');
      return;
    }
    const cleanTtl = editRow.ttl.trim();
    const cleanNisn = editRow.nisn.replace(/[^0-9]/g, '').trim();
    const cleanAgama = editRow.agama || 'Islam';
    const baseSekolah = activeTeacher?.nama_madrasah?.trim() || '';

    const { error: err } = await supabase
      .from('students')
      .update({
        nama_murid: editRow.nama_murid.trim(),
        nama_madrasah: encodeExtraToMadrasah(baseSekolah, {
          ttl: cleanTtl,
          nisn: cleanNisn,
          agama: cleanAgama,
        }),
        wa_ortu: wa,
      })
      .eq('id', editingId);
    if (err) {
      setError(err.message);
      return;
    }

    const nextMap = { ...readExtraMap() };
    nextMap[editingId] = { ttl: cleanTtl, nisn: cleanNisn, agama: cleanAgama };
    writeExtraMap(nextMap);
    setExtraMap(nextMap);

    setEditingId(null);
    load();
  }
  async function handleDelete(id: string) {
    if (!window.confirm('Hapus murid ini beserta foto dan laporannya?')) return;
    const { error } = await supabase.from('students').delete().eq('id', id);
    if (error) setError(error.message);
    const nextMap = { ...readExtraMap() };
    delete nextMap[id];
    writeExtraMap(nextMap);
    setExtraMap(nextMap);
    load();
  }

  async function copyLink() {
    if (!activeTeacher) return;
    const url = `${window.location.origin}/kelas/${activeTeacher.class_code}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {teachers.length > 0 && (
        <Card>
          <SectionTitle
            icon={<ExternalLink className="w-5 h-5" />}
            title="Link Khusus Kelas"
            subtitle="Salin dan bagikan ke grup WhatsApp orang tua. Murid cukup memilih namanya, tanpa login."
          />
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  Kelas ({t.class_code})
                </option>
              ))}
            </select>
            <Button onClick={copyLink} className="sm:w-auto">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Link tersalin!' : 'Salin Link Khusus Kelas'}
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <SectionTitle
          icon={<Users className="w-5 h-5" />}
          title="Tambah Murid"
          subtitle="Klik + Murid untuk menambah beberapa murid sekaligus, lalu Simpan."
        />
        <form onSubmit={handleSave} className="space-y-4">
          {rows.map((r, i) => (
            <div key={i} className="grid sm:grid-cols-2 lg:grid-cols-[1.3fr_1.2fr_1fr_1fr_1.1fr_auto] gap-3 items-start p-3 rounded-xl bg-emerald-50/50 border border-emerald-100">
              <Input label={`Nama Murid ${i + 1}`} value={r.nama_murid} onChange={(v) => updateRow(i, 'nama_murid', v)} placeholder="Nama lengkap murid" />
              <Input label="TTL (Tempat, Tgl Lahir)" value={r.ttl} onChange={(v) => updateRow(i, 'ttl', v)} placeholder="Tidore, 12 Mei 2016" />
              <Input label="NISN" value={r.nisn} onChange={(v) => updateRow(i, 'nisn', v)} placeholder="0165432198" />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Agama</label>
                <select
                  value={r.agama}
                  onChange={(e) => updateRow(i, 'agama', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {AGAMA_OPTIONS.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>
              <Input label="No. WA Orang Tua" value={r.wa_ortu} onChange={(v) => updateRow(i, 'wa_ortu', v)} placeholder="6281234567890" hint="Format angka, awali 62" />
              <button
                type="button"
                onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))}
                disabled={rows.length === 1}
                className="p-2.5 mt-6 rounded-xl text-red-500 hover:bg-red-50 disabled:opacity-30 transition justify-self-start lg:justify-self-center"
                title="Hapus baris ini"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {error && <Alert kind="error" message={error} />}
          {ok && <Alert kind="success" message={ok} />}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setRows((p) => [...p, { ...emptyRow }])}>
              <Plus className="w-4 h-4" /> Murid
            </Button>
            <Button type="submit" disabled={saving}>
              <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        </form>
      </Card>

      {loading ? (
        <Spinner />
      ) : students.length === 0 ? (
        <Card>
          <EmptyState icon={<Users className="w-7 h-7" />} title="Belum ada murid" subtitle="Tambahkan murid melalui formulir di atas." />
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <SectionTitle icon={<Users className="w-5 h-5" />} title={`Daftar Murid (${students.length})`} />
          <div className="divide-y divide-slate-100">
            <div className="hidden md:grid md:grid-cols-[1.4fr_1.2fr_1fr_1fr_1.1fr_auto] gap-3 py-2.5 text-xs font-semibold text-slate-500 border-b border-slate-200">
              <div>Nama Murid</div>
              <div>TTL</div>
              <div>NISN</div>
              <div>Agama</div>
              <div>No. WA Ortu</div>
              <div className="text-right">Aksi</div>
            </div>
            {students.map((s) =>
              editingId === s.id ? (
                <div key={s.id} className="py-3">
                  <form onSubmit={handleUpdate} className="grid sm:grid-cols-3 gap-3">
                    <Input label="Nama Murid" value={editRow.nama_murid} onChange={(v) => setEditRow({ ...editRow, nama_murid: v })} />
                    <Input label="TTL (Tempat, Tgl Lahir)" value={editRow.ttl} onChange={(v) => setEditRow({ ...editRow, ttl: v })} />
                    <Input label="NISN" value={editRow.nisn} onChange={(v) => setEditRow({ ...editRow, nisn: v })} />
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Agama</label>
                      <select
                        value={editRow.agama}
                        onChange={(e) => setEditRow({ ...editRow, agama: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        {AGAMA_OPTIONS.map((ag) => (
                          <option key={ag} value={ag}>
                            {ag}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Input label="No. WA Ortu" value={editRow.wa_ortu} onChange={(v) => setEditRow({ ...editRow, wa_ortu: v })} />
                    <div className="sm:col-span-3 flex gap-2">
                      <Button type="submit">
                        <Save className="w-4 h-4" /> Simpan
                      </Button>
                      <Button variant="secondary" onClick={() => setEditingId(null)}>
                        <X className="w-4 h-4" /> Batal
                      </Button>
                    </div>
                  </form>
                </div>
              ) : (
                <div key={s.id} className="grid grid-cols-1 md:grid-cols-[1.4fr_1.2fr_1fr_1fr_1.1fr_auto] gap-2 md:gap-3 py-3 items-center text-sm hover:bg-emerald-50/40 transition">
                  <div className="font-semibold text-slate-800">{s.nama_murid}</div>
                  <div className="text-slate-600">{extraMap[s.id]?.ttl || '-'}</div>
                  <div className="text-slate-600 font-mono text-xs">{extraMap[s.id]?.nisn || '-'}</div>
                  <div className="text-slate-600">{extraMap[s.id]?.agama || 'Islam'}</div>
                  <div className="text-slate-600">{s.wa_ortu || '-'}</div>
                  <div className="flex gap-1 justify-end">
                    <button
                      onClick={() => {
                        setEditingId(s.id);
                        setEditRow({
                          nama_murid: s.nama_murid,
                          ttl: extraMap[s.id]?.ttl || '',
                          nisn: extraMap[s.id]?.nisn || '',
                          agama: extraMap[s.id]?.agama || 'Islam',
                          wa_ortu: s.wa_ortu,
                        });
                      }}
                      className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50 transition"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(s.id)} className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition" title="Hapus">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
