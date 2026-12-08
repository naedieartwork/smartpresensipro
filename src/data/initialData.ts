import { Student, MessageTemplate, AttendanceLog, WaQueueItem, StatusCategory, Rombel, AppUser, LeaveRequest } from '../types';

export const INITIAL_ROMBEL: Rombel[] = [];

export const INITIAL_LEAVE_REQUESTS: LeaveRequest[] = [];

export const INITIAL_USERS: AppUser[] = [
  { id: 'usr-master', username: 'naedie', password: 'password123', nama_lengkap: 'Naedie (Master Owner)', role: 'Super Admin', status: 'Aktif', is_master: true, created_at: new Date(Date.now() - 86400000 * 30).toISOString() },
  { id: 'usr-1', username: 'admin_utama', password: 'password123', nama_lengkap: 'Budi Darmawan, S.Kom.', role: 'Admin', status: 'Aktif', is_master: false, created_at: new Date(Date.now() - 86400000 * 20).toISOString() },
  { id: 'usr-2', username: 'operator_pagi', password: 'password123', nama_lengkap: 'Maya Anggraini, A.Md.', role: 'Operator', status: 'Aktif', is_master: false, created_at: new Date(Date.now() - 86400000 * 15).toISOString() },
  { id: 'usr-3', username: 'wali_kelas', password: 'password123', nama_lengkap: 'Hesti Supriyani, S.Pd.I', nip: '19880412 201503 2 004', role: 'Wali Kelas', status: 'Aktif', is_master: false, assignedClass: '1A', created_at: new Date(Date.now() - 86400000 * 10).toISOString() },
];

export const INITIAL_STUDENTS: Student[] = [];

// 40 Baris Data: 5 Kategori Status x 8 Variasi Teks Berbeda memuat [NAMA], [KELAS], [WAKTU], dan [STATUS]
export const INITIAL_TEMPLATES: MessageTemplate[] = [
  // --- KATEGORI: hadir_tepat (8 Variasi) ---
  {
    id: 'tmpl-ht-1',
    status_category: 'hadir_tepat',
    variation_number: 1,
    message_text: `Assalamu'alaikum Wr. Wb. Yth. Bapak/Ibu Wali dari *[NAMA]* (Kelas *[KELAS]*). Diberitahukan bahwa ananda telah tiba dan tercatat *[STATUS]* di sekolah pada pukul *[WAKTU]* WIB. Semoga kegiatan belajar ananda hari ini berjalan lancar dan penuh semangat. Terima kasih atas kerja samanya.`,
  },
  {
    id: 'tmpl-ht-2',
    status_category: 'hadir_tepat',
    variation_number: 2,
    message_text: `Selamat pagi Bapak/Ibu Wali Murid. Kami mengonfirmasi ananda *[NAMA]* dari kelas *[KELAS]* sudah hadir di sekolah dengan status *[STATUS]* pada jam *[WAKTU]* WIB. Apresiasi setinggi-tingginya atas kedisiplinan ananda mematuhi jadwal pagi.`,
  },
  {
    id: 'tmpl-ht-3',
    status_category: 'hadir_tepat',
    variation_number: 3,
    message_text: `Informasi Kehadiran Sekolah: Pada pukul *[WAKTU]* WIB, ananda *[NAMA]* (Rombel *[KELAS]*) telah tiba di area sekolah dengan selamat dan berstatus *[STATUS]*. Selamat beraktivitas untuk Bapak/Ibu sekalian, salam hangat dari pihak sekolah.`,
  },
  {
    id: 'tmpl-ht-4',
    status_category: 'hadir_tepat',
    variation_number: 4,
    message_text: `Yth. Orang Tua/Wali dari ananda *[NAMA]* (Kelas *[KELAS]*), sistem presensi sekolah mencatat kedatangan ananda pagi ini pada pukul *[WAKTU]* WIB dengan keterangan *[STATUS]*. Terima kasih telah mendampingi ananda berangkat tepat pada waktunya.`,
  },
  {
    id: 'tmpl-ht-5',
    status_category: 'hadir_tepat',
    variation_number: 5,
    message_text: `Halo Ayah/Bunda, kami kabarkan bahwa ananda *[NAMA]* kelas *[KELAS]* baru saja melakukan tap presensi masuk pukul *[WAKTU]* WIB (*[STATUS]*). Semoga hari ini membawa ilmu yang bermanfaat dan kebahagiaan untuk ananda di sekolah.`,
  },
  {
    id: 'tmpl-ht-6',
    status_category: 'hadir_tepat',
    variation_number: 6,
    message_text: `Laporan Presensi Pagi — Nama: *[NAMA]* | Kelas: *[KELAS]* | Pukul: *[WAKTU]* WIB | Status: *[STATUS]*. Terima kasih atas dukungan Bapak/Ibu dalam menumbuhkan kebiasaan disiplin waktu sejak di rumah.`,
  },
  {
    id: 'tmpl-ht-7',
    status_category: 'hadir_tepat',
    variation_number: 7,
    message_text: `Salam sejahtera Bapak/Ibu Wali Murid. Ananda tercinta *[NAMA]* (*[KELAS]*) telah memasuki ruang belajar dengan tertib pukul *[WAKTU]* WIB dan berstatus *[STATUS]*. Doa terbaik kami agar ananda selalu sehat dan berprestasi.`,
  },
  {
    id: 'tmpl-ht-8',
    status_category: 'hadir_tepat',
    variation_number: 8,
    message_text: `Kabar dari Ruang Piket Sekolah: Alhamdulillah, *[NAMA]* dari kelas *[KELAS]* sudah melakukan presensi kedatangan pada jam *[WAKTU]* WIB dengan catatan *[STATUS]*. Selamat melanjutkan aktivitas Bapak/Ibu di rumah maupun tempat kerja.`,
  },

  // --- KATEGORI: hadir_telat (8 Variasi) ---
  {
    id: 'tmpl-tl-1',
    status_category: 'hadir_telat',
    variation_number: 1,
    message_text: `Pemberitahuan Presensi: Yth. Orang tua dari ananda *[NAMA]* (Kelas *[KELAS]*), ananda tiba di sekolah pada pukul *[WAKTU]* WIB sehingga tercatat *[STATUS]*. Mohon kerja samanya untuk mengingatkan ananda agar besok dapat berangkat lebih awal.`,
  },
  {
    id: 'tmpl-tl-2',
    status_category: 'hadir_telat',
    variation_number: 2,
    message_text: `Assalamu'alaikum Wr. Wb. Kami menginformasikan bahwa ananda *[NAMA]* dari rombel *[KELAS]* baru tiba di gerbang sekolah pukul *[WAKTU]* WIB dengan status *[STATUS]*. Terima kasih atas perhatian dan pendampingan Bapak/Ibu di rumah.`,
  },
  {
    id: 'tmpl-tl-3',
    status_category: 'hadir_telat',
    variation_number: 3,
    message_text: `Laporan Kehadiran Sekolah: Pada jam *[WAKTU]* WIB, ananda *[NAMA]* (Kelas *[KELAS]*) telah masuk ke lingkungan sekolah dengan keterangan *[STATUS]*. Semoga besok ananda bisa bersiap lebih pagi sehingga mengikuti jam pertama dengan nyaman.`,
  },
  {
    id: 'tmpl-tl-4',
    status_category: 'hadir_telat',
    variation_number: 4,
    message_text: `Yth. Bapak/Ibu Wali dari *[NAMA]* (*[KELAS]*), presensi kedatangan ananda terekam pada pukul *[WAKTU]* WIB (Status: *[STATUS]*). Mohon dukungan Ayah/Bunda untuk membantu mengatur waktu keberangkatan ananda keesokan harinya.`,
  },
  {
    id: 'tmpl-tl-5',
    status_category: 'hadir_telat',
    variation_number: 5,
    message_text: `Halo Ayah/Bunda, sekadar mengabarkan bahwa ananda *[NAMA]* kelas *[KELAS]* sudah sampai di sekolah dengan selamat pada pukul *[WAKTU]* WIB, namun tercatat *[STATUS]*. Mari bersama kita jaga ketepatan waktu belajar ananda.`,
  },
  {
    id: 'tmpl-tl-6',
    status_category: 'hadir_telat',
    variation_number: 6,
    message_text: `Catatan Piket Harian — Siswa: *[NAMA]* | Kelas: *[KELAS]* | Jam Tiba: *[WAKTU]* WIB | Keterangan: *[STATUS]*. Terima kasih atas pengertian Bapak/Ibu untuk terus memantau kesiapan pagi ananda.`,
  },
  {
    id: 'tmpl-tl-7',
    status_category: 'hadir_telat',
    variation_number: 7,
    message_text: `Salam hangat Bapak/Ibu Wali Murid. Ananda *[NAMA]* (*[KELAS]*) baru saja melakukan scan kehadiran pada pukul *[WAKTU]* WIB melewati batas jam masuk (*[STATUS]*). Semoga esok hari ananda dapat hadir lebih tepat waktu.`,
  },
  {
    id: 'tmpl-tl-8',
    status_category: 'hadir_telat',
    variation_number: 8,
    message_text: `Info Keterlambatan Siswa: Pihak sekolah menyampaikan bahwa *[NAMA]* dari kelas *[KELAS]* hadir pada jam *[WAKTU]* WIB dengan status *[STATUS]*. Terima kasih banyak atas koordinasi dan perhatian Bapak/Ibu sekalian.`,
  },

  // --- KATEGORI: pulang (8 Variasi) ---
  {
    id: 'tmpl-pl-1',
    status_category: 'pulang',
    variation_number: 1,
    message_text: `Assalamu'alaikum Wr. Wb. Kegiatan belajar mengajar hari ini telah selesai. Ananda *[NAMA]* (Kelas *[KELAS]*) tercatat presensi *[STATUS]* pada pukul *[WAKTU]* WIB. Semoga ananda tiba di rumah dengan selamat.`,
  },
  {
    id: 'tmpl-pl-2',
    status_category: 'pulang',
    variation_number: 2,
    message_text: `Info Kepulangan Siswa: Ananda *[NAMA]* dari kelas *[KELAS]* telah menyelesaikan seluruh aktivitas sekolah dan tap *[STATUS]* pada jam *[WAKTU]* WIB. Mohon dipantau perjalanan ananda menuju rumah ya, Bapak/Ibu.`,
  },
  {
    id: 'tmpl-pl-3',
    status_category: 'pulang',
    variation_number: 3,
    message_text: `Yth. Orang tua dari *[NAMA]* (Rombel *[KELAS]*), jam sekolah hari ini sudah berakhir. Ananda melakukan presensi *[STATUS]* tepat pukul *[WAKTU]* WIB. Semoga perjalanan pulang ananda lancar dan aman.`,
  },
  {
    id: 'tmpl-pl-4',
    status_category: 'pulang',
    variation_number: 4,
    message_text: `Pemberitahuan Kepulangan: Pada pukul *[WAKTU]* WIB, ananda *[NAMA]* (*[KELAS]*) telah meninggalkan area sekolah dengan status *[STATUS]*. Selamat berkumpul kembali bersama keluarga tercinta di rumah.`,
  },
  {
    id: 'tmpl-pl-5',
    status_category: 'pulang',
    variation_number: 5,
    message_text: `Halo Ayah/Bunda, menginfokan bahwa ananda *[NAMA]* kelas *[KELAS]* baru saja tap kartu *[STATUS]* pada jam *[WAKTU]* WIB. Bila ananda dijemput atau pulang mandiri, mohon dipastikan kondisinya saat tiba di rumah.`,
  },
  {
    id: 'tmpl-pl-6',
    status_category: 'pulang',
    variation_number: 6,
    message_text: `Log Kepulangan Sekolah — Nama: *[NAMA]* | Kelas: *[KELAS]* | Pukul: *[WAKTU]* WIB | Status: *[STATUS]*. Terima kasih atas kerja sama Bapak/Ibu selama hari belajar hari ini.`,
  },
  {
    id: 'tmpl-pl-7',
    status_category: 'pulang',
    variation_number: 7,
    message_text: `Salam sore Bapak/Ibu Wali Murid. Ananda *[NAMA]* (*[KELAS]*) telah selesai mengikuti pelajaran dan tercatat *[STATUS]* pada pukul *[WAKTU]* WIB. Selamat beristirahat dan mendampingi ananda belajar di rumah.`,
  },
  {
    id: 'tmpl-pl-8',
    status_category: 'pulang',
    variation_number: 8,
    message_text: `Kabar dari Sekolah: Alhamdulillah rangkaian belajar ananda *[NAMA]* kelas *[KELAS]* berjalan baik hingga waktu *[STATUS]* pukul *[WAKTU]* WIB. Hati-hati di jalan dan sampai jumpa esok pagi.`,
  },

  // --- KATEGORI: izin (8 Variasi) ---
  {
    id: 'tmpl-iz-1',
    status_category: 'izin',
    variation_number: 1,
    message_text: `Konfirmasi Presensi: Pemberitahuan izin untuk ananda *[NAMA]* (Kelas *[KELAS]*) telah kami terima dan tercatat berstatus *[STATUS]* pada pukul *[WAKTU]* WIB. Terima kasih banyak atas konfirmasi Bapak/Ibu.`,
  },
  {
    id: 'tmpl-iz-2',
    status_category: 'izin',
    variation_number: 2,
    message_text: `Yth. Bapak/Ibu Wali Murid, pengajuan ketidakhadiran (*[STATUS]*) bagi ananda *[NAMA]* dari kelas *[KELAS]* sudah divalidasi oleh petugas piket pada jam *[WAKTU]* WIB. Terima kasih atas pemberitahuannya.`,
  },
  {
    id: 'tmpl-iz-3',
    status_category: 'izin',
    variation_number: 3,
    message_text: `Info Jurnal Kelas: Hari ini ananda *[NAMA]* (*[KELAS]*) tercatat dengan keterangan *[STATUS]* per pukul *[WAKTU]* WIB. Semoga seluruh keperluan keluarga Bapak/Ibu dimudahkan dan berjalan lancar.`,
  },
  {
    id: 'tmpl-iz-4',
    status_category: 'izin',
    variation_number: 4,
    message_text: `Assalamu'alaikum Wr. Wb. Kami sampaikan bahwa data *[STATUS]* ananda *[NAMA]* kelas *[KELAS]* sudah masuk ke daftar presensi sekolah pada pukul *[WAKTU]* WIB. Terima kasih telah menjaga komunikasi dengan pihak sekolah.`,
  },
  {
    id: 'tmpl-iz-5',
    status_category: 'izin',
    variation_number: 5,
    message_text: `Halo Ayah/Bunda, permohonan *[STATUS]* untuk ananda *[NAMA]* (*[KELAS]*) telah resmi tercatat pada jam *[WAKTU]* WIB. Jangan sungkan mengabari wali kelas bila ada tugas yang perlu disusulkan.`,
  },
  {
    id: 'tmpl-iz-6',
    status_category: 'izin',
    variation_number: 6,
    message_text: `Catatan Presensi Sekolah — Siswa: *[NAMA]* | Kelas: *[KELAS]* | Waktu Catat: *[WAKTU]* WIB | Status: *[STATUS]*. Terima kasih atas ketertiban administrasi Bapak/Ibu.`,
  },
  {
    id: 'tmpl-iz-7',
    status_category: 'izin',
    variation_number: 7,
    message_text: `Salam hangat Bapak/Ibu Wali Murid. Kehadiran ananda *[NAMA]* dari rombel *[KELAS]* hari ini telah kami tandai sebagai *[STATUS]* pada pukul *[WAKTU]* WIB. Sampai jumpa kembali di sekolah pada hari berikutnya.`,
  },
  {
    id: 'tmpl-iz-8',
    status_category: 'izin',
    variation_number: 8,
    message_text: `Pemberitahuan Layanan Piket: Surat/informasi *[STATUS]* atas nama *[NAMA]* (Kelas *[KELAS]*) telah tersimpan di sistem presensi sejak pukul *[WAKTU]* WIB. Terima kasih atas kerja sama Bapak/Ibu.`,
  },

  // --- KATEGORI: sakit (8 Variasi) ---
  {
    id: 'tmpl-sk-1',
    status_category: 'sakit',
    variation_number: 1,
    message_text: `Konfirmasi Kesehatan: Pemberitahuan *[STATUS]* untuk ananda *[NAMA]* (Kelas *[KELAS]*) telah tercatat pada pukul *[WAKTU]* WIB. Segenap Bapak/Ibu guru mendoakan semoga ananda lekas sembuh dan pulih kembali.`,
  },
  {
    id: 'tmpl-sk-2',
    status_category: 'sakit',
    variation_number: 2,
    message_text: `Yth. Orang tua dari *[NAMA]* (*[KELAS]*), informasi bahwa ananda sedang beristirahat karena *[STATUS]* telah kami catat di jurnal sekolah pada jam *[WAKTU]* WIB. Semoga Allah SWT / Tuhan YME segera mengangkat sakit ananda.`,
  },
  {
    id: 'tmpl-sk-3',
    status_category: 'sakit',
    variation_number: 3,
    message_text: `Info Ketidakhadiran: Ananda *[NAMA]* kelas *[KELAS]* terdata tidak masuk dengan keterangan *[STATUS]* per pukul *[WAKTU]* WIB. Istirahat yang cukup untuk ananda tercinta agar cepat bugar kembali.`,
  },
  {
    id: 'tmpl-sk-4',
    status_category: 'sakit',
    variation_number: 4,
    message_text: `Assalamu'alaikum Wr. Wb. Data izin *[STATUS]* ananda *[NAMA]* (Rombel *[KELAS]*) telah berhasil kami input pada pukul *[WAKTU]* WIB. Terima kasih atas kabarnya, semoga ananda segera pulih dan ceria kembali.`,
  },
  {
    id: 'tmpl-sk-5',
    status_category: 'sakit',
    variation_number: 5,
    message_text: `Halo Ayah/Bunda, laporan kondisi *[STATUS]* ananda *[NAMA]* kelas *[KELAS]* sudah diterima piket sekolah pada jam *[WAKTU]* WIB. Fokuskan waktu istirahat ananda di rumah, semoga lekas sehat seperti sediakala.`,
  },
  {
    id: 'tmpl-sk-6',
    status_category: 'sakit',
    variation_number: 6,
    message_text: `Catatan Kesehatan Siswa — Nama: *[NAMA]* | Kelas: *[KELAS]* | Tercatat: *[WAKTU]* WIB | Status: *[STATUS]*. Doa kami menyertai kesembuhan ananda.`,
  },
  {
    id: 'tmpl-sk-7',
    status_category: 'sakit',
    variation_number: 7,
    message_text: `Salam simpati dari pihak sekolah. Kami telah menandai status *[STATUS]* untuk ananda *[NAMA]* (*[KELAS]*) pada pukul *[WAKTU]* WIB. Bila membutuhkan info materi pelajaran selama istirahat, silakan hubungi wali kelas.`,
  },
  {
    id: 'tmpl-sk-8',
    status_category: 'sakit',
    variation_number: 8,
    message_text: `Pemberitahuan Jurnal Kelas: Keterangan *[STATUS]* bagi ananda *[NAMA]* kelas *[KELAS]* telah terverifikasi pada pukul *[WAKTU]* WIB. Lekas sembuh untuk ananda, terima kasih atas pemberitahuan Bapak/Ibu.`,
  },
];

export const TWO_WAY_INTERACTION_PROMPTS: string[] = [
  `_Catatan ringan: Mohon simpan nomor resmi sekolah ini agar informasi ananda selalu dikenali. Bapak/Ibu boleh membalas "Baik" atau "Terima kasih" bila pesan ini sudah diterima._`,
  `_Info layanan: Silakan simpan kontak WhatsApp sekolah ini di HP Ayah/Bunda ya. Boleh balas singkat "Sudah dibaca" sebagai konfirmasi dua arah._`,
  `_Tips komunikasi: Simpan nomor sekolah ini agar notifikasi penting tidak terlewat. Silakan balas "OK" atau sapa kami jika ada hal yang perlu ditanyakan._`,
  `_Tambahan: Agar komunikasi wali murid dan sekolah tetap lancar, mohon simpan nomor ini dan balas singkat "Terima kasih" bila berkenan._`,
  `_Pesan ringan: Jangan lupa simpan nomor ini dengan nama Sekolah supaya mudah dikenali. Jika ada keperluan terkait ananda, cukup balas langsung pesan ini._`,
  `_Saran kecil: Menyimpan kontak resmi sekolah membantu memastikan kabar presensi selalu muncul dengan jelas. Balas "Baik, terima kasih" kapan saja bila ada waktu._`,
];

export const INITIAL_ATTENDANCE: AttendanceLog[] = [];

export const INITIAL_QUEUE: WaQueueItem[] = [];
