import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  HandHeart,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Star,
  Users,
} from 'lucide-react';
import { DatabaseSchema, JOB_CATEGORIES, JobCategory, JobStatus } from '../types';
import {
  cloneJobToNewDraft,
  expressInterestInJob,
  formatRupiah,
  formatTanggalSingkat,
  isJobLate,
} from '../db/businessLogic';
import { JobStatusLabel } from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';

interface OrdersPageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
}

export function OrdersPage({ db, navigate }: OrdersPageProps) {
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<'Semua' | JobStatus>('Semua');
  const [flTab, setFlTab] = useState<'pesanan' | 'terbuka' | 'selesai'>('pesanan');
  const [openCategoryFilter, setOpenCategoryFilter] = useState<'Semua' | 'Sesuai Keahlian' | JobCategory>('Semua');
  const [openSearch, setOpenSearch] = useState('');

  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <h1 className="text-xl font-bold">Silakan masuk untuk melihat daftar pekerjaan</h1>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mt-5 px-6 py-3 rounded-xl bg-[#FFC83D] text-[#14213D] font-bold text-sm cursor-pointer"
          >
            Masuk sekarang
          </button>
        </div>
      </div>
    );
  }

  // --- CLIENT VIEW ---
  if (currentUser.peran === 'klien') {
    const clientJobs = db.jobs
      .filter((j) => j.klienId === currentUser.id)
      .sort((a, b) => b.dibuat - a.dibuat);

    const filteredJobs =
      statusFilter === 'Semua'
        ? clientJobs
        : clientJobs.filter((j) => j.status === statusFilter);

    const openOrDraftCount = clientJobs.filter(
      (j) => j.status === 'Draf' || j.status === 'Terbuka'
    ).length;
    const waitingCount = clientJobs.filter(
      (j) => j.status === 'Menunggu konfirmasi' || j.status === 'Menunggu pembayaran'
    ).length;
    const inProgressCount = clientJobs.filter(
      (j) =>
        j.status === 'Dikerjakan' ||
        j.status === 'Menunggu review' ||
        j.status === 'Revisi'
    ).length;
    const completedCount = clientJobs.filter((j) => j.status === 'Selesai').length;

    const filterTabs: Array<'Semua' | JobStatus> = [
      'Semua',
      'Draf',
      'Terbuka',
      'Menunggu konfirmasi',
      'Menunggu pembayaran',
      'Dikerjakan',
      'Menunggu review',
      'Selesai',
      'Sengketa',
    ];

    const handleClone = (jobId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const res = cloneJobToNewDraft(jobId, currentUser.id);
      if (!res.ok || !res.data) {
        showToast(res.error || 'Gagal menyalin brief.', 'error');
        return;
      }
      showToast(res.message || 'Brief disalin ke draf baru!', 'success');
      navigate(`/post-job?jobId=${res.data.id}`);
    };

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14213D] dark:text-white">
              Pesanan Saya
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Pantau progres pengerjaan, lihat mahasiswa yang berminat, lakukan pembayaran, atau pesan ulang kebutuhan yang sama.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/post-job')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Posting kebutuhan</span>
          </button>
        </div>

        {/* Ringkasan Status Pesanan Klien */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Draf & Terbuka</p>
            <p className="font-mono-num text-2xl font-extrabold text-[#14213D] dark:text-white mt-1">
              {openOrDraftCount}
            </p>
          </div>
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Menunggu Bayar / Jawab</p>
            <p className="font-mono-num text-2xl font-extrabold text-amber-600 dark:text-[#FFC83D] mt-1">
              {waitingCount}
            </p>
          </div>
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Dikerjakan & Review</p>
            <p className="font-mono-num text-2xl font-extrabold text-sky-700 dark:text-sky-400 mt-1">
              {inProgressCount}
            </p>
          </div>
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Selesai</p>
            <p className="font-mono-num text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
              {completedCount}
            </p>
          </div>
        </div>

        {/* Filter Status */}
        <div className="flex flex-wrap gap-2 mb-6">
          {filterTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                  : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {filteredJobs.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
            <Briefcase className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <p className="font-bold text-[#14213D] dark:text-white">
              Belum ada pesanan pada status "{statusFilter}".
            </p>
            <button
              type="button"
              onClick={() => navigate('/post-job')}
              className="mt-4 px-5 py-2.5 rounded-xl bg-[#FFC83D] text-[#14213D] font-bold text-xs cursor-pointer"
            >
              Buat Kebutuhan Baru
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredJobs.map((job) => {
              const fl = job.freelancerId
                ? db.users.find((u) => u.id === job.freelancerId)
                : null;
              const late = isJobLate(job);
              const interestedCount = job.peminatIds?.length || 0;
              return (
                <div
                  key={job.id}
                  onClick={() =>
                    job.status === 'Draf'
                      ? navigate(`/post-job?jobId=${job.id}`)
                      : navigate(`/job/${job.id}`)
                  }
                  className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 hover:border-[#14213D] dark:hover:border-[#FFC83D] transition-colors cursor-pointer"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {job.kategori} · {formatTanggalSingkat(job.dibuat)}
                        </span>
                        <JobStatusLabel status={job.status} isLate={late} />
                        {job.status === 'Terbuka' && interestedCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-xs font-bold">
                            <Users className="w-3 h-3" />
                            {interestedCount} mahasiswa berminat
                          </span>
                        )}
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-[#14213D] dark:text-white">
                        {job.brief.hasilAkhir || job.kebutuhanTeks}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                        {job.kebutuhanTeks}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {fl
                            ? `Mahasiswa: ${fl.nama}`
                            : job.briefDisetujui
                            ? 'Brief terkunci · Menunggu pemilihan mahasiswa'
                            : 'Draf belum disetujui'}
                        </span>
                        <span>Tenggat: {job.brief.tenggatHari} hari</span>
                        <span>Jatah revisi: {job.brief.jumlahRevisi}x</span>
                        {job.lokasi && <span>Lokasi: {job.lokasi}</span>}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                      <span className="font-mono-num text-lg font-extrabold text-[#14213D] dark:text-[#FFC83D]">
                        {formatRupiah(job.brief.budget)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleClone(job.id, e)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Pesan lagi</span>
                        </button>
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap ${
                            job.status === 'Menunggu pembayaran'
                              ? 'bg-[#FFC83D] text-[#14213D]'
                              : 'bg-[#14213D] dark:bg-[#FFC83D] text-white dark:text-[#14213D]'
                          }`}
                        >
                          <span>
                            {job.status === 'Menunggu pembayaran' ? 'Bayar Sekarang' : 'Buka'}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // --- FREELANCER VIEW ---
  const profile = db.freelancerProfiles.find((p) => p.userId === currentUser.id);
  const myJobs = db.jobs
    .filter((j) => j.freelancerId === currentUser.id)
    .sort((a, b) => b.dibuat - a.dibuat);

  const activeOrPendingJobs = myJobs.filter(
    (j) => j.status !== 'Selesai' && j.status !== 'Dibatalkan'
  );
  const offerWaitingCount = activeOrPendingJobs.filter(
    (j) => j.status === 'Menunggu konfirmasi'
  ).length;
  const workingCount = activeOrPendingJobs.filter(
    (j) => j.status === 'Dikerjakan' || j.status === 'Revisi' || j.status === 'Menunggu review'
  ).length;
  const completedJobs = myJobs.filter((j) => j.status === 'Selesai');

  const allOpenJobs = db.jobs
    .filter((j) => j.status === 'Terbuka' && j.briefDisetujui)
    .sort((a, b) => b.dibuat - a.dibuat);

  const filteredOpenJobs = allOpenJobs.filter((job) => {
    if (openCategoryFilter === 'Sesuai Keahlian') {
      if (profile && !profile.keahlian.includes(job.kategori)) return false;
    } else if (openCategoryFilter !== 'Semua') {
      if (job.kategori !== openCategoryFilter) return false;
    }

    if (openSearch.trim()) {
      const q = openSearch.toLowerCase();
      const klien = db.users.find((u) => u.id === job.klienId);
      const matchText =
        job.kebutuhanTeks.toLowerCase().includes(q) ||
        job.brief.hasilAkhir.toLowerCase().includes(q) ||
        job.kategori.toLowerCase().includes(q) ||
        (job.lokasi || '').toLowerCase().includes(q) ||
        (klien?.nama || '').toLowerCase().includes(q);
      if (!matchText) return false;
    }
    return true;
  });

  const handleInterest = (jobId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const res = expressInterestInJob(jobId, currentUser.id);
    if (!res.ok) {
      showToast(res.error || 'Gagal mengirim minat.', 'error');
      return;
    }
    showToast(res.message || 'Minat terkirim!', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14213D] dark:text-white">
            Pekerjaan Mahasiswa
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Kelola tawaran masuk, kerjakan pesanan aktif, atau lamar pekerjaan terbuka dari UMKM sekitar.
          </p>
        </div>

        {profile && profile.statusVerifikasi !== 'terverifikasi' && (
          <button
            type="button"
            onClick={() => navigate('/freelancer-profile')}
            className="px-4 py-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Lengkapi Verifikasi KTM agar bisa terima tawaran
          </button>
        )}
      </div>

      {/* Ringkasan Pekerjaan Mahasiswa */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <button
          type="button"
          onClick={() => setFlTab('pesanan')}
          className="text-left bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-[#FFC83D] cursor-pointer transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Tawaran Masuk</p>
          <p className="font-mono-num text-2xl font-extrabold text-amber-600 dark:text-[#FFC83D] mt-1">
            {offerWaitingCount}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFlTab('pesanan')}
          className="text-left bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-[#FFC83D] cursor-pointer transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Sedang Dikerjakan</p>
          <p className="font-mono-num text-2xl font-extrabold text-sky-700 dark:text-sky-400 mt-1">
            {workingCount}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFlTab('terbuka')}
          className="text-left bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-[#FFC83D] cursor-pointer transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Pekerjaan Terbuka</p>
          <p className="font-mono-num text-2xl font-extrabold text-[#14213D] dark:text-white mt-1">
            {allOpenJobs.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFlTab('selesai')}
          className="text-left bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-[#FFC83D] cursor-pointer transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Selesai & Rating</p>
          <p className="font-mono-num text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
            {completedJobs.length}
          </p>
        </button>
      </div>

      {/* Tabs Freelancer */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          type="button"
          onClick={() => setFlTab('pesanan')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
            flTab === 'pesanan'
              ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
              : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          Tawaran & Berjalan ({activeOrPendingJobs.length})
        </button>
        <button
          type="button"
          onClick={() => setFlTab('terbuka')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
            flTab === 'terbuka'
              ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
              : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          Pekerjaan Terbuka ({allOpenJobs.length})
        </button>
        <button
          type="button"
          onClick={() => setFlTab('selesai')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
            flTab === 'selesai'
              ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
              : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          Riwayat Selesai & Rating ({completedJobs.length})
        </button>
      </div>

      {flTab === 'pesanan' && (
        <div className="space-y-4">
          {activeOrPendingJobs.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
              <p className="font-bold text-[#14213D] dark:text-white">
                Belum ada tawaran atau pekerjaan aktif saat ini.
              </p>
              <button
                type="button"
                onClick={() => setFlTab('terbuka')}
                className="mt-4 px-5 py-2.5 rounded-xl bg-[#FFC83D] text-[#14213D] text-xs font-bold cursor-pointer"
              >
                Jelajahi Pekerjaan Terbuka ({allOpenJobs.length})
              </button>
            </div>
          ) : (
            activeOrPendingJobs.map((job) => {
              const klien = db.users.find((u) => u.id === job.klienId);
              const late = isJobLate(job);
              return (
                <div
                  key={job.id}
                  onClick={() => navigate(`/job/${job.id}`)}
                  className={`bg-white dark:bg-[#1E293B] rounded-2xl border p-5 sm:p-6 hover:border-[#14213D] dark:hover:border-[#FFC83D] cursor-pointer transition-colors ${
                    job.status === 'Menunggu konfirmasi'
                      ? 'border-amber-300 dark:border-amber-700 ring-1 ring-amber-200/70 dark:ring-amber-800/50'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {job.kategori} · Klien: {klien?.nama || 'UMKM'}
                        </span>
                        <JobStatusLabel status={job.status} isLate={late} />
                        {job.status === 'Menunggu konfirmasi' && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 dark:text-[#FFC83D]">
                            <Clock className="w-3.5 h-3.5" />
                            Perlu jawaban maks. 24 jam
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-bold text-[#14213D] dark:text-white">
                        {job.brief.hasilAkhir}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                        {job.kebutuhanTeks}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="w-3.5 h-3.5" />
                          Tenggat: {job.brief.tenggatHari} hari
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <RefreshCw className="w-3.5 h-3.5" />
                          Revisi: {job.revisiTerpakai}/{job.brief.jumlahRevisi}x
                        </span>
                        {job.lokasi && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {job.lokasi}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                      <span className="font-mono-num text-lg font-extrabold text-[#14213D] dark:text-[#FFC83D]">
                        {formatRupiah(job.brief.budget)}
                      </span>
                      <span className="px-4 py-2 rounded-lg bg-[#14213D] dark:bg-[#FFC83D] text-white dark:text-[#14213D] text-xs font-bold whitespace-nowrap">
                        {job.status === 'Menunggu konfirmasi' ? 'Jawab Tawaran' : 'Kelola Pekerjaan'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {flTab === 'terbuka' && (
        <div className="space-y-5">
          {/* Pencarian & Filter Pekerjaan Terbuka */}
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={openSearch}
                  onChange={(e) => setOpenSearch(e.target.value)}
                  placeholder="Cari kebutuhan UMKM, lokasi Malang, atau kata kunci..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                />
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Menampilkan {filteredOpenJobs.length} dari {allOpenJobs.length} pekerjaan terbuka
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {(['Semua', 'Sesuai Keahlian', ...JOB_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setOpenCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    openCategoryFilter === cat
                      ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : 'bg-[#F8F9FA] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'Semua' ? 'Semua Kategori' : cat}
                </button>
              ))}
            </div>
          </div>

          {filteredOpenJobs.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
              <p className="font-bold text-[#14213D] dark:text-white">
                Tidak ada pekerjaan terbuka yang cocok dengan filter saat ini.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpenCategoryFilter('Semua');
                  setOpenSearch('');
                }}
                className="mt-4 px-4 py-2 rounded-xl bg-[#FFC83D] text-[#14213D] text-xs font-bold cursor-pointer"
              >
                Tampilkan Semua Pekerjaan Terbuka
              </button>
            </div>
          ) : (
            filteredOpenJobs.map((job) => {
              const klien = db.users.find((u) => u.id === job.klienId);
              const alreadyInterested = (job.peminatIds || []).includes(currentUser.id);
              const skillMatched = profile ? profile.keahlian.includes(job.kategori) : false;
              const peminatCount = job.peminatIds?.length || 0;
              return (
                <div
                  key={job.id}
                  onClick={() => navigate(`/job/${job.id}`)}
                  className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 hover:border-[#14213D] dark:hover:border-[#FFC83D] cursor-pointer transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[#14213D] dark:text-slate-200 text-xs font-bold">
                          {job.kategori}
                        </span>
                        <JobStatusLabel status={job.status} />
                        {skillMatched && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            Cocok keahlian Anda
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-bold text-[#14213D] dark:text-white">
                        {job.brief.hasilAkhir}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                        {job.kebutuhanTeks}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-[#14213D] dark:text-slate-200">
                          {klien?.nama || 'UMKM'}
                        </span>
                        {job.lokasi && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {job.lokasi}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="w-3.5 h-3.5" />
                          Tenggat {job.brief.tenggatHari} hari
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <RefreshCw className="w-3.5 h-3.5" />
                          Revisi {job.brief.jumlahRevisi}x
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {peminatCount} peminat
                        </span>
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2.5 shrink-0">
                      <span className="font-mono-num text-lg font-extrabold text-[#14213D] dark:text-[#FFC83D]">
                        {formatRupiah(job.brief.budget)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/job/${job.id}`);
                          }}
                          className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          Detail Brief
                        </button>
                        <button
                          type="button"
                          disabled={alreadyInterested}
                          onClick={(e) => handleInterest(job.id, e)}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                            alreadyInterested
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 cursor-default'
                              : 'bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] cursor-pointer'
                          }`}
                        >
                          <HandHeart className="w-4 h-4" />
                          <span>{alreadyInterested ? 'Sudah tertarik' : 'Saya tertarik'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {flTab === 'selesai' && (
        <div className="space-y-4">
          {completedJobs.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              Belum ada pekerjaan yang selesai.
            </div>
          ) : (
            completedJobs.map((job) => {
              const rev = db.reviews.find((r) => r.jobId === job.id);
              const klien = db.users.find((u) => u.id === job.klienId);
              return (
                <div
                  key={job.id}
                  onClick={() => navigate(`/job/${job.id}`)}
                  className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 cursor-pointer hover:border-[#14213D]"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {job.kategori} · {klien?.nama}
                        </span>
                        <JobStatusLabel status={job.status} />
                      </div>
                      <h2 className="text-base font-bold text-[#14213D] dark:text-white">
                        {job.brief.hasilAkhir}
                      </h2>
                      {rev ? (
                        <div className="mt-2 p-3 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/60 text-xs">
                          <span className="inline-flex items-center gap-1 font-bold text-[#14213D] dark:text-[#FFC83D]">
                            <Star className="w-3.5 h-3.5 fill-[#FFC83D] text-[#FFC83D]" />
                            {rev.bintang} / 5 Bintang
                          </span>
                          {rev.ulasan && <p className="mt-1 text-slate-600 dark:text-slate-300">"{rev.ulasan}"</p>}
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-slate-400">Menunggu ulasan dari klien</p>
                      )}
                    </div>
                    <span className="font-mono-num text-base font-bold text-emerald-700 dark:text-emerald-400">
                      {formatRupiah(job.brief.budget)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
