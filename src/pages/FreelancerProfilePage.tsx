import React, { useEffect, useState } from 'react';
import {
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { DatabaseSchema, JOB_CATEGORIES, JobCategory, PortfolioItem } from '../types';
import {
  formatRupiah,
  getFreelancerStats,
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
  const [lokasi, setLokasi] = useState(profile?.lokasi || 'Malang');
  const [tarifMin, setTarifMin] = useState<number>(profile?.tarifMin || 75000);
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
      setLokasi(profile.lokasi);
      setTarifMin(profile.tarifMin);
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
            Silakan masuk dengan akun Mahasiswa Freelancer atau gunakan Pengalih Peran Demo.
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
    showToast('Contoh karya ditambahkan ke daftar. Jangan lupa klik "Simpan Profil".', 'info');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateFreelancerProfileData(currentUser.id, {
      nama,
      lokasi,
      tarifMin: Number(tarifMin),
      keahlian,
      karya,
    });
    showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Ringkasan & Status Ketersediaan */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold text-[#14213D] dark:text-white">
              Profil & Portofolio Mahasiswa
            </h1>
            <VerificationStatusLabel status={profile.statusVerifikasi} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-300">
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

        {/* Toggle Ketersediaan */}
        <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 shrink-0">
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

      {/* Bagian 1: Verifikasi KTM */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#D99B00] dark:text-[#FFC83D]" />
              <span>Verifikasi Mahasiswa (Foto KTM)</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Foto KTM hanya bisa dilihat oleh Admin untuk pemeriksaan dan <strong>tidak ditampilkan</strong> di profil publik Anda.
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

      {/* Bagian 2: Form Edit Profil & Portofolio (1-10 karya) */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6"
      >
        <h2 className="text-lg font-bold text-[#14213D] dark:text-white">
          Informasi Jasa & Portofolio
        </h2>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Nama Lengkap</label>
            <input
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Kota / Lokasi</label>
            <input
              type="text"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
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

        {/* Portofolio Daftar (1-10) */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#14213D] dark:text-white">
              Contoh Karya Portofolio ({karya.length} / 10 — Wajib minimal 1)
            </h3>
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
                placeholder="Judul karya (Contoh: Poster Promo Warung Kopi)"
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
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Perubahan Profil</span>
          </button>
        </div>
      </form>
    </div>
  );
}
