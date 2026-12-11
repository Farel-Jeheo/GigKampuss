export type UserRole = 'klien' | 'freelancer' | 'admin';

export type JobCategory =
  | 'Desain poster'
  | 'Foto produk'
  | 'Konten media sosial'
  | 'Admin toko online'
  | 'Deskripsi produk';

export const JOB_CATEGORIES: JobCategory[] = [
  'Desain poster',
  'Foto produk',
  'Konten media sosial',
  'Admin toko online',
  'Deskripsi produk',
];

export type VerificationStatus = 'menunggu' | 'terverifikasi' | 'ditolak';

export type JobStatus =
  | 'Draf'
  | 'Terbuka'
  | 'Menunggu konfirmasi'
  | 'Menunggu pembayaran'
  | 'Dikerjakan'
  | 'Menunggu review'
  | 'Revisi'
  | 'Selesai'
  | 'Sengketa'
  | 'Dibatalkan';

export type PaymentStatus =
  | 'menunggu'
  | 'ditahan'
  | 'diteruskan'
  | 'dikembalikan'
  | 'dibatalkan';

export type DisputeStatus = 'terbuka' | 'diputuskan';
export type DisputeDecision = 'ke_freelancer' | 'ke_klien' | 'dibagi';
export type WithdrawalStatus = 'diajukan' | 'diproses' | 'berhasil';

export interface User {
  id: string;
  nama: string;
  namaUsaha?: string;
  noHp: string;
  email?: string;
  kataSandi?: string;
  peran: UserRole;
  lokasi?: string;
  dibuatPada: number;
}

export interface PortfolioItem {
  id: string;
  judul: string;
  deskripsi: string;
  gambar?: string;
  tautan?: string;
}

export interface FreelancerProfile {
  userId: string;
  keahlian: JobCategory[];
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
  karya: PortfolioItem[];
  statusVerifikasi: VerificationStatus;
  alasanTolak?: string;
  fotoKtm?: string;
  tersedia: boolean;
  saldo: number;
}

export interface JobBrief {
  hasilAkhir: string;
  jumlahRevisi: number;
  tenggatHari: number;
  budget: number;
  bahanKlien: string;
}

export interface BriefChangeProposal {
  pengusulId: string;
  hasilAkhir: string;
  jumlahRevisi: number;
  tenggatHari: number;
  budget: number;
  bahanKlien: string;
  disetujuiKlien: boolean;
  disetujuiFreelancer: boolean;
}

export interface DeadlineProposal {
  tenggatHariBaru: number;
  alasan: string;
  status: 'menunggu' | 'disetujui' | 'ditolak';
}

export interface DeliverableItem {
  id: string;
  namaFile: string;
  tipe: 'file' | 'tautan';
  urlAtauData: string;
  catatan: string;
  waktu: number;
  revisiKe: number;
}

export interface Job {
  id: string;
  klienId: string;
  freelancerId?: string;
  kategori: JobCategory;
  kebutuhanTeks: string;
  lokasi?: string;
  brief: JobBrief;
  briefDisetujui: boolean;
  perubahanBriefUsulan?: BriefChangeProposal;
  usulanTenggatBaru?: DeadlineProposal;
  status: JobStatus;
  revisiTerpakai: number;
  catatanRevisiTerakhir?: string;
  dibuat: number;
  tawaranKadaluwarsaPada?: number;
  tenggatPada?: number;
  hasilKerja: DeliverableItem[];
  hasilDikirimPada?: number;
  dibayar: boolean;
  peminatIds?: string[];
}

export interface Payment {
  id: string;
  jobId: string;
  harga: number;
  biayaLayanan: number;
  total: number;
  metode?: string;
  status: PaymentStatus;
  dibuatPada: number;
}

export interface JobComment {
  id: string;
  jobId: string;
  userId: string;
  teks: string;
  waktu: number;
}

export interface NotificationItem {
  id: string;
  userId: string;
  teks: string;
  dibaca: boolean;
  waktu: number;
  jobId?: string;
}

export interface Review {
  id: string;
  jobId: string;
  freelancerId: string;
  bintang: number;
  ulasan: string;
  dibuatPada: number;
}

export interface Dispute {
  id: string;
  jobId: string;
  pelaporId: string;
  alasan: string;
  bukti: {
    teks: string;
    gambar?: string;
  };
  status: DisputeStatus;
  keputusan?: DisputeDecision;
  persentaseFreelancer?: number;
  alasanKeputusan?: string;
  dibuatPada: number;
  diputuskanPada?: number;
}

export interface Withdrawal {
  id: string;
  freelancerId: string;
  nominal: number;
  tujuan: string;
  status: WithdrawalStatus;
  waktu: number;
}

export interface PlatformSettings {
  komisiPersen: number;
  biayaLayananPersen: number;
  budgetMin: number;
  budgetMax: number;
  minPenarikan: number;
}

export interface AdminLog {
  id: string;
  adminId: string;
  tindakan: string;
  waktu: number;
}

export interface DatabaseSchema {
  users: User[];
  freelancerProfiles: FreelancerProfile[];
  jobs: Job[];
  payments: Payment[];
  comments: JobComment[];
  notifications: NotificationItem[];
  reviews: Review[];
  disputes: Dispute[];
  withdrawals: Withdrawal[];
  settings: PlatformSettings;
  adminLogs: AdminLog[];
  currentUserId: string | null;
}

export type CollectionKey = keyof DatabaseSchema;
