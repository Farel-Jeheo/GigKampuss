import {
  AdminLog,
  BriefChangeProposal,
  DatabaseSchema,
  Dispute,
  DisputeDecision,
  FreelancerProfile,
  Job,
  JobBrief,
  JobCategory,
  NotificationItem,
  Payment,
  PlatformSettings,
  PortfolioItem,
  Review,
  User,
  UserRole,
  WithdrawalStatus,
} from '../types';
import { getDatabase, saveDatabase } from './database';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  message?: string;
  data?: T;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatRupiah(amount: number): string {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

export function formatTanggal(ts: number): string {
  return new Date(ts).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTanggalSingkat(ts: number): string {
  return new Date(ts).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getInitials(nama: string): string {
  const parts = nama.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function getFreelancerStats(userId: string, db: DatabaseSchema) {
  const userReviews = db.reviews.filter((r) => r.freelancerId === userId);
  const jumlahUlasan = userReviews.length;
  const ratingRataRata =
    jumlahUlasan > 0
      ? Number((userReviews.reduce((acc, r) => acc + r.bintang, 0) / jumlahUlasan).toFixed(1))
      : 0;
  const jumlahSelesai = db.jobs.filter(
    (j) => j.freelancerId === userId && j.status === 'Selesai'
  ).length;

  return { ratingRataRata, jumlahUlasan, jumlahSelesai };
}

export interface RecommendedFreelancer {
  user: User;
  profile: FreelancerProfile;
  ratingRataRata: number;
  jumlahUlasan: number;
  jumlahSelesai: number;
  skor: number;
  rincianSkor: {
    keahlianCocok: boolean;
    poinKeahlian: number;
    poinRating: number;
    lokasiCocok: boolean;
    poinLokasi: number;
    tarifMasukBudget: boolean;
    poinTarif: number;
  };
}

export function getRecommendationsForJob(job: Job, db: DatabaseSchema): RecommendedFreelancer[] {
  const klien = db.users.find((u) => u.id === job.klienId);
  const targetLokasi = (job.lokasi || klien?.lokasi || '').trim().toLowerCase();

  const candidates = db.freelancerProfiles
    .filter(
      (p) =>
        p.statusVerifikasi === 'terverifikasi' &&
        p.tersedia === true &&
        p.keahlian.includes(job.kategori)
    )
    .map((profile) => {
      const user = db.users.find((u) => u.id === profile.userId);
      if (!user) return null;

      const stats = getFreelancerStats(profile.userId, db);
      const keahlianCocok = profile.keahlian.includes(job.kategori);
      const poinKeahlian = keahlianCocok ? 50 : 0;
      const poinRating = Math.round(stats.ratingRataRata * 8 * 10) / 10;
      const flLok = profile.lokasi.trim().toLowerCase();
      const flArea = flLok.split(',')[0].trim();
      const targetArea = targetLokasi.split(',')[0].trim();
      const lokasiCocok =
        Boolean(targetLokasi) &&
        (flLok === targetLokasi ||
          (Boolean(flArea) && targetLokasi.includes(flArea)) ||
          (Boolean(targetArea) && flLok.includes(targetArea)));
      const poinLokasi = lokasiCocok ? 8 : 0;
      const tarifMasukBudget = profile.tarifMin <= job.brief.budget;
      const poinTarif = tarifMasukBudget ? 10 : -10;

      const skor = Number((poinKeahlian + poinRating + poinLokasi + poinTarif).toFixed(1));

      return {
        user,
        profile,
        ratingRataRata: stats.ratingRataRata,
        jumlahUlasan: stats.jumlahUlasan,
        jumlahSelesai: stats.jumlahSelesai,
        skor,
        rincianSkor: {
          keahlianCocok,
          poinKeahlian,
          poinRating,
          lokasiCocok,
          poinLokasi,
          tarifMasukBudget,
          poinTarif,
        },
      };
    })
    .filter((item): item is RecommendedFreelancer => item !== null)
    .sort((a, b) => b.skor - a.skor || b.jumlahSelesai - a.jumlahSelesai)
    .slice(0, 5);

  return candidates;
}

function pushNotification(
  notifications: NotificationItem[],
  userId: string,
  teks: string,
  jobId?: string,
  waktu = Date.now()
): NotificationItem[] {
  return [
    {
      id: uid('notif'),
      userId,
      teks,
      dibaca: false,
      waktu,
      jobId,
    },
    ...notifications,
  ];
}

function pushAdminLog(
  logs: AdminLog[],
  adminId: string,
  tindakan: string,
  waktu = Date.now()
): AdminLog[] {
  return [
    {
      id: uid('log'),
      adminId,
      tindakan,
      waktu,
    },
    ...logs,
  ];
}

export function isJobLate(job: Job, now = Date.now()): boolean {
  if (job.status !== 'Dikerjakan' && job.status !== 'Revisi') return false;
  if (!job.tenggatPada) return false;
  return now > job.tenggatPada;
}

export function runTimeBasedSweeps(now = Date.now()): boolean {
  const db = getDatabase();
  let changed = false;
  let nextJobs = [...db.jobs];
  let nextPayments = [...db.payments];
  let nextProfiles = [...db.freelancerProfiles];
  let nextNotifications = [...db.notifications];

  nextJobs = nextJobs.map((job) => {
    // 1. Penawaran kadaluwarsa 24 jam
    if (
      job.status === 'Menunggu konfirmasi' &&
      job.tawaranKadaluwarsaPada &&
      now > job.tawaranKadaluwarsaPada
    ) {
      changed = true;
      const oldFreelancerId = job.freelancerId;
      nextNotifications = pushNotification(
        nextNotifications,
        job.klienId,
        `Tawaran untuk "${job.kategori}" telah melewati batas 24 jam tanpa jawaban. Anda dapat memilih freelancer lain.`,
        job.id,
        now
      );
      if (oldFreelancerId) {
        nextNotifications = pushNotification(
          nextNotifications,
          oldFreelancerId,
          `Tawaran pekerjaan "${job.kategori}" sudah kedaluwarsa karena melewati 24 jam.`,
          job.id,
          now
        );
      }
      return {
        ...job,
        freelancerId: undefined,
        tawaranKadaluwarsaPada: undefined,
        usulanTenggatBaru: undefined,
        status: 'Terbuka',
      };
    }

    // 2. Persetujuan otomatis 3 hari setelah hasil dikirim (jika bukan sengketa)
    if (
      job.status === 'Menunggu review' &&
      job.hasilDikirimPada &&
      now >= job.hasilDikirimPada + 3 * DAY_MS
    ) {
      changed = true;
      const paymentIndex = nextPayments.findIndex((p) => p.jobId === job.id);
      if (paymentIndex >= 0 && nextPayments[paymentIndex].status === 'ditahan') {
        const pay = nextPayments[paymentIndex];
        nextPayments[paymentIndex] = { ...pay, status: 'diteruskan' };

        if (job.freelancerId) {
          const komisi = (pay.harga * db.settings.komisiPersen) / 100;
          const bersih = Math.round(pay.harga - komisi);
          nextProfiles = nextProfiles.map((fp) =>
            fp.userId === job.freelancerId ? { ...fp, saldo: fp.saldo + bersih } : fp
          );
          nextNotifications = pushNotification(
            nextNotifications,
            job.freelancerId,
            `Hasil "${job.kategori}" otomatis disetujui karena 3 hari tanpa respons klien. Saldo Anda bertambah ${formatRupiah(bersih)}.`,
            job.id,
            now
          );
        }
      }
      nextNotifications = pushNotification(
        nextNotifications,
        job.klienId,
        `Pesanan "${job.kategori}" otomatis selesai karena melewati 3 hari masa tinjau.`,
        job.id,
        now
      );
      return {
        ...job,
        status: 'Selesai',
      };
    }

    return job;
  });

  if (changed) {
    saveDatabase({
      ...db,
      jobs: nextJobs,
      payments: nextPayments,
      freelancerProfiles: nextProfiles,
      notifications: nextNotifications,
    });
  }

  return changed;
}

// --- AUTH & SESSION ---

export function loginExistingUser(userId: string): ActionResult<User> {
  const db = getDatabase();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: 'Akun pengguna tidak ditemukan.' };
  saveDatabase({ ...db, currentUserId: user.id });
  return { ok: true, data: user, message: `Masuk sebagai ${user.nama}.` };
}

export function registerOrLoginByPhone(
  noHp: string,
  namaBaru?: string,
  peranBaru?: UserRole
): ActionResult<User> {
  const cleanPhone = noHp.replace(/\s+/g, '');
  const db = getDatabase();
  const existing = db.users.find((u) => u.noHp === cleanPhone);
  if (existing) {
    saveDatabase({ ...db, currentUserId: existing.id });
    return { ok: true, data: existing, message: `Selamat datang kembali, ${existing.nama}.` };
  }

  if (!namaBaru || !namaBaru.trim()) {
    return { ok: false, error: 'Silakan isi nama lengkap Anda untuk mendaftar.' };
  }

  const peran: UserRole = peranBaru === 'freelancer' ? 'freelancer' : 'klien';
  const newUser: User = {
    id: uid(peran === 'freelancer' ? 'u-fl' : 'u-kl'),
    nama: namaBaru.trim(),
    noHp: cleanPhone,
    peran,
    lokasi: 'Malang',
    dibuatPada: Date.now(),
  };

  const nextProfiles = [...db.freelancerProfiles];
  if (peran === 'freelancer') {
    nextProfiles.push({
      userId: newUser.id,
      keahlian: ['Desain poster'],
      lokasi: 'Malang',
      tarifMin: db.settings.budgetMin,
      karya: [],
      statusVerifikasi: 'menunggu',
      tersedia: true,
      saldo: 0,
    });
  }

  saveDatabase({
    ...db,
    users: [...db.users, newUser],
    freelancerProfiles: nextProfiles,
    currentUserId: newUser.id,
  });

  return { ok: true, data: newUser, message: `Akun berhasil dibuat. Selamat datang, ${newUser.nama}!` };
}

export function loginWithGoogleEmail(email: string, kataSandi: string): ActionResult<User> {
  const cleanAccount = email.trim().toLowerCase();
  if (!cleanAccount) {
    return { ok: false, error: 'Masukkan nama akun Google Anda.' };
  }
  if (!kataSandi) {
    return { ok: false, error: 'Masukkan sandi Anda.' };
  }

  const db = getDatabase();
  const user = db.users.find(
    (u) =>
      u.email?.toLowerCase() === cleanAccount ||
      u.email?.split('@')[0]?.toLowerCase() === cleanAccount ||
      u.nama.toLowerCase() === cleanAccount
  );
  if (!user) {
    return {
      ok: false,
      error: 'Akun Google belum terdaftar. Silakan buka tab "Daftar Akun" untuk mendaftar.',
    };
  }
  if (user.kataSandi !== kataSandi) {
    return {
      ok: false,
      error: 'Sandi salah. Periksa kembali sandi Anda.',
    };
  }

  saveDatabase({ ...db, currentUserId: user.id });
  return { ok: true, data: user, message: `Selamat datang kembali, ${user.nama}.` };
}

export function registerWithGoogleEmail(
  nama: string,
  email: string,
  kataSandi: string,
  peranBaru: UserRole,
  namaUsaha?: string
): ActionResult<User> {
  const cleanName = nama.trim();
  const cleanUsaha = (namaUsaha || '').trim();
  const cleanAccount = email.trim().toLowerCase();

  if (!cleanName) {
    return { ok: false, error: 'Isi nama lengkap Anda.' };
  }
  if (peranBaru === 'klien' && !cleanUsaha) {
    return { ok: false, error: 'Isi nama usaha UMKM Anda.' };
  }
  if (!cleanAccount) {
    return { ok: false, error: 'Masukkan nama akun Google Anda.' };
  }
  if (!kataSandi.trim()) {
    return { ok: false, error: 'Masukkan sandi Anda.' };
  }

  const db = getDatabase();
  const existing = db.users.find((u) => u.email?.toLowerCase() === cleanAccount);
  if (existing) {
    return {
      ok: false,
      error: `Akun Google "${email.trim()}" sudah terdaftar. Silakan masuk di tab "Masuk".`,
    };
  }

  const peran: UserRole = peranBaru === 'freelancer' ? 'freelancer' : 'klien';
  const displayName = peran === 'klien' && cleanUsaha ? `${cleanName} (${cleanUsaha})` : cleanName;
  const newUser: User = {
    id: uid(peran === 'freelancer' ? 'u-fl' : 'u-kl'),
    nama: displayName,
    namaUsaha: peran === 'klien' ? cleanUsaha : undefined,
    noHp: '-',
    email: cleanAccount,
    kataSandi,
    peran,
    lokasi: 'Malang',
    dibuatPada: Date.now(),
  };

  const nextProfiles = [...db.freelancerProfiles];
  if (peran === 'freelancer') {
    nextProfiles.push({
      userId: newUser.id,
      keahlian: ['Desain poster'],
      lokasi: 'Malang',
      tarifMin: db.settings.budgetMin,
      karya: [],
      statusVerifikasi: 'menunggu',
      tersedia: true,
      saldo: 0,
    });
  }

  saveDatabase({
    ...db,
    users: [...db.users, newUser],
    freelancerProfiles: nextProfiles,
    currentUserId: newUser.id,
  });

  return {
    ok: true,
    data: newUser,
    message: `Akun berhasil dibuat! Selamat datang, ${newUser.nama}.`,
  };
}

export function logoutCurrentUser(): void {
  const db = getDatabase();
  saveDatabase({ ...db, currentUserId: null });
}

export function markNotificationRead(notifId: string): void {
  const db = getDatabase();
  saveDatabase({
    ...db,
    notifications: db.notifications.map((n) =>
      n.id === notifId ? { ...n, dibaca: true } : n
    ),
  });
}

export function markAllNotificationsRead(userId: string): void {
  const db = getDatabase();
  saveDatabase({
    ...db,
    notifications: db.notifications.map((n) =>
      n.userId === userId ? { ...n, dibaca: true } : n
    ),
  });
}

// --- FREELANCER VERIFICATION & PROFILE ---

export function submitKtmVerification(userId: string, fotoKtmDataUrl: string): ActionResult {
  if (!fotoKtmDataUrl) {
    return { ok: false, error: 'Silakan pilih file foto KTM terlebih dahulu.' };
  }
  const db = getDatabase();
  const exists = db.freelancerProfiles.some((p) => p.userId === userId);
  if (!exists) {
    return { ok: false, error: 'Profil freelancer tidak ditemukan.' };
  }

  let nextNotifications = [...db.notifications];
  const admins = db.users.filter((u) => u.peran === 'admin');
  const fl = db.users.find((u) => u.id === userId);
  admins.forEach((adm) => {
    nextNotifications = pushNotification(
      nextNotifications,
      adm.id,
      `${fl?.nama || 'Mahasiswa'} mengunggah foto KTM baru dan menunggu verifikasi.`
    );
  });

  saveDatabase({
    ...db,
    freelancerProfiles: db.freelancerProfiles.map((p) =>
      p.userId === userId
        ? {
            ...p,
            fotoKtm: fotoKtmDataUrl,
            statusVerifikasi: 'menunggu',
            alasanTolak: undefined,
          }
        : p
    ),
    notifications: nextNotifications,
  });

  return { ok: true, message: 'Foto KTM berhasil diunggah. Menunggu verifikasi admin.' };
}

export function updateFreelancerProfileData(
  userId: string,
  payload: {
    nama: string;
    noHp?: string;
    lokasi: string;
    tarifMin: number;
    kampus?: string;
    jurusan?: string;
    semester?: number;
    nim?: string;
    tentangSaya?: string;
    alatDikuasai?: string;
    waktuPengerjaan?: string;
    tautanSosmed?: string;
    keahlian: JobCategory[];
    karya: PortfolioItem[];
  }
): ActionResult {
  if (!payload.nama.trim()) {
    return { ok: false, error: 'Nama tampilan tidak boleh kosong.' };
  }
  if (payload.kampus !== undefined && !payload.kampus.trim()) {
    return { ok: false, error: 'Isi asal kampus atau universitas Anda.' };
  }
  if (payload.jurusan !== undefined && !payload.jurusan.trim()) {
    return { ok: false, error: 'Isi jurusan atau program studi Anda.' };
  }
  if (payload.keahlian.length < 1) {
    return { ok: false, error: 'Pilih minimal 1 kategori keahlian.' };
  }
  if (!payload.lokasi.trim()) {
    return { ok: false, error: 'Isi lokasi kota Anda agar klien sekitar mudah menemukan.' };
  }
  if (payload.tarifMin < 10000) {
    return { ok: false, error: 'Tarif minimum minimal Rp 10.000.' };
  }
  if (payload.karya.length < 1 || payload.karya.length > 10) {
    return {
      ok: false,
      error: 'Portofolio wajib berisi minimal 1 dan maksimal 10 contoh karya.',
    };
  }

  const db = getDatabase();
  saveDatabase({
    ...db,
    users: db.users.map((u) =>
      u.id === userId
        ? {
            ...u,
            nama: payload.nama.trim(),
            lokasi: payload.lokasi.trim(),
            noHp: payload.noHp && payload.noHp.trim() ? payload.noHp.trim() : u.noHp,
          }
        : u
    ),
    freelancerProfiles: db.freelancerProfiles.map((p) =>
      p.userId === userId
        ? {
            ...p,
            keahlian: payload.keahlian,
            lokasi: payload.lokasi.trim(),
            tarifMin: payload.tarifMin,
            kampus: payload.kampus?.trim() || p.kampus,
            jurusan: payload.jurusan?.trim() || p.jurusan,
            semester: payload.semester || p.semester,
            nim: payload.nim?.trim() || p.nim,
            tentangSaya: payload.tentangSaya?.trim() ?? p.tentangSaya,
            alatDikuasai: payload.alatDikuasai?.trim() ?? p.alatDikuasai,
            waktuPengerjaan: payload.waktuPengerjaan?.trim() ?? p.waktuPengerjaan,
            tautanSosmed: payload.tautanSosmed?.trim() ?? p.tautanSosmed,
            karya: payload.karya,
          }
        : p
    ),
  });

  return { ok: true, message: 'Profil mahasiswa dan portofolio berhasil diperbarui.' };
}

export function toggleFreelancerAvailability(userId: string): ActionResult<boolean> {
  const db = getDatabase();
  const profile = db.freelancerProfiles.find((p) => p.userId === userId);
  if (!profile) return { ok: false, error: 'Profil tidak ditemukan.' };
  const nextVal = !profile.tersedia;

  saveDatabase({
    ...db,
    freelancerProfiles: db.freelancerProfiles.map((p) =>
      p.userId === userId ? { ...p, tersedia: nextVal } : p
    ),
  });

  return {
    ok: true,
    data: nextVal,
    message: nextVal
      ? 'Status diubah menjadi Tersedia. Anda tampil di rekomendasi klien.'
      : 'Status diubah menjadi Sibuk. Anda disembunyikan sementara dari rekomendasi.',
  };
}

// --- CLIENT POSTING & BRIEF ---

export function generateStructuredBriefFromInput(
  kategori: JobCategory,
  kebutuhanTeks: string,
  budget: number,
  tenggatHari: number
): { hasilAkhir: string; bahanKlien: string; jumlahRevisi: number } {
  const lower = kebutuhanTeks.toLowerCase();
  const countMatch = lower.match(/\b(\d{1,2})\s*(desain|poster|foto|konten|produk|motif|varian|gambar|slide|video)\b/);
  const qtyText = countMatch ? `${countMatch[1]} ${countMatch[2]}` : '';
  const hasWa = lower.includes('whatsapp') || lower.includes('wa');
  const hasIg = lower.includes('instagram') || lower.includes('ig');
  const hasShopee = lower.includes('shopee') || lower.includes('tokopedia');

  let hasilAkhir = '';
  let bahanKlien = '';

  switch (kategori) {
    case 'Desain poster':
      hasilAkhir = `${qtyText ? qtyText : '2 file desain poster'} ukuran siap cetak (PDF/JPG)${hasWa || hasIg ? ' + versi ukuran status WhatsApp/Instagram' : ' dan versi digital siap sebar'}`;
      bahanKlien = 'Logo usaha, foto produk/kegiatan dari HP, daftar harga terbaru, dan alamat atau kontak usaha';
      break;
    case 'Foto produk':
      hasilAkhir = `${qtyText ? qtyText : '5 foto produk'} resolusi tinggi pencahayaan bersih dari berbagai sudut siap unggah${hasShopee ? ' untuk Shopee/Tokopedia' : ' ke katalog & toko online'}`;
      bahanKlien = 'Sampel produk fisik atau kemasan utama dikirim/diantar ke mahasiswa beserta catatan keunggulan produk';
      break;
    case 'Konten media sosial':
      hasilAkhir = `${qtyText ? qtyText : '6 desain konten media sosial'} siap posting lengkap dengan teks caption jualan${hasWa ? ' dan materi promosi WhatsApp' : ''}`;
      bahanKlien = 'Foto produk atau suasana tempat usaha, jadwal promo, dan info jam buka/kontak pemesanan';
      break;
    case 'Admin toko online':
      hasilAkhir = `${qtyText ? qtyText : 'Penataan etalase produk'} rapi di ${hasShopee ? 'Shopee/Tokopedia' : 'toko online'} lengkap dengan variasi ukuran/rasa, berat paket pengiriman, dan kategori promo`;
      bahanKlien = 'Daftar nama produk, harga jual, berat kemasan, foto produk, dan akses sementara akun penjual';
      break;
    case 'Deskripsi produk':
      hasilAkhir = `${qtyText ? qtyText : '10 teks deskripsi produk'} siap salin (Google Docs/PDF) dengan detail keunggulan, ukuran, bahan, dan cara pakai/simpan`;
      bahanKlien = 'Daftar nama produk, foto produk, spesifikasi ukuran/berat, dan kisaran harga per item';
      break;
  }

  const jumlahRevisi = budget >= 200000 || tenggatHari >= 5 ? 3 : 2;
  return { hasilAkhir, bahanKlien, jumlahRevisi };
}

export function saveJobDraft(
  klienId: string,
  data: {
    kategori: JobCategory;
    kebutuhanTeks: string;
    lokasi?: string;
    brief: JobBrief;
  },
  existingJobId?: string
): ActionResult<Job> {
  const db = getDatabase();
  const { budgetMin, budgetMax } = db.settings;

  if (!data.kebutuhanTeks.trim()) {
    return { ok: false, error: 'Jelaskan kebutuhan Anda secara singkat terlebih dahulu.' };
  }
  if (data.brief.budget < budgetMin || data.brief.budget > budgetMax) {
    return {
      ok: false,
      error: `Budget harus berada di antara ${formatRupiah(budgetMin)} dan ${formatRupiah(budgetMax)}.`,
    };
  }
  if (data.brief.tenggatHari < 1 || data.brief.tenggatHari > 60) {
    return { ok: false, error: 'Tenggat pengerjaan harus antara 1 sampai 60 hari.' };
  }
  if (data.brief.jumlahRevisi < 1 || data.brief.jumlahRevisi > 3) {
    return { ok: false, error: 'Jumlah revisi harus antara 1 sampai 3 kali.' };
  }

  if (existingJobId) {
    const existing = db.jobs.find((j) => j.id === existingJobId);
    if (!existing) return { ok: false, error: 'Draf pesanan tidak ditemukan.' };
    if (existing.briefDisetujui) {
      return { ok: false, error: 'Brief sudah disetujui dan terkunci. Gunakan fitur ajukan perubahan.' };
    }
    const updated: Job = {
      ...existing,
      kategori: data.kategori,
      kebutuhanTeks: data.kebutuhanTeks.trim(),
      lokasi: data.lokasi?.trim() || undefined,
      brief: data.brief,
    };
    saveDatabase({
      ...db,
      jobs: db.jobs.map((j) => (j.id === existingJobId ? updated : j)),
    });
    return { ok: true, data: updated, message: 'Draf kebutuhan berhasil diperbarui.' };
  }

  const newJob: Job = {
    id: uid('job'),
    klienId,
    kategori: data.kategori,
    kebutuhanTeks: data.kebutuhanTeks.trim(),
    lokasi: data.lokasi?.trim() || undefined,
    brief: data.brief,
    briefDisetujui: false,
    status: 'Draf',
    revisiTerpakai: 0,
    dibuat: Date.now(),
    hasilKerja: [],
    dibayar: false,
  };

  saveDatabase({
    ...db,
    jobs: [newJob, ...db.jobs],
  });

  return { ok: true, data: newJob, message: 'Kebutuhan tersimpan sebagai draf.' };
}

export function approveJobBrief(jobId: string, brief: JobBrief): ActionResult<Job> {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job) return { ok: false, error: 'Pekerjaan tidak ditemukan.' };

  const { budgetMin, budgetMax } = db.settings;
  if (!brief.hasilAkhir.trim()) {
    return { ok: false, error: 'Isi hasil akhir yang diharapkan agar mahasiswa paham target kerja.' };
  }
  if (!brief.bahanKlien.trim()) {
    return { ok: false, error: 'Isi bahan yang Anda sediakan (atau tulis "Belum ada, diskusi nanti").' };
  }
  if (brief.budget < budgetMin || brief.budget > budgetMax) {
    return {
      ok: false,
      error: `Kisaran harga harus antara ${formatRupiah(budgetMin)} dan ${formatRupiah(budgetMax)}.`,
    };
  }
  if (brief.jumlahRevisi < 1 || brief.jumlahRevisi > 3) {
    return { ok: false, error: 'Jumlah revisi harus antara 1 hingga 3 kali.' };
  }
  if (brief.tenggatHari < 1 || brief.tenggatHari > 60) {
    return { ok: false, error: 'Tenggat pengerjaan minimal 1 hari.' };
  }

  const updated: Job = {
    ...job,
    brief,
    briefDisetujui: true,
    status: job.status === 'Draf' ? 'Terbuka' : job.status,
  };

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) => (j.id === jobId ? updated : j)),
  });

  return {
    ok: true,
    data: updated,
    message: 'Brief disetujui dan terkunci. Sekarang Anda bisa memilih freelancer yang cocok.',
  };
}

export function proposeBriefChange(
  jobId: string,
  pengusulId: string,
  newBrief: JobBrief
): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job) return { ok: false, error: 'Pekerjaan tidak ditemukan.' };
  if (!job.briefDisetujui) {
    return { ok: false, error: 'Brief belum terkunci.' };
  }
  if (job.status === 'Selesai' || job.status === 'Dibatalkan') {
    return { ok: false, error: 'Brief tidak bisa diubah setelah pesanan selesai.' };
  }

  const { budgetMin, budgetMax } = db.settings;
  if (newBrief.budget < budgetMin || newBrief.budget > budgetMax) {
    return {
      ok: false,
      error: `Budget harus antara ${formatRupiah(budgetMin)} dan ${formatRupiah(budgetMax)}.`,
    };
  }

  const isKlien = pengusulId === job.klienId;
  const proposal: BriefChangeProposal = {
    pengusulId,
    ...newBrief,
    disetujuiKlien: isKlien,
    disetujuiFreelancer: !isKlien,
  };

  // If no freelancer assigned yet, client can't unilaterally unlock unless there's no freelancer,
  // or if there is a freelancer, notify the other party.
  let nextNotifications = [...db.notifications];
  const otherId = isKlien ? job.freelancerId : job.klienId;

  if (!job.freelancerId && isKlien) {
    // No freelancer assigned yet -> apply directly since second party doesn't exist yet
    saveDatabase({
      ...db,
      jobs: db.jobs.map((j) =>
        j.id === jobId ? { ...j, brief: newBrief, perubahanBriefUsulan: undefined } : j
      ),
    });
    return { ok: true, message: 'Perubahan brief langsung diterapkan karena belum ada freelancer terpilih.' };
  }

  if (otherId) {
    nextNotifications = pushNotification(
      nextNotifications,
      otherId,
      `Ada usulan perubahan brief pada pekerjaan "${job.kategori}". Mohon tinjau dan setujui.`,
      job.id
    );
  }

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId ? { ...j, perubahanBriefUsulan: proposal } : j
    ),
    notifications: nextNotifications,
  });

  return {
    ok: true,
    message: 'Usulan perubahan brief dikirim. Menunggu persetujuan pihak lain.',
  };
}

export function respondBriefChange(
  jobId: string,
  userId: string,
  setuju: boolean
): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || !job.perubahanBriefUsulan) {
    return { ok: false, error: 'Usulan perubahan brief tidak ditemukan.' };
  }

  const proposal = job.perubahanBriefUsulan;
  const isKlien = userId === job.klienId;
  const otherId = isKlien ? job.freelancerId : job.klienId;
  let nextNotifications = [...db.notifications];

  if (!setuju) {
    if (otherId) {
      nextNotifications = pushNotification(
        nextNotifications,
        otherId,
        `Usulan perubahan brief untuk "${job.kategori}" ditolak. Brief awal tetap berlaku.`,
        job.id
      );
    }
    saveDatabase({
      ...db,
      jobs: db.jobs.map((j) =>
        j.id === jobId ? { ...j, perubahanBriefUsulan: undefined } : j
      ),
      notifications: nextNotifications,
    });
    return { ok: true, message: 'Usulan perubahan brief ditolak. Brief lama tetap digunakan.' };
  }

  const updatedBrief: JobBrief = {
    hasilAkhir: proposal.hasilAkhir,
    jumlahRevisi: proposal.jumlahRevisi,
    tenggatHari: proposal.tenggatHari,
    budget: proposal.budget,
    bahanKlien: proposal.bahanKlien,
  };

  if (otherId) {
    nextNotifications = pushNotification(
      nextNotifications,
      otherId,
      `Kedua pihak menyetujui perubahan brief untuk "${job.kategori}".`,
      job.id
    );
  }

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            brief: updatedBrief,
            perubahanBriefUsulan: undefined,
            tenggatPada:
              j.dibayar && j.tenggatPada
                ? j.dibuat + updatedBrief.tenggatHari * DAY_MS
                : j.tenggatPada,
          }
        : j
    ),
    notifications: nextNotifications,
  });

  return { ok: true, message: 'Perubahan brief disetujui kedua pihak dan resmi diperbarui.' };
}

// --- OFFERS & CONFIRMATION ---

export function sendOfferToFreelancer(jobId: string, freelancerId: string): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job) return { ok: false, error: 'Pekerjaan tidak ditemukan.' };
  if (!job.briefDisetujui) {
    return { ok: false, error: 'Setujui brief terlebih dahulu sebelum mengirim tawaran.' };
  }
  const profile = db.freelancerProfiles.find((p) => p.userId === freelancerId);
  if (!profile || profile.statusVerifikasi !== 'terverifikasi') {
    return { ok: false, error: 'Freelancer belum terverifikasi dan tidak dapat menerima tawaran.' };
  }
  if (!profile.tersedia) {
    return { ok: false, error: 'Freelancer sedang dalam status sibuk.' };
  }

  const now = Date.now();
  const nextNotifications = pushNotification(
    db.notifications,
    freelancerId,
    `Anda mendapat tawaran pekerjaan "${job.kategori}" dengan budget ${formatRupiah(job.brief.budget)}. Jawab dalam 24 jam.`,
    job.id,
    now
  );

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            freelancerId,
            status: 'Menunggu konfirmasi',
            tawaranKadaluwarsaPada: now + 24 * HOUR_MS,
            usulanTenggatBaru: undefined,
          }
        : j
    ),
    notifications: nextNotifications,
  });

  return { ok: true, message: 'Tawaran dikirim! Menunggu konfirmasi mahasiswa (batas 24 jam).' };
}

export function simulate24HoursOfferExpired(jobId: string): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.status !== 'Menunggu konfirmasi') {
    return { ok: false, error: 'Simulasi 24 jam hanya berlaku saat status Menunggu konfirmasi.' };
  }

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId ? { ...j, tawaranKadaluwarsaPada: Date.now() - 1000 } : j
    ),
  });
  runTimeBasedSweeps(Date.now());
  return { ok: true, message: 'Simulasi 24 jam berlalu dijalankan: tawaran kedaluwarsa, klien bisa pilih freelancer lain.' };
}

export function respondToOffer(
  jobId: string,
  freelancerId: string,
  action: 'terima' | 'tolak' | 'usul_tenggat',
  tenggatHariBaru?: number,
  alasan?: string
): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.freelancerId !== freelancerId) {
    return { ok: false, error: 'Tawaran pekerjaan tidak valid.' };
  }
  if (job.status !== 'Menunggu konfirmasi') {
    return { ok: false, error: 'Status pekerjaan tidak lagi menunggu konfirmasi.' };
  }
  const profile = db.freelancerProfiles.find((p) => p.userId === freelancerId);
  if (!profile || profile.statusVerifikasi !== 'terverifikasi') {
    return { ok: false, error: 'Akun mahasiswa Anda harus terverifikasi untuk menerima tawaran.' };
  }

  const flUser = db.users.find((u) => u.id === freelancerId);
  let nextNotifications = [...db.notifications];

  if (action === 'terima') {
    nextNotifications = pushNotification(
      nextNotifications,
      job.klienId,
      `${flUser?.nama || 'Freelancer'} menerima tawaran "${job.kategori}". Silakan lakukan pembayaran agar pengerjaan dimulai.`,
      job.id
    );
    saveDatabase({
      ...db,
      jobs: db.jobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              status: 'Menunggu pembayaran',
              tawaranKadaluwarsaPada: undefined,
            }
          : j
      ),
      notifications: nextNotifications,
    });
    return { ok: true, message: 'Tawaran diterima! Menunggu klien menyelesaikan pembayaran.' };
  }

  if (action === 'tolak') {
    nextNotifications = pushNotification(
      nextNotifications,
      job.klienId,
      `${flUser?.nama || 'Freelancer'} menolak tawaran "${job.kategori}". Anda bisa memilih freelancer lain yang cocok.`,
      job.id
    );
    saveDatabase({
      ...db,
      jobs: db.jobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              freelancerId: undefined,
              tawaranKadaluwarsaPada: undefined,
              usulanTenggatBaru: undefined,
              status: 'Terbuka',
            }
          : j
      ),
      notifications: nextNotifications,
    });
    return { ok: true, message: 'Tawaran ditolak. Klien telah diberi tahu untuk memilih freelancer lain.' };
  }

  // usul_tenggat (hanya 1 kali)
  if (job.usulanTenggatBaru) {
    return { ok: false, error: 'Usulan tenggat baru hanya dapat diajukan satu kali per tawaran.' };
  }
  if (!tenggatHariBaru || tenggatHariBaru < 1 || tenggatHariBaru > 60) {
    return { ok: false, error: 'Masukkan jumlah hari tenggat baru antara 1 sampai 60 hari.' };
  }
  if (!alasan?.trim()) {
    return { ok: false, error: 'Berikan alasan singkat mengapa Anda mengusulkan tenggat baru.' };
  }

  nextNotifications = pushNotification(
    nextNotifications,
    job.klienId,
    `${flUser?.nama || 'Freelancer'} mengusulkan tenggat baru (${tenggatHariBaru} hari) untuk "${job.kategori}". Mohon setujui atau tolak.`,
    job.id
  );

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            usulanTenggatBaru: {
              tenggatHariBaru,
              alasan: alasan.trim(),
              status: 'menunggu',
            },
          }
        : j
    ),
    notifications: nextNotifications,
  });

  return { ok: true, message: 'Usulan tenggat baru dikirim ke klien untuk persetujuan.' };
}

export function respondDeadlineProposal(
  jobId: string,
  klienId: string,
  setuju: boolean
): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.klienId !== klienId || !job.usulanTenggatBaru) {
    return { ok: false, error: 'Usulan tenggat baru tidak ditemukan.' };
  }

  let nextNotifications = [...db.notifications];
  const flId = job.freelancerId;

  if (setuju) {
    const newDays = job.usulanTenggatBaru.tenggatHariBaru;
    if (flId) {
      nextNotifications = pushNotification(
        nextNotifications,
        flId,
        `Klien menyetujui tenggat baru ${newDays} hari dan mengonfirmasi tawaran "${job.kategori}". Menunggu pembayaran.`,
        job.id
      );
    }
    saveDatabase({
      ...db,
      jobs: db.jobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              brief: { ...j.brief, tenggatHari: newDays },
              usulanTenggatBaru: { ...j.usulanTenggatBaru!, status: 'disetujui' },
              status: 'Menunggu pembayaran',
              tawaranKadaluwarsaPada: undefined,
            }
          : j
      ),
      notifications: nextNotifications,
    });
    return { ok: true, message: 'Tenggat baru disetujui. Pesanan siap masuk ke tahap pembayaran.' };
  } else {
    if (flId) {
      nextNotifications = pushNotification(
        nextNotifications,
        flId,
        `Klien menolak usulan tenggat baru untuk "${job.kategori}". Anda tetap dapat menerima dengan tenggat awal atau menolak tawaran.`,
        job.id
      );
    }
    saveDatabase({
      ...db,
      jobs: db.jobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              usulanTenggatBaru: { ...j.usulanTenggatBaru!, status: 'ditolak' },
            }
          : j
      ),
      notifications: nextNotifications,
    });
    return { ok: true, message: 'Usulan tenggat baru ditolak. Freelancer diberi tahu.' };
  }
}

export function expressInterestInJob(jobId: string, freelancerId: string): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.status !== 'Terbuka') {
    return { ok: false, error: 'Pekerjaan ini sudah tidak terbuka.' };
  }
  const profile = db.freelancerProfiles.find((p) => p.userId === freelancerId);
  if (!profile || profile.statusVerifikasi !== 'terverifikasi') {
    return { ok: false, error: 'Hanya mahasiswa terverifikasi yang dapat melamar pekerjaan terbuka.' };
  }
  const existingInterested = job.peminatIds || [];
  if (existingInterested.includes(freelancerId)) {
    return { ok: false, error: 'Anda sudah menyatakan ketertarikan pada pekerjaan ini.' };
  }

  const flUser = db.users.find((u) => u.id === freelancerId);
  const nextNotifications = pushNotification(
    db.notifications,
    job.klienId,
    `${flUser?.nama || 'Mahasiswa'} tertarik mengerjakan kebutuhan "${job.kategori}" Anda. Cek profilnya dan kirim tawaran!`,
    job.id
  );

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId ? { ...j, peminatIds: [...existingInterested, freelancerId] } : j
    ),
    notifications: nextNotifications,
  });

  return { ok: true, message: 'Minat Anda terkirim! Klien telah mendapat notifikasi.' };
}

// --- ESCROW PAYMENT (SIMULATION) ---

export function payJobEscrow(jobId: string, metode: string): ActionResult<Payment> {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.status !== 'Menunggu pembayaran') {
    return { ok: false, error: 'Pesanan tidak dalam status Menunggu pembayaran.' };
  }

  const now = Date.now();
  const harga = job.brief.budget;
  const biayaLayanan = Math.round((harga * db.settings.biayaLayananPersen) / 100);
  const total = harga + biayaLayanan;

  const existingPay = db.payments.find((p) => p.jobId === jobId);
  const savedPayment: Payment = existingPay
    ? { ...existingPay, harga, biayaLayanan, total, metode, status: 'ditahan', dibuatPada: now }
    : {
        id: uid('pay'),
        jobId,
        harga,
        biayaLayanan,
        total,
        metode,
        status: 'ditahan',
        dibuatPada: now,
      };

  const nextPayments: Payment[] = existingPay
    ? db.payments.map((p) => (p.jobId === jobId ? savedPayment : p))
    : [savedPayment, ...db.payments];

  let nextNotifications = [...db.notifications];
  if (job.freelancerId) {
    nextNotifications = pushNotification(
      nextNotifications,
      job.freelancerId,
      `Pembayaran untuk "${job.kategori}" sudah ditahan aman di sistem. Anda bisa langsung mulai bekerja!`,
      job.id,
      now
    );
  }

  saveDatabase({
    ...db,
    payments: nextPayments,
    jobs: db.jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            dibayar: true,
            status: 'Dikerjakan',
            tenggatPada: now + j.brief.tenggatHari * DAY_MS,
          }
        : j
    ),
    notifications: nextNotifications,
  });

  return {
    ok: true,
    data: savedPayment,
    message: 'Pembayaran berhasil! Dana ditahan aman di Escrow sampai hasil Anda disetujui.',
  };
}

export function simulatePaymentFailed(jobId: string): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.status !== 'Menunggu pembayaran') {
    return { ok: false, error: 'Aksi ini hanya berlaku saat Menunggu pembayaran.' };
  }

  const now = Date.now();
  const harga = job.brief.budget;
  const biayaLayanan = Math.round((harga * db.settings.biayaLayananPersen) / 100);
  const total = harga + biayaLayanan;

  const existingPay = db.payments.find((p) => p.jobId === jobId);
  let nextPayments: Payment[];
  if (existingPay) {
    nextPayments = db.payments.map((p) =>
      p.jobId === jobId ? { ...p, status: 'dibatalkan' } : p
    );
  } else {
    nextPayments = [
      {
        id: uid('pay'),
        jobId,
        harga,
        biayaLayanan,
        total,
        metode: 'Simulasi Gagal',
        status: 'dibatalkan',
        dibuatPada: now,
      },
      ...db.payments,
    ];
  }

  let nextNotifications = pushNotification(
    db.notifications,
    job.klienId,
    `Pembayaran untuk "${job.kategori}" gagal atau kedaluwarsa. Pesanan dibatalkan tanpa dana ditahan.`,
    job.id,
    now
  );
  if (job.freelancerId) {
    nextNotifications = pushNotification(
      nextNotifications,
      job.freelancerId,
      `Pesanan "${job.kategori}" dibatalkan karena pembayaran klien kedaluwarsa.`,
      job.id,
      now
    );
  }

  saveDatabase({
    ...db,
    payments: nextPayments,
    jobs: db.jobs.map((j) =>
      j.id === jobId ? { ...j, dibayar: false, status: 'Dibatalkan' } : j
    ),
    notifications: nextNotifications,
  });

  return {
    ok: true,
    message: 'Simulasi pembayaran gagal dijalankan. Pesanan dibatalkan dan tidak ada dana tertahan.',
  };
}

// --- WORKSPACE: DELIVERABLE, REVIEW, REVISION, COMMENTS ---

export function submitJobDeliverable(
  jobId: string,
  freelancerId: string,
  payload: {
    namaFile: string;
    tipe: 'file' | 'tautan';
    urlAtauData: string;
    catatan: string;
  }
): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.freelancerId !== freelancerId) {
    return { ok: false, error: 'Anda tidak terdaftar sebagai freelancer pekerjaan ini.' };
  }
  if (job.status !== 'Dikerjakan' && job.status !== 'Revisi') {
    return { ok: false, error: 'Hasil hanya bisa dikirim saat status Dikerjakan.' };
  }
  if (!payload.urlAtauData.trim()) {
    return { ok: false, error: 'Unggah file hasil atau masukkan tautan hasil terlebih dahulu.' };
  }
  if (!payload.catatan.trim()) {
    return { ok: false, error: 'Tulis catatan singkat untuk menjelaskan hasil yang Anda kirim.' };
  }

  const now = Date.now();
  const newDeliverable = {
    id: uid('del'),
    namaFile: payload.namaFile.trim() || 'Hasil_Pekerjaan',
    tipe: payload.tipe,
    urlAtauData: payload.urlAtauData.trim(),
    catatan: payload.catatan.trim(),
    waktu: now,
    revisiKe: job.revisiTerpakai,
  };

  const flUser = db.users.find((u) => u.id === freelancerId);
  const nextNotifications = pushNotification(
    db.notifications,
    job.klienId,
    `${flUser?.nama || 'Freelancer'} telah mengirim hasil pekerjaan "${job.kategori}". Silakan periksa dalam 3 hari.`,
    job.id,
    now
  );

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            status: 'Menunggu review',
            hasilDikirimPada: now,
            hasilKerja: [...j.hasilKerja, newDeliverable],
          }
        : j
    ),
    notifications: nextNotifications,
  });

  return { ok: true, message: 'Hasil pekerjaan berhasil dikirim! Status berubah ke Menunggu review.' };
}

export function approveJobResult(jobId: string): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.status !== 'Menunggu review') {
    return { ok: false, error: 'Hasil hanya bisa disetujui saat status Menunggu review.' };
  }

  const now = Date.now();
  const payment = db.payments.find((p) => p.jobId === jobId);
  const harga = payment ? payment.harga : job.brief.budget;
  const komisi = (harga * db.settings.komisiPersen) / 100;
  const bersih = Math.round(harga - komisi);

  let nextNotifications = [...db.notifications];
  if (job.freelancerId) {
    nextNotifications = pushNotification(
      nextNotifications,
      job.freelancerId,
      `Klien menyetujui hasil "${job.kategori}"! Saldo Anda bertambah ${formatRupiah(bersih)} (setelah potongan komisi ${db.settings.komisiPersen}%).`,
      job.id,
      now
    );
  }
  nextNotifications = pushNotification(
    nextNotifications,
    job.klienId,
    `Pesanan "${job.kategori}" selesai. Jangan lupa berikan rating bintang untuk freelancer.`,
    job.id,
    now
  );

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) => (j.id === jobId ? { ...j, status: 'Selesai' } : j)),
    payments: db.payments.map((p) =>
      p.jobId === jobId ? { ...p, status: 'diteruskan' } : p
    ),
    freelancerProfiles: db.freelancerProfiles.map((fp) =>
      fp.userId === job.freelancerId ? { ...fp, saldo: fp.saldo + bersih } : fp
    ),
    notifications: nextNotifications,
  });

  return {
    ok: true,
    message: `Hasil disetujui! Dana sebesar ${formatRupiah(bersih)} telah diteruskan ke saldo freelancer.`,
  };
}

export function simulate3DaysAutoApprove(jobId: string): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.status !== 'Menunggu review') {
    return { ok: false, error: 'Simulasi 3 hari hanya berlaku saat status Menunggu review.' };
  }

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId ? { ...j, hasilDikirimPada: Date.now() - 3 * DAY_MS - 1000 } : j
    ),
  });
  runTimeBasedSweeps(Date.now());
  return {
    ok: true,
    message: 'Simulasi 3 hari berlalu dijalankan: hasil otomatis disetujui & dana diteruskan ke freelancer.',
  };
}

export function requestJobRevision(
  jobId: string,
  klienId: string,
  catatan: string
): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.klienId !== klienId) {
    return { ok: false, error: 'Hanya klien pemesan yang dapat meminta revisi.' };
  }
  if (job.status !== 'Menunggu review') {
    return { ok: false, error: 'Revisi hanya dapat diminta saat status Menunggu review.' };
  }
  if (job.revisiTerpakai >= job.brief.jumlahRevisi) {
    return {
      ok: false,
      error: 'Jatah revisi sudah habis. Anda hanya bisa menyetujui hasil atau melaporkan masalah.',
    };
  }
  if (!catatan.trim()) {
    return { ok: false, error: 'Wajib mengisi catatan bagian mana yang perlu diperbaiki.' };
  }

  const now = Date.now();
  let nextNotifications = [...db.notifications];
  if (job.freelancerId) {
    nextNotifications = pushNotification(
      nextNotifications,
      job.freelancerId,
      `Klien meminta revisi ke-${job.revisiTerpakai + 1} untuk "${job.kategori}": "${catatan.trim()}"`,
      job.id,
      now
    );
  }

  const nextComments = [
    ...db.comments,
    {
      id: uid('com'),
      jobId,
      userId: klienId,
      teks: `[Permintaan Revisi #${job.revisiTerpakai + 1}] ${catatan.trim()}`,
      waktu: now,
    },
  ];

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            revisiTerpakai: j.revisiTerpakai + 1,
            catatanRevisiTerakhir: catatan.trim(),
            status: 'Dikerjakan',
          }
        : j
    ),
    comments: nextComments,
    notifications: nextNotifications,
  });

  return {
    ok: true,
    message: 'Permintaan revisi terkirim. Pekerjaan kembali dikerjakan oleh freelancer.',
  };
}

export function addJobComment(jobId: string, userId: string, teks: string): ActionResult {
  if (!teks.trim()) {
    return { ok: false, error: 'Tulis pesan komentar terlebih dahulu.' };
  }
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job) return { ok: false, error: 'Pekerjaan tidak ditemukan.' };

  const now = Date.now();
  const sender = db.users.find((u) => u.id === userId);
  const recipientId = userId === job.klienId ? job.freelancerId : job.klienId;

  let nextNotifications = [...db.notifications];
  if (recipientId) {
    nextNotifications = pushNotification(
      nextNotifications,
      recipientId,
      `Komentar baru dari ${sender?.nama || 'Pengguna'} di pekerjaan "${job.kategori}".`,
      job.id,
      now
    );
  }

  saveDatabase({
    ...db,
    comments: [
      ...db.comments,
      {
        id: uid('com'),
        jobId,
        userId,
        teks: teks.trim(),
        waktu: now,
      },
    ],
    notifications: nextNotifications,
  });

  return { ok: true, message: 'Komentar terkirim.' };
}

// --- DISPUTE ---

export function fileJobDispute(
  jobId: string,
  pelaporId: string,
  alasan: string,
  buktiTeks: string,
  buktiGambar?: string
): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job) return { ok: false, error: 'Pekerjaan tidak ditemukan.' };
  if (job.status !== 'Dikerjakan' && job.status !== 'Menunggu review' && job.status !== 'Revisi') {
    return {
      ok: false,
      error: 'Laporan masalah hanya tersedia sejak pekerjaan Dikerjakan sampai Menunggu review.',
    };
  }
  if (!alasan.trim()) {
    return { ok: false, error: 'Jelaskan alasan laporan masalah dengan jelas.' };
  }
  if (!buktiTeks.trim() && !buktiGambar) {
    return { ok: false, error: 'Sertakan bukti keterangan teks atau gambar pendukung.' };
  }

  const now = Date.now();
  const newDispute: Dispute = {
    id: uid('dsp'),
    jobId,
    pelaporId,
    alasan: alasan.trim(),
    bukti: {
      teks: buktiTeks.trim() || 'Terlampir bukti gambar.',
      gambar: buktiGambar,
    },
    status: 'terbuka',
    dibuatPada: now,
  };

  let nextNotifications = [...db.notifications];
  const otherId = pelaporId === job.klienId ? job.freelancerId : job.klienId;
  if (otherId) {
    nextNotifications = pushNotification(
      nextNotifications,
      otherId,
      `Pekerjaan "${job.kategori}" dilaporkan bermasalah (Sengketa). Dana tetap ditahan sampai admin memutuskan (maks. 3x24 jam).`,
      job.id,
      now
    );
  }
  db.users
    .filter((u) => u.peran === 'admin')
    .forEach((adm) => {
      nextNotifications = pushNotification(
        nextNotifications,
        adm.id,
        `Sengketa baru dilaporkan pada pekerjaan "${job.kategori}". Target keputusan maksimal 3x24 jam.`,
        job.id,
        now
      );
    });

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) => (j.id === jobId ? { ...j, status: 'Sengketa' } : j)),
    disputes: [newDispute, ...db.disputes],
    notifications: nextNotifications,
  });

  return {
    ok: true,
    message: 'Laporan masalah diterima. Dana ditahan aman & admin akan memutuskan maksimal 3x24 jam.',
  };
}

// --- REVIEWS & CLONE ---

export function submitJobReview(
  jobId: string,
  klienId: string,
  bintang: number,
  ulasan: string
): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job || job.klienId !== klienId) {
    return { ok: false, error: 'Hanya klien pemesan yang bisa memberi rating.' };
  }
  if (job.status !== 'Selesai') {
    return { ok: false, error: 'Rating hanya bisa diberikan setelah pekerjaan Selesai.' };
  }
  if (!job.freelancerId) {
    return { ok: false, error: 'Freelancer tidak ditemukan.' };
  }
  if (db.reviews.some((r) => r.jobId === jobId)) {
    return { ok: false, error: 'Anda sudah memberikan rating untuk pekerjaan ini.' };
  }
  if (bintang < 1 || bintang > 5) {
    return { ok: false, error: 'Pilih rating bintang 1 sampai 5.' };
  }

  const now = Date.now();
  const newReview: Review = {
    id: uid('rev'),
    jobId,
    freelancerId: job.freelancerId,
    bintang,
    ulasan: ulasan.trim(),
    dibuatPada: now,
  };

  const nextNotifications = pushNotification(
    db.notifications,
    job.freelancerId,
    `Anda menerima rating ${bintang} bintang untuk pekerjaan "${job.kategori}"!`,
    job.id,
    now
  );

  saveDatabase({
    ...db,
    reviews: [newReview, ...db.reviews],
    notifications: nextNotifications,
  });

  return { ok: true, message: 'Terima kasih! Rating & ulasan Anda berhasil disimpan.' };
}

export function cloneJobToNewDraft(jobId: string, klienId: string): ActionResult<Job> {
  const db = getDatabase();
  const source = db.jobs.find((j) => j.id === jobId);
  if (!source) return { ok: false, error: 'Pesanan sumber tidak ditemukan.' };

  const cloned: Job = {
    id: uid('job'),
    klienId,
    kategori: source.kategori,
    kebutuhanTeks: source.kebutuhanTeks,
    lokasi: source.lokasi,
    brief: { ...source.brief },
    briefDisetujui: false,
    status: 'Draf',
    revisiTerpakai: 0,
    dibuat: Date.now(),
    hasilKerja: [],
    dibayar: false,
  };

  saveDatabase({
    ...db,
    jobs: [cloned, ...db.jobs],
  });

  return {
    ok: true,
    data: cloned,
    message: 'Brief pesanan sebelumnya berhasil disalin ke draf baru.',
  };
}

// --- WITHDRAWAL ---

export function requestFreelancerWithdrawal(
  freelancerId: string,
  nominal: number,
  tujuan: string
): ActionResult {
  const db = getDatabase();
  const profile = db.freelancerProfiles.find((p) => p.userId === freelancerId);
  if (!profile) return { ok: false, error: 'Profil freelancer tidak ditemukan.' };

  const minPenarikan = db.settings.minPenarikan;
  if (nominal < minPenarikan) {
    return {
      ok: false,
      error: `Minimal penarikan saldo adalah ${formatRupiah(minPenarikan)}.`,
    };
  }
  if (nominal > profile.saldo) {
    return {
      ok: false,
      error: `Nominal penarikan melebihi saldo Anda (${formatRupiah(profile.saldo)}).`,
    };
  }
  if (!tujuan.trim()) {
    return { ok: false, error: 'Masukkan tujuan pencairan (E-wallet atau Nomor Rekening).' };
  }

  const now = Date.now();
  const flUser = db.users.find((u) => u.id === freelancerId);
  let nextNotifications = [...db.notifications];
  db.users
    .filter((u) => u.peran === 'admin')
    .forEach((adm) => {
      nextNotifications = pushNotification(
        nextNotifications,
        adm.id,
        `${flUser?.nama || 'Freelancer'} mengajukan penarikan saldo sebesar ${formatRupiah(nominal)}.`
      );
    });

  saveDatabase({
    ...db,
    freelancerProfiles: db.freelancerProfiles.map((fp) =>
      fp.userId === freelancerId ? { ...fp, saldo: fp.saldo - nominal } : fp
    ),
    withdrawals: [
      {
        id: uid('wd'),
        freelancerId,
        nominal,
        tujuan: tujuan.trim(),
        status: 'diajukan',
        waktu: now,
      },
      ...db.withdrawals,
    ],
    notifications: nextNotifications,
  });

  return {
    ok: true,
    message: `Pengajuan penarikan ${formatRupiah(nominal)} berhasil dikirim ke admin.`,
  };
}

// --- ADMIN ACTIONS ---

export function adminVerifyKtm(
  adminId: string,
  freelancerUserId: string,
  approve: boolean,
  alasanTolak?: string
): ActionResult {
  const db = getDatabase();
  const admin = db.users.find((u) => u.id === adminId && u.peran === 'admin');
  if (!admin) return { ok: false, error: 'Akses ditolak. Hanya admin yang berwenang.' };

  if (!approve && !alasanTolak?.trim()) {
    return { ok: false, error: 'Wajib mengisi alasan penolakan agar mahasiswa tahu cara memperbaikinya.' };
  }

  const flUser = db.users.find((u) => u.id === freelancerUserId);
  const now = Date.now();
  const nextNotifications = pushNotification(
    db.notifications,
    freelancerUserId,
    approve
      ? 'Selamat! Foto KTM Anda telah disetujui admin. Akun Anda kini berstatus Mahasiswa Terverifikasi.'
      : `Verifikasi KTM ditolak: "${alasanTolak?.trim()}". Silakan unggah ulang foto KTM yang jelas.`,
    undefined,
    now
  );

  const actionText = approve
    ? `Menyetujui verifikasi KTM mahasiswa ${flUser?.nama || freelancerUserId}.`
    : `Menolak verifikasi KTM mahasiswa ${flUser?.nama || freelancerUserId} (Alasan: ${alasanTolak?.trim()}).`;

  saveDatabase({
    ...db,
    freelancerProfiles: db.freelancerProfiles.map((fp) =>
      fp.userId === freelancerUserId
        ? {
            ...fp,
            statusVerifikasi: approve ? 'terverifikasi' : 'ditolak',
            alasanTolak: approve ? undefined : alasanTolak?.trim(),
          }
        : fp
    ),
    notifications: nextNotifications,
    adminLogs: pushAdminLog(db.adminLogs, adminId, actionText, now),
  });

  return {
    ok: true,
    message: approve ? 'Mahasiswa berhasil diverifikasi.' : 'Verifikasi KTM ditolak & alasan dikirim.',
  };
}

export function adminResolveDispute(
  adminId: string,
  disputeId: string,
  keputusan: DisputeDecision,
  persentaseFreelancer: number,
  alasanKeputusan: string
): ActionResult {
  const db = getDatabase();
  const admin = db.users.find((u) => u.id === adminId && u.peran === 'admin');
  if (!admin) return { ok: false, error: 'Akses ditolak.' };

  const dispute = db.disputes.find((d) => d.id === disputeId);
  if (!dispute || dispute.status === 'diputuskan') {
    return { ok: false, error: 'Sengketa tidak ditemukan atau sudah diputuskan.' };
  }
  if (!alasanKeputusan.trim()) {
    return { ok: false, error: 'Wajib mengisi alasan keputusan sengketa untuk dikirim ke kedua pihak.' };
  }
  if (keputusan === 'dibagi' && (persentaseFreelancer < 1 || persentaseFreelancer > 99)) {
    return { ok: false, error: 'Masukkan persentase bagian freelancer antara 1% sampai 99%.' };
  }

  const job = db.jobs.find((j) => j.id === dispute.jobId);
  if (!job) return { ok: false, error: 'Pekerjaan terkait tidak ditemukan.' };

  const payment = db.payments.find((p) => p.jobId === job.id);
  const harga = payment ? payment.harga : job.brief.budget;
  const now = Date.now();

  let nextPaymentStatus = payment?.status || 'ditahan';
  let saldoTambahan = 0;

  if (keputusan === 'ke_freelancer') {
    nextPaymentStatus = 'diteruskan';
    const komisi = (harga * db.settings.komisiPersen) / 100;
    saldoTambahan = Math.round(harga - komisi);
  } else if (keputusan === 'ke_klien') {
    nextPaymentStatus = 'dikembalikan';
    saldoTambahan = 0;
  } else if (keputusan === 'dibagi') {
    nextPaymentStatus = 'diteruskan';
    const porsiFlGross = (harga * persentaseFreelancer) / 100;
    const komisi = (porsiFlGross * db.settings.komisiPersen) / 100;
    saldoTambahan = Math.round(porsiFlGross - komisi);
  }

  const labelKeputusan =
    keputusan === 'ke_freelancer'
      ? 'Dana diteruskan penuh ke Freelancer'
      : keputusan === 'ke_klien'
      ? 'Dana dikembalikan penuh ke Klien'
      : `Dana dibagi (${persentaseFreelancer}% Freelancer / ${100 - persentaseFreelancer}% Klien)`;

  let nextNotifications = pushNotification(
    db.notifications,
    job.klienId,
    `Keputusan sengketa "${job.kategori}": ${labelKeputusan}. Alasan admin: ${alasanKeputusan.trim()}`,
    job.id,
    now
  );
  if (job.freelancerId) {
    nextNotifications = pushNotification(
      nextNotifications,
      job.freelancerId,
      `Keputusan sengketa "${job.kategori}": ${labelKeputusan}. Alasan admin: ${alasanKeputusan.trim()}${saldoTambahan > 0 ? ` Saldo Anda bertambah ${formatRupiah(saldoTambahan)}.` : ''}`,
      job.id,
      now
    );
  }

  saveDatabase({
    ...db,
    disputes: db.disputes.map((d) =>
      d.id === disputeId
        ? {
            ...d,
            status: 'diputuskan',
            keputusan,
            persentaseFreelancer: keputusan === 'dibagi' ? persentaseFreelancer : undefined,
            alasanKeputusan: alasanKeputusan.trim(),
            diputuskanPada: now,
          }
        : d
    ),
    jobs: db.jobs.map((j) =>
      j.id === job.id ? { ...j, status: 'Selesai' } : j
    ),
    payments: db.payments.map((p) =>
      p.jobId === job.id ? { ...p, status: nextPaymentStatus } : p
    ),
    freelancerProfiles:
      saldoTambahan > 0 && job.freelancerId
        ? db.freelancerProfiles.map((fp) =>
            fp.userId === job.freelancerId ? { ...fp, saldo: fp.saldo + saldoTambahan } : fp
          )
        : db.freelancerProfiles,
    notifications: nextNotifications,
    adminLogs: pushAdminLog(
      db.adminLogs,
      adminId,
      `Memutuskan sengketa "${job.kategori}" (${labelKeputusan}) dengan alasan: ${alasanKeputusan.trim()}`,
      now
    ),
  });

  return { ok: true, message: 'Keputusan sengketa berhasil disimpan dan notifikasi terkirim ke kedua pihak.' };
}

export function adminUpdateWithdrawalStatus(
  adminId: string,
  withdrawalId: string,
  newStatus: WithdrawalStatus
): ActionResult {
  const db = getDatabase();
  const admin = db.users.find((u) => u.id === adminId && u.peran === 'admin');
  if (!admin) return { ok: false, error: 'Akses ditolak.' };

  const wd = db.withdrawals.find((w) => w.id === withdrawalId);
  if (!wd) return { ok: false, error: 'Data pencairan tidak ditemukan.' };

  const flUser = db.users.find((u) => u.id === wd.freelancerId);
  const now = Date.now();
  const nextNotifications = pushNotification(
    db.notifications,
    wd.freelancerId,
    `Status penarikan dana ${formatRupiah(wd.nominal)} (${wd.tujuan}) diperbarui menjadi: ${newStatus.toUpperCase()}.`,
    undefined,
    now
  );

  saveDatabase({
    ...db,
    withdrawals: db.withdrawals.map((w) =>
      w.id === withdrawalId ? { ...w, status: newStatus } : w
    ),
    notifications: nextNotifications,
    adminLogs: pushAdminLog(
      db.adminLogs,
      adminId,
      `Mengubah status penarikan ${flUser?.nama || wd.freelancerId} (${formatRupiah(wd.nominal)}) menjadi "${newStatus}".`,
      now
    ),
  });

  return { ok: true, message: `Status pencairan diubah menjadi "${newStatus}".` };
}

export function adminUpdatePlatformSettings(
  adminId: string,
  newSettings: PlatformSettings
): ActionResult {
  const db = getDatabase();
  const admin = db.users.find((u) => u.id === adminId && u.peran === 'admin');
  if (!admin) return { ok: false, error: 'Akses ditolak.' };

  if (newSettings.komisiPersen < 0 || newSettings.komisiPersen > 50) {
    return { ok: false, error: 'Komisi platform harus antara 0% sampai 50%.' };
  }
  if (newSettings.biayaLayananPersen < 0 || newSettings.biayaLayananPersen > 30) {
    return { ok: false, error: 'Biaya layanan klien harus antara 0% sampai 30%.' };
  }
  if (newSettings.budgetMin < 10000 || newSettings.budgetMin >= newSettings.budgetMax) {
    return { ok: false, error: 'Budget minimum harus lebih kecil dari budget maksimum dan minimal Rp 10.000.' };
  }
  if (newSettings.minPenarikan < 10000) {
    return { ok: false, error: 'Minimal penarikan saldo minimal Rp 10.000.' };
  }

  saveDatabase({
    ...db,
    settings: newSettings,
    adminLogs: pushAdminLog(
      db.adminLogs,
      adminId,
      `Memperbarui pengaturan platform: Komisi ${newSettings.komisiPersen}%, Biaya Layanan ${newSettings.biayaLayananPersen}%, Budget ${formatRupiah(newSettings.budgetMin)}-${formatRupiah(newSettings.budgetMax)}, Min Tarik ${formatRupiah(newSettings.minPenarikan)}.`
    ),
  });

  return { ok: true, message: 'Pengaturan platform disimpan dan langsung berlaku.' };
}

export function createQuickSampleInvoice(klienId: string): ActionResult<Job> {
  const db = getDatabase();
  const klien = db.users.find((u) => u.id === klienId && u.peran === 'klien');
  if (!klien) {
    return { ok: false, error: 'Akun klien UMKM tidak ditemukan.' };
  }

  const verifiedFl =
    db.freelancerProfiles.find((p) => p.statusVerifikasi === 'terverifikasi' && p.tersedia) ||
    db.freelancerProfiles[0];
  const flUser = verifiedFl
    ? db.users.find((u) => u.id === verifiedFl.userId)
    : undefined;

  const usahaLabel = klien.namaUsaha || klien.nama;
  const now = Date.now();
  const sampleJob: Job = {
    id: uid('job'),
    klienId: klien.id,
    freelancerId: flUser?.id,
    kategori: 'Desain poster',
    lokasi: klien.lokasi || 'Malang',
    kebutuhanTeks: `Pembuatan poster promo paket unggulan untuk usaha ${usahaLabel} agar siap dicetak dan dibagikan di WhatsApp maupun Instagram.`,
    brief: {
      hasilAkhir: `1 desain poster promosi ${usahaLabel} ukuran A3 siap cetak & versi status WhatsApp`,
      jumlahRevisi: 2,
      tenggatHari: 3,
      budget: 135000,
      bahanKlien: `Daftar menu/produk serta foto usaha dari ${usahaLabel}`,
    },
    briefDisetujui: true,
    status: 'Menunggu pembayaran',
    revisiTerpakai: 0,
    dibuat: now,
    hasilKerja: [],
    dibayar: false,
  };

  saveDatabase({
    ...db,
    jobs: [sampleJob, ...db.jobs],
  });

  return {
    ok: true,
    data: sampleJob,
    message: 'Tagihan siap bayar berhasil dibuat! Silakan lanjutkan pembayaran lewat bank atau QRIS.',
  };
}

export function fastForwardOfferToPayment(jobId: string, klienId: string): ActionResult {
  const db = getDatabase();
  const job = db.jobs.find((j) => j.id === jobId && j.klienId === klienId);
  if (!job || job.status !== 'Menunggu konfirmasi' || !job.freelancerId) {
    return { ok: false, error: 'Pesanan tidak dalam status Menunggu konfirmasi.' };
  }

  const flUser = db.users.find((u) => u.id === job.freelancerId);
  const nextNotifications = pushNotification(
    db.notifications,
    job.klienId,
    `${flUser?.nama || 'Mahasiswa'} menyetujui tawaran "${job.kategori}". Silakan lanjutkan pembayaran.`,
    job.id
  );

  saveDatabase({
    ...db,
    jobs: db.jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            status: 'Menunggu pembayaran',
            tawaranKadaluwarsaPada: undefined,
          }
        : j
    ),
    notifications: nextNotifications,
  });

  return {
    ok: true,
    message: 'Mahasiswa menyetujui tawaran! Pesanan siap dibayar sekarang.',
  };
}

