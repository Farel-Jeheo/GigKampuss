import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Scale,
  Settings,
  Wallet,
  XCircle,
} from 'lucide-react';
import { DatabaseSchema, DisputeDecision, PlatformSettings, WithdrawalStatus } from '../types';
import {
  adminResolveDispute,
  adminUpdatePlatformSettings,
  adminUpdateWithdrawalStatus,
  adminVerifyKtm,
  formatRupiah,
  formatTanggal,
} from '../db/businessLogic';
import {
  SafeImage,
  VerificationStatusLabel,
  WithdrawalStatusLabel,
} from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';

interface AdminDashboardPageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
}

export function AdminDashboardPage({ db, navigate }: AdminDashboardPageProps) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'ktm' | 'sengketa' | 'pencairan' | 'pengaturan' | 'log'>('ktm');

  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  // KTM rejection reasons per freelancerId
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  // Dispute resolution inputs per disputeId
  const [disputeDecisions, setDisputeDecisions] = useState<Record<string, DisputeDecision>>({});
  const [disputeSplitPct, setDisputeSplitPct] = useState<Record<string, number>>({});
  const [disputeReasons, setDisputeReasons] = useState<Record<string, string>>({});

  // Platform settings form
  const [settingsForm, setSettingsForm] = useState<PlatformSettings>({ ...db.settings });

  useEffect(() => {
    setSettingsForm({ ...db.settings });
  }, [db.settings]);

  if (!currentUser || currentUser.peran !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <h1 className="text-xl font-bold text-[#14213D] dark:text-white">
            Akses Terbatas — Khusus Admin
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Halaman ini hanya dapat dibuka oleh akun Admin. Silakan keluar dan masuk menggunakan akun Admin.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-5 px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-sm font-semibold cursor-pointer"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  const ktmQueue = db.freelancerProfiles.filter((p) => p.fotoKtm);
  const pendingKtmCount = db.freelancerProfiles.filter((p) => p.statusVerifikasi === 'menunggu').length;
  const openDisputesCount = db.disputes.filter((d) => d.status === 'terbuka').length;
  const pendingWithdrawalsCount = db.withdrawals.filter((w) => w.status !== 'berhasil').length;

  const tabs = [
    { id: 'ktm' as const, label: `Verifikasi KTM (${pendingKtmCount})`, icon: <BadgeCheck className="w-4 h-4" /> },
    { id: 'sengketa' as const, label: `Sengketa (${openDisputesCount})`, icon: <Scale className="w-4 h-4" /> },
    { id: 'pencairan' as const, label: `Pencairan (${pendingWithdrawalsCount})`, icon: <Wallet className="w-4 h-4" /> },
    { id: 'pengaturan' as const, label: 'Pengaturan', icon: <Settings className="w-4 h-4" /> },
    { id: 'log' as const, label: `Log Admin (${db.adminLogs.length})`, icon: <ClipboardList className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14213D] dark:text-white">
          Dashboard Admin GigKampus
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Kelola verifikasi mahasiswa, penengah sengketa, pencairan saldo, dan aturan biaya platform.
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: ANTREAN VERIFIKASI KTM */}
      {tab === 'ktm' && (
        <div className="space-y-4">
          {ktmQueue.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
              Belum ada foto KTM yang diunggah mahasiswa.
            </div>
          ) : (
            ktmQueue
              .sort((a, b) => (a.statusVerifikasi === 'menunggu' ? -1 : b.statusVerifikasi === 'menunggu' ? 1 : 0))
              .map((prof) => {
                const fl = db.users.find((u) => u.id === prof.userId);
                if (!fl) return null;
                return (
                  <div
                    key={prof.userId}
                    className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 grid md:grid-cols-12 gap-6 items-center"
                  >
                    <div className="md:col-span-4">
                      <SafeImage
                        src={prof.fotoKtm}
                        alt={`Foto KTM ${fl.nama}`}
                        className="w-full h-44 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                      />
                    </div>
                    <div className="md:col-span-8 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-lg font-bold text-[#14213D] dark:text-white">
                            {fl.nama}
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {fl.noHp} · {prof.lokasi} · Keahlian: {prof.keahlian.join(', ')}
                          </p>
                          {(prof.kampus || prof.nim) && (
                            <p className="text-xs font-medium text-slate-700 dark:text-slate-200 mt-0.5">
                              {prof.kampus || '-'}
                              {prof.jurusan ? ` (${prof.jurusan})` : ''}
                              {prof.nim ? ` · NIM: ${prof.nim}` : ''}
                            </p>
                          )}
                        </div>
                        <VerificationStatusLabel status={prof.statusVerifikasi} />
                      </div>

                      {prof.alasanTolak && (
                        <p className="text-xs text-rose-600 dark:text-rose-400">
                          Alasan ditolak sebelumnya: {prof.alasanTolak}
                        </p>
                      )}

                      <div className="pt-2 flex flex-col sm:flex-row gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            const res = adminVerifyKtm(currentUser.id, prof.userId, true);
                            showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Setujui KTM</span>
                        </button>

                        <div className="flex-1 flex gap-2">
                          <input
                            type="text"
                            value={rejectReasons[prof.userId] || ''}
                            onChange={(e) =>
                              setRejectReasons({ ...rejectReasons, [prof.userId]: e.target.value })
                            }
                            placeholder="Alasan penolakan (wajib jika ditolak)..."
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const res = adminVerifyKtm(
                                currentUser.id,
                                prof.userId,
                                false,
                                rejectReasons[prof.userId]
                              );
                              showToast(res.message || res.error || '', res.ok ? 'info' : 'error');
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer whitespace-nowrap"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Tolak</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}

      {/* TAB 2: ANTREAN SENGKETA */}
      {tab === 'sengketa' && (
        <div className="space-y-4">
          {db.disputes.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
              Belum ada laporan sengketa. Sengketa dapat diajukan dari halaman pekerjaan yang sedang berjalan.
            </div>
          ) : (
            db.disputes.map((dsp) => {
              const job = db.jobs.find((j) => j.id === dsp.jobId);
              const pelapor = db.users.find((u) => u.id === dsp.pelaporId);
              const klien = job ? db.users.find((u) => u.id === job.klienId) : null;
              const fl = job?.freelancerId ? db.users.find((u) => u.id === job.freelancerId) : null;
              const jobComments = job ? db.comments.filter((c) => c.jobId === job.id) : [];
              const selectedDecision = disputeDecisions[dsp.id] || 'ke_freelancer';
              const splitPct = disputeSplitPct[dsp.id] ?? 50;

              return (
                <div
                  key={dsp.id}
                  className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold mb-1 ${
                          dsp.status === 'terbuka'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                        }`}
                      >
                        {dsp.status === 'terbuka' ? 'Sengketa Terbuka' : 'Sudah Diputuskan'}
                      </span>
                      <h2 className="text-lg font-bold text-[#14213D] dark:text-white">
                        {job?.kategori} — {job?.brief.hasilAkhir}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Pelapor: <strong>{pelapor?.nama}</strong> · Klien: {klien?.nama} · Mahasiswa:{' '}
                        {fl?.nama} · Nilai: {job ? formatRupiah(job.brief.budget) : '-'}
                      </p>
                    </div>
                    {job && (
                      <button
                        type="button"
                        onClick={() => navigate(`/job/${job.id}`)}
                        className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer"
                      >
                        Buka halaman pekerjaan
                      </button>
                    )}
                  </div>

                  {/* Detail Alasan, Bukti, Brief, Komentar, Hasil Kerja */}
                  <div className="grid md:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-2 md:space-y-0">
                    <div className="space-y-2">
                      <p>
                        <strong>Alasan Sengketa:</strong> {dsp.alasan}
                      </p>
                      <p>
                        <strong>Bukti Keterangan:</strong> {dsp.bukti.teks}
                      </p>
                      {dsp.bukti.gambar && (
                        <SafeImage
                          src={dsp.bukti.gambar}
                          alt="Bukti sengketa"
                          className="w-full max-h-40 object-contain rounded-lg border border-slate-200 dark:border-slate-700"
                        />
                      )}
                    </div>
                    <div className="space-y-2">
                      <p>
                        <strong>Brief Kesepakatan:</strong> {job?.brief.hasilAkhir} (Tenggat {job?.brief.tenggatHari} hari, Revisi {job?.brief.jumlahRevisi}x)
                      </p>
                      <p>
                        <strong>Hasil Kerja Terunggah:</strong> {job?.hasilKerja.length || 0} item
                      </p>
                      <p>
                        <strong>Komentar Diskusi:</strong> {jobComments.length} pesan tercatat
                      </p>
                    </div>
                  </div>

                  {dsp.status === 'terbuka' ? (
                    <div className="pt-2 space-y-3 border-t border-slate-200 dark:border-slate-700">
                      <p className="text-xs font-bold text-[#14213D] dark:text-white">
                        Keputusan Admin (Dana akan otomatis diproses & alasan dikirim ke kedua pihak):
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            { val: 'ke_freelancer', label: 'Teruskan ke Freelancer' },
                            { val: 'ke_klien', label: 'Kembalikan ke Klien' },
                            { val: 'dibagi', label: 'Bagi Persentase' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() =>
                              setDisputeDecisions({ ...disputeDecisions, [dsp.id]: opt.val })
                            }
                            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                              selectedDecision === opt.val
                                ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D]'
                                : 'border border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {selectedDecision === 'dibagi' && (
                        <div className="flex items-center gap-3">
                          <label className="text-xs font-semibold">
                            Persentase untuk Freelancer (%):
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={99}
                            value={splitPct}
                            onChange={(e) =>
                              setDisputeSplitPct({
                                ...disputeSplitPct,
                                [dsp.id]: Number(e.target.value),
                              })
                            }
                            className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-xs"
                          />
                          <span className="text-xs text-slate-500">
                            (Klien: {100 - splitPct}%)
                          </span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={disputeReasons[dsp.id] || ''}
                          onChange={(e) =>
                            setDisputeReasons({ ...disputeReasons, [dsp.id]: e.target.value })
                          }
                          placeholder="Wajib tulis alasan keputusan admin untuk klien & mahasiswa..."
                          className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const res = adminResolveDispute(
                              currentUser.id,
                              dsp.id,
                              selectedDecision,
                              splitPct,
                              disputeReasons[dsp.id] || ''
                            );
                            showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                          }}
                          className="px-5 py-2.5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          Putuskan Sengketa
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs">
                      <strong>Keputusan:</strong> {dsp.keputusan}
                      {dsp.persentaseFreelancer ? ` (${dsp.persentaseFreelancer}% Freelancer)` : ''} ·{' '}
                      <strong>Alasan:</strong> "{dsp.alasanKeputusan}"
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: ANTREAN PENCAIRAN */}
      {tab === 'pencairan' && (
        <div className="space-y-4">
          {db.withdrawals.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
              Belum ada pengajuan pencairan saldo.
            </div>
          ) : (
            db.withdrawals.map((w) => {
              const fl = db.users.find((u) => u.id === w.freelancerId);
              return (
                <div
                  key={w.id}
                  className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2.5 mb-1">
                      <h3 className="font-bold text-base text-[#14213D] dark:text-white">
                        {fl?.nama || w.freelancerId}
                      </h3>
                      <WithdrawalStatusLabel status={w.status} />
                    </div>
                    <p className="font-mono-num text-lg font-extrabold text-[#14213D] dark:text-[#FFC83D]">
                      {formatRupiah(w.nominal)}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      Tujuan: {w.tujuan} · {formatTanggal(w.waktu)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(['diajukan', 'diproses', 'berhasil'] as WithdrawalStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={w.status === st}
                        onClick={() => {
                          const res = adminUpdateWithdrawalStatus(currentUser.id, w.id, st);
                          showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
                        }}
                        className={`px-3.5 py-2 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                          w.status === st
                            ? 'bg-[#14213D] text-white dark:bg-[#FFC83D] dark:text-[#14213D] cursor-default'
                            : 'border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: PENGATURAN PLATFORM */}
      {tab === 'pengaturan' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = adminUpdatePlatformSettings(currentUser.id, settingsForm);
            showToast(res.message || res.error || '', res.ok ? 'success' : 'error');
          }}
          className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-2xl space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-[#14213D] dark:text-white">
              Pengaturan Biaya & Batas Transaksi
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Perubahan yang disimpan langsung berlaku di seluruh form pesanan, pembayaran, dan pencairan.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Komisi Freelancer (%)
              </label>
              <input
                type="number"
                value={settingsForm.komisiPersen}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, komisiPersen: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Biaya Layanan Klien (%)
              </label>
              <input
                type="number"
                value={settingsForm.biayaLayananPersen}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    biayaLayananPersen: Number(e.target.value),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Budget Minimum (Rp)</label>
              <input
                type="number"
                step={5000}
                value={settingsForm.budgetMin}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, budgetMin: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Budget Maksimum (Rp)</label>
              <input
                type="number"
                step={10000}
                value={settingsForm.budgetMax}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, budgetMax: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Minimal Penarikan (Rp)</label>
              <input
                type="number"
                step={5000}
                value={settingsForm.minPenarikan}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, minPenarikan: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer"
          >
            Simpan Pengaturan
          </button>
        </form>
      )}

      {/* TAB 5: LOG TINDAKAN ADMIN */}
      {tab === 'log' && (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-lg font-bold text-[#14213D] dark:text-white mb-4">
            Catatan Aktivitas Admin ({db.adminLogs.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {db.adminLogs.map((log) => {
              const adm = db.users.find((u) => u.id === log.adminId);
              return (
                <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-bold text-[#14213D] dark:text-[#FFC83D]">
                      {adm?.nama || log.adminId}:
                    </span>{' '}
                    <span className="text-slate-700 dark:text-slate-200">{log.tindakan}</span>
                  </div>
                  <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                    {formatTanggal(log.waktu)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
