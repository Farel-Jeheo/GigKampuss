import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  GraduationCap,
  Link2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { DatabaseSchema, JOB_CATEGORIES, JobCategory, PortfolioItem } from '../types';
import {
  formatRupiah,
  getFreelancerStats,
  getInitials,
  submitKtmVerification,
  toggleFreelancerAvailability,
  uid,
  updateFreelancerProfileData,
} from '../db/businessLogic';
import {
  SafeImage,
  VerificationStatusLabel,
  readFileAsDataUrl,
} from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';

interface FreelancerProfilePageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
}

export function FreelancerProfilePage({ db, navigate }: FreelancerProfilePageProps) {
  const { showToast } = useToast();
  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;
  const profile = currentUser
    ? db.freelancerProfiles.find((p) => p.userId === currentUser.id) || null
    : null;

  const [nama, setNama] = useState(currentUser?.nama || '');
  const [noHp, setNoHp] = useState(currentUser?.noHp && currentUser.noHp !== '-' ? currentUser.noHp : '');
  const [lokasi, setLokasi] = useState(profile?.lokasi || 'Malang');
  const [tarifMin, setTarifMin] = useState<number>(profile?.tarifMin || 75000);
  const [kampus, setKampus] = useState(profile?.kampus || '');
  const [jurusan, setJurusan] = useState(profile?.jurusan || '');
  const [semester, setSemester] = useState<number>(profile?.semester || 4);
  const [nim, setNim] = useState(profile?.nim || '');
  const [tentangSaya, setTentangSaya] = useState(profile?.tentangSaya || '');
  const [alatDikuasai, setAlatDikuasai] = useState(profile?.alatDikuasai || '');
  const [waktuPengerjaan, setWaktuPengerjaan] = useState(profile?.waktuPengerjaan || '1–3 hari kerja');
  const [tautanSosmed, setTautanSosmed] = useState(profile?.tautanSosmed || '');
  const [keahlian, setKeahlian] = useState<JobCategory[]>(profile?.keahlian || ['Desain poster']);
  const [karya, setKarya] = useState<PortfolioItem[]>(profile?.karya || []);

  // Form tambah karya baru
  const [newJudul, setNewJudul] = useState('');
  const [newDeskripsi, setNewDeskripsi] = useState('');
  const [newMode, setNewMode] = useState<'gambar' | 'tautan'>('gambar');
  const [newGambar, setNewGambar] = useState('');
  const [newTautan, setNewTautan] = useState('');

  const [ktmPreview, setKtmPreview] = useState(profile?.fotoKtm || '');

  useEffect(() => {
    if (currentUser && profile) {
      setNama(currentUser.nama);
      setNoHp(currentUser.noHp && currentUser.noHp !== '-' ? currentUser.noHp : '');
      setLokasi(profile.lokasi || 'Malang');
      setTarifMin(profile.tarifMin || 75000);
      setKampus(profile.kampus || '');
      setJurusan(profile.jurusan || '');
      setSemester(profile.semester || 4);
      setNim(profile.nim || '');
      setTentangSaya(profile.tentangSaya || '');
      setAlatDikuasai(profile.alatDikuasai || '');
      setWaktuPengerjaan(profile.waktuPengerjaan || '1–3 hari kerja');
      setTautanSosmed(profile.tautanSosmed || '');
      setKeahlian(profile.keahlian);
      setKarya(profile.karya);
      setKtmPreview(profile.fotoKtm || '');
    }
  }, [currentUser?.id, profile?.fotoKtm]);

  if (!currentUser || currentUser.peran !== 'freelancer' || !profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <h1 className="text-xl font-bold text-[#14213D] dark:text-white">
            Halaman ini khusus untuk Mahasiswa Freelancer
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Silakan masuk terlebih dahulu menggunakan akun Mahasiswa Freelancer.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login?role=freelancer')}
            className="mt-5 px-5 py-2.5 rounded-xl bg-[#FFC83D] text-[#14213D] font-bold text-sm cursor-pointer"
          >
            Masuk sebagai Mahasiswa
          </button>
        </div>
      </div>
    );
  }

  const stats = getFreelancerStats(currentUser.id, db);

  // Hitung kelengkapan profil mahasiswa
  const checklist = [
    {
      label: 'Data diri & WhatsApp aktif',
      done: Boolean(nama.trim() && noHp.trim() && lokasi.trim()),
    },
    {
      label: 'Identitas kampus (Universitas, Jurusan, NIM)',
      done: Boolean(kampus.trim() && jurusan.trim() && nim.trim()),
    },
    {
      label: 'Foto KTM mahasiswa diunggah',
      done: Boolean(profile.fotoKtm),
    },
    {
      label: 'Bio singkat, keahlian & tarif',
      done: Boolean(tentangSaya.trim() && keahlian.length >= 1 && tarifMin >= 10000),
    },
    {
      label: 'Minimal 1 contoh karya portofolio',
      done: karya.length >= 1,
    },
  ];
  const completedItems = checklist.filter((c) => c.done).length;
  const completenessPercent = Math.round((completedItems / checklist.length) * 100);

  const toggleSkill = (cat: JobCategory) => {
    setKeahlian((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleKtmFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await readFileAsDataUrl(file, 2);
    if (!res.ok || !res.dataUrl) {
      showToast(res.error || 'Gagal membaca foto KTM.', 'error');
      return;
    }
    setKtmPreview(res.dataUrl);
    const submitRes = submitKtmVerification(currentUser.id, res.dataUrl);
    showToast(submitRes.message || submitRes.error || '', submitRes.ok ? 'success' : 'error');
  };

  const handlePortfolioImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await readFileAsDataUrl(file, 2);
    if (!res.ok || !res.dataUrl) {
      showToast(res.error || 'Gagal membaca gambar karya.', 'error');
      return;
    }
    setNewGambar(res.dataUrl);
  };

  const handleAddKarya = () => {
    if (karya.length >= 10) {
      showToast('Maksimal 10 contoh karya dalam portofolio.', 'error');
      return;
    }
    if (!newJudul.trim() || !newDeskripsi.trim()) {
      showToast('Isi judul dan deskripsi singkat karya terlebih dahulu.', 'error');
      return;
    }
    if (newMode === 'gambar' && !newGambar) {
      showToast('Unggah gambar karya terlebih dahulu.', 'error');
      return;
    }
    if (newMode === 'tautan' && !newTautan.trim()) {
      showToast('Masukkan tautan karya terlebih dahulu.', 'error');
      return;
    }

    const item: PortfolioItem = {
      id: uid('karya'),
      judul: newJudul.trim(),
      deskripsi: newDeskripsi.trim(),
      gambar: newMode === 'gambar' ? newGambar : undefined,
      tautan: newMode === 'tautan' ? newTautan.trim() : undefined,
    };
    setKarya((prev) => [...prev, item]);
    setNewJudul('');
    setNewDeskripsi('');
    setNewGambar('');
    setNewTautan('');
    showToast('Contoh karya ditambahkan ke daftar. Klik "Simpan Profil Mahasiswa" untuk menyimpan.', 'info');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateFreelancerProfileData(currentUser.id, {
      nama,
      noHp,
      lokasi,
      tarifMin: Number(tarifMin),
      kampus,
      jurusan,
      semester: Number(semester),
      nim,
      tentangSaya,
      alatDikuasai,
      waktuPengerjaan,
      tautanSosmed,
      keahlian,
      karya,
    });
    showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Kartu Profil Mahasiswa */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-full bg-[#14213D] text-[#FFC83D] font-extrabold text-xl flex items-center justify-center shrink-0">
              {getInitials(nama || currentUser.nama)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-extrabold text-[#14213D] dark:text-white">
                  {nama || currentUser.nama}
                </h1>
                <VerificationStatusLabel status={profile.statusVerifikasi} />
              </div>

              <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-[#D99B00] dark:text-[#FFC83D]" />
                <span>
                  {kampus ? `${kampus}${jurusan ? ` · ${jurusan}` : ''}${semester ? ` (Semester ${semester})` : ''}` : 'Belum melengkapi asal kampus & jurusan'}
                </span>
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Star className="w-4 h-4 fill-[#FFC83D] text-[#FFC83D]" />
                  Rating: {stats.ratingRataRata > 0 ? `${stats.ratingRataRata} (${stats.jumlahUlasan})` : 'Belum ada'}
                </span>
                <span>·</span>
                <span>Pekerjaan selesai: {stats.jumlahSelesai}</span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => navigate(`/freelancer/${currentUser.id}`)}
                  className="text-[#14213D] dark:text-[#FFC83D] font-semibold hover:underline cursor-pointer"
                >
                  Lihat profil publik saya
                </button>
              </div>
            </div>
          </div>

          {/* Toggle Ketersediaan */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 shrink-0 self-start sm:self-center">
            <div>
              <p className="text-xs font-bold text-[#14213D] dark:text-white">Status Ketersediaan</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {profile.tersedia ? 'Tampil di rekomendasi klien' : 'Disembunyikan (Sibuk)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const res = toggleFreelancerAvailability(currentUser.id);
                showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                profile.tersedia
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-600 text-white hover:bg-slate-700'
              }`}
            >
              {profile.tersedia ? 'Tersedia' : 'Sibuk'}
            </button>
          </div>
        </div>

        {/* Indikator Kelengkapan Profil Mahasiswa */}
        <div className="pt-5 border-t border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between gap-3 mb-2">
            <p className="text-xs font-bold text-[#14213D] dark:text-white">
              Kelengkapan Profil Mahasiswa: {completenessPercent}%
            </p>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {completedItems} dari {checklist.length} bagian terisi
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mb-3">
            <div
              className={`h-full transition-all duration-300 ${
                completenessPercent === 100 ? 'bg-emerald-500' : 'bg-[#FFC83D]'
              }`}
              style={{ width: `${completenessPercent}%` }}
            />
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {checklist.map((item) => (
              <div
                key={item.label}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium border ${
                  item.done
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ${
                    item.done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <span className="leading-tight">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bagian 1: Verifikasi KTM */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#D99B00] dark:text-[#FFC83D]" />
              <span>Verifikasi Mahasiswa (Foto KTM)</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Foto KTM dan NIM hanya dilihat oleh Admin untuk pemeriksaan keaslian mahasiswa dan{' '}
              <strong>tidak ditampilkan</strong> di profil publik Anda.
            </p>
          </div>
        </div>

        {profile.statusVerifikasi === 'ditolak' && profile.alasanTolak && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
            <strong>Alasan penolakan admin:</strong> {profile.alasanTolak}. Silakan unggah ulang foto KTM yang jelas.
          </div>
        )}

        {profile.statusVerifikasi !== 'terverifikasi' && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
            Selama belum terverifikasi admin, profil Anda belum tampil di rekomendasi dan belum bisa menerima tawaran klien.
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-6 items-center">
          <div>
            <label className="block text-sm font-semibold mb-2">
              Unggah Foto KTM (Maks. 2 MB)
            </label>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#14213D] hover:bg-[#1d2e54] text-white text-xs font-bold cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Pilih File Foto KTM</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleKtmFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div>
            {ktmPreview ? (
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 max-w-xs">
                <SafeImage
                  src={ktmPreview}
                  alt="Preview Foto KTM Anda"
                  className="w-full h-36 object-cover"
                />
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada foto KTM yang diunggah.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bagian 2: Form Lengkap Data Diri, Identitas Kampus, Keahlian & Portofolio */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        {/* Data Diri & Identitas Kampus */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-[#D99B00] dark:text-[#FFC83D]" />
            <span>Data Diri & Identitas Mahasiswa</span>
          </h2>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Nama Lengkap</label>
              <input
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Masukkan nama lengkap"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>Nomor HP / WhatsApp</span>
              </label>
              <input
                type="tel"
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                placeholder="Contoh: 081211110001"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>Akun Google Terhubung</span>
              </label>
              <input
                type="text"
                disabled
                value={currentUser.email || '-'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Asal Kampus / Universitas</label>
              <input
                type="text"
                value={kampus}
                onChange={(e) => setKampus(e.target.value)}
                placeholder="Contoh: Universitas Brawijaya"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Jurusan / Program Studi</label>
              <input
                type="text"
                value={jurusan}
                onChange={(e) => setJurusan(e.target.value)}
                placeholder="Contoh: Desain Komunikasi Visual"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((s) => (
                    <option key={s} value={s}>
                      Sem {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">NIM (Privat)</label>
                <input
                  type="text"
                  value={nim}
                  onChange={(e) => setNim(e.target.value)}
                  placeholder="Nomor Induk"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>Kota / Kecamatan Domisili</span>
              </label>
              <input
                type="text"
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                placeholder="Contoh: Singosari, Kab. Malang"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Tarif Minimum (Rp)</label>
              <input
                type="number"
                min={10000}
                step={5000}
                value={tarifMin}
                onChange={(e) => setTarifMin(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm font-mono-num"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Mulai {formatRupiah(tarifMin || 0)}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Estimasi Pengerjaan</span>
              </label>
              <input
                type="text"
                value={waktuPengerjaan}
                onChange={(e) => setWaktuPengerjaan(e.target.value)}
                placeholder="Contoh: 1–3 hari kerja"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Tentang Saya / Ringkasan Pengalaman
            </label>
            <textarea
              rows={3}
              value={tentangSaya}
              onChange={(e) => setTentangSaya(e.target.value)}
              placeholder="Ceritakan pengalaman kuliah atau proyek yang pernah Anda kerjakan untuk membantu UMKM..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1">
                <Wrench className="w-3.5 h-3.5 text-slate-400" />
                <span>Aplikasi / Alat yang Dikuasai</span>
              </label>
              <input
                type="text"
                value={alatDikuasai}
                onChange={(e) => setAlatDikuasai(e.target.value)}
                placeholder="Contoh: Canva, Figma, Photoshop, CapCut"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Tautan Instagram / Portofolio Luar (Opsional)</span>
              </label>
              <input
                type="url"
                value={tautanSosmed}
                onChange={(e) => setTautanSosmed(e.target.value)}
                placeholder="https://instagram.com/username"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold mb-2">
              Kategori Keahlian (Pilih minimal 1):
            </p>
            <div className="flex flex-wrap gap-2">
              {JOB_CATEGORIES.map((cat) => {
                const active = keahlian.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleSkill(cat)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                        : 'border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Portofolio Karya (1-10) */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#14213D] dark:text-white">
              Contoh Karya Portofolio ({karya.length} / 10 — Wajib minimal 1)
            </h2>
          </div>

          {karya.length > 0 && (
            <div className="grid sm:grid-cols-2 gap-4">
              {karya.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex gap-3 bg-[#F8F9FA] dark:bg-slate-800/50"
                >
                  {item.gambar && (
                    <SafeImage
                      src={item.gambar}
                      alt={item.judul}
                      className="w-20 h-20 rounded-lg object-cover shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm truncate">{item.judul}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">
                      {item.deskripsi}
                    </p>
                    {item.tautan && (
                      <p className="text-[11px] text-slate-500 truncate mt-1">{item.tautan}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setKarya((prev) => prev.filter((k) => k.id !== item.id))}
                    className="text-rose-600 hover:text-rose-800 self-start p-1 cursor-pointer"
                    aria-label="Hapus karya"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Tambah Karya Baru */}
          <div className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
            <p className="text-xs font-bold">Tambah Contoh Karya Baru</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={newJudul}
                onChange={(e) => setNewJudul(e.target.value)}
                placeholder="Judul karya (Contoh: Poster Promo Bakso Singosari)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setNewMode('gambar')}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    newMode === 'gambar'
                      ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : 'border border-slate-300 dark:border-slate-600'
                  }`}
                >
                  Gambar
                </button>
                <button
                  type="button"
                  onClick={() => setNewMode('tautan')}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    newMode === 'tautan'
                      ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : 'border border-slate-300 dark:border-slate-600'
                  }`}
                >
                  Tautan
                </button>
              </div>
            </div>
            <input
              type="text"
              value={newDeskripsi}
              onChange={(e) => setNewDeskripsi(e.target.value)}
              placeholder="Deskripsi singkat tentang karya ini..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
            />
            {newMode === 'gambar' ? (
              <div className="flex items-center gap-3">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePortfolioImageChange}
                  className="text-xs"
                />
                {newGambar && <span className="text-xs text-emerald-600 font-semibold">Gambar siap</span>}
              </div>
            ) : (
              <input
                type="url"
                value={newTautan}
                onChange={(e) => setNewTautan(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
              />
            )}
            <button
              type="button"
              onClick={handleAddKarya}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#14213D] dark:border-slate-500 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambahkan ke portofolio</span>
            </button>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Profil Mahasiswa</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
