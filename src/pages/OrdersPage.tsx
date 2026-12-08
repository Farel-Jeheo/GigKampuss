import React, { useState } from 'react';
import { ArrowRight, Briefcase, Copy, HandHeart, Plus, Star } from 'lucide-react';
import { DatabaseSchema, JobStatus } from '../types';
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

  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <h1 className="text-xl font-bold">Silakan masuk untuk melihat daftar pesanan</h1>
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
              Pantau progres pengerjaan, lakukan pembayaran, atau pesan ulang kebutuhan yang sama.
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
              return (
                <div
                  key={job.id}
                  onClick={() =>
                    job.status === 'Draf' || (job.status === 'Terbuka' && !job.freelancerId)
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
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-[#14213D] dark:text-white">
                        {job.brief.hasilAkhir || job.kebutuhanTeks}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                        {job.kebutuhanTeks}
                      </p>
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        {fl
                          ? `Mahasiswa: ${fl.nama}`
                          : job.briefDisetujui
                          ? 'Brief terkunci · Belum memilih mahasiswa'
                          : 'Draf belum disetujui'}
                      </p>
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
                        <span className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#14213D] dark:bg-[#FFC83D] text-white dark:text-[#14213D] text-xs font-bold whitespace-nowrap">
                          <span>Buka</span>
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

  const activeOrPendingJobs = myJobs.filter((j) => j.status !== 'Selesai');
  const completedJobs = myJobs.filter((j) => j.status === 'Selesai');

  const openJobsMatchingSkills = db.jobs
    .filter(
      (j) =>
        j.status === 'Terbuka' &&
        j.briefDisetujui &&
        (!profile || profile.keahlian.includes(j.kategori))
    )
    .sort((a, b) => b.dibuat - a.dibuat);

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
            Kelola tawaran masuk, unggah hasil kerja, atau cari pekerjaan terbuka sesuai keahlian Anda.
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
          Pekerjaan Terbuka ({openJobsMatchingSkills.length})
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
                Cari Pekerjaan Terbuka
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
                  className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 hover:border-[#14213D] dark:hover:border-[#FFC83D] cursor-pointer transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {job.kategori} · Klien: {klien?.nama || 'UMKM'}
                        </span>
                        <JobStatusLabel status={job.status} isLate={late} />
                      </div>
                      <h2 className="text-lg font-bold text-[#14213D] dark:text-white">
                        {job.brief.hasilAkhir}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                        {job.kebutuhanTeks}
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                      <span className="font-mono-num text-lg font-extrabold text-[#14213D] dark:text-[#FFC83D]">
                        {formatRupiah(job.brief.budget)}
                      </span>
                      <span className="px-4 py-2 rounded-lg bg-[#14213D] dark:bg-[#FFC83D] text-white dark:text-[#14213D] text-xs font-bold">
                        Kelola Pekerjaan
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
        <div className="space-y-4">
          {openJobsMatchingSkills.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
              <p className="font-bold text-[#14213D] dark:text-white">
                Belum ada pekerjaan terbuka yang sesuai kategori keahlian Anda saat ini.
              </p>
            </div>
          ) : (
            openJobsMatchingSkills.map((job) => {
              const klien = db.users.find((u) => u.id === job.klienId);
              const alreadyInterested = (job.peminatIds || []).includes(currentUser.id);
              return (
                <div
                  key={job.id}
                  onClick={() => navigate(`/job/${job.id}`)}
                  className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 hover:border-[#14213D] cursor-pointer"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        {job.kategori} · {klien?.nama || 'UMKM'} {job.lokasi ? `· ${job.lokasi}` : ''}
                      </p>
                      <h2 className="text-lg font-bold text-[#14213D] dark:text-white">
                        {job.brief.hasilAkhir}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                        {job.kebutuhanTeks}
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                      <span className="font-mono-num text-lg font-extrabold text-[#14213D] dark:text-[#FFC83D]">
                        {formatRupiah(job.brief.budget)}
                      </span>
                      <button
                        type="button"
                        disabled={alreadyInterested}
                        onClick={(e) => handleInterest(job.id, e)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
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
