import React, { useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  QrCode,
  Smartphone,
} from 'lucide-react';
import { Job, PlatformSettings } from '../types';
import {
  INDONESIAN_BANKS,
  INDONESIAN_EWALLETS,
  generateSimulasiVa,
} from '../db/paymentMethods';
import {
  formatRupiah,
  payJobEscrow,
  simulatePaymentFailed,
} from '../db/businessLogic';
import { useToast } from './ToastContext';

interface IndonesianPaymentCheckoutProps {
  job: Job;
  settings: PlatformSettings;
  clientPhone?: string;
  isClient: boolean;
}

export function IndonesianPaymentCheckout({
  job,
  settings,
  clientPhone,
  isClient,
}: IndonesianPaymentCheckoutProps) {
  const { showToast } = useToast();
  const [channelType, setChannelType] = useState<'bank' | 'ewallet'>('bank');
  const [selectedBankId, setSelectedBankId] = useState<string>('bca');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('qris');
  const [copiedVa, setCopiedVa] = useState(false);

  const selectedBank =
    INDONESIAN_BANKS.find((b) => b.id === selectedBankId) || INDONESIAN_BANKS[0];
  const selectedWallet =
    INDONESIAN_EWALLETS.find((w) => w.id === selectedWalletId) || INDONESIAN_EWALLETS[0];

  const hargaPekerjaan = job.brief.budget;
  const biayaLayanan = Math.round((hargaPekerjaan * settings.biayaLayananPersen) / 100);
  const totalBayar = hargaPekerjaan + biayaLayanan;

  const vaNumber = generateSimulasiVa(selectedBank.prefixVa, job.id, clientPhone);

  const paymentMethodLabel =
    channelType === 'bank'
      ? `Virtual Account ${selectedBank.nama} (${selectedBank.kode})`
      : `${selectedWallet.nama} (Simulasi)`;

  const handleCopyVa = async () => {
    const plain = vaNumber.replace(/\s+/g, '');
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedVa(true);
      showToast(`Nomor Virtual Account ${selectedBank.singkatan} disalin: ${plain}`, 'info');
      setTimeout(() => setCopiedVa(false), 2000);
    } catch {
      showToast(`Nomor VA: ${plain}`, 'info');
    }
  };

  return (
    <div className="bg-white dark:bg-[#1E293B] rounded-2xl border-2 border-[#FFC83D] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="inline-block px-2.5 py-1 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-xs font-bold mb-2">
            Mode simulasi, tidak ada uang sungguhan
          </span>
          <h2 className="text-xl font-extrabold text-[#14213D] dark:text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#D99B00] dark:text-[#FFC83D]" />
            <span>Pembayaran Aman (Escrow)</span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Dana Anda ditahan aman oleh sistem dan baru diteruskan ke mahasiswa setelah hasil kerja disetujui.
          </p>
        </div>
      </div>

      {/* Rincian Biaya */}
      <div className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-600 dark:text-slate-300">Harga pekerjaan</span>
          <span className="font-mono-num font-semibold">{formatRupiah(hargaPekerjaan)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600 dark:text-slate-300">
            Biaya layanan ({settings.biayaLayananPersen}%)
          </span>
          <span className="font-mono-num font-semibold">{formatRupiah(biayaLayanan)}</span>
        </div>
        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between text-base font-extrabold text-[#14213D] dark:text-white">
          <span>Total bayar</span>
          <span className="font-mono-num">{formatRupiah(totalBayar)}</span>
        </div>
      </div>

      {isClient ? (
        <>
          {/* Pilih Jenis Pembayaran */}
          <div>
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
              1. Pilih jenis pembayaran:
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setChannelType('bank')}
                className={`p-3.5 rounded-xl border text-left text-sm font-semibold cursor-pointer transition-colors flex items-center gap-2.5 ${
                  channelType === 'bank'
                    ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <span>Transfer Bank Indonesia</span>
              </button>

              <button
                type="button"
                onClick={() => setChannelType('ewallet')}
                className={`p-3.5 rounded-xl border text-left text-sm font-semibold cursor-pointer transition-colors flex items-center gap-2.5 ${
                  channelType === 'ewallet'
                    ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>QRIS & E-Wallet</span>
              </button>
            </div>
          </div>

          {/* Pilih Bank di Indonesia */}
          {channelType === 'bank' ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                  2. Pilih Bank di Indonesia (Virtual Account / Transfer):
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {INDONESIAN_BANKS.map((bank) => {
                    const active = bank.id === selectedBankId;
                    return (
                      <button
                        key={bank.id}
                        type="button"
                        onClick={() => setSelectedBankId(bank.id)}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#FFC83D] bg-amber-50 dark:bg-amber-950/40 ring-1 ring-[#FFC83D]'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#14213D] dark:text-white truncate">
                          {bank.singkatan}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num">
                          Kode {bank.kode} · {bank.kategori}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Instruksi Pembayaran Bank */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Nomor Virtual Account {selectedBank.nama} (Kode Bank {selectedBank.kode})
                    </p>
                    <p className="font-mono-num text-lg sm:text-xl font-extrabold text-[#14213D] dark:text-[#FFC83D] tracking-wide mt-0.5">
                      {vaNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyVa}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    {copiedVa ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin No. VA</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <p>
                    Nama Rekening Tujuan: <strong>GigKampus Escrow Indonesia</strong>
                  </p>
                  <p>
                    Cara bayar simulasi: buka m-Banking / ATM <strong>{selectedBank.singkatan}</strong>, pilih Virtual Account / Transfer antar bank (kode <strong>{selectedBank.kode}</strong>), lalu klik tombol <strong>Bayar sekarang</strong> di bawah.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                  2. Pilih QRIS atau Dompet Digital (E-Wallet):
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {INDONESIAN_EWALLETS.map((wallet) => {
                    const active = wallet.id === selectedWalletId;
                    return (
                      <button
                        key={wallet.id}
                        type="button"
                        onClick={() => setSelectedWalletId(wallet.id)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#FFC83D] bg-amber-50 dark:bg-amber-950/40 ring-1 ring-[#FFC83D]'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#14213D] dark:text-white">
                          {wallet.nama}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {wallet.keterangan}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-20 h-20 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                  <QrCode className="w-12 h-12 text-[#14213D] dark:text-[#FFC83D]" />
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="font-bold text-sm text-[#14213D] dark:text-white">
                    {selectedWallet.nama} — GigKampus Escrow Indonesia
                  </p>
                  <p>
                    Nominal tagihan:{' '}
                    <strong className="font-mono-num text-[#14213D] dark:text-[#FFC83D]">
                      {formatRupiah(totalBayar)}
                    </strong>
                  </p>
                  <p>
                    {selectedWallet.keterangan}. Setelah simulasi selesai, klik tombol{' '}
                    <strong>Bayar sekarang</strong> di bawah untuk meneruskan pesanan ke tahap pengerjaan.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                const res = payJobEscrow(job.id, paymentMethodLabel);
                showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm sm:text-base cursor-pointer transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Bayar sekarang ({channelType === 'bank' ? selectedBank.singkatan : selectedWallet.nama})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const res = simulatePaymentFailed(job.id);
                showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
              }}
              className="px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
            >
              Simulasikan pembayaran gagal/kedaluwarsa
            </button>
          </div>
        </>
      ) : (
        <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
          Menunggu klien menyelesaikan simulasi pembayaran melalui Bank Indonesia / QRIS sebelum pengerjaan dimulai.
        </p>
      )}
    </div>
  );
}
