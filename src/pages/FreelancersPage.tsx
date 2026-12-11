import React, { useState } from 'react';
import { MapPin, Search, Star } from 'lucide-react';
import { DatabaseSchema, JOB_CATEGORIES, JobCategory } from '../types';
import { formatRupiah, getFreelancerStats, getInitials } from '../db/businessLogic';
import { SafeImage, VerificationStatusLabel } from '../components/StatusBadge';

interface FreelancersPageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
}

export function FreelancersPage({ db, navigate }: FreelancersPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | JobCategory>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  const verifiedList = db.freelancerProfiles
    .filter((p) => p.statusVerifikasi === 'terverifikasi')
    .map((profile) => {
      const user = db.users.find((u) => u.id === profile.userId);
      const stats = getFreelancerStats(profile.userId, db);
      return { profile, user, stats };
    })
    .filter((item) => {
      if (!item.user) return false;
      if (selectedCategory !== 'Semua' && !item.profile.keahlian.includes(selectedCategory)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.user.nama.toLowerCase().includes(q);
        const matchLoc = item.profile.lokasi.toLowerCase().includes(q);
        const matchKampus = (item.profile.kampus || '').toLowerCase().includes(q);
        const matchJurusan = (item.profile.jurusan || '').toLowerCase().includes(q);
        const matchSkill = item.profile.keahlian.some((k) => k.toLowerCase().includes(q));
        return matchName || matchLoc || matchKampus || matchJurusan || matchSkill;
      }
      return true;
    });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14213D] dark:text-white">
            Mahasiswa Freelancer Terverifikasi
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Jelajahi portofolio mahasiswa yang siap membantu kebutuhan digital usaha Anda.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, kota, atau jasa..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
          />
        </div>
      </div>

      {/* Filter Kategori */}
      <div className="flex flex-wrap items-center gap-2 mb-8">
        <button
          type="button"
          onClick={() => setSelectedCategory('Semua')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            selectedCategory === 'Semua'
              ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
              : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
          }`}
        >
          Semua Jasa
        </button>
        {JOB_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {verifiedList.length === 0 ? (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
          <p className="font-bold text-[#14213D] dark:text-white">
            Tidak ada freelancer yang cocok dengan pencarian Anda.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('Semua');
              setSearchQuery('');
            }}
            className="mt-4 px-4 py-2 rounded-lg bg-[#FFC83D] text-[#14213D] text-xs font-bold cursor-pointer"
          >
            Tampilkan semua
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {verifiedList.map(({ profile, user, stats }) => {
            if (!user) return null;
            const firstWork = profile.karya[0];
            return (
              <div
                key={user.id}
                onClick={() => navigate(`/freelancer/${user.id}`)}
                className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-[#14213D] dark:hover:border-[#FFC83D] transition-colors cursor-pointer flex flex-col"
              >
                <div className="h-44 bg-slate-100 dark:bg-slate-800">
                  <SafeImage
                    src={firstWork?.gambar}
                    alt={firstWork?.judul || user.nama}
                    fallbackTitle={firstWork?.judul || profile.keahlian.join(', ')}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#14213D] text-[#FFC83D] font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(user.nama)}
                        </div>
                        <div>
                          <h2 className="font-bold text-base text-[#14213D] dark:text-white">
                            {user.nama}
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {profile.lokasi} · {profile.tersedia ? 'Tersedia' : 'Sedang sibuk'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3">
                      <VerificationStatusLabel status={profile.statusVerifikasi} />
                    </div>

                    {profile.kampus && (
                      <p className="mt-2.5 text-xs font-semibold text-[#14213D] dark:text-[#FFC83D]">
                        {profile.kampus}
                        {profile.jurusan ? ` · ${profile.jurusan}` : ''}
                      </p>
                    )}

                    <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                      Keahlian: {profile.keahlian.join(', ')}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                      <Star className="w-3.5 h-3.5 fill-[#FFC83D] text-[#FFC83D]" />
                      {stats.ratingRataRata > 0 ? stats.ratingRataRata : 'Baru'} · {stats.jumlahSelesai} selesai
                    </span>
                    <span className="font-mono-num font-bold text-sm text-[#14213D] dark:text-[#FFC83D]">
                      Mulai {formatRupiah(profile.tarifMin)}
                    </span>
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
