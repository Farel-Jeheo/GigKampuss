import React, { useState } from 'react';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { DatabaseSchema } from '../types';
import {
  formatTanggal,
  loginExistingUser,
  logoutCurrentUser,
  markAllNotificationsRead,
  markNotificationRead,
} from '../db/businessLogic';
import { resetDemoData } from '../db/database';
import { useToast } from './ToastContext';

interface LayoutProps {
  db: DatabaseSchema;
  currentPath: string;
  navigate: (path: string) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  children: React.ReactNode;
}

export function Layout({
  db,
  currentPath,
  navigate,
  darkMode,
  toggleDarkMode,
  children,
}: LayoutProps) {
  const { showToast } = useToast();
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleSwitcherOpen, setRoleSwitcherOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  const userNotifications = currentUser
    ? db.notifications
        .filter((n) => n.userId === currentUser.id)
        .sort((a, b) => b.waktu - a.waktu)
    : [];
  const unreadCount = userNotifications.filter((n) => !n.dibaca).length;

  const handleNav = (path: string) => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    logoutCurrentUser();
    showToast('Anda telah keluar dari akun.', 'info');
    handleNav('/login');
  };

  const handleQuickSwitch = (userId: string) => {
    const res = loginExistingUser(userId);
    if (res.ok && res.data) {
      showToast(`Beralih ke akun ${res.data.nama} (${res.data.peran})`, 'success');
      setRoleSwitcherOpen(false);
      if (res.data.peran === 'admin') {
        navigate('/admin');
      } else if (res.data.peran === 'freelancer') {
        navigate('/orders');
      } else {
        navigate('/orders');
      }
    }
  };

  const handleResetDemo = () => {
    resetDemoData();
    setConfirmResetOpen(false);
    showToast('Semua data demo berhasil direset ke kondisi awal.', 'info');
    navigate('/');
  };

  // Top Bar Navigation Links (4-5 concise links max, single-line)
  const navLinks = (() => {
    if (!currentUser) {
      return [
        { label: 'Beranda', path: '/' },
        { label: 'Cari Freelancer', path: '/freelancers' },
        { label: 'Buat Kebutuhan', path: '/post-job' },
        { label: 'Masuk', path: '/login' },
      ];
    }
    if (currentUser.peran === 'klien') {
      return [
        { label: 'Beranda', path: '/' },
        { label: 'Buat Kebutuhan', path: '/post-job' },
        { label: 'Pesanan Saya', path: '/orders' },
        { label: 'Pembayaran', path: '/payments' },
        { label: 'Cari Freelancer', path: '/freelancers' },
      ];
    }
    if (currentUser.peran === 'freelancer') {
      return [
        { label: 'Beranda', path: '/' },
        { label: 'Pekerjaan', path: '/orders' },
        { label: 'Profil & KTM', path: '/freelancer-profile' },
        { label: 'Saldo', path: '/wallet' },
      ];
    }
    return [
      { label: 'Beranda', path: '/' },
      { label: 'Dashboard Admin', path: '/admin' },
      { label: 'Pembayaran', path: '/payments' },
      { label: 'Freelancer', path: '/freelancers' },
    ];
  })();

  const demoAccounts = [
    { id: 'u-kl-1', label: 'Ibu Uswatun (Batik Bocek)', sub: 'Klien UMKM (Karangploso, Malang)' },
    { id: 'u-kl-2', label: 'Pak Hariyono (Petik Madu)', sub: 'Klien UMKM (Lawang, Malang)' },
    { id: 'u-fl-1', label: 'Raka Pratama', sub: 'Freelancer Terverifikasi' },
    { id: 'u-fl-2', label: 'Nadia Putri', sub: 'Freelancer Terverifikasi' },
    { id: 'u-fl-5', label: 'Bagas Wijaya', sub: 'Freelancer (Punya Saldo)' },
    { id: 'u-fl-7', label: 'Farhan Maulana', sub: 'Freelancer (Menunggu KTM)' },
    { id: 'u-admin-1', label: 'Admin GigKampus', sub: 'Admin Platform' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#14213D] dark:bg-[#0B1120] dark:text-slate-100 transition-colors duration-200">
      {/* Top Navigation Bar - Strict 3-zone contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="text-xl font-extrabold tracking-tight text-[#14213D] dark:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFC83D] rounded"
          >
            Gig<span className="text-[#D99B00] dark:text-[#FFC83D]">Kampus</span>
          </button>

          {/* Zone 2: Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navLinks.map((item) => {
              const active = currentPath === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#14213D] dark:text-white border-[#FFC83D] font-semibold'
                      : 'border-transparent hover:text-[#14213D] dark:hover:text-white hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action & Account / Bell */}
          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <>
                {/* Notification Bell */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((prev) => !prev)}
                    aria-label="Notifikasi"
                    className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center font-mono-num">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl z-50 overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700">
                        <span className="font-semibold text-sm">Notifikasi ({unreadCount} baru)</span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => markAllNotificationsRead(currentUser.id)}
                            className="text-xs font-medium text-[#14213D] dark:text-[#FFC83D] hover:underline cursor-pointer"
                          >
                            Tandai semua dibaca
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                        {userNotifications.length === 0 ? (
                          <p className="p-4 text-sm text-slate-500 dark:text-slate-400 text-center">
                            Belum ada notifikasi.
                          </p>
                        ) : (
                          userNotifications.slice(0, 20).map((n) => (
                            <div
                              key={n.id}
                              onClick={() => {
                                markNotificationRead(n.id);
                                if (n.jobId) {
                                  handleNav(`/job/${n.jobId}`);
                                }
                              }}
                              className={`px-4 py-3 text-sm cursor-pointer transition-colors ${
                                n.dibaca
                                  ? 'bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300'
                                  : 'bg-amber-50/70 dark:bg-amber-950/30 text-[#14213D] dark:text-slate-100 font-medium'
                              } hover:bg-slate-50 dark:hover:bg-slate-800`}
                            >
                              <p className="leading-snug">{n.teks}</p>
                              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                <span>{formatTanggal(n.waktu)}</span>
                                {!n.dibaca && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      markNotificationRead(n.id);
                                    }}
                                    className="text-amber-700 dark:text-[#FFC83D] hover:underline"
                                  >
                                    Tandai dibaca
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* User Name & Logout */}
                <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200 max-w-36 truncate">
                    {currentUser.nama}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#14213D] dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar</span>
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('/post-job')}
                className="px-4 py-2 text-xs sm:text-sm font-bold rounded-lg bg-[#FFC83D] hover:bg-[#eab326] text-[#14213D] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Posting kebutuhan
              </button>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3 space-y-2">
            {navLinks.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  currentPath === item.path
                    ? 'bg-[#FFC83D]/20 text-[#14213D] dark:text-[#FFC83D] font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
            {currentUser && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between px-3">
                <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {currentUser.nama} ({currentUser.peran})
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 py-1.5"
                >
                  Keluar
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="font-display font-extrabold text-lg text-[#14213D] dark:text-white">
              Gig<span className="text-[#D99B00] dark:text-[#FFC83D]">Kampus</span>
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Marketplace pekerjaan digital jangka pendek untuk UMKM dan mahasiswa terverifikasi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors whitespace-nowrap"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#FFC83D]" /> : <Moon className="w-4 h-4" />}
              <span>{darkMode ? 'Mode Terang' : 'Mode Gelap'}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset data demo</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Corner Demo Role Switcher ("Pengalih peran demo") */}
      <div className="fixed bottom-4 right-4 z-40">
        {roleSwitcherOpen && (
          <div className="mb-2 w-72 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 bg-[#14213D] text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-bold">Pengalih Peran Demo</p>
                <p className="text-[11px] text-slate-300">Uji sisi Klien, Mahasiswa & Admin</p>
              </div>
              <button
                type="button"
                onClick={() => setRoleSwitcherOpen(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
                aria-label="Tutup pengalih peran"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2 max-h-72 overflow-y-auto space-y-1">
              {demoAccounts.map((acc) => {
                const isActive = currentUser?.id === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => handleQuickSwitch(acc.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between cursor-pointer ${
                      isActive
                        ? 'bg-[#FFC83D]/25 text-[#14213D] dark:text-[#FFC83D] font-semibold'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div>
                      <p className="font-semibold">{acc.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{acc.sub}</p>
                    </div>
                    {isActive && <span className="text-[11px] font-bold">Aktif</span>}
                  </button>
                );
              })}
              {currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    setRoleSwitcherOpen(false);
                    handleLogout();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-semibold cursor-pointer"
                >
                  Keluar dari sesi saat ini
                </button>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setRoleSwitcherOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#14213D] hover:bg-[#1d2e54] text-white text-xs font-semibold shadow-lg border border-slate-700 cursor-pointer transition-colors whitespace-nowrap"
        >
          <UserCheck className="w-4 h-4 text-[#FFC83D]" />
          <span className="max-w-36 truncate">
            {currentUser ? `Demo: ${currentUser.nama.split(' ')[0]} (${currentUser.peran})` : 'Pengalih peran demo'}
          </span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${roleSwitcherOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Confirmation Modal for Reset Demo Data */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#14213D] dark:text-white">
              Reset seluruh data demo?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Semua pesanan baru, komentar, rating, dan perubahan profil akan dikembalikan ke data awal demo GigKampus.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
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
