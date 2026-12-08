import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sun,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { DatabaseSchema, UserRole } from '../types';
import {
  loginExistingUser,
  loginWithGoogleEmail,
  registerOrLoginByPhone,
  registerWithGoogleEmail,
} from '../db/businessLogic';
import { resetDemoData } from '../db/database';
import { useToast } from '../components/ToastContext';
import { SafeImage } from '../components/StatusBadge';

interface LoginPageProps {
  db: DatabaseSchema;
  navigate: (path: string) => void;
  defaultRole?: UserRole;
  nextPath?: string;
  darkMode: boolean;
  toggleDarkMode: () => void;
}

export function LoginPage({
  db,
  navigate,
  defaultRole = 'klien',
  nextPath,
  darkMode,
  toggleDarkMode,
}: LoginPageProps) {
  const { showToast } = useToast();
  const [authTab, setAuthTab] = useState<'masuk' | 'daftar'>(
    defaultRole === 'freelancer' ? 'daftar' : 'masuk'
  );
  // Metode utama: 'google' (Akun Google + Kata Sandi), Fitur sampingan: 'otp' (Nomor HP + OTP)
  const [authMethod, setAuthMethod] = useState<'google' | 'otp'>('google');

  // Step halaman baru untuk pembuatan kata sandi saat Daftar Akun
  const [daftarStep, setDaftarStep] = useState<'info' | 'password'>('info');

  // State Akun Google & Kata Sandi
  const [email, setEmail] = useState('');
  const [kataSandi, setKataSandi] = useState('');
  const [konfirmasiSandi, setKonfirmasiSandi] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // State pendaftaran
  const [namaBaru, setNamaBaru] = useState('');
  const [namaUsaha, setNamaUsaha] = useState('');
  const [peranBaru, setPeranBaru] = useState<UserRole>(
    defaultRole === 'freelancer' ? 'freelancer' : 'klien'
  );

  // State fitur sampingan Nomor HP + OTP
  const [otpStep, setOtpStep] = useState<'phone' | 'otp' | 'register'>('phone');
  const [noHp, setNoHp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpExpiresAt, setOtpExpiresAt] = useState(0);
  const [resendAvailableAt, setResendAvailableAt] = useState(0);
  const [nowTick, setNowTick] = useState(Date.now());

  const [errorMsg, setErrorMsg] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const switchTab = (tab: 'masuk' | 'daftar') => {
    setAuthTab(tab);
    setDaftarStep('info');
    setOtpStep('phone');
    setErrorMsg('');
    setOtpInput('');
    setKataSandi('');
    setKonfirmasiSandi('');
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = loginWithGoogleEmail(email, kataSandi);
    if (!res.ok) {
      setErrorMsg(res.error || 'Gagal masuk.');
      return;
    }
    showToast(res.message || 'Berhasil masuk.', 'success');
    navigate(nextPath || '/');
  };

  const handleDaftarNextToPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!namaBaru.trim()) {
      setErrorMsg('Isi nama lengkap Anda terlebih dahulu.');
      return;
    }
    if (peranBaru === 'klien' && !namaUsaha.trim()) {
      setErrorMsg('Isi nama usaha UMKM Anda terlebih dahulu.');
      return;
    }
    const cleanAccount = email.trim().toLowerCase();
    if (!cleanAccount) {
      setErrorMsg('Masukkan nama akun Google Anda terlebih dahulu.');
      return;
    }
    const existing = db.users.find((u) => u.email?.toLowerCase() === cleanAccount);
    if (existing) {
      setErrorMsg(`Akun "${email.trim()}" sudah terdaftar. Silakan masuk melalui tab "Masuk".`);
      return;
    }

    setKataSandi('');
    setKonfirmasiSandi('');
    setDaftarStep('password');
  };

  const handleDaftarComplete = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!kataSandi.trim()) {
      setErrorMsg('Masukkan sandi terlebih dahulu.');
      return;
    }
    if (kataSandi !== konfirmasiSandi) {
      setErrorMsg('Konfirmasi sandi tidak cocok. Periksa kembali.');
      return;
    }

    const res = registerWithGoogleEmail(
      namaBaru,
      email,
      kataSandi,
      peranBaru,
      peranBaru === 'klien' ? namaUsaha : undefined
    );
    if (!res.ok) {
      setErrorMsg(res.error || 'Gagal mendaftar.');
      return;
    }
    showToast(res.message || 'Akun berhasil dibuat!', 'success');
    navigate(nextPath || '/');
  };

  // --- Fitur Sampingan: Nomor HP + OTP ---
  const issueOtp = () => {
    const clean = noHp.replace(/\s+/g, '');
    if (!/^08\d{7,12}$/.test(clean)) {
      setErrorMsg('Masukkan nomor HP Indonesia yang valid (diawali 08, minimal 9 digit).');
      return;
    }

    const existing = db.users.find((u) => u.noHp === clean);
    if (authTab === 'daftar' && existing) {
      setErrorMsg(
        `Nomor HP ${clean} sudah terdaftar atas nama ${existing.nama}. Silakan pindah ke tab "Masuk".`
      );
      return;
    }
    if (authTab === 'daftar' && !namaBaru.trim()) {
      setErrorMsg('Isi nama lengkap Anda terlebih dahulu sebelum meminta OTP.');
      return;
    }
    if (authTab === 'daftar' && peranBaru === 'klien' && !namaUsaha.trim()) {
      setErrorMsg('Isi nama usaha UMKM Anda terlebih dahulu sebelum meminta OTP.');
      return;
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const now = Date.now();
    setGeneratedOtp(code);
    setOtpExpiresAt(now + 2 * 60 * 1000);
    setResendAvailableAt(now + 30 * 1000);
    setOtpInput('');
    setErrorMsg('');
    setOtpStep('otp');
    showToast(`Kode OTP demo: ${code}`, 'info');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (Date.now() > otpExpiresAt) {
      setErrorMsg(
        'Kode OTP sudah kedaluwarsa (melewati 2 menit). Klik "Kirim ulang OTP" untuk kode baru.'
      );
      return;
    }
    if (otpInput.trim() !== generatedOtp) {
      setErrorMsg('Kode OTP salah. Periksa kembali 6 angka yang tampil di kotak kuning di atas.');
      return;
    }

    const clean = noHp.replace(/\s+/g, '');
    const existing = db.users.find((u) => u.noHp === clean);
    if (existing) {
      const res = loginExistingUser(existing.id);
      if (res.ok) {
        showToast(res.message || 'Berhasil masuk.', 'success');
        navigate(nextPath || '/');
      }
      return;
    }

    if (authTab === 'daftar' && namaBaru.trim()) {
      const fullName =
        peranBaru === 'klien' && namaUsaha.trim()
          ? `${namaBaru.trim()} (${namaUsaha.trim()})`
          : namaBaru.trim();
      const res = registerOrLoginByPhone(noHp, fullName, peranBaru);
      if (!res.ok) {
        setErrorMsg(res.error || 'Gagal mendaftar.');
        return;
      }
      showToast(res.message || 'Akun berhasil dibuat!', 'success');
      navigate(nextPath || '/');
      return;
    }

    setOtpStep('register');
  };

  const handleOtpRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (peranBaru === 'klien' && !namaUsaha.trim()) {
      setErrorMsg('Isi nama usaha UMKM Anda.');
      return;
    }
    const fullName =
      peranBaru === 'klien' && namaUsaha.trim()
        ? `${namaBaru.trim()} (${namaUsaha.trim()})`
        : namaBaru.trim();
    const res = registerOrLoginByPhone(noHp, fullName, peranBaru);
    if (!res.ok) {
      setErrorMsg(res.error || 'Gagal mendaftar.');
      return;
    }
    showToast(res.message || 'Akun berhasil dibuat!', 'success');
    navigate(nextPath || '/');
  };

  const handleResetDemo = () => {
    resetDemoData();
    setConfirmResetOpen(false);
    setAuthMethod('google');
    setDaftarStep('info');
    setOtpStep('phone');
    setErrorMsg('');
    showToast('Data demo berhasil direset ke kondisi awal.', 'info');
  };

  const secondsUntilExpire = Math.max(0, Math.ceil((otpExpiresAt - nowTick) / 1000));
  const secondsUntilResend = Math.max(0, Math.ceil((resendAvailableAt - nowTick) / 1000));

  // Halaman Khusus Buat Kata Sandi (saat Daftar Akun Step 2)
  if (authTab === 'daftar' && authMethod === 'google' && daftarStep === 'password') {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#14213D] dark:bg-[#0B1120] dark:text-slate-100 transition-colors duration-200">
        <header className="bg-white/95 dark:bg-[#111827]/95 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <span className="text-xl font-extrabold tracking-tight text-[#14213D] dark:text-white">
              Gig<span className="text-[#D99B00] dark:text-[#FFC83D]">Kampus</span>
            </span>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#FFC83D]" /> : <Moon className="w-4 h-4" />}
              <span>{darkMode ? 'Mode Terang' : 'Mode Gelap'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="max-w-md w-full bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
            <button
              type="button"
              onClick={() => {
                setDaftarStep('info');
                setErrorMsg('');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#14213D] dark:hover:text-white mb-5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke data pendaftaran</span>
            </button>

            <h1 className="text-2xl font-extrabold text-[#14213D] dark:text-white">
              Buat Sandi
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Langkah terakhir untuk menyelesaikan pendaftaran akun Anda.
            </p>

            {/* Ringkasan Akun yang Didaftarkan */}
            <div className="mt-5 p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <p>
                <span className="text-slate-500 dark:text-slate-400">Peran:</span>{' '}
                <strong className="text-[#14213D] dark:text-white">
                  {peranBaru === 'klien' ? 'Klien UMKM' : 'Mahasiswa (Freelancer)'}
                </strong>
              </p>
              <p>
                <span className="text-slate-500 dark:text-slate-400">Nama Lengkap:</span>{' '}
                <strong className="text-[#14213D] dark:text-white">{namaBaru}</strong>
              </p>
              {peranBaru === 'klien' && (
                <p>
                  <span className="text-slate-500 dark:text-slate-400">Nama Usaha:</span>{' '}
                  <strong className="text-[#14213D] dark:text-white">{namaUsaha}</strong>
                </p>
              )}
              <p>
                <span className="text-slate-500 dark:text-slate-400">Akun Google:</span>{' '}
                <strong className="text-[#14213D] dark:text-white">{email}</strong>
              </p>
            </div>

            {errorMsg && (
              <div className="mt-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleDaftarComplete} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="daftar-password"
                  className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
                >
                  Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="daftar-password"
                    type={showPassword ? 'text' : 'password'}
                    value={kataSandi}
                    onChange={(e) => setKataSandi(e.target.value)}
                    placeholder="Masukkan sandi"
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="daftar-password-confirm"
                  className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
                >
                  Ulangi Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="daftar-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={konfirmasiSandi}
                    onChange={(e) => setKonfirmasiSandi(e.target.value)}
                    placeholder="Masukkan ulang sandi"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm sm:text-base cursor-pointer transition-colors"
              >
                Daftar Akun
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#14213D] dark:bg-[#0B1120] dark:text-slate-100 transition-colors duration-200">
      {/* Header Minimal Khusus Gerbang Masuk/Daftar */}
      <header className="bg-white/95 dark:bg-[#111827]/95 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <span className="text-xl font-extrabold tracking-tight text-[#14213D] dark:text-white">
            Gig<span className="text-[#D99B00] dark:text-[#FFC83D]">Kampus</span>
          </span>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4 text-[#FFC83D]" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10">
        <div className="max-w-5xl w-full grid lg:grid-cols-12 gap-8 items-stretch">
          {/* Panel Kiri: Informasi Singkat Marketplace */}
          <div className="lg:col-span-6 flex flex-col justify-between bg-[#14213D] text-white rounded-2xl p-6 sm:p-8">
            <div>
              <p className="text-xs font-bold text-[#FFC83D] mb-2">
                Marketplace Mahasiswa Freelancer untuk UMKM
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight text-balance">
                Masuk atau daftar untuk mulai menggunakan GigKampus
              </h1>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Temukan mahasiswa kampus terverifikasi untuk membantu desain poster, foto produk, konten media sosial, dan admin toko online dengan pembayaran aman.
              </p>

              <div className="mt-6 space-y-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#FFC83D] shrink-0 mt-0.5" />
                  <span>Masuk dan daftar mudah menggunakan akun Google dan kata sandi.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#FFC83D] shrink-0 mt-0.5" />
                  <span>Mahasiswa terverifikasi KTM oleh admin sebelum menerima pesanan.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#FFC83D] shrink-0 mt-0.5" />
                  <span>Dana pembayaran ditahan aman sampai hasil kerja Anda setujui.</span>
                </div>
              </div>
            </div>

            <div className="mt-8 rounded-xl overflow-hidden border border-slate-700 h-44">
              <SafeImage
                src="/src/assets/images/hero_umkm_studio_1796214687053.jpg"
                alt="Kolaborasi pemilik UMKM dan mahasiswa freelancer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Panel Kanan: Form Masuk / Daftar Akun */}
          <div className="lg:col-span-6 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-center shadow-sm">
            <div>
              {/* Tab Masuk vs Daftar Akun */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-6">
                <button
                  type="button"
                  onClick={() => switchTab('masuk')}
                  className={`py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                    authTab === 'masuk'
                      ? 'bg-white dark:bg-[#111827] text-[#14213D] dark:text-[#FFC83D] shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('daftar')}
                  className={`py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                    authTab === 'daftar'
                      ? 'bg-white dark:bg-[#111827] text-[#14213D] dark:text-[#FFC83D] shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Daftar Akun
                </button>
              </div>

              {errorMsg && (
                <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm">
                  {errorMsg}
                </div>
              )}

              {/* OPSI UTAMA: MASUK */}
              {authMethod === 'google' && authTab === 'masuk' && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="google-email-login"
                      className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
                    >
                      Akun Google
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        id="google-email-login"
                        type="text"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Masukkan nama akun Google"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="google-password-login"
                      className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
                    >
                      Sandi
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        id="google-password-login"
                        type={showPassword ? 'text' : 'password'}
                        value={kataSandi}
                        onChange={(e) => setKataSandi(e.target.value)}
                        placeholder="Masukkan sandi"
                        className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
                        aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 px-5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm sm:text-base cursor-pointer transition-colors"
                  >
                    Masuk
                  </button>

                  {/* Opsi Sampingan: Nomor HP + OTP */}
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMethod('otp');
                        setOtpStep('phone');
                        setErrorMsg('');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#14213D] dark:hover:text-[#FFC83D] hover:underline cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Atau masuk pakai Nomor HP & Kode OTP (opsional)</span>
                    </button>
                  </div>
                </form>
              )}

              {/* OPSI UTAMA: DAFTAR AKUN (Step 1: Data Diri + Akun Google, lalu ke halaman baru Kata Sandi) */}
              {authMethod === 'google' && authTab === 'daftar' && (
                <form onSubmit={handleDaftarNextToPassword} className="space-y-4">
                  <div>
                    <span className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5">
                      Daftar sebagai:
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPeranBaru('klien')}
                        className={`p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                          peranBaru === 'klien'
                            ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <p className="font-bold">Klien UMKM</p>
                        <p className="opacity-80 mt-0.5">Pesan jasa digital</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPeranBaru('freelancer')}
                        className={`p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                          peranBaru === 'freelancer'
                            ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <p className="font-bold">Mahasiswa</p>
                        <p className="opacity-80 mt-0.5">Tawarkan keahlian</p>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="daftar-nama"
                      className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
                    >
                      Nama Lengkap
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        id="daftar-nama"
                        type="text"
                        value={namaBaru}
                        onChange={(e) => setNamaBaru(e.target.value)}
                        placeholder="Masukkan nama"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                      />
                    </div>
                  </div>

                  {peranBaru === 'klien' && (
                    <div>
                      <label
                        htmlFor="daftar-usaha"
                        className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
                      >
                        Nama Usaha
                      </label>
                      <div className="relative">
                        <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          id="daftar-usaha"
                          type="text"
                          value={namaUsaha}
                          onChange={(e) => setNamaUsaha(e.target.value)}
                          placeholder="Masukkan nama usaha"
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="daftar-email"
                      className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
                    >
                      Akun Google
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        id="daftar-email"
                        type="text"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Masukkan nama akun Google"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm sm:text-base cursor-pointer transition-colors"
                  >
                    <span>Lanjutkan</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {/* Opsi Sampingan: Nomor HP + OTP */}
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMethod('otp');
                        setOtpStep('phone');
                        setErrorMsg('');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#14213D] dark:hover:text-[#FFC83D] hover:underline cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Atau daftar pakai Nomor HP & Kode OTP (opsional)</span>
                    </button>
                  </div>
                </form>
              )}

              {/* FITUR SAMPINGAN: NOMOR HP & KODE OTP */}
              {authMethod === 'otp' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Metode Alternatif: Nomor HP & Kode OTP
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMethod('google');
                        setOtpStep('phone');
                        setErrorMsg('');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] dark:text-[#FFC83D] hover:underline cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Pakai Akun Google & Kata Sandi</span>
                    </button>
                  </div>

                  {otpStep === 'phone' && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        issueOtp();
                      }}
                      className="space-y-4"
                    >
                      {authTab === 'daftar' && (
                        <>
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setPeranBaru('klien')}
                              className={`p-2.5 rounded-xl border text-left text-xs cursor-pointer ${
                                peranBaru === 'klien'
                                  ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <p className="font-bold">Klien UMKM</p>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPeranBaru('freelancer')}
                              className={`p-2.5 rounded-xl border text-left text-xs cursor-pointer ${
                                peranBaru === 'freelancer'
                                  ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <p className="font-bold">Mahasiswa</p>
                            </button>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1.5">
                              Nama Lengkap
                            </label>
                            <input
                              type="text"
                              value={namaBaru}
                              onChange={(e) => setNamaBaru(e.target.value)}
                              placeholder="Masukkan nama"
                              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                            />
                          </div>
                          {peranBaru === 'klien' && (
                            <div>
                              <label className="block text-xs font-semibold mb-1.5">
                                Nama Usaha
                              </label>
                              <input
                                type="text"
                                value={namaUsaha}
                                onChange={(e) => setNamaUsaha(e.target.value)}
                                placeholder="Masukkan nama usaha"
                                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                              />
                            </div>
                          )}
                        </>
                      )}

                      <div>
                        <label
                          htmlFor="phone-input"
                          className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
                        >
                          Nomor HP (WhatsApp)
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                          <input
                            id="phone-input"
                            type="tel"
                            value={noHp}
                            onChange={(e) => setNoHp(e.target.value)}
                            placeholder="Contoh: 081322220001"
                            className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#14213D] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3 px-5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer transition-colors"
                      >
                        Minta Kode OTP 6 Digit
                      </button>
                    </form>
                  )}

                  {otpStep === 'otp' && (
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                      <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            Simulasi SMS / WhatsApp
                          </p>
                          <p className="text-sm font-bold text-[#14213D] dark:text-white mt-0.5">
                            Kode OTP demo:{' '}
                            <span className="font-mono-num text-base tracking-widest bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-700">
                              {generatedOtp}
                            </span>
                          </p>
                        </div>
                        <span className="text-xs font-mono-num font-semibold text-amber-800 dark:text-amber-200 shrink-0">
                          {secondsUntilExpire > 0
                            ? `${Math.floor(secondsUntilExpire / 60)}:${String(secondsUntilExpire % 60).padStart(2, '0')}`
                            : 'Kedaluwarsa'}
                        </span>
                      </div>

                      <div>
                        <label
                          htmlFor="otp-input"
                          className="block text-sm font-semibold text-[#14213D] dark:text-slate-200 mb-1.5"
                        >
                          Masukkan 6 digit kode OTP untuk {noHp}
                        </label>
                        <div className="relative">
                          <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                          <input
                            id="otp-input"
                            type="text"
                            maxLength={6}
                            value={otpInput}
                            onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                            placeholder="6 angka OTP"
                            className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono-num tracking-widest text-base focus:outline-none focus:ring-2 focus:ring-[#FFC83D]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="submit"
                          className="flex-1 py-3 px-4 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer"
                        >
                          {authTab === 'daftar' ? 'Daftar Akun' : 'Verifikasi & Masuk'}
                        </button>
                        <button
                          type="button"
                          disabled={secondsUntilResend > 0}
                          onClick={issueOtp}
                          className={`inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl border text-xs font-semibold ${
                            secondsUntilResend > 0
                              ? 'border-slate-200 dark:border-slate-700 text-slate-400 cursor-not-allowed'
                              : 'border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                          }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>
                            {secondsUntilResend > 0
                              ? `Kirim ulang (${secondsUntilResend}d)`
                              : 'Kirim ulang OTP'}
                          </span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setOtpStep('phone');
                          setErrorMsg('');
                        }}
                        className="text-xs font-medium text-slate-500 hover:underline cursor-pointer"
                      >
                        Ubah nomor HP
                      </button>
                    </form>
                  )}

                  {otpStep === 'register' && (
                    <form onSubmit={handleOtpRegister} className="space-y-4">
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>Nomor belum terdaftar. Lengkapi data berikut untuk mendaftar.</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setPeranBaru('klien')}
                          className={`p-3 rounded-xl border text-left text-xs cursor-pointer ${
                            peranBaru === 'klien'
                              ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <p className="font-bold">Klien UMKM</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPeranBaru('freelancer')}
                          className={`p-3 rounded-xl border text-left text-xs cursor-pointer ${
                            peranBaru === 'freelancer'
                              ? 'border-[#14213D] bg-[#14213D] text-white dark:border-[#FFC83D] dark:bg-[#FFC83D] dark:text-[#14213D]'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <p className="font-bold">Mahasiswa</p>
                        </button>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          Nama Lengkap
                        </label>
                        <input
                          type="text"
                          value={namaBaru}
                          onChange={(e) => setNamaBaru(e.target.value)}
                          placeholder="Masukkan nama"
                          className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                        />
                      </div>
                      {peranBaru === 'klien' && (
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">
                            Nama Usaha
                          </label>
                          <input
                            type="text"
                            value={namaUsaha}
                            onChange={(e) => setNamaUsaha(e.target.value)}
                            placeholder="Masukkan nama usaha"
                            className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                          />
                        </div>
                      )}
                      <button
                        type="submit"
                        className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] font-bold text-sm cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Daftar Akun</span>
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer minimal dengan Reset data demo */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>GigKampus — Marketplace Mahasiswa Freelancer & UMKM</span>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset data demo</span>
          </button>
        </div>
      </footer>

      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#14213D] dark:text-white">
              Reset seluruh data demo?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
              Semua perubahan akan dikembalikan ke data awal demo GigKampus.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                Ya, reset sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
