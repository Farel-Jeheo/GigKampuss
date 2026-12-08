import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Briefcase,
  XCircle,
  Image as ImageIcon,
} from 'lucide-react';
import { JobStatus, PaymentStatus, VerificationStatus, WithdrawalStatus } from '../types';

export function JobStatusLabel({ status, isLate }: { status: JobStatus; isLate?: boolean }) {
  const map: Record<JobStatus, { style: string; icon: React.ReactNode }> = {
    Draf: {
      style: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    Terbuka: {
      style: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    'Menunggu konfirmasi': {
      style: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    'Menunggu pembayaran': {
      style: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    Dikerjakan: {
      style: 'bg-slate-100 text-[#14213D] border-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700',
      icon: <Briefcase className="w-3.5 h-3.5 shrink-0" />,
    },
    'Menunggu review': {
      style: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    Revisi: {
      style: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    Selesai: {
      style: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    Sengketa: {
      style: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800',
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
    },
    Dibatalkan: {
      style: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    },
  };

  const cfg = map[status];

  return (
    <span className="inline-flex items-center gap-2 flex-wrap">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${cfg.style}`}
      >
        {cfg.icon}
        <span>{status}</span>
      </span>
      {isLate && (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-semibold bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800 whitespace-nowrap shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Terlambat</span>
        </span>
      )}
    </span>
  );
}

export function PaymentStatusLabel({ status }: { status: PaymentStatus }) {
  const labels: Record<PaymentStatus, { text: string; cls: string }> = {
    menunggu: {
      text: 'Menunggu pembayaran',
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
    },
    ditahan: {
      text: 'Dana ditahan aman',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800',
    },
    diteruskan: {
      text: 'Diteruskan ke freelancer',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800',
    },
    dikembalikan: {
      text: 'Dikembalikan ke klien',
      cls: 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    },
    dibatalkan: {
      text: 'Pembayaran dibatalkan',
      cls: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800',
    },
  };
  const cfg = labels[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      <span>{cfg.text}</span>
    </span>
  );
}

export function VerificationStatusLabel({ status }: { status: VerificationStatus }) {
  if (status === 'terverifikasi') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800 whitespace-nowrap">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>Mahasiswa Terverifikasi</span>
      </span>
    );
  }
  if (status === 'ditolak') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Verifikasi Ditolak</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>Menunggu Verifikasi</span>
    </span>
  );
}

export function WithdrawalStatusLabel({ status }: { status: WithdrawalStatus }) {
  const map: Record<WithdrawalStatus, { text: string; cls: string }> = {
    diajukan: {
      text: 'Diajukan',
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
    },
    diproses: {
      text: 'Diproses',
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
    },
    berhasil: {
      text: 'Berhasil',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800',
    },
  };
  const cfg = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      <span>{cfg.text}</span>
    </span>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 p-4 text-center border border-slate-200 dark:border-slate-700 ${className}`}
      >
        <ImageIcon className="w-7 h-7 mb-1.5 opacity-60" />
        <span className="text-xs font-medium line-clamp-2">{fallbackTitle || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function readFileAsDataUrl(file: File, maxSizeMB = 2): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  return new Promise((resolve) => {
    const maxBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      resolve({
        ok: false,
        error: `Ukuran file maksimal ${maxSizeMB} MB. File Anda ${(file.size / (1024 * 1024)).toFixed(2)} MB.`,
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve({ ok: true, dataUrl: reader.result });
      } else {
        resolve({ ok: false, error: 'Gagal membaca isi file.' });
      }
    };
    reader.onerror = () => resolve({ ok: false, error: 'Terjadi kesalahan saat membaca file.' });
    reader.readAsDataURL(file);
  });
}
