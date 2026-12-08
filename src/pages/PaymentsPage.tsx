import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CreditCard,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { DatabaseSchema } from '../types';
import { INDONESIAN_BANKS, INDONESIAN_EWALLETS } from '../db/paymentMethods';
import { formatRupiah, formatTanggal } from '../db/businessLogic';
import { PaymentStatusLabel } from '../components/StatusBadge';
import { IndonesianPaymentCheckout } from '../components/IndonesianPaymentCheckout';

interface PaymentsPageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
}

export function PaymentsPage({ db, navigate }: PaymentsPageProps) {
  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  if (!currentUser) {
    return null;
  }

  const isAdmin = currentUser.peran === 'admin';
  const relevantJobs = isAdmin
    ? db.jobs
    : db.jobs.filter((j) => j.klienId === currentUser.id || j.freelancerId === currentUser.id);

  const pendingJobs = relevantJobs.filter((j) => j.status === 'Menunggu pembayaran');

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

      {/* Tagihan Menunggu Pembayaran */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-[#14213D] dark:text-white">
          Tagihan Menunggu Pembayaran ({pendingJobs.length})
        </h2>
        {pendingJobs.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-600 dark:text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <span>Saat ini tidak ada tagihan pesanan yang menunggu pembayaran.</span>
            {currentUser.peran === 'klien' && (
              <button
                type="button"
                onClick={() => navigate('/post-job')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFC83D] text-[#14213D] text-xs font-bold cursor-pointer self-start sm:self-auto"
              >
                <span>Buat Kebutuhan Baru</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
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
                        {job.kategori} · Mahasiswa: {fl?.nama || '-'}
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
            Mendukung pembayaran Virtual Account UMKM maupun pencairan saldo mahasiswa ke rekening bank di Indonesia.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {INDONESIAN_BANKS.map((bank) => (
            <div
              key={bank.id}
              className="p-3 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
            >
              <p className="text-sm font-bold text-[#14213D] dark:text-white">{bank.singkatan}</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{bank.nama}</p>
              <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-1">
                Kode Bank: {bank.kode} · {bank.kategori}
              </p>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
          <p className="text-xs font-bold text-[#14213D] dark:text-white mb-2.5 flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-[#D99B00] dark:text-[#FFC83D]" />
            <span>QRIS & Dompet Digital Indonesia</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {INDONESIAN_EWALLETS.map((w) => (
              <span
                key={w.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F9FA] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#14213D] dark:text-slate-200"
              >
                <Wallet className="w-3.5 h-3.5 text-[#D99B00] dark:text-[#FFC83D]" />
                {w.nama}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
