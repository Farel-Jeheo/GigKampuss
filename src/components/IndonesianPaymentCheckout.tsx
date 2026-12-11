import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Globe,
  Landmark,
  Loader2,
  Smartphone,
} from 'lucide-react';
import { Job, Payment, PlatformSettings } from '../types';
import {
  BankTransferChannel,
  INDONESIAN_BANKS,
  INDONESIAN_EWALLETS,
  generateSimulasiVa,
  getBankTransferSteps,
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
  preferredChannel?: 'bank' | 'ewallet';
  preferredBankId?: string;
  preferredWalletId?: string;
  selectionSignal?: number;
  onPaymentSuccess?: (payment: Payment, job: Job, referenceCode: string) => void;
}

function normalizePhoneDefault(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length >= 9) return digits;
  return '081234567890';
}

const BANK_CHANNELS: Array<{
  id: BankTransferChannel;
  label: string;
  desc: string;
}> = [
  {
    id: 'mbanking',
    label: 'Mobile Banking (m-Banking)',
    desc: 'Bayar langsung lewat aplikasi HP bank Anda',
  },
  {
    id: 'atm',
    label: 'Mesin ATM',
    desc: 'Transfer Virtual Account di ATM bank terdekat',
  },
  {
    id: 'ibanking',
    label: 'Internet Banking',
    desc: 'Bayar lewat portal web resmi bank Anda',
  },
];

export function IndonesianPaymentCheckout({
  job,
  settings,
  clientPhone,
  isClient,
  preferredChannel,
  preferredBankId,
  preferredWalletId,
  selectionSignal,
  onPaymentSuccess,
}: IndonesianPaymentCheckoutProps) {
  const { showToast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [channelType, setChannelType] = useState<'bank' | 'ewallet'>(
    preferredChannel || 'bank'
  );
  const [selectedBankId, setSelectedBankId] = useState<string>(
    preferredBankId || 'bca'
  );
  const [bankChannel, setBankChannel] = useState<BankTransferChannel>('mbanking');
  const [selectedWalletId, setSelectedWalletId] = useState<string>(
    preferredWalletId || 'qris'
  );
  const [ewalletPhone, setEwalletPhone] = useState<string>(() =>
    normalizePhoneDefault(clientPhone)
  );
  const [checkedGuideSteps, setCheckedGuideSteps] = useState<number[]>([]);
  const [copiedVa, setCopiedVa] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (preferredChannel) setChannelType(preferredChannel);
  }, [preferredChannel]);

  useEffect(() => {
    if (preferredBankId) setSelectedBankId(preferredBankId);
  }, [preferredBankId]);

  useEffect(() => {
    if (preferredWalletId) setSelectedWalletId(preferredWalletId);
  }, [preferredWalletId]);

  useEffect(() => {
    if (selectionSignal && selectionSignal > 0) {
      setStep(2);
    }
  }, [selectionSignal]);

  useEffect(() => {
    setCheckedGuideSteps([]);
  }, [selectedBankId, bankChannel, channelType, step]);

  const selectedBank =
    INDONESIAN_BANKS.find((b) => b.id === selectedBankId) || INDONESIAN_BANKS[0];
  const selectedWallet =
    INDONESIAN_EWALLETS.find((w) => w.id === selectedWalletId) || INDONESIAN_EWALLETS[0];
  const selectedBankChannelMeta =
    BANK_CHANNELS.find((c) => c.id === bankChannel) || BANK_CHANNELS[0];

  const hargaPekerjaan = job.brief.budget;
  const biayaLayanan = Math.round((hargaPekerjaan * settings.biayaLayananPersen) / 100);
  const totalBayar = hargaPekerjaan + biayaLayanan;

  const vaNumber = generateSimulasiVa(selectedBank.prefixVa, job.id, clientPhone);
  const cleanPhone = ewalletPhone.replace(/\D/g, '');
  const isNonQrisWallet = channelType === 'ewallet' && selectedWallet.id !== 'qris';

  const paymentMethodLabel =
    channelType === 'bank'
      ? `Virtual Account ${selectedBank.nama} (${selectedBankChannelMeta.label})`
      : selectedWallet.id === 'qris'
        ? 'QRIS Nasional Indonesia (Simulasi)'
        : `${selectedWallet.nama} (${cleanPhone || 'Simulasi'})`;

  const referenceCode =
    channelType === 'bank'
      ? vaNumber
      : selectedWallet.id === 'qris'
        ? `QRIS-GK-${job.id.replace(/\D/g, '').padStart(4, '0')}`
        : `${selectedWallet.nama.toUpperCase()}-${cleanPhone}`;

  const bankSteps = getBankTransferSteps(
    selectedBank,
    bankChannel,
    vaNumber,
    formatRupiah(totalBayar)
  );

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

  const handleCopyAmount = async () => {
    const plain = String(totalBayar);
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedAmount(true);
      showToast(`Nominal transfer disalin: ${formatRupiah(totalBayar)}`, 'info');
      setTimeout(() => setCopiedAmount(false), 2000);
    } catch {
      showToast(`Total transfer: ${formatRupiah(totalBayar)}`, 'info');
    }
  };

  const handleToggleGuideStep = (idx: number) => {
    setCheckedGuideSteps((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]
    );
  };

  const handleGoToStep3 = () => {
    if (isNonQrisWallet && cleanPhone.length < 9) {
      showToast(`Masukkan nomor HP ${selectedWallet.nama} yang valid (minimal 9 digit).`, 'error');
      return;
    }
    setStep(3);
  };

  const handlePayNow = () => {
    if (isProcessing) return;
    if (isNonQrisWallet && cleanPhone.length < 9) {
      showToast(`Masukkan nomor HP ${selectedWallet.nama} yang valid (minimal 9 digit).`, 'error');
      return;
    }

    setIsProcessing(true);
    window.setTimeout(() => {
      const res = payJobEscrow(job.id, paymentMethodLabel);
      setIsProcessing(false);
      showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
      if (res.ok && res.data && onPaymentSuccess) {
        onPaymentSuccess(res.data, job, referenceCode);
      }
    }, 450);
  };

  const stepsMeta: Array<{ num: 1 | 2 | 3; label: string }> = [
    { num: 1, label: 'Pilih Metode' },
    {
      num: 2,
      label: channelType === 'bank' ? 'Pilih Bank & Jalur' : 'Pilih Dompet Digital',
    },
    { num: 3, label: 'Instruksi & Bayar' },
  ];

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
        <div className="space-y-5">
          {/* Stepper Header */}
          <div className="grid grid-cols-3 gap-2">
            {stepsMeta.map((item) => {
              const isCurrent = step === item.num;
              const isDone = step > item.num;
              const canJump = item.num < step && !isProcessing;

              return (
                <button
                  key={item.num}
                  type="button"
                  disabled={!canJump}
                  onClick={() => {
                    if (canJump) setStep(item.num);
                  }}
                  className={`p-2.5 sm:p-3 rounded-xl border text-left transition-colors ${
                    canJump ? 'cursor-pointer hover:border-[#FFC83D]' : 'cursor-default'
                  } ${
                    isCurrent
                      ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : isDone
                        ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-[#FFC83D] text-[#14213D] dark:bg-[#14213D] dark:text-[#FFC83D]'
                          : isDone
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isDone ? <Check className="w-3 h-3" /> : item.num}
                    </span>
                    <span className="text-xs font-bold truncate">{item.label}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* LANGKAH 1: PILIH METODE */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-bold text-[#14213D] dark:text-white mb-1">
                  Langkah 1 dari 3 — Pilih Jenis Pembayaran
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Klik salah satu metode di bawah untuk melanjutkan ke pemilihan bank atau dompet digital.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setChannelType('bank');
                    setStep(2);
                  }}
                  className={`p-4 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-between gap-3 ${
                    channelType === 'bank'
                      ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : 'border-slate-200 dark:border-slate-700 hover:border-[#FFC83D] hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Building2 className="w-4 h-4 shrink-0" />
                      <span>Transfer Bank Indonesia</span>
                    </div>
                    <p
                      className={`text-xs ${
                        channelType === 'bank'
                          ? 'text-slate-200 dark:text-[#14213D]/80'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Virtual Account BCA, BRI, Mandiri, BNI, BSI, Bank Jatim, dan bank lainnya lewat m-Banking, ATM, atau Internet Banking.
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      channelType === 'bank'
                        ? 'text-[#FFC83D] dark:text-[#14213D]'
                        : 'text-[#D99B00] dark:text-[#FFC83D]'
                    }`}
                  >
                    <span>Pilih Bank & Lanjut</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setChannelType('ewallet');
                    setStep(2);
                  }}
                  className={`p-4 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-between gap-3 ${
                    channelType === 'ewallet'
                      ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : 'border-slate-200 dark:border-slate-700 hover:border-[#FFC83D] hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Smartphone className="w-4 h-4 shrink-0" />
                      <span>QRIS & E-Wallet</span>
                    </div>
                    <p
                      className={`text-xs ${
                        channelType === 'ewallet'
                          ? 'text-slate-200 dark:text-[#14213D]/80'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Scan QRIS atau bayar instan lewat GoPay, OVO, DANA, ShopeePay, dan LinkAja.
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      channelType === 'ewallet'
                        ? 'text-[#FFC83D] dark:text-[#14213D]'
                        : 'text-[#D99B00] dark:text-[#FFC83D]'
                    }`}
                  >
                    <span>Pilih QRIS / E-Wallet</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* LANGKAH 2: PILIH BANK & JALUR TRANSFER / E-WALLET */}
          {step === 2 && (
            <div className="space-y-5">
              {channelType === 'bank' ? (
                <>
                  <div>
                    <p className="text-sm font-bold text-[#14213D] dark:text-white mb-1">
                      Langkah 2 dari 3 — Pilih Bank & Cara Transfer
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Pilih bank yang Anda gunakan lalu tentukan cara transfernya.
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                      A. Pilih Bank di Indonesia:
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
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-xs font-bold text-[#14213D] dark:text-white truncate">
                                {bank.singkatan}
                              </p>
                              {active && (
                                <Check className="w-3.5 h-3.5 text-[#D99B00] dark:text-[#FFC83D] shrink-0" />
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {bank.kategori}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                      B. Pilih Cara Transfer Lewat {selectedBank.singkatan}:
                    </p>
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      {BANK_CHANNELS.map((ch) => {
                        const active = ch.id === bankChannel;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setBankChannel(ch.id)}
                            className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2 text-xs font-bold">
                              {ch.id === 'mbanking' ? (
                                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                              ) : ch.id === 'atm' ? (
                                <Landmark className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <Globe className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{ch.label}</span>
                            </div>
                            <p
                              className={`text-[11px] mt-1 ${
                                active
                                  ? 'text-slate-200 dark:text-[#14213D]/80'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {ch.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-sm font-bold text-[#14213D] dark:text-white mb-1">
                      Langkah 2 dari 3 — Pilih QRIS atau Dompet Digital
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Pilih QRIS untuk scan dari aplikasi apa saja, atau pilih dompet digital Anda.
                    </p>
                  </div>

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

                  {isNonQrisWallet && (
                    <div className="max-w-sm p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                      <label className="block text-xs font-bold text-[#14213D] dark:text-slate-200 mb-1.5">
                        Nomor HP Terdaftar di {selectedWallet.nama}
                      </label>
                      <input
                        type="tel"
                        value={ewalletPhone}
                        onChange={(e) => setEwalletPhone(e.target.value)}
                        placeholder="08xxxxxxxxxx"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-mono-num text-[#14213D] dark:text-white"
                      />
                    </div>
                  )}
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>

                <button
                  type="button"
                  onClick={handleGoToStep3}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer transition-colors"
                >
                  <span>Lanjut ke Instruksi Bayar</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* LANGKAH 3: INSTRUKSI TRANSFER STEP BY STEP & KONFIRMASI */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-bold text-[#14213D] dark:text-white mb-1">
                  Langkah 3 dari 3 — Ikuti Panduan & Konfirmasi Pembayaran
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Metode terpilih: <strong className="text-[#14213D] dark:text-[#FFC83D]">{paymentMethodLabel}</strong>
                </p>
              </div>

              {channelType === 'bank' ? (
                <div className="space-y-4">
                  {/* Nomor Virtual Account & Nominal */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Nomor Virtual Account {selectedBank.nama}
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

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Nama Tujuan: <strong className="text-[#14213D] dark:text-white">GigKampus Escrow Indonesia</strong>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Total Transfer:{' '}
                          <strong className="font-mono-num text-sm text-[#14213D] dark:text-[#FFC83D]">
                            {formatRupiah(totalBayar)}
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyAmount}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        {copiedAmount ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Nominal Disalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Salin Nominal</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Panduan Step by Step Transfer Bank */}
                  <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-2.5">
                    <p className="text-xs font-extrabold text-[#14213D] dark:text-[#FFC83D]">
                      Panduan Step by Step ({selectedBank.singkatan} · {selectedBankChannelMeta.label}):
                    </p>
                    <ol className="space-y-2">
                      {bankSteps.map((text, idx) => {
                        const checked = checkedGuideSteps.includes(idx);
                        return (
                          <li key={idx}>
                            <button
                              type="button"
                              onClick={() => handleToggleGuideStep(idx)}
                              className={`w-full text-left flex items-start gap-2.5 p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-200'
                                  : 'bg-white dark:bg-slate-900/60 border-amber-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <span
                                className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                                  checked
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-[#14213D] text-[#FFC83D]'
                                }`}
                              >
                                {checked ? <Check className="w-3 h-3" /> : idx + 1}
                              </span>
                              <span className="leading-relaxed">{text}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  {selectedWallet.id === 'qris' ? (
                    <div className="w-24 h-24 rounded-xl bg-white p-2 border border-slate-200 flex items-center justify-center shrink-0">
                      <svg
                        viewBox="0 0 36 36"
                        className="w-full h-full text-[#14213D]"
                        aria-label="Kode QRIS Simulasi"
                      >
                        <rect x="2" y="2" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2" />
                        <rect x="5" y="5" width="4" height="4" fill="currentColor" />
                        <rect x="24" y="2" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2" />
                        <rect x="27" y="5" width="4" height="4" fill="currentColor" />
                        <rect x="2" y="24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2" />
                        <rect x="5" y="27" width="4" height="4" fill="currentColor" />
                        <rect x="15" y="4" width="3" height="3" fill="currentColor" />
                        <rect x="19" y="8" width="3" height="3" fill="currentColor" />
                        <rect x="15" y="15" width="6" height="6" fill="#FFC83D" />
                        <rect x="4" y="16" width="4" height="4" fill="currentColor" />
                        <rect x="10" y="15" width="3" height="3" fill="currentColor" />
                        <rect x="24" y="16" width="4" height="4" fill="currentColor" />
                        <rect x="30" y="18" width="4" height="4" fill="currentColor" />
                        <rect x="16" y="24" width="4" height="4" fill="currentColor" />
                        <rect x="22" y="25" width="3" height="5" fill="currentColor" />
                        <rect x="28" y="28" width="6" height="6" fill="currentColor" />
                      </svg>
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                      <Smartphone className="w-8 h-8 text-[#14213D] dark:text-[#FFC83D]" />
                    </div>
                  )}

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 flex-1">
                    <p className="font-bold text-sm text-[#14213D] dark:text-white">
                      {selectedWallet.nama} — GigKampus Escrow Indonesia
                    </p>
                    {isNonQrisWallet && (
                      <p>
                        Nomor terdaftar: <strong className="font-mono-num">{cleanPhone}</strong>
                      </p>
                    )}
                    <p>
                      Nominal tagihan:{' '}
                      <strong className="font-mono-num text-[#14213D] dark:text-[#FFC83D]">
                        {formatRupiah(totalBayar)}
                      </strong>
                    </p>
                    <p>
                      {selectedWallet.keterangan}. Setelah selesai, klik{' '}
                      <strong>Konfirmasi Sudah Bayar</strong> di bawah.
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Ganti {channelType === 'bank' ? 'Bank' : 'Dompet'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handlePayNow}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] disabled:opacity-60 text-[#14213D] font-bold text-sm sm:text-base cursor-pointer transition-colors"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Memverifikasi transfer...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {channelType === 'bank'
                            ? `Konfirmasi Sudah Transfer (${selectedBank.singkatan})`
                            : `Konfirmasi Sudah Bayar (${selectedWallet.nama})`}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => {
                    const res = simulatePaymentFailed(job.id);
                    showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-60 cursor-pointer"
                >
                  Simulasikan pembayaran gagal/kedaluwarsa
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
          Menunggu klien menyelesaikan simulasi pembayaran melalui Bank Indonesia / QRIS sebelum pengerjaan dimulai.
        </p>
      )}
    </div>
  );
}


