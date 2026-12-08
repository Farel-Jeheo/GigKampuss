export interface IndonesianBank {
  id: string;
  nama: string;
  singkatan: string;
  kode: string;
  kategori: 'Bank BUMN' | 'Bank Swasta' | 'Bank Syariah' | 'Bank Daerah' | 'Bank Digital';
  prefixVa: string;
}

export interface IndonesianEwallet {
  id: string;
  nama: string;
  keterangan: string;
}

export const INDONESIAN_BANKS: IndonesianBank[] = [
  { id: 'bca', nama: 'Bank BCA', singkatan: 'BCA', kode: '014', kategori: 'Bank Swasta', prefixVa: '88014' },
  { id: 'bri', nama: 'Bank BRI', singkatan: 'BRI', kode: '002', kategori: 'Bank BUMN', prefixVa: '88002' },
  { id: 'mandiri', nama: 'Bank Mandiri', singkatan: 'Mandiri', kode: '008', kategori: 'Bank BUMN', prefixVa: '88008' },
  { id: 'bni', nama: 'Bank BNI', singkatan: 'BNI', kode: '009', kategori: 'Bank BUMN', prefixVa: '88009' },
  { id: 'bsi', nama: 'Bank Syariah Indonesia (BSI)', singkatan: 'BSI', kode: '451', kategori: 'Bank Syariah', prefixVa: '88451' },
  { id: 'bank_jatim', nama: 'Bank Jatim', singkatan: 'Bank Jatim', kode: '114', kategori: 'Bank Daerah', prefixVa: '88114' },
  { id: 'cimb', nama: 'CIMB Niaga', singkatan: 'CIMB Niaga', kode: '022', kategori: 'Bank Swasta', prefixVa: '88022' },
  { id: 'btn', nama: 'Bank BTN', singkatan: 'BTN', kode: '200', kategori: 'Bank BUMN', prefixVa: '88200' },
  { id: 'danamon', nama: 'Bank Danamon', singkatan: 'Danamon', kode: '011', kategori: 'Bank Swasta', prefixVa: '88011' },
  { id: 'permata', nama: 'Bank Permata', singkatan: 'Permata', kode: '013', kategori: 'Bank Swasta', prefixVa: '88013' },
  { id: 'ocbc', nama: 'OCBC NISP', singkatan: 'OCBC', kode: '028', kategori: 'Bank Swasta', prefixVa: '88028' },
  { id: 'panin', nama: 'Panin Bank', singkatan: 'Panin', kode: '019', kategori: 'Bank Swasta', prefixVa: '88019' },
  { id: 'seabank', nama: 'SeaBank Indonesia', singkatan: 'SeaBank', kode: '535', kategori: 'Bank Digital', prefixVa: '88535' },
  { id: 'jago', nama: 'Bank Jago', singkatan: 'Bank Jago', kode: '542', kategori: 'Bank Digital', prefixVa: '88542' },
  { id: 'jenius', nama: 'Jenius / Bank BTPN', singkatan: 'BTPN / Jenius', kode: '213', kategori: 'Bank Digital', prefixVa: '88213' },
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
