import React from 'react';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Lock,
  MessageSquareText,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { DatabaseSchema } from '../types';
import { formatRupiah, getFreelancerStats, getInitials } from '../db/businessLogic';
import { JobStatusLabel, SafeImage } from '../components/StatusBadge';

interface HomePageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
}

export function HomePage({ db, navigate }: HomePageProps) {
  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  const handlePostingClick = () => {
    if (!currentUser) {
      navigate('/login?next=/post-job');
    } else if (currentUser.peran === 'freelancer') {
      navigate('/orders');
    } else {
      navigate('/post-job');
    }
  };

  const handleDaftarFreelancerClick = () => {
    if (!currentUser) {
      navigate('/login?role=freelancer');
    } else if (currentUser.peran === 'freelancer') {
      navigate('/freelancer-profile');
    } else {
      navigate('/freelancers');
    }
  };

  // Sample jobs to display on home page (use real seeded jobs)
  const sampleJobs = db.jobs.slice(0, 3);

  // Featured verified freelancers
  const verifiedFreelancers = db.freelancerProfiles
    .filter((p) => p.statusVerifikasi === 'terverifikasi' && p.tersedia)
    .slice(0, 4)
    .map((profile) => {
      const user = db.users.find((u) => u.id === profile.userId);
      const stats = getFreelancerStats(profile.userId, db);
      return { profile, user, stats };
    })
    .filter((x) => x.user);

  const steps = [
    {
      num: '01',
      title: 'Tulis kebutuhan & isi brief',
      desc: 'Ceritakan kebutuhan usaha Anda pakai bahasa sehari-hari, tentukan budget dan batas waktu.',
    },
    {
      num: '02',
      title: 'Pilih mahasiswa yang cocok',
      desc: 'Lihat rekomendasi mahasiswa terverifikasi lengkap dengan contoh karya, lokasi, dan tarifnya.',
    },
    {
      num: '03',
      title: 'Bayar aman di awal',
      desc: 'Dana Anda ditahan sistem dan belum dikirim ke mahasiswa sampai hasil kerja sesuai kesepakatan.',
    },
    {
      num: '04',
      title: 'Terima hasil & setujui',
      desc: 'Cek hasil kerja, minta revisi bila perlu, lalu klik setujui agar pembayaran diteruskan.',
    },
  ];

  const safetyPoints = [
    {
      icon: <BadgeCheck className="w-6 h-6 text-[#14213D] dark:text-[#FFC83D]" />,
      title: 'Mahasiswa terverifikasi KTM',
      desc: 'Setiap freelancer wajib mengunggah Kartu Tanda Mahasiswa (KTM) yang diperiksa langsung oleh tim admin sebelum bisa menerima pesanan.',
    },
    {
      icon: <Lock className="w-6 h-6 text-[#14213D] dark:text-[#FFC83D]" />,
      title: 'Uang ditahan sampai hasil beres',
      desc: 'Pembayaran UMKM disimpan aman di sistem (escrow). Mahasiswa baru menerima dana setelah Anda menyetujui hasil akhir.',
    },
    {
      icon: <MessageSquareText className="w-6 h-6 text-[#14213D] dark:text-[#FFC83D]" />,
      title: 'Brief jelas & ada penengah sengketa',
      desc: 'Semua kesepakatan revisi dan tenggat tercatat rapi. Jika terjadi kendala, admin siap menengahi maksimal dalam 3x24 jam.',
    },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-semibold text-[#D99B00] dark:text-[#FFC83D] mb-3">
              Untuk pemilik UMKM & mahasiswa kreatif Indonesia
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14213D] dark:text-white leading-[1.15] text-balance">
              Bereskan poster, foto produk, dan konten jualan tanpa ribet
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Pesan jasa digital jangka pendek ke mahasiswa kampus terverifikasi. Harga jelas sejak awal, panduan brief terarah, dan dana aman sampai hasil selesai.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handlePostingClick}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-base shadow-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>
                  {currentUser?.peran === 'freelancer'
                    ? 'Jelajahi pekerjaan terbuka'
                    : 'Posting kebutuhan'}
                </span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleDaftarFreelancerClick}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border-2 border-[#14213D] dark:border-slate-500 text-[#14213D] dark:text-white hover:bg-[#14213D] hover:text-white dark:hover:bg-slate-800 font-bold text-base cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>
                  {currentUser?.peran === 'freelancer'
                    ? 'Kelola profil & KTM'
                    : currentUser
                    ? 'Lihat freelancer'
                    : 'Daftar jadi freelancer'}
                </span>
              </button>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-x-8 gap-y-2 text-sm text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Mulai {formatRupiah(db.settings.budgetMin)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                {db.freelancerProfiles.filter((p) => p.statusVerifikasi === 'terverifikasi').length} mahasiswa terverifikasi siap bantu
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
              <SafeImage
                src="/src/assets/images/hero_umkm_studio_1796214687053.jpg"
                alt="Pemilik UMKM berdiskusi desain poster bersama mahasiswa freelancer"
                className="w-full h-full object-cover"
                fallbackTitle="Kolaborasi UMKM dan Mahasiswa Freelancer"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Contoh Kartu Pesanan */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#14213D] dark:text-white text-balance">
              Contoh pesanan yang sedang berjalan
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1.5">
              Lihat bagaimana UMKM menuliskan kebutuhannya dan memantau pengerjaan secara transparan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (currentUser ? navigate('/orders') : navigate('/login'))}
            className="text-sm font-semibold text-[#14213D] dark:text-[#FFC83D] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>Lihat semua pesanan</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {sampleJobs.map((job) => {
            const klien = db.users.find((u) => u.id === job.klienId);
            const fl = db.users.find((u) => u.id === job.freelancerId);
            return (
              <div
                key={job.id}
                onClick={() => navigate(`/job/${job.id}`)}
                className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between hover:border-[#14213D] dark:hover:border-[#FFC83D] transition-colors cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {job.kategori} {job.lokasi ? `· ${job.lokasi}` : ''}
                    </span>
                    <JobStatusLabel status={job.status} />
                  </div>
                  <h3 className="text-base font-bold text-[#14213D] dark:text-white line-clamp-2">
                    {job.brief.hasilAkhir}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                    {job.kebutuhanTeks}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <div>
                    <p className="font-semibold text-[#14213D] dark:text-slate-200">
                      {klien?.nama || 'UMKM'}
                    </p>
                    <p>{fl ? `Dikerjakan: ${fl.nama}` : 'Mencari mahasiswa'}</p>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-[#14213D] dark:text-[#FFC83D]">
                    {formatRupiah(job.brief.budget)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cara Kerja 4 Langkah */}
      <section className="bg-white dark:bg-[#111827] border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#14213D] dark:text-white">
              Cara kerja yang mudah diikuti
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              Tidak perlu mengerti istilah desain yang rumit. Cukup ikuti 4 langkah sederhana ini.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((s) => (
              <div
                key={s.num}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 p-6 bg-[#F8F9FA] dark:bg-[#1E293B]"
              >
                <span className="font-mono-num text-2xl font-extrabold text-[#D99B00] dark:text-[#FFC83D]">
                  {s.num}.
                </span>
                <h3 className="mt-3 text-lg font-bold text-[#14213D] dark:text-white">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Kenapa Aman 3 Poin */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#14213D] dark:text-white">
            Kenapa transaksi di GigKampus aman?
          </h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Dirancang khusus untuk melindungi pemilik UMKM maupun mahasiswa yang bekerja jujur.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {safetyPoints.map((pt) => (
            <div
              key={pt.title}
              className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6"
            >
              <div className="w-12 h-12 rounded-xl bg-[#FFC83D]/25 dark:bg-[#FFC83D]/15 flex items-center justify-center mb-4">
                {pt.icon}
              </div>
              <h3 className="text-lg font-bold text-[#14213D] dark:text-white">{pt.title}</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {pt.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Freelancer Terverifikasi Pilihan */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-[#14213D] dark:text-white">
              Mahasiswa terverifikasi siap membantu
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Semua mahasiswa di bawah ini sudah lulus pemeriksaan KTM oleh admin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/freelancers')}
            className="text-sm font-semibold text-[#14213D] dark:text-[#FFC83D] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>Lihat semua freelancer</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {verifiedFreelancers.map(({ profile, user, stats }) => {
            if (!user) return null;
            const firstWork = profile.karya[0];
            return (
              <div
                key={user.id}
                onClick={() => navigate(`/freelancer/${user.id}`)}
                className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-[#14213D] dark:hover:border-[#FFC83D] transition-colors cursor-pointer flex flex-col"
              >
                <div className="h-36 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <SafeImage
                    src={firstWork?.gambar}
                    alt={firstWork?.judul || user.nama}
                    fallbackTitle={firstWork?.judul || profile.keahlian.join(', ')}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-[#14213D] text-[#FFC83D] font-bold text-xs flex items-center justify-center shrink-0">
                        {getInitials(user.nama)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#14213D] dark:text-white truncate">
                          {user.nama}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {profile.lokasi}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                      {profile.keahlian.join(' · ')}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                      <Star className="w-3.5 h-3.5 fill-[#FFC83D] text-[#FFC83D]" />
                      {stats.ratingRataRata > 0 ? stats.ratingRataRata : 'Baru'} · {stats.jumlahSelesai} selesai
                    </span>
                    <span className="font-mono-num font-bold text-[#14213D] dark:text-[#FFC83D]">
                      {formatRupiah(profile.tarifMin)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
