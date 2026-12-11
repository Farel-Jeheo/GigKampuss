import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Plus,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { DatabaseSchema, Job, Payment } from '../types';
import { INDONESIAN_BANKS, INDONESIAN_EWALLETS } from '../db/paymentMethods';
import {
  createQuickSampleInvoice,
  fastForwardOfferToPayment,
  formatRupiah,
  formatTanggal,
} from '../db/businessLogic';
import { PaymentStatusLabel } from '../components/StatusBadge';
import { IndonesianPaymentCheckout } from '../components/IndonesianPaymentCheckout';
import { useToast } from '../components/ToastContext';

interface PaymentsPageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
}

export function PaymentsPage({ db, navigate }: PaymentsPageProps) {
  const { showToast } = useToast();
  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [preferredChannel, setPreferredChannel] = useState<'bank' | 'ewallet'>('bank');
  const [preferredBankId, setPreferredBankId] = useState<string>('bca');
  const [preferredWalletId, setPreferredWalletId] = useState<string>('qris');
  const [selectionSignal, setSelectionSignal] = useState<number>(0);
  const [lastReceipt, setLastReceipt] = useState<{
    payment: Payment;
    job: Job;
    referenceCode: string;
  } | null>(null);

  if (!currentUser) {
    return null;
  }

  const isAdmin = currentUser.peran === 'admin';
  const relevantJobs = isAdmin
    ? db.jobs
    : db.jobs.filter((j) => j.klienId === currentUser.id || j.freelancerId === currentUser.id);

  const pendingJobs = relevantJobs.filter((j) => j.status === 'Menunggu pembayaran');
  const payableClientJobs = pendingJobs.filter((j) => j.klienId === currentUser.id);
  const waitingConfirmJobs = relevantJobs.filter(
    (j) => j.klienId === currentUser.id && j.status === 'Menunggu konfirmasi'
  );
  const hasWaitingConfirmationOrOpen = relevantJobs.some(
    (j) =>
      j.klienId === currentUser.id &&
      (j.status === 'Menunggu konfirmasi' || j.status === 'Terbuka')
  );

  const relevantJobIds = new Set(relevantJobs.map((j) => j.id));
  const relevantPayments = db.payments
    .filter((p) => isAdmin || relevantJobIds.has(p.jobId))
    .sort((a, b) => b.dibuatPada - a.dibuatPada);

  const totalMenunggu = pendingJobs.reduce((sum, j) => {
    const fee = Math.round((j.brief.budget * db.settings.biayaLayananPersen) / 100);
    return sum + j.brief.budget + fee;
  }, 0);

  const totalDitahan = relevantPayments
    .filter((p) => p.status === 'ditahan')
    .reduce((sum, p) => sum + p.total, 0);

  const totalDiteruskan = relevantPayments
    .filter((p) => p.status === 'diteruskan')
    .reduce((sum, p) => sum + p.total, 0);

  const scrollToCheckout = () => {
    const el = document.getElementById('payment-checkout-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCreateQuickInvoice = () => {
    const res = createQuickSampleInvoice(currentUser.id);
    showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
    if (res.ok && res.data) {
      setExpandedJobId(res.data.id);
      scrollToCheckout();
    }
  };

  const handleSelectBankShortcut = (bankId: string) => {
    const bank = INDONESIAN_BANKS.find((b) => b.id === bankId);
    setPreferredChannel('bank');
    setPreferredBankId(bankId);
    setSelectionSignal((s) => s + 1);
    if (payableClientJobs.length > 1) {
      setExpandedJobId((prev) => prev || payableClientJobs[0].id);
    }
    if (payableClientJobs.length > 0) {
      scrollToCheckout();
    } else if (currentUser.peran === 'klien') {
      showToast(
        `${bank?.nama || 'Bank'} dipilih. Klik "Buat Tagihan Siap Bayar" untuk mencoba transfer.`,
        'info'
      );
      scrollToCheckout();
    }
  };

  const handleSelectWalletShortcut = (walletId: string) => {
    const wallet = INDONESIAN_EWALLETS.find((w) => w.id === walletId);
    setPreferredChannel('ewallet');
    setPreferredWalletId(walletId);
    setSelectionSignal((s) => s + 1);
    if (payableClientJobs.length > 1) {
      setExpandedJobId((prev) => prev || payableClientJobs[0].id);
    }
    if (payableClientJobs.length > 0) {
      scrollToCheckout();
    } else if (currentUser.peran === 'klien') {
      showToast(
        `${wallet?.nama || 'Dompet Digital'} dipilih. Klik "Buat Tagihan Siap Bayar" untuk mencoba pembayaran.`,
        'info'
      );
      scrollToCheckout();
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="bg-[#14213D] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-1 rounded bg-[#FFC83D] text-[#14213D] text-xs font-extrabold mb-2">
            Mode simulasi, tidak ada uang sungguhan
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
            <CreditCard className="w-7 h-7 text-[#FFC83D]" />
            <span>Pembayaran & Rekening Bank Indonesia</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Kelola tagihan pesanan, pilih transfer Virtual Account bank di Indonesia atau QRIS, dan pantau dana yang ditahan aman.
          </p>
        </div>
      </div>

      {/* Ringkasan Escrow */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Menunggu Pembayaran ({pendingJobs.length})
          </p>
          <p className="mt-1.5 font-mono-num text-2xl font-extrabold text-amber-600 dark:text-[#FFC83D]">
            {formatRupiah(totalMenunggu)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Dana Ditahan Aman (Escrow)
          </p>
          <p className="mt-1.5 font-mono-num text-2xl font-extrabold text-[#14213D] dark:text-white">
            {formatRupiah(totalDitahan)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Pembayaran Selesai / Diteruskan
          </p>
          <p className="mt-1.5 font-mono-num text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {formatRupiah(totalDiteruskan)}
          </p>
        </div>
      </div>

      {/* Bukti Pembayaran Berhasil */}
      {lastReceipt && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border-2 border-emerald-500 p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  Pembayaran Berhasil Dikonfirmasi (Mode Simulasi)
                </p>
                <h2 className="text-lg font-extrabold text-[#14213D] dark:text-white mt-0.5">
                  Dana Ditahan Aman di Rekening Escrow GigKampus
                </h2>
                <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                  Mahasiswa sudah diberi notifikasi dan pesanan otomatis masuk ke tahap{' '}
                  <strong>Sedang dikerjakan</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastReceipt(null)}
              aria-label="Tutup bukti pembayaran"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white dark:bg-[#1E293B] rounded-xl border border-emerald-200 dark:border-emerald-800 p-4 text-xs">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Pesanan</p>
              <p className="font-bold text-[#14213D] dark:text-white mt-0.5 line-clamp-2">
                {lastReceipt.job.kategori} — {lastReceipt.job.brief.hasilAkhir}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Metode Pembayaran</p>
              <p className="font-bold text-[#14213D] dark:text-white mt-0.5">
                {lastReceipt.payment.metode}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Kode Referensi / VA</p>
              <p className="font-mono-num font-bold text-[#14213D] dark:text-[#FFC83D] mt-0.5">
                {lastReceipt.referenceCode}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Total Dibayar (Escrow)</p>
              <p className="font-mono-num text-base font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5">
                {formatRupiah(lastReceipt.payment.total)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/job/${lastReceipt.job.id}`)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#14213D] text-white text-xs font-bold hover:bg-[#1d2f54] cursor-pointer"
            >
              <span>Buka Halaman Pekerjaan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs text-slate-600 dark:text-slate-300">
              ID Transaksi: <span className="font-mono-num font-semibold">{lastReceipt.payment.id}</span> ·{' '}
              {formatTanggal(lastReceipt.payment.dibuatPada)}
            </span>
          </div>
        </div>
      )}

      {/* Tagihan Menunggu Pembayaran */}
      <div id="payment-checkout-section" className="space-y-4 scroll-mt-6">
        <h2 className="text-xl font-bold text-[#14213D] dark:text-white">
          Tagihan Menunggu Pembayaran ({pendingJobs.length})
        </h2>
        {pendingJobs.length === 0 ? (
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-600 dark:text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-[#14213D] dark:text-white">
                  Saat ini tidak ada tagihan pesanan yang menunggu pembayaran.
                </p>
                {currentUser.peran === 'klien' && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Tagihan muncul otomatis setelah mahasiswa menerima tawaran Anda, atau buat tagihan siap bayar untuk langsung menjalankan simulasi transfer bank.
                  </p>
                )}
              </div>
              {currentUser.peran === 'klien' && (
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCreateQuickInvoice}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Buat Tagihan Siap Bayar</span>
                  </button>
                  {hasWaitingConfirmationOrOpen && (
                    <button
                      type="button"
                      onClick={() => navigate('/orders')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#14213D] dark:border-slate-600 text-[#14213D] dark:text-white text-xs font-bold cursor-pointer"
                    >
                      <span>Lihat Pesanan Saya</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate('/post-job')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    <span>Posting Kebutuhan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {currentUser.peran === 'klien' && waitingConfirmJobs.length > 0 && (
              <div className="bg-amber-50/70 dark:bg-amber-950/20 rounded-2xl border border-amber-300 dark:border-amber-800 p-5 space-y-3">
                <p className="text-xs font-bold text-[#14213D] dark:text-[#FFC83D]">
                  Pesanan Anda yang Sedang Menunggu Konfirmasi Mahasiswa ({waitingConfirmJobs.length})
                </p>
                {waitingConfirmJobs.map((wj) => {
                  const fl = db.users.find((u) => u.id === wj.freelancerId);
                  return (
                    <div
                      key={wj.id}
                      className="bg-white dark:bg-[#1E293B] rounded-xl border border-amber-200 dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#D99B00] dark:text-[#FFC83D]">
                          {wj.kategori} · Mahasiswa: {fl?.nama || '-'}
                        </p>
                        <p className="text-sm font-bold text-[#14213D] dark:text-white">
                          {wj.brief.hasilAkhir}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => navigate(`/job/${wj.id}`)}
                          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const res = fastForwardOfferToPayment(wj.id, currentUser.id);
                            showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                            if (res.ok) setExpandedJobId(wj.id);
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] text-xs font-bold cursor-pointer"
                        >
                          Simulasikan Mahasiswa Setuju & Bayar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {pendingJobs.map((job) => {
              const fl = db.users.find((u) => u.id === job.freelancerId);
              const klien = db.users.find((u) => u.id === job.klienId);
              const isExpanded = expandedJobId === job.id || pendingJobs.length === 1;
              const fee = Math.round((job.brief.budget * db.settings.biayaLayananPersen) / 100);
              const total = job.brief.budget + fee;

              return (
                <div key={job.id} className="space-y-3">
                  <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-amber-300 dark:border-amber-700 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold text-[#D99B00] dark:text-[#FFC83D]">
                        {job.kategori} · Mahasiswa: {fl?.nama || '-'} · Klien: {klien?.nama || '-'}
                      </p>
                      <h3 className="text-base font-bold text-[#14213D] dark:text-white mt-0.5">
                        {job.brief.hasilAkhir}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Total tagihan:{' '}
                        <strong className="font-mono-num text-[#14213D] dark:text-white">
                          {formatRupiah(total)}
                        </strong>{' '}
                        (termasuk biaya layanan {db.settings.biayaLayananPersen}%)
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/job/${job.id}`)}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Detail pesanan
                      </button>
                      {pendingJobs.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedJobId((prev) => (prev === job.id ? null : job.id))
                          }
                          className="px-4 py-2 rounded-xl bg-[#FFC83D] text-[#14213D] text-xs font-bold cursor-pointer"
                        >
                          {isExpanded ? 'Tutup form bayar' : 'Pilih Bank & Bayar'}
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <IndonesianPaymentCheckout
                      job={job}
                      settings={db.settings}
                      clientPhone={klien?.noHp}
                      isClient={currentUser.id === job.klienId}
                      preferredChannel={preferredChannel}
                      preferredBankId={preferredBankId}
                      preferredWalletId={preferredWalletId}
                      selectionSignal={selectionSignal}
                      onPaymentSuccess={(payment, paidJob, referenceCode) => {
                        setLastReceipt({ payment, job: paidJob, referenceCode });
                        setExpandedJobId(null);
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Riwayat Transaksi Pembayaran */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-lg font-bold text-[#14213D] dark:text-white mb-4 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <span>Riwayat Transaksi Pembayaran ({relevantPayments.length})</span>
        </h2>

        {relevantPayments.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Belum ada riwayat pembayaran.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Pesanan</th>
                  <th className="py-2.5 pr-4">Metode / Bank</th>
                  <th className="py-2.5 pr-4 text-right">Harga</th>
                  <th className="py-2.5 pr-4 text-right">Biaya Layanan</th>
                  <th className="py-2.5 pr-4 text-right">Total</th>
                  <th className="py-2.5 pr-4">Tanggal</th>
                  <th className="py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {relevantPayments.map((pay) => {
                  const job = db.jobs.find((j) => j.id === pay.jobId);
                  return (
                    <tr key={pay.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => navigate(`/job/${pay.jobId}`)}
                          className="font-semibold text-[#14213D] dark:text-white hover:underline cursor-pointer text-left"
                        >
                          {job ? `${job.kategori} — ${job.brief.hasilAkhir}` : pay.jobId}
                        </button>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-700 dark:text-slate-200">
                        {pay.metode || '-'}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono-num">
                        {formatRupiah(pay.harga)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono-num text-slate-500 dark:text-slate-400">
                        {formatRupiah(pay.biayaLayanan)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono-num font-bold text-[#14213D] dark:text-[#FFC83D]">
                        {formatRupiah(pay.total)}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatTanggal(pay.dibuatPada)}
                      </td>
                      <td className="py-3 text-right">
                        <PaymentStatusLabel status={pay.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Daftar Bank & E-Wallet Indonesia yang Didukung */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#D99B00] dark:text-[#FFC83D]" />
            <span>Bank di Indonesia yang Didukung</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {payableClientJobs.length > 0
              ? 'Klik salah satu bank atau e-wallet di bawah untuk langsung memilihnya di formulir pembayaran.'
              : 'Mendukung pembayaran Virtual Account UMKM maupun pencairan saldo mahasiswa ke rekening bank di Indonesia.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {INDONESIAN_BANKS.map((bank) => {
            const isSelected =
              preferredChannel === 'bank' && preferredBankId === bank.id && payableClientJobs.length > 0;
            const clickable = currentUser.peran === 'klien';
            return (
              <button
                key={bank.id}
                type="button"
                onClick={() => handleSelectBankShortcut(bank.id)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  clickable ? 'cursor-pointer hover:border-[#FFC83D]' : 'cursor-default'
                } ${
                  isSelected
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-[#FFC83D] ring-1 ring-[#FFC83D]'
                    : 'bg-[#F8F9FA] dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                }`}
              >
                <p className="text-sm font-bold text-[#14213D] dark:text-white">{bank.singkatan}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{bank.nama}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                  {bank.kategori}
                </p>
              </button>
            );
          })}
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
          <p className="text-xs font-bold text-[#14213D] dark:text-white mb-2.5 flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-[#D99B00] dark:text-[#FFC83D]" />
            <span>QRIS & Dompet Digital Indonesia</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {INDONESIAN_EWALLETS.map((w) => {
              const isSelected =
                preferredChannel === 'ewallet' &&
                preferredWalletId === w.id &&
                payableClientJobs.length > 0;
              const clickable = currentUser.peran === 'klien';
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => handleSelectWalletShortcut(w.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    clickable ? 'cursor-pointer hover:border-[#FFC83D]' : 'cursor-default'
                  } ${
                    isSelected
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-[#FFC83D] text-[#14213D] dark:text-[#FFC83D]'
                      : 'bg-[#F8F9FA] dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-[#14213D] dark:text-slate-200'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5 text-[#D99B00] dark:text-[#FFC83D]" />
                  {w.nama}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

