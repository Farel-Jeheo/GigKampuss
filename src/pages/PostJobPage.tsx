import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Eye,
  FileEdit,
  Lock,
  MapPin,
  Save,
  Send,
  Star,
  X,
} from 'lucide-react';
import { DatabaseSchema, JOB_CATEGORIES, Job, JobBrief, JobCategory } from '../types';
import {
  approveJobBrief,
  formatRupiah,
  generateStructuredBriefFromInput,
  getFreelancerStats,
  getInitials,
  getRecommendationsForJob,
  RecommendedFreelancer,
  saveJobDraft,
  sendOfferToFreelancer,
} from '../db/businessLogic';
import { VerificationStatusLabel } from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';

interface PostJobPageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
  initialJobId?: string;
}

export function PostJobPage({ db, navigate, initialJobId }: PostJobPageProps) {
  const { showToast } = useToast();
  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  const [activeJobId, setActiveJobId] = useState<string | undefined>(initialJobId);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 fields
  const [kategori, setKategori] = useState<JobCategory>('Desain poster');
  const [kebutuhanTeks, setKebutuhanTeks] = useState('');
  const [budget, setBudget] = useState<number>(Math.max(db.settings.budgetMin, 150000));
  const [tenggatHari, setTenggatHari] = useState<number>(4);
  const [lokasi, setLokasi] = useState('');

  // Step 2 brief fields
  const [hasilAkhir, setHasilAkhir] = useState('');
  const [jumlahRevisi, setJumlahRevisi] = useState<number>(2);
  const [bahanKlien, setBahanKlien] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [profileModalUserId, setProfileModalUserId] = useState<string | null>(null);

  const activeJob: Job | undefined = activeJobId
    ? db.jobs.find((j) => j.id === activeJobId)
    : undefined;

  useEffect(() => {
    if (initialJobId) {
      const found = db.jobs.find((j) => j.id === initialJobId);
      if (found) {
        setActiveJobId(found.id);
        setKategori(found.kategori);
        setKebutuhanTeks(found.kebutuhanTeks);
        setBudget(found.brief.budget);
        setTenggatHari(found.brief.tenggatHari);
        setLokasi(found.lokasi || '');
        setHasilAkhir(found.brief.hasilAkhir);
        setJumlahRevisi(found.brief.jumlahRevisi);
        setBahanKlien(found.brief.bahanKlien);
        setStep(found.briefDisetujui ? 3 : 1);
      }
    }
  }, [initialJobId, db.jobs]);

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <h1 className="text-2xl font-bold text-[#14213D] dark:text-white">
            Masuk terlebih dahulu untuk memposting kebutuhan
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Kami membutuhkan nomor HP Anda agar bisa menghubungi Anda saat mahasiswa menerima tawaran.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login?next=/post-job')}
            className="mt-6 px-6 py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer"
          >
            Masuk dengan Nomor HP
          </button>
        </div>
      </div>
    );
  }

  if (currentUser.peran !== 'klien') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <h1 className="text-xl font-bold text-[#14213D] dark:text-white">
            Halaman ini khusus untuk akun Klien (UMKM)
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Anda sedang masuk sebagai {currentUser.peran}. Gunakan menu Pekerjaan untuk mencari atau mengelola pesanan yang tersedia.
          </p>
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="mt-5 px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-sm font-semibold cursor-pointer"
          >
            Kembali ke Pekerjaan
          </button>
        </div>
      </div>
    );
  }

  const clientDrafts = db.jobs.filter(
    (j) => j.klienId === currentUser.id && (j.status === 'Draf' || j.status === 'Terbuka')
  );

  const loadJobIntoForm = (job: Job) => {
    setActiveJobId(job.id);
    setKategori(job.kategori);
    setKebutuhanTeks(job.kebutuhanTeks);
    setBudget(job.brief.budget);
    setTenggatHari(job.brief.tenggatHari);
    setLokasi(job.lokasi || '');
    setHasilAkhir(job.brief.hasilAkhir);
    setJumlahRevisi(job.brief.jumlahRevisi);
    setBahanKlien(job.brief.bahanKlien);
    setErrorMsg('');
    setStep(job.briefDisetujui ? 3 : 2);
  };

  const buildBriefObj = (): JobBrief => ({
    hasilAkhir: hasilAkhir.trim(),
    jumlahRevisi: Number(jumlahRevisi),
    tenggatHari: Number(tenggatHari),
    budget: Number(budget),
    bahanKlien: bahanKlien.trim(),
  });

  const handleSaveDraft = () => {
    setErrorMsg('');
    const res = saveJobDraft(
      currentUser.id,
      {
        kategori,
        kebutuhanTeks,
        lokasi,
        brief: buildBriefObj(),
      },
      activeJobId
    );
    if (!res.ok || !res.data) {
      setErrorMsg(res.error || 'Gagal menyimpan draf.');
      showToast(res.error || 'Gagal menyimpan draf.', 'error');
      return;
    }
    setActiveJobId(res.data.id);
    showToast(res.message || 'Draf tersimpan.', 'success');
  };

  const handleContinueToBrief = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const generated = generateStructuredBriefFromInput(
      kategori,
      kebutuhanTeks,
      budget,
      tenggatHari
    );
    const nextHasilAkhir = hasilAkhir.trim() || generated.hasilAkhir;
    const nextBahanKlien = bahanKlien.trim() || generated.bahanKlien;
    const nextRevisi = hasilAkhir.trim() ? jumlahRevisi : generated.jumlahRevisi;

    const res = saveJobDraft(
      currentUser.id,
      {
        kategori,
        kebutuhanTeks,
        lokasi,
        brief: {
          hasilAkhir: nextHasilAkhir,
          jumlahRevisi: Number(nextRevisi),
          tenggatHari: Number(tenggatHari),
          budget: Number(budget),
          bahanKlien: nextBahanKlien,
        },
      },
      activeJobId
    );
    if (!res.ok || !res.data) {
      setErrorMsg(res.error || 'Periksa kembali isian kebutuhan Anda.');
      return;
    }
    setActiveJobId(res.data.id);
    if (!hasilAkhir.trim()) setHasilAkhir(nextHasilAkhir);
    if (!bahanKlien.trim()) setBahanKlien(nextBahanKlien);
    if (!hasilAkhir.trim()) setJumlahRevisi(nextRevisi);
    setStep(2);
  };

  const quickTemplates: Array<{
    label: string;
    kategori: JobCategory;
    teks: string;
    budget: number;
    hari: number;
    lokasi: string;
  }> = [
    {
      label: 'Poster Menu Warung',
      kategori: 'Desain poster',
      teks: 'Saya butuh 2 poster menu promo paket hemat untuk warung bakso dan dibagikan ke grup WhatsApp pelanggan sekitar Singosari.',
      budget: 120000,
      hari: 3,
      lokasi: 'Singosari, Kab. Malang',
    },
    {
      label: 'Foto Kemasan Produk',
      kategori: 'Foto produk',
      teks: 'Kami butuh 5 foto produk kemasan botol dan dus oleh-oleh agar terlihat jernih serta rapi saat dipasang di Shopee dan WhatsApp.',
      budget: 200000,
      hari: 4,
      lokasi: 'Lawang, Kab. Malang',
    },
    {
      label: 'Admin Toko Shopee',
      kategori: 'Admin toko online',
      teks: 'Butuh bantuan merapikan 20 produk di Shopee dan Tokopedia, mengatur variasi ukuran, berat pengiriman, dan kategori promo toko.',
      budget: 175000,
      hari: 4,
      lokasi: 'Karangploso, Kab. Malang',
    },
    {
      label: 'Deskripsi Produk',
      kategori: 'Deskripsi produk',
      teks: 'Saya butuh penulisan deskripsi 15 produk olahan lokal agar pembeli paham ukuran, komposisi, dan cara penyimpanannya di toko online.',
      budget: 110000,
      hari: 3,
      lokasi: 'Pakisaji, Kab. Malang',
    },
  ];

  const handleApproveBrief = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    // Ensure draft exists first
    let targetId = activeJobId;
    if (!targetId) {
      const saved = saveJobDraft(currentUser.id, {
        kategori,
        kebutuhanTeks,
        lokasi,
        brief: buildBriefObj(),
      });
      if (!saved.ok || !saved.data) {
        setErrorMsg(saved.error || 'Gagal menyimpan brief.');
        return;
      }
      targetId = saved.data.id;
      setActiveJobId(targetId);
    } else {
      const saved = saveJobDraft(
        currentUser.id,
        {
          kategori,
          kebutuhanTeks,
          lokasi,
          brief: buildBriefObj(),
        },
        targetId
      );
      if (!saved.ok) {
        setErrorMsg(saved.error || 'Gagal memperbarui brief.');
        return;
      }
    }

    const res = approveJobBrief(targetId, buildBriefObj());
    if (!res.ok) {
      setErrorMsg(res.error || 'Gagal menyetujui brief.');
      showToast(res.error || 'Gagal menyetujui brief.', 'error');
      return;
    }
    showToast(res.message || 'Brief disetujui!', 'success');
    setStep(3);
  };

  const handleSendOffer = (freelancerId: string) => {
    if (!activeJobId) return;
    const res = sendOfferToFreelancer(activeJobId, freelancerId);
    if (!res.ok) {
      showToast(res.error || 'Gagal mengirim tawaran.', 'error');
      return;
    }
    showToast(res.message || 'Tawaran terkirim!', 'success');
    navigate(`/job/${activeJobId}`);
  };

  const recommendations: RecommendedFreelancer[] = activeJob
    ? getRecommendationsForJob(activeJob, db)
    : [];

  const modalUser = profileModalUserId
    ? db.users.find((u) => u.id === profileModalUserId)
    : null;
  const modalProfile = profileModalUserId
    ? db.freelancerProfiles.find((p) => p.userId === profileModalUserId)
    : null;
  const modalStats = profileModalUserId ? getFreelancerStats(profileModalUserId, db) : null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14213D] dark:text-white">
            Posting Kebutuhan UMKM
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Isi kebutuhan, kunci brief kesepakatan, lalu pilih mahasiswa terverifikasi yang paling cocok.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveJobId(undefined);
            setKebutuhanTeks('');
            setHasilAkhir('');
            setBahanKlien('');
            setLokasi('');
            setBudget(Math.max(db.settings.budgetMin, 150000));
            setTenggatHari(4);
            setJumlahRevisi(2);
            setErrorMsg('');
            setStep(1);
          }}
          className="text-xs font-semibold px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap self-start"
        >
          + Buat Kebutuhan Baru
        </button>
      </div>

      {/* Daftar Draf & Terbuka yang bisa dilanjutkan */}
      {clientDrafts.length > 0 && (
        <div className="mb-8 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-bold text-[#14213D] dark:text-white mb-3 flex items-center gap-2">
            <FileEdit className="w-4 h-4 text-[#D99B00] dark:text-[#FFC83D]" />
            <span>Draf & Kebutuhan Tersimpan ({clientDrafts.length})</span>
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {clientDrafts.map((draft) => (
              <button
                key={draft.id}
                type="button"
                onClick={() => loadJobIntoForm(draft)}
                className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  activeJobId === draft.id
                    ? 'border-[#14213D] dark:border-[#FFC83D] bg-amber-50/50 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#14213D] dark:text-[#FFC83D]">
                    {draft.kategori}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {draft.briefDisetujui ? 'Brief terkunci' : 'Draf'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-200 line-clamp-2">
                  {draft.kebutuhanTeks}
                </p>
                <p className="mt-2 font-mono-num text-xs font-bold text-[#14213D] dark:text-white">
                  {formatRupiah(draft.brief.budget)} · {draft.brief.tenggatHari} hari
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stepper Indicator */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-8">
        {[
          { num: 1, label: '1. Kebutuhan Dasar' },
          { num: 2, label: '2. Brief Terstruktur' },
          { num: 3, label: '3. Pilih Freelancer' },
        ].map((item) => {
          const isCurrent = step === item.num;
          const isClickable =
            item.num === 1 ||
            (item.num === 2 && Boolean(activeJobId) && !activeJob?.briefDisetujui) ||
            (item.num === 3 && Boolean(activeJob?.briefDisetujui));

          return (
            <button
              key={item.num}
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && setStep(item.num as 1 | 2 | 3)}
              className={`p-3 rounded-xl border text-xs sm:text-sm font-bold text-center transition-colors ${
                isCurrent
                  ? 'bg-[#14213D] text-white border-[#14213D] dark:bg-[#FFC83D] dark:text-[#14213D] dark:border-[#FFC83D]'
                  : isClickable
                  ? 'bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer'
                  : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm">
          {errorMsg}
        </div>
      )}

      {/* STEP 1: POSTING KEBUTUHAN */}
      {step === 1 && (
        <form
          onSubmit={handleContinueToBrief}
          className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6"
        >
          {activeJob?.briefDisetujui && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-sm text-amber-900 dark:text-amber-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Brief untuk kebutuhan ini sudah disetujui dan terkunci.</span>
              </div>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Ke Rekomendasi
              </button>
            </div>
          )}

          <div>
            <label
              htmlFor="job-category"
              className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-2"
            >
              Pilih jenis bantuan yang Anda butuhkan
            </label>
            <select
              id="job-category"
              disabled={Boolean(activeJob?.briefDisetujui)}
              value={kategori}
              onChange={(e) => setKategori(e.target.value as JobCategory)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
            >
              {JOB_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label
                htmlFor="job-desc"
                className="block text-sm font-semibold text-[#14213D] dark:text-slate-200"
              >
                Ceritakan kebutuhan usaha Anda dengan bahasa biasa
              </label>
              {!activeJob?.briefDisetujui && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Klik contoh cepat jika ingin langsung mencoba:
                </span>
              )}
            </div>
            {!activeJob?.briefDisetujui && (
              <div className="flex flex-wrap gap-2 mb-3">
                {quickTemplates.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setKategori(tpl.kategori);
                      setKebutuhanTeks(tpl.teks);
                      setBudget(tpl.budget);
                      setTenggatHari(tpl.hari);
                      setLokasi(tpl.lokasi);
                      setHasilAkhir('');
                      setBahanKlien('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800/70 hover:border-[#FFC83D] text-xs font-medium text-[#14213D] dark:text-slate-200 cursor-pointer transition-colors"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            )}
            <textarea
              id="job-desc"
              rows={4}
              disabled={Boolean(activeJob?.briefDisetujui)}
              value={kebutuhanTeks}
              onChange={(e) => setKebutuhanTeks(e.target.value)}
              placeholder="Contoh: Saya punya warung bakso, butuh 2 poster menu promo paket hemat untuk dipasang di warung dan dikirim ke grup WhatsApp."
              className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="job-budget"
                className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
              >
                Budget (Rupiah)
              </label>
              <input
                id="job-budget"
                type="number"
                disabled={Boolean(activeJob?.briefDisetujui)}
                min={db.settings.budgetMin}
                max={db.settings.budgetMax}
                step={5000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Min {formatRupiah(db.settings.budgetMin)} · Maks {formatRupiah(db.settings.budgetMax)}
              </p>
            </div>

            <div>
              <label
                htmlFor="job-days"
                className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
              >
                Tenggat (Hari)
              </label>
              <input
                id="job-days"
                type="number"
                disabled={Boolean(activeJob?.briefDisetujui)}
                min={1}
                max={60}
                value={tenggatHari}
                onChange={(e) => setTenggatHari(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Dihitung setelah pembayaran
              </p>
            </div>

            <div>
              <label
                htmlFor="job-location"
                className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
              >
                Kota / Lokasi (Opsional)
              </label>
              <input
                id="job-location"
                type="text"
                disabled={Boolean(activeJob?.briefDisetujui)}
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                placeholder="Contoh: Singosari, Kab. Malang"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Dipakai jika perlu ketemu / kirim barang
              </p>
            </div>
          </div>

          {!activeJob?.briefDisetujui && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>Simpan draf</span>
              </button>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer transition-colors"
              >
                <span>Buat Brief Terstruktur</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </form>
      )}

      {/* STEP 2: BRIEF TERSTRUKTUR */}
      {step === 2 && (
        <form
          onSubmit={handleApproveBrief}
          className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6"
        >
          {/* Acuan kebutuhan teks dari langkah 1 */}
          <div className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Acuan Kebutuhan Anda ({kategori})
            </p>
            <p className="mt-1 text-sm text-[#14213D] dark:text-slate-100 leading-relaxed">
              {kebutuhanTeks}
            </p>
          </div>

          <div>
            <label
              htmlFor="brief-outcome"
              className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
            >
              Hasil akhir yang diharapkan
            </label>
            <input
              id="brief-outcome"
              type="text"
              value={hasilAkhir}
              onChange={(e) => setHasilAkhir(e.target.value)}
              placeholder="Contoh: 2 gambar poster ukuran A4 siap cetak dan 1 versi status WhatsApp"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="brief-revisions"
                className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
              >
                Jatah Revisi (1–3 kali)
              </label>
              <select
                id="brief-revisions"
                value={jumlahRevisi}
                onChange={(e) => setJumlahRevisi(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
              >
                <option value={1}>1 kali revisi</option>
                <option value={2}>2 kali revisi</option>
                <option value={3}>3 kali revisi</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="brief-days"
                className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
              >
                Tenggat Pengerjaan (Hari)
              </label>
              <input
                id="brief-days"
                type="number"
                min={1}
                max={60}
                value={tenggatHari}
                onChange={(e) => setTenggatHari(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
              />
            </div>

            <div>
              <label
                htmlFor="brief-budget"
                className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
              >
                Kisaran Harga Disepakati (Rp)
              </label>
              <input
                id="brief-budget"
                type="number"
                min={db.settings.budgetMin}
                max={db.settings.budgetMax}
                step={5000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="brief-materials"
              className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
            >
              Bahan yang Anda sediakan untuk mahasiswa
            </label>
            <textarea
              id="brief-materials"
              rows={3}
              value={bahanKlien}
              onChange={(e) => setBahanKlien(e.target.value)}
              placeholder="Contoh: Logo warung, foto produk dari HP, dan daftar harga menu"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
            />
          </div>

          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
            Setelah Anda menekan <strong>Setujui brief</strong>, rincian ini akan terkunci agar kedua pihak memiliki pegangan kerja yang jelas. Perubahan di kemudian hari hanya bisa dilakukan jika kedua pihak setuju.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ubah kebutuhan</span>
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Simpan draf</span>
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Setujui brief</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* STEP 3: REKOMENDASI FREELANCER */}
      {step === 3 && activeJob && (
        <div className="space-y-6">
          {/* Brief Summary Header */}
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>Brief Disetujui & Terkunci · {activeJob.kategori}</span>
              </div>
              <h2 className="text-lg font-bold text-[#14213D] dark:text-white mt-1">
                {activeJob.brief.hasilAkhir}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Budget: <span className="font-mono-num font-bold">{formatRupiah(activeJob.brief.budget)}</span> · Tenggat: {activeJob.brief.tenggatHari} hari · Revisi: {activeJob.brief.jumlahRevisi}x
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/job/${activeJob.id}`)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              Lihat halaman pekerjaan
            </button>
          </div>

          {/* Mahasiswa yang berminat ("Saya tertarik") */}
          {activeJob.peminatIds && activeJob.peminatIds.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-800 p-5">
              <h3 className="text-sm font-bold text-[#14213D] dark:text-[#FFC83D] mb-3">
                Mahasiswa yang tertarik mengerjakan pekerjaan ini ({activeJob.peminatIds.length})
              </h3>
              <div className="flex flex-wrap gap-3">
                {activeJob.peminatIds.map((fid) => {
                  const u = db.users.find((usr) => usr.id === fid);
                  if (!u) return null;
                  return (
                    <div
                      key={fid}
                      className="flex items-center gap-3 bg-white dark:bg-[#1E293B] px-3.5 py-2.5 rounded-xl border border-amber-200 dark:border-amber-700"
                    >
                      <span className="text-sm font-semibold">{u.nama}</span>
                      <button
                        type="button"
                        onClick={() => setProfileModalUserId(fid)}
                        className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                      >
                        Profil
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendOffer(fid)}
                        className="px-3 py-1 rounded-lg bg-[#14213D] text-white text-xs font-semibold cursor-pointer"
                      >
                        Kirim tawaran
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Rekomendasi Hasil Skor Berbobot */}
          <div>
            <h2 className="text-xl font-bold text-[#14213D] dark:text-white mb-1">
              Rekomendasi Mahasiswa Terverifikasi
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
              Diurutkan otomatis berdasarkan kecocokan keahlian, rating ulasan, lokasi, dan tarif yang sesuai budget Anda.
            </p>

            {recommendations.length === 0 ? (
              <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center">
                <p className="text-base font-bold text-[#14213D] dark:text-white">
                  Belum ada freelancer yang cocok, brief Anda tetap tersimpan
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-md mx-auto">
                  Saat ini belum ada mahasiswa terverifikasi dengan status Tersedia untuk kategori {activeJob.kategori}. Pesanan Anda tetap tampil di papan Pekerjaan Terbuka agar mahasiswa bisa mengajukan diri.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/orders')}
                  className="mt-5 px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-sm font-semibold cursor-pointer"
                >
                  Ke Daftar Pesanan Saya
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {recommendations.map((rec, idx) => {
                  return (
                    <div
                      key={rec.user.id}
                      className={`bg-white dark:bg-[#1E293B] rounded-2xl border p-5 sm:p-6 transition-colors ${
                        idx === 0
                          ? 'border-[#FFC83D] ring-1 ring-[#FFC83D]/50'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                        <div className="flex items-start gap-4 flex-1">
                          <div className="w-12 h-12 rounded-full bg-[#14213D] text-[#FFC83D] font-bold text-sm flex items-center justify-center shrink-0">
                            {getInitials(rec.user.nama)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-bold text-[#14213D] dark:text-white">
                                {rec.user.nama}
                              </h3>
                              {idx === 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FFC83D] text-[#14213D] text-xs font-extrabold">
                                  <Award className="w-3.5 h-3.5" />
                                  Paling cocok
                                </span>
                              )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {rec.profile.lokasi}
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-semibold">
                                <Star className="w-3.5 h-3.5 fill-[#FFC83D] text-[#FFC83D]" />
                                {rec.ratingRataRata > 0
                                  ? `${rec.ratingRataRata} (${rec.jumlahUlasan} ulasan)`
                                  : 'Belum ada ulasan'}
                              </span>
                              <span>·</span>
                              <span>{rec.jumlahSelesai} pekerjaan selesai</span>
                              <span>·</span>
                              <span className="font-mono-num font-bold text-[#14213D] dark:text-[#FFC83D]">
                                Tarif mulai {formatRupiah(rec.profile.tarifMin)}
                              </span>
                            </div>

                            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                              Skor kecocokan: <span className="font-mono-num font-bold">{rec.skor}</span>{' '}
                              (Keahlian +{rec.rincianSkor.poinKeahlian}, Rating +{rec.rincianSkor.poinRating}
                              {rec.rincianSkor.lokasiCocok ? `, Lokasi +${rec.rincianSkor.poinLokasi}` : ''}, Tarif{' '}
                              {rec.rincianSkor.poinTarif > 0 ? `+${rec.rincianSkor.poinTarif}` : rec.rincianSkor.poinTarif})
                            </p>

                            {(rec.profile.kampus || rec.profile.tentangSaya) && (
                              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                                {rec.profile.kampus ? `${rec.profile.kampus}${rec.profile.jurusan ? ` (${rec.profile.jurusan})` : ''} · ` : ''}
                                {rec.profile.tentangSaya}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setProfileModalUserId(rec.user.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-semibold text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-4 h-4" />
                            <span>Lihat profil</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSendOffer(rec.user.id)}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] text-xs sm:text-sm font-bold cursor-pointer transition-colors whitespace-nowrap"
                          >
                            <Send className="w-4 h-4" />
                            <span>Kirim tawaran</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Profil Lengkap Freelancer sebelum memilih */}
      {modalUser && modalProfile && modalStats && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#14213D] text-[#FFC83D] font-bold flex items-center justify-center">
                  {getInitials(modalUser.nama)}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#14213D] dark:text-white">
                    {modalUser.nama}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <VerificationStatusLabel status={modalProfile.statusVerifikasi} />
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {modalProfile.lokasi} · Tarif mulai {formatRupiah(modalProfile.tarifMin)}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalUserId(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup profil"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Rating</p>
                <p className="font-mono-num font-bold text-base text-[#14213D] dark:text-white mt-0.5">
                  {modalStats.ratingRataRata > 0 ? `${modalStats.ratingRataRata} / 5` : 'Baru'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Selesai</p>
                <p className="font-mono-num font-bold text-base text-[#14213D] dark:text-white mt-0.5">
                  {modalStats.jumlahSelesai} proyek
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Keahlian</p>
                <p className="font-semibold text-xs text-[#14213D] dark:text-white mt-1">
                  {modalProfile.keahlian.join(', ')}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {(modalProfile.kampus || modalProfile.jurusan) && (
                <div className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Asal Kampus & Jurusan</p>
                  <p className="text-sm font-bold text-[#14213D] dark:text-white mt-0.5">
                    {modalProfile.kampus || '-'}
                    {modalProfile.jurusan ? ` · ${modalProfile.jurusan}` : ''}
                    {modalProfile.semester ? ` (Semester ${modalProfile.semester})` : ''}
                  </p>
                </div>
              )}

              {modalProfile.tentangSaya && (
                <div>
                  <h4 className="text-sm font-bold text-[#14213D] dark:text-white mb-1.5">
                    Tentang Mahasiswa
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {modalProfile.tentangSaya}
                  </p>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                {modalProfile.alatDikuasai && (
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <p className="text-slate-500 dark:text-slate-400">Alat & Software</p>
                    <p className="font-semibold text-[#14213D] dark:text-white mt-1">
                      {modalProfile.alatDikuasai}
                    </p>
                  </div>
                )}
                {modalProfile.waktuPengerjaan && (
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <p className="text-slate-500 dark:text-slate-400">Estimasi Pengerjaan</p>
                    <p className="font-semibold text-[#14213D] dark:text-white mt-1">
                      {modalProfile.waktuPengerjaan}
                    </p>
                  </div>
                )}
              </div>

              {modalProfile.tautanSosmed && (
                <div>
                  <a
                    href={modalProfile.tautanSosmed}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-[#14213D] dark:text-[#FFC83D] underline"
                  >
                    Lihat media sosial mahasiswa
                  </a>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setProfileModalUserId(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold cursor-pointer"
              >
                Tutup
              </button>
              {activeJob && activeJob.briefDisetujui && (
                <button
                  type="button"
                  onClick={() => {
                    const id = modalUser.id;
                    setProfileModalUserId(null);
                    handleSendOffer(id);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] text-sm font-bold cursor-pointer"
                >
                  Pilih & Kirim Tawaran
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
