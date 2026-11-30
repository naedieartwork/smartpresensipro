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

// 20 Baris Data: 5 Kategori Status x 4 Variasi Teks Berbeda memuat [NAMA] dan [WAKTU]
export const INITIAL_TEMPLATES: MessageTemplate[] = [
  // --- KATEGORI: hadir_tepat (4 Variasi) ---
  {
    id: 'tmpl-ht-1',
    status_category: 'hadir_tepat',
    variation_number: 1,
    message_text: `Assalamu'alaikum Wr. Wb. Yth. Bapak/Ibu Wali dari *[NAMA]*. Diberitahukan bahwa ananda telah tiba dan melakukan presensi kehadiran tepat waktu di sekolah pada pukul *[WAKTU]* WIB. Semoga proses belajar ananda hari ini lancar dan menyenangkan. Terima kasih atas kerja samanya.`,
  },
  {
    id: 'tmpl-ht-2',
    status_category: 'hadir_tepat',
    variation_number: 2,
    message_text: `Selamat pagi Bapak/Ibu Wali Murid. Kami mengonfirmasi ananda *[NAMA]* telah hadir di sekolah dengan status HADIR TEPAT WAKTU pada jam *[WAKTU]* WIB. Terima kasih atas kedisiplinan ananda dalam mematuhi jadwal sekolah.`,
  },
  {
    id: 'tmpl-ht-3',
    status_category: 'hadir_tepat',
    variation_number: 3,
    message_text: `Info Presensi Sekolah: Ananda *[NAMA]* telah tiba di gerbang sekolah dengan selamat dan tercatat hadir tepat waktu pukul *[WAKTU]* WIB. Selamat beraktivitas untuk Bapak/Ibu sekalian. Salam hangat dari pihak sekolah.`,
  },
  {
    id: 'tmpl-ht-4',
    status_category: 'hadir_tepat',
    variation_number: 4,
    message_text: `Yth. Orang tua dari ananda *[NAMA]*, sistem kartu RFID sekolah mencatat kehadiran ananda pada pukul *[WAKTU]* WIB (Kategori: Tepat Waktu). Terima kasih telah mendukung ananda berangkat pagi ke sekolah.`,
  },

  // --- KATEGORI: hadir_telat (4 Variasi) ---
  {
    id: 'tmpl-tl-1',
    status_category: 'hadir_telat',
    variation_number: 1,
    message_text: `Pemberitahuan Presensi: Yth. Orang tua dari ananda *[NAMA]*, ananda tercatat tiba di sekolah pada pukul *[WAKTU]* WIB dan tercatat TERLAMBAT. Mohon dapat memberikan pendampingan agar ananda dapat berangkat lebih awal esok hari.`,
  },
  {
    id: 'tmpl-tl-2',
    status_category: 'hadir_telat',
    variation_number: 2,
    message_text: `Assalamu'alaikum Wr. Wb. Kami menginformasikan bahwa ananda *[NAMA]* tiba di sekolah pukul *[WAKTU]* WIB melewati batas toleransi jam masuk (Terlambat). Terima kasih atas perhatian dan kerja samanya.`,
  },
  {
    id: 'tmpl-tl-3',
    status_category: 'hadir_telat',
    variation_number: 3,
    message_text: `Laporan Kehadiran: Ananda *[NAMA]* telah memasuki lingkungan sekolah pada jam *[WAKTU]* WIB dengan status Terlambat. Mohon kerja sama Bapak/Ibu untuk mengevaluasi waktu keberangkatan dari rumah.`,
  },
  {
    id: 'tmpl-tl-4',
    status_category: 'hadir_telat',
    variation_number: 4,
    message_text: `Yth. Bapak/Ibu Wali dari *[NAMA]*, ananda telah melakukan presensi di gerbang pada pukul *[WAKTU]* WIB (Status: Terlambat). Semoga di hari berikutnya ananda bisa hadir tepat waktu. Terima kasih.`,
  },

  // --- KATEGORI: pulang (4 Variasi) ---
  {
    id: 'tmpl-pl-1',
    status_category: 'pulang',
    variation_number: 1,
    message_text: `Assalamu'alaikum Wr. Wb. Kegiatan belajar mengajar telah selesai. Ananda *[NAMA]* telah melakukan presensi PULANG sekolah pada pukul *[WAKTU]* WIB. Semoga ananda sampai di rumah dengan selamat dan sehat walafiat.`,
  },
  {
    id: 'tmpl-pl-2',
    status_category: 'pulang',
    variation_number: 2,
    message_text: `Info Kepulangan Siswa: Ananda *[NAMA]* telah meninggalkan area sekolah pada jam *[WAKTU]* WIB. Mohon dipantau perjalanan ananda kembali ke rumah. Terima kasih atas perhatiannya.`,
  },
  {
    id: 'tmpl-pl-3',
    status_category: 'pulang',
    variation_number: 3,
    message_text: `Yth. Orang tua dari *[NAMA]*, jam pelajaran sekolah hari ini telah usai. Ananda tercatat melakukan tap kartu kepulangan pada pukul *[WAKTU]* WIB. Hati-hati di jalan untuk ananda tercinta.`,
  },
  {
    id: 'tmpl-pl-4',
    status_category: 'pulang',
    variation_number: 4,
    message_text: `Pemberitahuan Presensi Pulang: Ananda *[NAMA]* telah selesai beraktivitas di sekolah dan tercatat pulang pada *[WAKTU]* WIB. Selamat beristirahat bersama keluarga di rumah.`,
  },

  // --- KATEGORI: izin (4 Variasi) ---
  {
    id: 'tmpl-iz-1',
    status_category: 'izin',
    variation_number: 1,
    message_text: `Konfirmasi Presensi: Surat atau pemberitahuan izin untuk ananda *[NAMA]* telah kami terima dan tercatat di sistem presensi sekolah pada pukul *[WAKTU]* WIB (Status: IZIN). Terima kasih atas konfirmasinya.`,
  },
  {
    id: 'tmpl-iz-2',
    status_category: 'izin',
    variation_number: 2,
    message_text: `Yth. Bapak/Ibu Wali Murid, laporan izin tidak hadir untuk ananda *[NAMA]* telah berhasil divalidasi oleh piket sekolah pada jam *[WAKTU]* WIB. Terima kasih atas kerja sama Bapak/Ibu.`,
  },
  {
    id: 'tmpl-iz-3',
    status_category: 'izin',
    variation_number: 3,
    message_text: `Info Kehadiran: Status kehadiran ananda *[NAMA]* hari ini tercatat dengan keterangan 'IZIN' per pukul *[WAKTU]* WIB. Terima kasih telah mengabari pihak sekolah.`,
  },
  {
    id: 'tmpl-iz-4',
    status_category: 'izin',
    variation_number: 4,
    message_text: `Catatan Presensi Sekolah: Ananda *[NAMA]* terdata berstatus Izin pada pukul *[WAKTU]* WIB. Semoga urusan dan keperluan ananda sekeluarga berjalan lancar.`,
  },

  // --- KATEGORI: sakit (4 Variasi) ---
  {
    id: 'tmpl-sk-1',
    status_category: 'sakit',
    variation_number: 1,
    message_text: `Konfirmasi Kesehatan: Pemberitahuan sakit untuk ananda *[NAMA]* telah tercatat di sistem presensi sekolah pada pukul *[WAKTU]* WIB. Segenap bapak/ibu guru mendoakan semoga ananda lekas sembuh dan pulih kembali.`,
  },
  {
    id: 'tmpl-sk-2',
    status_category: 'sakit',
    variation_number: 2,
    message_text: `Yth. Orang tua *[NAMA]*, konfirmasi bahwa ananda sedang sakit dan beristirahat telah kami catat pada jam *[WAKTU]* WIB. Semoga ananda segera sembuh dan dapat beraktivitas kembali.`,
  },
  {
    id: 'tmpl-sk-3',
    status_category: 'sakit',
    variation_number: 3,
    message_text: `Info Ketidakhadiran: Ananda *[NAMA]* tercatat tidak masuk sekolah dengan status 'SAKIT' pada pukul *[WAKTU]* WIB. Istirahat yang cukup untuk ananda tercinta.`,
  },
  {
    id: 'tmpl-sk-4',
    status_category: 'sakit',
    variation_number: 4,
    message_text: `Pemberitahuan Sekolah: Data izin sakit ananda *[NAMA]* telah masuk ke jurnal kelas per pukul *[WAKTU]* WIB. Lekas sembuh untuk ananda. Terima kasih atas pemberitahuan Bapak/Ibu.`,
  },
];

export const INITIAL_ATTENDANCE: AttendanceLog[] = [];

export const INITIAL_QUEUE: WaQueueItem[] = [];
