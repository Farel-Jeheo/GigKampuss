import React from 'react';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  Star,
  Wrench,
} from 'lucide-react';
import { DatabaseSchema } from '../types';
import { formatRupiah, formatTanggalSingkat, getFreelancerStats, getInitials } from '../db/businessLogic';
import { SafeImage, VerificationStatusLabel } from '../components/StatusBadge';

interface FreelancerPublicPageProps {
  db: DatabaseSchema;
  userId: string;
  navigate: (path: string) => void;
}

export function FreelancerPublicPage({ db, userId, navigate }: FreelancerPublicPageProps) {
  const user = db.users.find((u) => u.id === userId && u.peran === 'freelancer');
  const profile = db.freelancerProfiles.find((p) => p.userId === userId);

  if (!user || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-lg font-bold">Profil freelancer tidak ditemukan.</p>
        <button
          type="button"
          onClick={() => navigate('/freelancers')}
          className="mt-4 px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-sm font-semibold cursor-pointer"
        >
          Kembali ke daftar freelancer
        </button>
      </div>
    );
  }

  const stats = getFreelancerStats(user.id, db);
  const userReviews = db.reviews
    .filter((r) => r.freelancerId === user.id)
    .sort((a, b) => b.dibuatPada - a.dibuatPada);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <button
        type="button"
        onClick={() => navigate('/freelancers')}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[#14213D] dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke daftar freelancer</span>
      </button>

      {/* Header Profil Publik (TANPA fotoKtm & NIM) */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-full bg-[#14213D] text-[#FFC83D] font-extrabold text-xl flex items-center justify-center shrink-0">
              {getInitials(user.nama)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-extrabold text-[#14213D] dark:text-white">
                  {user.nama}
                </h1>
                <VerificationStatusLabel status={profile.statusVerifikasi} />
              </div>

              {profile.kampus && (
                <p className="mt-1.5 text-sm font-semibold text-[#14213D] dark:text-[#FFC83D] inline-flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span>
                    {profile.kampus}
                    {profile.jurusan ? ` · ${profile.jurusan}` : ''}
                    {profile.semester ? ` (Semester ${profile.semester})` : ''}
                  </span>
                </p>
              )}

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {profile.lokasi}
                </span>
                <span>·</span>
                <span>Status: {profile.tersedia ? 'Tersedia menerima pekerjaan' : 'Sedang sibuk'}</span>
              </div>
              <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                Keahlian: {profile.keahlian.join(' · ')}
              </p>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">Tarif mulai dari</p>
            <p className="font-mono-num text-2xl font-extrabold text-[#14213D] dark:text-[#FFC83D]">
              {formatRupiah(profile.tarifMin)}
            </p>
            <button
              type="button"
              onClick={() => navigate('/post-job')}
              className="mt-3 px-5 py-2.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] text-xs font-bold cursor-pointer"
            >
              Posting kebutuhan untuk memesan
            </button>
          </div>
        </div>

        {/* Bio, Alat & Estimasi Pengerjaan */}
        {(profile.tentangSaya || profile.alatDikuasai || profile.waktuPengerjaan || profile.tautanSosmed) && (
          <div className="pt-5 border-t border-slate-200 dark:border-slate-700 space-y-3">
            {profile.tentangSaya && (
              <div>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Tentang Mahasiswa</p>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {profile.tentangSaya}
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
              {profile.waktuPengerjaan && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#D99B00] dark:text-[#FFC83D]" />
                  Estimasi selesai: <strong>{profile.waktuPengerjaan}</strong>
                </span>
              )}
              {profile.alatDikuasai && (
                <span className="inline-flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-[#D99B00] dark:text-[#FFC83D]" />
                  Alat: <strong>{profile.alatDikuasai}</strong>
                </span>
              )}
              {profile.tautanSosmed && (
                <a
                  href={profile.tautanSosmed}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#14213D] dark:text-[#FFC83D] hover:underline"
                >
                  <span>Portofolio / Media Sosial</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        )}

        <div className="pt-5 border-t border-slate-200 dark:border-slate-700 grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Rating Rata-rata</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-[#14213D] dark:text-white inline-flex items-center justify-center gap-1">
              <Star className="w-5 h-5 fill-[#FFC83D] text-[#FFC83D]" />
              {stats.ratingRataRata > 0 ? stats.ratingRataRata : '-'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Pekerjaan Selesai</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-[#14213D] dark:text-white">
              {stats.jumlahSelesai}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Jumlah Ulasan</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-[#14213D] dark:text-white">
              {stats.jumlahUlasan}
            </p>
          </div>
        </div>
      </div>

      {/* Portofolio Karya */}
      <div>
        <h2 className="text-xl font-bold text-[#14213D] dark:text-white mb-4">
          Contoh Karya ({profile.karya.length})
        </h2>
        {profile.karya.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500">
            Mahasiswa ini belum menambahkan contoh karya.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {profile.karya.map((item) => (
              <div
                key={item.id}
                className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                {item.gambar && (
                  <SafeImage
                    src={item.gambar}
                    alt={item.judul}
                    className="w-full h-44 object-cover"
                  />
                )}
                <div className="p-4">
                  <h3 className="font-bold text-base text-[#14213D] dark:text-white">
                    {item.judul}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.deskripsi}
                  </p>
                  {item.tautan && (
                    <a
                      href={item.tautan}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] dark:text-[#FFC83D] hover:underline"
                    >
                      <span>Lihat tautan karya</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ulasan Klien */}
      <div>
        <h2 className="text-xl font-bold text-[#14213D] dark:text-white mb-4">
          Ulasan Klien ({userReviews.length})
        </h2>
        {userReviews.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500 dark:text-slate-400">
            Belum ada ulasan dari klien untuk mahasiswa ini.
          </div>
        ) : (
          <div className="space-y-3">
            {userReviews.map((rev) => {
              const job = db.jobs.find((j) => j.id === rev.jobId);
              const klien = job ? db.users.find((u) => u.id === job.klienId) : null;
              return (
                <div
                  key={rev.id}
                  className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#14213D] dark:text-white">
                        {klien?.nama || 'UMKM'} · {job?.kategori || 'Pekerjaan'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatTanggalSingkat(rev.dibuatPada)}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 text-sm font-bold text-[#14213D] dark:text-[#FFC83D]">
                      <Star className="w-4 h-4 fill-[#FFC83D] text-[#FFC83D]" />
                      <span className="font-mono-num">{rev.bintang}.0</span>
                    </div>
                  </div>
                  {rev.ulasan && (
                    <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300">
                      "{rev.ulasan}"
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
