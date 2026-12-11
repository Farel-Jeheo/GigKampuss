export interface IndonesianBank {
  id: string;
  nama: string;
  singkatan: string;
  kategori: 'Bank BUMN' | 'Bank Swasta' | 'Bank Syariah' | 'Bank Daerah' | 'Bank Digital';
  prefixVa: string;
}

export interface IndonesianEwallet {
  id: string;
  nama: string;
  keterangan: string;
}

export type BankTransferChannel = 'mbanking' | 'atm' | 'ibanking';

export const INDONESIAN_BANKS: IndonesianBank[] = [
  { id: 'bca', nama: 'Bank BCA', singkatan: 'BCA', kategori: 'Bank Swasta', prefixVa: '88014' },
  { id: 'bri', nama: 'Bank BRI', singkatan: 'BRI', kategori: 'Bank BUMN', prefixVa: '88002' },
  { id: 'mandiri', nama: 'Bank Mandiri', singkatan: 'Mandiri', kategori: 'Bank BUMN', prefixVa: '88008' },
  { id: 'bni', nama: 'Bank BNI', singkatan: 'BNI', kategori: 'Bank BUMN', prefixVa: '88009' },
  { id: 'bsi', nama: 'Bank Syariah Indonesia (BSI)', singkatan: 'BSI', kategori: 'Bank Syariah', prefixVa: '88451' },
  { id: 'bank_jatim', nama: 'Bank Jatim', singkatan: 'Bank Jatim', kategori: 'Bank Daerah', prefixVa: '88114' },
  { id: 'cimb', nama: 'CIMB Niaga', singkatan: 'CIMB Niaga', kategori: 'Bank Swasta', prefixVa: '88022' },
  { id: 'btn', nama: 'Bank BTN', singkatan: 'BTN', kategori: 'Bank BUMN', prefixVa: '88200' },
  { id: 'danamon', nama: 'Bank Danamon', singkatan: 'Danamon', kategori: 'Bank Swasta', prefixVa: '88011' },
  { id: 'permata', nama: 'Bank Permata', singkatan: 'Permata', kategori: 'Bank Swasta', prefixVa: '88013' },
  { id: 'ocbc', nama: 'OCBC NISP', singkatan: 'OCBC', kategori: 'Bank Swasta', prefixVa: '88028' },
  { id: 'panin', nama: 'Panin Bank', singkatan: 'Panin', kategori: 'Bank Swasta', prefixVa: '88019' },
  { id: 'seabank', nama: 'SeaBank Indonesia', singkatan: 'SeaBank', kategori: 'Bank Digital', prefixVa: '88535' },
  { id: 'jago', nama: 'Bank Jago', singkatan: 'Bank Jago', kategori: 'Bank Digital', prefixVa: '88542' },
  { id: 'jenius', nama: 'Jenius / Bank BTPN', singkatan: 'BTPN / Jenius', kategori: 'Bank Digital', prefixVa: '88213' },
];

export const INDONESIAN_EWALLETS: IndonesianEwallet[] = [
  { id: 'qris', nama: 'QRIS', keterangan: 'Scan kode QR dari semua aplikasi m-Banking & e-wallet Indonesia' },
  { id: 'gopay', nama: 'GoPay', keterangan: 'Bayar langsung lewat aplikasi Gojek / GoPay' },
  { id: 'ovo', nama: 'OVO', keterangan: 'Pembayaran instan ke aplikasi OVO' },
  { id: 'dana', nama: 'DANA', keterangan: 'Bayar cepat lewat saldo dompet digital DANA' },
  { id: 'shopeepay', nama: 'ShopeePay', keterangan: 'Transfer saldo lewat aplikasi ShopeePay' },
  { id: 'linkaja', nama: 'LinkAja', keterangan: 'Pembayaran lewat dompet digital LinkAja' },
];

export function generateSimulasiVa(prefixVa: string, jobId: string, phone?: string): string {
  const digitsFromPhone = (phone || '').replace(/\D/g, '').slice(-7).padStart(7, '0');
  let hash = 0;
  for (let i = 0; i < jobId.length; i += 1) {
    hash = (hash * 31 + jobId.charCodeAt(i)) % 10000;
  }
  const suffix = String(hash).padStart(4, '0');
  const full = `${prefixVa}${digitsFromPhone}${suffix}`;
  return full.replace(/(\d{5})(\d{4})(\d{4})(\d{3})/, '$1 $2 $3 $4');
}

export function getBankTransferSteps(
  bank: IndonesianBank,
  channel: BankTransferChannel,
  vaNumber: string,
  formattedTotal: string
): string[] {
  if (channel === 'atm') {
    return [
      `Datang ke mesin ATM ${bank.singkatan} terdekat, masukkan kartu ATM dan PIN Anda.`,
      'Pilih menu "Transaksi Lainnya" > "Transfer" > "Virtual Account".',
      `Masukkan nomor Virtual Account: ${vaNumber}.`,
      `Periksa nama tujuan "GigKampus Escrow Indonesia" dan nominal ${formattedTotal}.`,
      'Konfirmasi transaksi hingga struk keluar, lalu tekan tombol "Konfirmasi Sudah Transfer" di bawah.',
    ];
  }

  if (channel === 'ibanking') {
    return [
      `Masuk ke layanan Internet Banking ${bank.nama} melalui browser Anda.`,
      'Pilih menu "Pembayaran" atau "Transfer Virtual Account".',
      `Masukkan nomor Virtual Account: ${vaNumber} atas nama GigKampus Escrow Indonesia.`,
      `Pastikan jumlah tagihan sebesar ${formattedTotal}, lalu masukkan token/OTP konfirmasi.`,
      'Setelah transaksi berhasil, klik tombol "Konfirmasi Sudah Transfer" di bawah.',
    ];
  }

  return [
    `Buka aplikasi Mobile Banking ${bank.singkatan} di HP Anda dan masuk dengan PIN / biometrik.`,
    'Pilih menu "Transfer" lalu pilih "Virtual Account" (atau pembayaran VA).',
    `Tempel atau ketik nomor Virtual Account: ${vaNumber}.`,
    `Pastikan tujuan bertuliskan "GigKampus Escrow Indonesia" dengan total ${formattedTotal}.`,
    'Masukkan PIN m-Banking Anda hingga muncul bukti berhasil, lalu tekan tombol "Konfirmasi Sudah Transfer" di bawah.',
  ];
}

