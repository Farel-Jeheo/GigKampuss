import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileUp,
  HandHeart,
  Lock,
  MapPin,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { DatabaseSchema, JobBrief } from '../types';
import {
  addJobComment,
  approveJobResult,
  cloneJobToNewDraft,
  expressInterestInJob,
  fileJobDispute,
  formatRupiah,
  formatTanggal,
  getFreelancerStats,
  isJobLate,
  proposeBriefChange,
  requestJobRevision,
  respondBriefChange,
  respondDeadlineProposal,
  respondToOffer,
  sendOfferToFreelancer,
  simulate24HoursOfferExpired,
  simulate3DaysAutoApprove,
  submitJobDeliverable,
  submitJobReview,
} from '../db/businessLogic';
import {
  JobStatusLabel,
  PaymentStatusLabel,
  SafeImage,
  readFileAsDataUrl,
} from '../components/StatusBadge';
import { IndonesianPaymentCheckout } from '../components/IndonesianPaymentCheckout';
import { useToast } from '../components/ToastContext';

interface JobDetailPageProps {
  db: DatabaseSchema;
  jobId: string;
  navigate: (path: string) => void;
}

export function JobDetailPage({ db, jobId, navigate }: JobDetailPageProps) {
  const { showToast } = useToast();
  const job = db.jobs.find((j) => j.id === jobId);

  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  // Offer deadline proposal state
  const [showDeadlineForm, setShowDeadlineForm] = useState(false);
  const [newDeadlineDays, setNewDeadlineDays] = useState(5);
  const [deadlineReason, setDeadlineReason] = useState('');

  // Deliverable upload state
  const [delMode, setDelMode] = useState<'file' | 'tautan'>('file');
  const [delName, setDelName] = useState('');
  const [delData, setDelData] = useState('');
  const [paidReceiptRef, setPaidReceiptRef] = useState<string | null>(null);
  const [delNote, setDelNote] = useState('');

  // Revision form state
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');

  // Dispute form state
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeEvidenceText, setDisputeEvidenceText] = useState('');
  const [disputeEvidenceImg, setDisputeEvidenceImg] = useState<string | undefined>(undefined);

  // Brief change proposal state
  const [showBriefChangeForm, setShowBriefChangeForm] = useState(false);
  const [chgBrief, setChgBrief] = useState<JobBrief>(() =>
    job
      ? { ...job.brief }
      : { hasilAkhir: '', jumlahRevisi: 2, tenggatHari: 3, budget: 100000, bahanKlien: '' }
  );

  // Comment state
  const [commentText, setCommentText] = useState('');

  // Rating state
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingText, setRatingText] = useState('');

  if (!job) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-lg font-bold text-[#14213D] dark:text-white">
          Pesanan tidak ditemukan.
        </p>
        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="mt-4 px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-sm font-semibold cursor-pointer"
        >
          Kembali ke daftar pesanan
        </button>
      </div>
    );
  }

  const klien = db.users.find((u) => u.id === job.klienId);
  const freelancer = job.freelancerId
    ? db.users.find((u) => u.id === job.freelancerId)
    : null;
  const payment = db.payments.find((p) => p.jobId === job.id);
  const review = db.reviews.find((r) => r.jobId === job.id);
  const dispute = db.disputes.find((d) => d.jobId === job.id);
  const jobComments = db.comments
    .filter((c) => c.jobId === job.id)
    .sort((a, b) => a.waktu - b.waktu);

  const isClient = currentUser?.id === job.klienId;
  const isFreelancer = currentUser?.id === job.freelancerId;
  const isParticipant = isClient || isFreelancer || currentUser?.peran === 'admin';
  const late = isJobLate(job);

  // Stepper steps requested by prompt
  const stepperSteps = [
    'Menunggu pembayaran',
    'Dikerjakan',
    'Menunggu review',
    'Revisi',
    'Selesai',
    'Sengketa',
  ];

  const getStepState = (stepName: string) => {
    if (job.status === 'Sengketa') {
      return stepName === 'Sengketa' ? 'active-red' : 'muted';
    }
    if (job.status === 'Selesai' && stepName === 'Selesai') return 'done';
    if (job.status === 'Menunggu pembayaran' && stepName === 'Menunggu pembayaran') return 'active';
    if (job.status === 'Dikerjakan' && stepName === 'Dikerjakan') return 'active';
    if (job.status === 'Dikerjakan' && job.revisiTerpakai > 0 && stepName === 'Revisi') return 'active';
    if (job.status === 'Menunggu review' && stepName === 'Menunggu review') return 'active';
    if (job.status === 'Revisi' && stepName === 'Revisi') return 'active';

    const orderMap: Record<string, number> = {
      'Menunggu pembayaran': 1,
      Dikerjakan: 2,
      'Menunggu review': 3,
      Revisi: 3.5,
      Selesai: 4,
    };
    const currVal = orderMap[job.status] || 0;
    const stepVal = orderMap[stepName] || 99;
    if (stepVal < currVal && stepName !== 'Revisi') return 'done';
    if (stepName === 'Revisi' && job.revisiTerpakai > 0 && job.status === 'Selesai') return 'done';
    return 'upcoming';
  };

  const handleDeliverableFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await readFileAsDataUrl(file, 2);
    if (!res.ok || !res.dataUrl) {
      showToast(res.error || 'Gagal membaca file.', 'error');
      return;
    }
    setDelName(file.name);
    setDelData(res.dataUrl);
    showToast(`File "${file.name}" siap dikirim.`, 'info');
  };

  const handleDisputeImg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await readFileAsDataUrl(file, 2);
    if (!res.ok || !res.dataUrl) {
      showToast(res.error || 'Gagal membaca gambar bukti.', 'error');
      return;
    }
    setDisputeEvidenceImg(res.dataUrl);
    showToast('Gambar bukti berhasil dilampirkan.', 'info');
  };

  const handleSubmitDeliverable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const res = submitJobDeliverable(job.id, currentUser.id, {
      namaFile: delName || (delMode === 'tautan' ? 'Tautan Hasil Kerja' : 'Hasil_Pekerjaan'),
      tipe: delMode,
      urlAtauData: delData,
      catatan: delNote,
    });
    if (!res.ok) {
      showToast(res.error || 'Gagal mengirim hasil.', 'error');
      return;
    }
    setDelData('');
    setDelName('');
    setDelNote('');
    showToast(res.message || 'Hasil kerja terkirim!', 'success');
  };

  const handleRequestRevision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const res = requestJobRevision(job.id, currentUser.id, revisionNote);
    if (!res.ok) {
      showToast(res.error || 'Gagal meminta revisi.', 'error');
      return;
    }
    setRevisionNote('');
    setShowRevisionForm(false);
    showToast(res.message || 'Revisi diminta.', 'info');
  };

  const handleFileDispute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const res = fileJobDispute(
      job.id,
      currentUser.id,
      disputeReason,
      disputeEvidenceText,
      disputeEvidenceImg
    );
    if (!res.ok) {
      showToast(res.error || 'Gagal melaporkan masalah.', 'error');
      return;
    }
    setShowDisputeForm(false);
    showToast(res.message || 'Laporan sengketa dibuat.', 'info');
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const res = addJobComment(job.id, currentUser.id, commentText);
    if (!res.ok) {
      showToast(res.error || 'Gagal mengirim komentar.', 'error');
      return;
    }
    setCommentText('');
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const res = submitJobReview(job.id, currentUser.id, ratingStars, ratingText);
    if (!res.ok) {
      showToast(res.error || 'Gagal menyimpan ulasan.', 'error');
      return;
    }
    showToast(res.message || 'Ulasan disimpan!', 'success');
  };

  const handleProposeBriefChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const res = proposeBriefChange(job.id, currentUser.id, chgBrief);
    if (!res.ok) {
      showToast(res.error || 'Gagal mengajukan perubahan brief.', 'error');
      return;
    }
    setShowBriefChangeForm(false);
    showToast(res.message || 'Usulan perubahan dikirim.', 'info');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Back link */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(currentUser ? '/orders' : '/')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[#14213D] dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{currentUser ? 'Kembali ke daftar pesanan' : 'Kembali ke beranda'}</span>
        </button>

        {isClient && (
          <button
            type="button"
            onClick={() => {
              const res = cloneJobToNewDraft(job.id, currentUser.id);
              if (res.ok && res.data) {
                showToast(res.message || 'Disalin ke draf.', 'success');
                navigate(`/post-job?jobId=${res.data.id}`);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Pesan lagi</span>
          </button>
        )}
      </div>

      {/* Header Kartu Pekerjaan */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-2">
              <span className="text-xs font-bold text-[#D99B00] dark:text-[#FFC83D]">
                {job.kategori}
              </span>
              <span className="text-xs text-slate-400">·</span>
              <JobStatusLabel status={job.status} isLate={late} />
              {payment && <PaymentStatusLabel status={payment.status} />}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#14213D] dark:text-white">
              {job.brief.hasilAkhir}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Klien: <strong>{klien?.nama}</strong> · Mahasiswa:{' '}
              <strong>{freelancer ? freelancer.nama : 'Belum dipilih'}</strong>
              {job.lokasi && (
                <>
                  {' '}
                  ·{' '}
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 inline" />
                    {job.lokasi}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="md:text-right shrink-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">Nilai Pekerjaan</p>
            <p className="font-mono-num text-2xl font-extrabold text-[#14213D] dark:text-[#FFC83D]">
              {formatRupiah(job.brief.budget)}
            </p>
            {job.tenggatPada && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <CalendarClock className="w-3.5 h-3.5" />
                Tenggat: {formatTanggal(job.tenggatPada)}
              </p>
            )}
          </div>
        </div>

        {/* Stepper Status */}
        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {stepperSteps.map((stepName) => {
            const state = getStepState(stepName);
            const style =
              state === 'active'
                ? 'bg-[#14213D] text-white border-[#14213D] dark:bg-[#FFC83D] dark:text-[#14213D] dark:border-[#FFC83D] font-bold'
                : state === 'active-red'
                ? 'bg-rose-600 text-white border-rose-600 font-bold'
                : state === 'done'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800 font-semibold'
                : 'bg-[#F8F9FA] text-slate-500 border-slate-200 dark:bg-slate-800/50 dark:text-slate-400 dark:border-slate-700';

            return (
              <div
                key={stepName}
                className={`px-3 py-2 rounded-lg border text-xs text-center ${style}`}
              >
                {stepName}
              </div>
            );
          })}
        </div>
      </div>

      {/* PANEL AKSI SESUAI STATUS */}

      {/* 0. PEKERJAAN TERBUKA (MENCARI MAHASISWA) */}
      {job.status === 'Terbuka' && (
        <div className="bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-300 dark:border-amber-700 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-600 dark:text-[#FFC83D]" />
                <span>Pekerjaan Terbuka — Mencari Mahasiswa yang Cocok</span>
              </h2>
              <p className="text-xs text-amber-900 dark:text-amber-200 mt-1">
                Brief kesepakatan sudah terkunci. {job.peminatIds?.length || 0} mahasiswa sudah menyatakan minat pada pekerjaan ini.
              </p>
            </div>

            {isClient && (
              <button
                type="button"
                onClick={() => navigate(`/post-job?jobId=${job.id}`)}
                className="px-4 py-2.5 rounded-xl bg-[#14213D] hover:bg-[#1d2e54] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Lihat Rekomendasi Mahasiswa
              </button>
            )}
          </div>

          {/* Aksi Mahasiswa untuk melamar pekerjaan terbuka */}
          {currentUser?.peran === 'freelancer' && (() => {
            const myProfile = db.freelancerProfiles.find((p) => p.userId === currentUser.id);
            const alreadyInterested = (job.peminatIds || []).includes(currentUser.id);
            const isVerified = myProfile?.statusVerifikasi === 'terverifikasi';

            return (
              <div className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-amber-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#14213D] dark:text-white">
                    {alreadyInterested
                      ? 'Minat Anda sudah dikirim ke klien!'
                      : 'Tertarik mengerjakan pekerjaan UMKM ini?'}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {alreadyInterested
                      ? 'Klien telah menerima notifikasi profil Anda dan dapat mengirimkan tawaran resmi kapan saja.'
                      : isVerified
                      ? 'Klik "Saya tertarik" agar profil dan portofolio Anda langsung muncul di halaman pemilik UMKM.'
                      : 'Lengkapi unggah foto KTM dan tunggu verifikasi admin agar bisa melamar pekerjaan.'}
                  </p>
                </div>

                {!isVerified ? (
                  <button
                    type="button"
                    onClick={() => navigate('/freelancer-profile')}
                    className="px-4 py-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 text-amber-900 dark:text-amber-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Verifikasi KTM Sekarang
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={alreadyInterested}
                    onClick={() => {
                      const res = expressInterestInJob(job.id, currentUser.id);
                      showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                    }}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                      alreadyInterested
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 cursor-default'
                        : 'bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] cursor-pointer'
                    }`}
                  >
                    <HandHeart className="w-4 h-4" />
                    <span>{alreadyInterested ? 'Sudah tertarik' : 'Saya tertarik'}</span>
                  </button>
                )}
              </div>
            );
          })()}

          {/* Daftar Mahasiswa yang Berminat (khusus Klien/Admin) */}
          {(isClient || currentUser?.peran === 'admin') && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#14213D] dark:text-[#FFC83D]">
                Mahasiswa yang menyatakan minat ({job.peminatIds?.length || 0})
              </p>
              {!job.peminatIds || job.peminatIds.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-[#1E293B] p-4 rounded-xl border border-amber-200 dark:border-slate-700">
                  Belum ada mahasiswa yang menekan "Saya tertarik". Anda bisa langsung memilih dari daftar rekomendasi mahasiswa.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {job.peminatIds.map((fid) => {
                    const u = db.users.find((usr) => usr.id === fid);
                    const fp = db.freelancerProfiles.find((p) => p.userId === fid);
                    const stats = getFreelancerStats(fid, db);
                    if (!u) return null;
                    return (
                      <div
                        key={fid}
                        className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-amber-200 dark:border-slate-700 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#14213D] dark:text-white truncate">
                            {u.nama}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {fp?.kampus || fp?.lokasi || 'Malang'} ·{' '}
                            {stats.ratingRataRata > 0 ? `★ ${stats.ratingRataRata}` : 'Baru'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => navigate(`/freelancer/${fid}`)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer"
                          >
                            Profil
                          </button>
                          {isClient && (
                            <button
                              type="button"
                              onClick={() => {
                                const res = sendOfferToFreelancer(job.id, fid);
                                showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] text-xs font-bold cursor-pointer"
                            >
                              Kirim Tawaran
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 1. MENUNGGU KONFIRMASI TAWARAN */}
      {job.status === 'Menunggu konfirmasi' && (
        <div className="bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-300 dark:border-amber-700 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-600 dark:text-[#FFC83D]" />
                <span>Menunggu Konfirmasi Mahasiswa (Batas 24 Jam)</span>
              </h2>
              {job.tawaranKadaluwarsaPada && (
                <p className="text-xs text-amber-900 dark:text-amber-200 mt-1">
                  Tawaran kedaluwarsa pada: {formatTanggal(job.tawaranKadaluwarsaPada)}
                </p>
              )}
            </div>
            {(isClient || currentUser?.peran === 'admin') && (
              <button
                type="button"
                onClick={() => {
                  const res = simulate24HoursOfferExpired(job.id);
                  showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
                }}
                className="px-3.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-400 text-xs font-bold text-[#14213D] dark:text-[#FFC83D] hover:bg-amber-100 cursor-pointer whitespace-nowrap"
              >
                Simulasikan 24 jam berlalu
              </button>
            )}
          </div>

          {/* Usulan tenggat baru dari freelancer */}
          {job.usulanTenggatBaru && (
            <div className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-amber-200 dark:border-slate-700">
              <p className="text-sm font-bold text-[#14213D] dark:text-white">
                Usulan tenggat baru: {job.usulanTenggatBaru.tenggatHariBaru} hari (sebelumnya {job.brief.tenggatHari} hari)
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Alasan mahasiswa: "{job.usulanTenggatBaru.alasan}"
              </p>
              <p className="text-xs font-semibold mt-1.5 text-amber-700 dark:text-[#FFC83D]">
                Status usulan: {job.usulanTenggatBaru.status}
              </p>

              {isClient && job.usulanTenggatBaru.status === 'menunggu' && (
                <div className="mt-3 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const res = respondDeadlineProposal(job.id, currentUser.id, true);
                      showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Setujui tenggat baru & lanjut bayar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const res = respondDeadlineProposal(job.id, currentUser.id, false);
                      showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
                    }}
                    className="px-4 py-2 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                  >
                    Tolak tenggat baru
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Aksi Freelancer */}
          {isFreelancer && currentUser && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const res = respondToOffer(job.id, currentUser.id, 'terima');
                    showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
                >
                  Terima tawaran
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = respondToOffer(job.id, currentUser.id, 'tolak');
                    showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
                  }}
                  className="px-5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 text-sm font-bold cursor-pointer"
                >
                  Tolak tawaran
                </button>
                {!job.usulanTenggatBaru && (
                  <button
                    type="button"
                    onClick={() => setShowDeadlineForm((p) => !p)}
                    className="px-5 py-2.5 rounded-xl border border-[#14213D] dark:border-slate-500 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm font-semibold cursor-pointer"
                  >
                    Usulkan tenggat baru
                  </button>
                )}
              </div>

              {showDeadlineForm && !job.usulanTenggatBaru && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const res = respondToOffer(
                      job.id,
                      currentUser.id,
                      'usul_tenggat',
                      newDeadlineDays,
                      deadlineReason
                    );
                    if (res.ok) {
                      setShowDeadlineForm(false);
                    }
                    showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
                  }}
                  className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <p className="text-xs font-bold">Usulkan Tenggat Baru (Hanya 1 kali per tawaran)</p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Tenggat baru (Hari)</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={newDeadlineDays}
                        onChange={(e) => setNewDeadlineDays(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Alasan penyesuaian</label>
                      <input
                        type="text"
                        value={deadlineReason}
                        onChange={(e) => setDeadlineReason(e.target.value)}
                        placeholder="Contoh: Ada jadwal ujian kuliah besok"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#FFC83D] text-[#14213D] text-xs font-bold cursor-pointer"
                  >
                    Kirim usulan tenggat
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. PEMBAYARAN ESCROW (SIMULASI BANK INDONESIA & QRIS) */}
      {job.status === 'Menunggu pembayaran' && (
        <IndonesianPaymentCheckout
          job={job}
          settings={db.settings}
          clientPhone={klien?.noHp}
          isClient={isClient}
          onPaymentSuccess={(_payment, _paidJob, referenceCode) => {
            setPaidReceiptRef(referenceCode);
          }}
        />
      )}

      {paidReceiptRef && job.status !== 'Menunggu pembayaran' && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border-2 border-emerald-500 p-5 flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
              Pembayaran Berhasil! Dana Ditahan Aman di Escrow
            </p>
            <p className="text-slate-700 dark:text-slate-300">
              Nomor referensi / Virtual Account:{' '}
              <strong className="font-mono-num text-[#14213D] dark:text-[#FFC83D]">
                {paidReceiptRef}
              </strong>
              . Mahasiswa telah mendapat notifikasi untuk mulai mengerjakan pesanan Anda.
            </p>
          </div>
        </div>
      )}

      {/* Rincian Pembayaran bila sudah dibayar / diproses */}
      {payment && job.status !== 'Menunggu pembayaran' && (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5 text-[#D99B00] dark:text-[#FFC83D]" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Pembayaran Escrow (Simulasi) · {payment.metode || 'Transfer Bank'}
              </p>
              <p className="text-sm font-bold text-[#14213D] dark:text-white mt-0.5">
                Total dibayar:{' '}
                <span className="font-mono-num">{formatRupiah(payment.total)}</span>{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  (Harga {formatRupiah(payment.harga)} + Biaya layanan {formatRupiah(payment.biayaLayanan)})
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <PaymentStatusLabel status={payment.status} />
            <button
              type="button"
              onClick={() => navigate('/payments')}
              className="text-xs font-semibold text-[#14213D] dark:text-[#FFC83D] hover:underline cursor-pointer"
            >
              Riwayat pembayaran
            </button>
          </div>
        </div>
      )}

      {/* 3. FREELANCER UNGGAH HASIL (DIKERJAKAN / REVISI) */}
      {(job.status === 'Dikerjakan' || job.status === 'Revisi') && (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          {job.catatanRevisiTerakhir && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700">
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Catatan Revisi ke-{job.revisiTerpakai} dari Klien:
              </p>
              <p className="text-sm text-[#14213D] dark:text-white mt-1">
                "{job.catatanRevisiTerakhir}"
              </p>
            </div>
          )}

          {isFreelancer ? (
            <form onSubmit={handleSubmitDeliverable} className="space-y-4">
              <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
                <FileUp className="w-5 h-5 text-[#D99B00] dark:text-[#FFC83D]" />
                <span>Kirim Hasil Pekerjaan</span>
              </h2>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDelMode('file');
                    setDelData('');
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    delMode === 'file'
                      ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : 'border border-slate-300 dark:border-slate-700'
                  }`}
                >
                  Unggah File (Maks. 2 MB)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDelMode('tautan');
                    setDelData('');
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    delMode === 'tautan'
                      ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : 'border border-slate-300 dark:border-slate-700'
                  }`}
                >
                  Kirim Tautan (Google Drive / Canva)
                </button>
              </div>

              {delMode === 'file' ? (
                <div>
                  <input
                    type="file"
                    accept="image/*,.pdf,.zip,.doc,.docx"
                    onChange={handleDeliverableFile}
                    className="block w-full text-sm text-slate-600 dark:text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#14213D] file:text-white hover:file:bg-[#1d2e54] cursor-pointer"
                  />
                  {delName && (
                    <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                      File siap dikirim: {delName}
                    </p>
                  )}
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={delName}
                    onChange={(e) => setDelName(e.target.value)}
                    placeholder="Judul hasil (Contoh: Desain Poster Final)"
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                  />
                  <input
                    type="url"
                    value={delData}
                    onChange={(e) => setDelData(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Catatan pengiriman hasil
                </label>
                <textarea
                  rows={3}
                  value={delNote}
                  onChange={(e) => setDelNote(e.target.value)}
                  placeholder="Jelaskan singkat apa saja yang sudah Anda kerjakan..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                />
              </div>

              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer transition-colors"
              >
                Kirim hasil
              </button>
            </form>
          ) : (
            <div className="text-sm text-slate-600 dark:text-slate-300">
              <p className="font-bold text-[#14213D] dark:text-white">
                Pekerjaan sedang dikerjakan oleh {freelancer?.nama || 'mahasiswa'}.
              </p>
              <p className="mt-1">
                Anda akan menerima notifikasi begitu hasil kerja diunggah untuk diperiksa.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 4. REVIEW HASIL (MENUNGGU REVIEW) */}
      {job.status === 'Menunggu review' && (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border-2 border-amber-300 dark:border-amber-700 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-[#14213D] dark:text-white">
                Hasil Pekerjaan Siap Diperiksa
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Jika klien tidak merespons dalam 3 hari sejak hasil dikirim, hasil otomatis disetujui dan dana diteruskan ke mahasiswa.
              </p>
            </div>

            {(isClient || isFreelancer || currentUser?.peran === 'admin') && (
              <button
                type="button"
                onClick={() => {
                  const res = simulate3DaysAutoApprove(job.id);
                  showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
                }}
                className="px-3.5 py-2 rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-xs font-bold text-amber-900 dark:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                Simulasikan 3 hari berlalu
              </button>
            )}
          </div>

          {isClient ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const res = approveJobResult(job.id);
                    showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Setujui hasil</span>
                </button>

                {job.revisiTerpakai < job.brief.jumlahRevisi ? (
                  <button
                    type="button"
                    onClick={() => setShowRevisionForm((p) => !p)}
                    className="px-5 py-3 rounded-xl border border-[#14213D] dark:border-slate-500 text-[#14213D] dark:text-white font-bold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Minta revisi (Sisa {job.brief.jumlahRevisi - job.revisiTerpakai}x)
                  </button>
                ) : (
                  <span className="inline-flex items-center px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Jatah revisi ({job.brief.jumlahRevisi}x) telah habis. Anda hanya bisa Setujui hasil atau Laporkan masalah.
                  </span>
                )}
              </div>

              {showRevisionForm && job.revisiTerpakai < job.brief.jumlahRevisi && (
                <form
                  onSubmit={handleRequestRevision}
                  className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <label className="block text-sm font-bold text-[#14213D] dark:text-white">
                    Tuliskan catatan perbaikan yang dibutuhkan (wajib):
                  </label>
                  <textarea
                    rows={3}
                    value={revisionNote}
                    onChange={(e) => setRevisionNote(e.target.value)}
                    placeholder="Contoh: Tolong perbesar tulisan harga promo dan ganti warna latar jadi biru tua."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#FFC83D] text-[#14213D] text-xs font-bold cursor-pointer"
                  >
                    Kirim permintaan revisi
                  </button>
                </form>
              )}
            </div>
          ) : (
            <p className="text-sm text-amber-800 dark:text-amber-300 font-semibold">
              Menunggu klien meninjau hasil yang Anda kirim.
            </p>
          )}
        </div>
      )}

      {/* 5. LAPORKAN MASALAH (Tersedia Dikerjakan sampai Menunggu review) */}
      {(isClient || isFreelancer) &&
        (job.status === 'Dikerjakan' ||
          job.status === 'Menunggu review' ||
          job.status === 'Revisi') && (
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                <p className="font-bold text-sm text-[#14213D] dark:text-white">
                  Ada kendala serius dengan pekerjaan ini?
                </p>
                <p className="mt-0.5">
                  Jika ada masalah, Anda bisa melaporkan sengketa. Dana tetap ditahan aman & admin memutuskan maksimal 3x24 jam.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDisputeForm((p) => !p)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer whitespace-nowrap"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Laporkan masalah</span>
              </button>
            </div>

            {showDisputeForm && (
              <form
                onSubmit={handleFileDispute}
                className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 space-y-3"
              >
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200">
                  Target keputusan admin maksimal <strong>3x24 jam</strong>. Selama status Sengketa, dana tetap ditahan aman dan persetujuan otomatis 3 hari dihentikan.
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Alasan laporan masalah</label>
                  <input
                    type="text"
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    placeholder="Contoh: Hasil tidak sesuai brief atau tidak ada kabar melewati tenggat"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Keterangan bukti</label>
                  <textarea
                    rows={3}
                    value={disputeEvidenceText}
                    onChange={(e) => setDisputeEvidenceText(e.target.value)}
                    placeholder="Jelaskan kronologi masalah secara singkat dan jelas..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Bukti gambar / tangkapan layar (Opsional, maks. 2 MB)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleDisputeImg}
                    className="block w-full text-xs text-slate-600 dark:text-slate-300"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Kirim Laporan Sengketa
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDisputeForm(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

      {/* 6. PANEL INFO SENGKETA */}
      {job.status === 'Sengketa' && dispute && (
        <div className="bg-rose-50 dark:bg-rose-950/40 rounded-2xl border border-rose-300 dark:border-rose-800 p-6 space-y-2">
          <h2 className="text-lg font-extrabold text-rose-800 dark:text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            <span>Pesanan Dalam Penanganan Sengketa</span>
          </h2>
          <p className="text-sm text-rose-900 dark:text-rose-100">
            Alasan: <strong>{dispute.alasan}</strong>
          </p>
          <p className="text-xs text-rose-800 dark:text-rose-200">
            Bukti: {dispute.bukti.teks} · Target keputusan admin maksimal 3x24 jam. Dana tetap ditahan aman hingga keputusan admin.
          </p>
        </div>
      )}

      {/* Keputusan sengketa jika sudah diputuskan */}
      {dispute && dispute.status === 'diputuskan' && (
        <div className="bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-300 dark:border-slate-700 p-5">
          <p className="text-sm font-bold text-[#14213D] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Sengketa Telah Diputuskan Admin</span>
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Keputusan: <strong>{dispute.keputusan}</strong>
            {dispute.persentaseFreelancer ? ` (${dispute.persentaseFreelancer}% ke freelancer)` : ''} · Alasan: "{dispute.alasanKeputusan}"
          </p>
        </div>
      )}

      {/* 7. RATING & ULASAN (Hanya setelah Selesai) */}
      {job.status === 'Selesai' && (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-lg font-bold text-[#14213D] dark:text-white mb-3">
            Rating & Ulasan Klien
          </h2>
          {review ? (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
              <div className="flex items-center gap-1.5 text-[#14213D] dark:text-[#FFC83D] font-bold">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    className={`w-5 h-5 ${
                      idx < review.bintang
                        ? 'fill-[#FFC83D] text-[#FFC83D]'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                ))}
                <span className="ml-1 font-mono-num text-sm">{review.bintang}/5 Bintang</span>
              </div>
              {review.ulasan && (
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
                  "{review.ulasan}"
                </p>
              )}
            </div>
          ) : isClient ? (
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div>
                <p className="text-xs font-semibold mb-2">Pilih rating bintang (1–5):</p>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRatingStars(num)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={`${num} bintang`}
                    >
                      <Star
                        className={`w-7 h-7 ${
                          num <= ratingStars
                            ? 'fill-[#FFC83D] text-[#FFC83D]'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-sm font-mono-num font-bold ml-2">{ratingStars} / 5</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Ulasan singkat (opsional)
                </label>
                <textarea
                  rows={2}
                  value={ratingText}
                  onChange={(e) => setRatingText(e.target.value)}
                  placeholder="Ceritakan pengalaman bekerja sama dengan mahasiswa ini..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer"
              >
                Kirim Rating & Ulasan
              </button>
            </form>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Klien belum memberikan ulasan untuk pekerjaan ini.
            </p>
          )}
        </div>
      )}

      {/* GRID BAWAH: BRIEF + HASIL KERJA + KOMENTAR */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: Brief & Hasil Kerja */}
        <div className="lg:col-span-7 space-y-6">
          {/* Brief Terstruktur */}
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
                {job.briefDisetujui && <Lock className="w-4 h-4 text-emerald-600" />}
                <span>Brief Kesepakatan</span>
              </h2>
              {(isClient || isFreelancer) &&
                job.briefDisetujui &&
                job.status !== 'Selesai' &&
                job.status !== 'Dibatalkan' &&
                !job.perubahanBriefUsulan && (
                  <button
                    type="button"
                    onClick={() => {
                      setChgBrief({ ...job.brief });
                      setShowBriefChangeForm((p) => !p);
                    }}
                    className="text-xs font-semibold text-[#14213D] dark:text-[#FFC83D] hover:underline cursor-pointer"
                  >
                    Ajukan perubahan
                  </button>
                )}
            </div>

            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Kebutuhan Awal Klien
                </dt>
                <dd className="mt-0.5 text-slate-700 dark:text-slate-200">{job.kebutuhanTeks}</dd>
              </div>
              <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-700/70">
                <div>
                  <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">Tenggat</dt>
                  <dd className="font-mono-num font-bold mt-0.5">{job.brief.tenggatHari} hari</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">Revisi Terpakai</dt>
                  <dd className="font-mono-num font-bold mt-0.5">
                    {job.revisiTerpakai} / {job.brief.jumlahRevisi} kali
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">Budget</dt>
                  <dd className="font-mono-num font-bold mt-0.5">{formatRupiah(job.brief.budget)}</dd>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70">
                <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Bahan yang Disediakan Klien
                </dt>
                <dd className="mt-0.5 text-slate-700 dark:text-slate-200">{job.brief.bahanKlien}</dd>
              </div>
            </dl>

            {/* Usulan perubahan brief menunggu persetujuan pihak lain */}
            {job.perubahanBriefUsulan && (
              <div className="mt-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 space-y-2">
                <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  Usulan Perubahan Brief (Perlu Persetujuan Kedua Pihak)
                </p>
                <p className="text-xs">Hasil akhir: {job.perubahanBriefUsulan.hasilAkhir}</p>
                <p className="text-xs">
                  Tenggat: {job.perubahanBriefUsulan.tenggatHari} hari · Revisi:{' '}
                  {job.perubahanBriefUsulan.jumlahRevisi}x · Budget:{' '}
                  {formatRupiah(job.perubahanBriefUsulan.budget)}
                </p>
                <p className="text-xs">Bahan: {job.perubahanBriefUsulan.bahanKlien}</p>

                {currentUser && job.perubahanBriefUsulan.pengusulId !== currentUser.id ? (
                  <div className="pt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const res = respondBriefChange(job.id, currentUser.id, true);
                        showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Setujui perubahan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = respondBriefChange(job.id, currentUser.id, false);
                        showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
                      }}
                      className="px-3.5 py-1.5 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                    >
                      Tolak
                    </button>
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Menunggu persetujuan pihak lain...
                  </p>
                )}
              </div>
            )}

            {/* Form Ajukan Perubahan */}
            {showBriefChangeForm && (
              <form
                onSubmit={handleProposeBriefChange}
                className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 space-y-3"
              >
                <p className="text-xs font-bold">Form Usulan Perubahan Brief</p>
                <input
                  type="text"
                  value={chgBrief.hasilAkhir}
                  onChange={(e) => setChgBrief({ ...chgBrief, hasilAkhir: e.target.value })}
                  placeholder="Hasil akhir"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={chgBrief.tenggatHari}
                    onChange={(e) => setChgBrief({ ...chgBrief, tenggatHari: Number(e.target.value) })}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-mono-num"
                  />
                  <input
                    type="number"
                    min={1}
                    max={3}
                    value={chgBrief.jumlahRevisi}
                    onChange={(e) => setChgBrief({ ...chgBrief, jumlahRevisi: Number(e.target.value) })}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-mono-num"
                  />
                  <input
                    type="number"
                    value={chgBrief.budget}
                    onChange={(e) => setChgBrief({ ...chgBrief, budget: Number(e.target.value) })}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-mono-num"
                  />
                </div>
                <input
                  type="text"
                  value={chgBrief.bahanKlien}
                  onChange={(e) => setChgBrief({ ...chgBrief, bahanKlien: e.target.value })}
                  placeholder="Bahan dari klien"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#FFC83D] text-[#14213D] text-xs font-bold cursor-pointer"
                  >
                    Kirim usulan
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBriefChangeForm(false)}
                    className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Daftar Hasil Kerja yang Dikirim */}
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-lg font-bold text-[#14213D] dark:text-white mb-4">
              Riwayat Hasil Pekerjaan ({job.hasilKerja.length})
            </h2>
            {job.hasilKerja.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Belum ada file atau tautan hasil yang dikirim.
              </p>
            ) : (
              <div className="space-y-4">
                {job.hasilKerja.map((item) => {
                  const isImage =
                    item.urlAtauData.startsWith('data:image') ||
                    /\.(jpg|jpeg|png|webp)$/i.test(item.urlAtauData);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-[#F8F9FA] dark:bg-slate-800/50 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#14213D] dark:text-white">
                          {item.namaFile}
                          {item.revisiKe > 0 ? ` (Revisi ke-${item.revisiKe})` : ''}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {formatTanggal(item.waktu)}
                        </span>
                      </div>
                      {isImage && (
                        <SafeImage
                          src={item.urlAtauData}
                          alt={item.namaFile}
                          className="w-full max-h-72 object-contain rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                        />
                      )}
                      <p className="text-sm text-slate-700 dark:text-slate-200">{item.catatan}</p>
                      {item.tipe === 'tautan' ? (
                        <a
                          href={item.urlAtauData}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14213D] dark:text-[#FFC83D] hover:underline"
                        >
                          <span>Buka tautan hasil</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <a
                          href={item.urlAtauData}
                          download={item.namaFile}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14213D] dark:text-[#FFC83D] hover:underline"
                        >
                          <span>Unduh file hasil</span>
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Kolom Kanan: Diskusi & Komentar */}
        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col h-full">
            <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2 mb-4">
              <MessageSquare className="w-5 h-5 text-[#D99B00] dark:text-[#FFC83D]" />
              <span>Diskusi Klien & Mahasiswa</span>
            </h2>

            <div className="flex-1 space-y-3 max-h-96 overflow-y-auto pr-1 mb-4">
              {jobComments.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                  Belum ada pesan diskusi. Gunakan kolom di bawah untuk berkomunikasi.
                </p>
              ) : (
                jobComments.map((c) => {
                  const sender = db.users.find((u) => u.id === c.userId);
                  const isMine = currentUser?.id === c.userId;
                  return (
                    <div
                      key={c.id}
                      className={`p-3.5 rounded-xl text-sm ${
                        isMine
                          ? 'bg-[#14213D] text-white ml-6'
                          : 'bg-[#F8F9FA] dark:bg-slate-800 text-[#14213D] dark:text-slate-100 mr-6 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] opacity-80 mb-1">
                        <span className="font-bold">
                          {sender?.nama || 'Pengguna'} ({sender?.peran})
                        </span>
                        <span>{formatTanggal(c.waktu)}</span>
                      </div>
                      <p className="leading-snug">{c.teks}</p>
                    </div>
                  );
                })
              )}
            </div>

            {currentUser && isParticipant ? (
              <form onSubmit={handleCommentSubmit} className="flex gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Tulis pesan atau pertanyaan..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold cursor-pointer"
                  aria-label="Kirim komentar"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <p className="text-xs text-slate-500 pt-3 border-t border-slate-200 dark:border-slate-700">
                Masuk sebagai klien atau mahasiswa terkait untuk mengirim komentar.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
