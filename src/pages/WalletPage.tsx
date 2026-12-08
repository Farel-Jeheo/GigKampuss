import React, { useEffect, useState } from 'react';
import { ArrowDownToLine, Building2, Smartphone, Wallet } from 'lucide-react';
import { DatabaseSchema } from '../types';
import { INDONESIAN_BANKS, INDONESIAN_EWALLETS } from '../db/paymentMethods';
import {
  formatRupiah,
  formatTanggal,
  requestFreelancerWithdrawal,
} from '../db/businessLogic';
import { WithdrawalStatusLabel } from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';

interface WalletPageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
}

export function WalletPage({ db, navigate }: WalletPageProps) {
  const { showToast } = useToast();
  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;
  const profile = currentUser
    ? db.freelancerProfiles.find((p) => p.userId === currentUser.id) || null
    : null;

  const [nominal, setNominal] = useState<number>(db.settings.minPenarikan);
  const [payoutType, setPayoutType] = useState<'bank' | 'ewallet'>('bank');
  const [selectedBankId, setSelectedBankId] = useState<string>('bca');
  const [selectedEwalletId, setSelectedEwalletId] = useState<string>('gopay');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState(currentUser?.nama || '');

  useEffect(() => {
    if (currentUser?.nama) {
      setAccountName(currentUser.nama);
    }
  }, [currentUser?.id, currentUser?.nama]);

  const withdrawableEwallets = INDONESIAN_EWALLETS.filter((w) => w.id !== 'qris');

  if (!currentUser || currentUser.peran !== 'freelancer' || !profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <h1 className="text-xl font-bold">Halaman Saldo khusus Mahasiswa Freelancer</h1>
          <button
            type="button"
            onClick={() => navigate('/login?role=freelancer')}
            className="mt-5 px-5 py-2.5 rounded-xl bg-[#FFC83D] text-[#14213D] font-bold text-sm cursor-pointer"
          >
            Masuk sebagai Mahasiswa
          </button>
        </div>
      </div>
    );
  }

  // Earnings per completed job where payment was released
  const earnedJobs = db.jobs
    .filter((j) => j.freelancerId === currentUser.id && j.status === 'Selesai')
    .map((job) => {
      const payment = db.payments.find((p) => p.jobId === job.id);
      const dispute = db.disputes.find((d) => d.jobId === job.id && d.status === 'diputuskan');
      const hargaBase = payment ? payment.harga : job.brief.budget;
      let grossForFl = hargaBase;
      if (dispute?.keputusan === 'ke_klien') grossForFl = 0;
      if (dispute?.keputusan === 'dibagi' && dispute.persentaseFreelancer) {
        grossForFl = Math.round((hargaBase * dispute.persentaseFreelancer) / 100);
      }
      const komisi = Math.round((grossForFl * db.settings.komisiPersen) / 100);
      const bersih = Math.round(grossForFl - komisi);
      return { job, harga: grossForFl, komisi, bersih };
    });

  const myWithdrawals = db.withdrawals
    .filter((w) => w.freelancerId === currentUser.id)
    .sort((a, b) => b.waktu - a.waktu);

  const handleWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNum = accountNumber.replace(/\D/g, '');
    if (cleanNum.length < 8) {
      showToast(
        payoutType === 'bank'
          ? 'Masukkan nomor rekening bank yang valid (minimal 8 angka).'
          : 'Masukkan nomor HP e-wallet yang valid (minimal 8 angka).',
        'error'
      );
      return;
    }
    const owner = accountName.trim() || currentUser.nama;
    let formattedTujuan = '';
    if (payoutType === 'bank') {
      const bank = INDONESIAN_BANKS.find((b) => b.id === selectedBankId) || INDONESIAN_BANKS[0];
      formattedTujuan = `${bank.nama} (${bank.kode}) — ${cleanNum} a.n. ${owner}`;
    } else {
      const wallet =
        withdrawableEwallets.find((w) => w.id === selectedEwalletId) || withdrawableEwallets[0];
      formattedTujuan = `${wallet.nama} — ${cleanNum} a.n. ${owner}`;
    }

    const res = requestFreelancerWithdrawal(currentUser.id, Number(nominal), formattedTujuan);
    if (!res.ok) {
      showToast(res.error || 'Penarikan gagal.', 'error');
      return;
    }
    setAccountNumber('');
    showToast(res.message || 'Pengajuan penarikan dikirim!', 'success');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="bg-[#14213D] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-[#FFC83D]" />
            <span>Saldo Siap Tarik (Simulasi)</span>
          </p>
          <p className="mt-1 font-mono-num text-3xl sm:text-4xl font-extrabold text-[#FFC83D]">
            {formatRupiah(profile.saldo)}
          </p>
          <p className="mt-2 text-xs text-slate-300">
            Potongan komisi platform saat ini: {db.settings.komisiPersen}% · Minimal penarikan:{' '}
            {formatRupiah(db.settings.minPenarikan)}
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Form Tarik Dana */}
        <div className="lg:col-span-5 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2 mb-2">
            <ArrowDownToLine className="w-5 h-5 text-[#D99B00] dark:text-[#FFC83D]" />
            <span>Ajukan Pencairan Saldo</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Mode simulasi, tidak ada uang sungguhan yang ditransfer.
          </p>
          <form onSubmit={handleWithdraw} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Nominal Penarikan (Rp)</label>
              <input
                type="number"
                min={db.settings.minPenarikan}
                step={5000}
                value={nominal}
                onChange={(e) => setNominal(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Min {formatRupiah(db.settings.minPenarikan)} · Saldo Anda {formatRupiah(profile.saldo)}
              </p>
            </div>

            <div>
              <span className="block text-xs font-semibold mb-1.5">Tujuan Pencairan</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayoutType('bank')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    payoutType === 'bank'
                      ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Bank Indonesia</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayoutType('ewallet')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    payoutType === 'ewallet'
                      ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>E-Wallet</span>
                </button>
              </div>
            </div>

            {payoutType === 'bank' ? (
              <div>
                <label className="block text-xs font-semibold mb-1.5">Pilih Bank di Indonesia</label>
                <select
                  value={selectedBankId}
                  onChange={(e) => setSelectedBankId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                >
                  {INDONESIAN_BANKS.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.nama} (Kode {bank.kode}) — {bank.kategori}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold mb-1.5">Pilih E-Wallet</label>
                <select
                  value={selectedEwalletId}
                  onChange={(e) => setSelectedEwalletId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                >
                  {withdrawableEwallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nama}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {payoutType === 'bank' ? 'Nomor Rekening' : 'Nomor HP E-Wallet'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={payoutType === 'bank' ? 'Masukkan nomor rekening' : 'Masukkan nomor HP (08...)'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Nama Pemilik Rekening / Akun</label>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Nama sesuai buku tabungan / e-wallet"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer transition-colors"
            >
              Tarik Dana Sekarang
            </button>
          </form>
        </div>

        {/* Riwayat Penarikan */}
        <div className="lg:col-span-7 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-lg font-bold text-[#14213D] dark:text-white mb-4">
            Riwayat Penarikan ({myWithdrawals.length})
          </h2>
          {myWithdrawals.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Belum ada pengajuan penarikan saldo.
            </p>
          ) : (
            <div className="space-y-3">
              {myWithdrawals.map((w) => (
                <div
                  key={w.id}
                  className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-mono-num font-bold text-base text-[#14213D] dark:text-white">
                      {formatRupiah(w.nominal)}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{w.tujuan}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{formatTanggal(w.waktu)}</p>
                  </div>
                  <WithdrawalStatusLabel status={w.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Riwayat Pendapatan per Pekerjaan */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-lg font-bold text-[#14213D] dark:text-white mb-4">
          Riwayat Pendapatan per Pekerjaan ({earnedJobs.length})
        </h2>
        {earnedJobs.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pendapatan akan masuk ke sini setelah pekerjaan disetujui klien dan berstatus Selesai.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Pekerjaan</th>
                  <th className="py-2.5 pr-4 text-right">Harga</th>
                  <th className="py-2.5 pr-4 text-right">Komisi</th>
                  <th className="py-2.5 text-right">Pendapatan Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {earnedJobs.map(({ job, harga, komisi, bersih }) => (
                  <tr key={job.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/job/${job.id}`)}
                        className="font-semibold text-[#14213D] dark:text-white hover:underline cursor-pointer text-left"
                      >
                        {job.kategori} — {job.brief.hasilAkhir}
                      </button>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono-num">{formatRupiah(harga)}</td>
                    <td className="py-3 pr-4 text-right font-mono-num text-rose-600 dark:text-rose-400">
                      -{formatRupiah(komisi)}
                    </td>
                    <td className="py-3 text-right font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                      {formatRupiah(bersih)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
