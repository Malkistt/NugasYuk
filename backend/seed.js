const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('./src/models/User');
const Course = require('./src/models/Course');
const Material = require('./src/models/Material');
const Assignment = require('./src/models/Assignment');
const Submission = require('./src/models/Submission');
const AttendanceSession = require('./src/models/AttendanceSession');
const AttendanceRecord = require('./src/models/AttendanceRecord');
const Quiz = require('./src/models/Quiz');
const QuizAttempt = require('./src/models/QuizAttempt');
const Notification = require('./src/models/Notification');

const seedData = async () => {
  try {
    console.log('Menghubungkan ke MongoDB Atlas...');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Berhasil terhubung ke MongoDB.');

    // Bersihkan seluruh koleksi terkait agar seed bersih dan konsisten
    console.log('Membersihkan data lama...');
    await Promise.all([
      User.deleteMany({}),
      Course.deleteMany({}),
      Material.deleteMany({}),
      Assignment.deleteMany({}),
      Submission.deleteMany({}),
      AttendanceSession.deleteMany({}),
      AttendanceRecord.deleteMany({}),
      Quiz.deleteMany({}),
      QuizAttempt.deleteMany({}),
      Notification.deleteMany({}),
    ]);

    const hashedPassword = await bcrypt.hash('password123', 10);

    // 1. Buat Akun Dosen & Mahasiswa
    console.log('Membuat akun Dosen & Mahasiswa...');
    const dosenMaya = await User.create({
      namaLengkap: 'Dr. Maya Putri, M.Kom.',
      email: 'maya.putri@dosen.cakrawala.ac.id',
      password: hashedPassword,
      role: 'dosen',
      nimOrNip: '0419108501',
      jabatan: 'Lektor Kepala',
      statusKepegawaian: 'Dosen Tetap',
      fakultas: 'Fakultas Informatika',
      programStudi: 'S1 Teknik Informatika',
      mataKuliah: ['IF203 · Basis Data', 'IF205 · Pemrograman Web'],
      nomorTelepon: '0812 9876 0501',
      emailPemulihan: 'maya.putri@gmail.com',
    });

    const dosenSarah = await User.create({
      namaLengkap: 'Dr. Sarah Wulandari, M.Kom.',
      email: 'sarah.wulandari@ti.kampus.ac.id',
      password: hashedPassword,
      role: 'dosen',
      nimOrNip: '198705122015042001',
      jabatan: 'Dosen Pengajar',
      statusKepegawaian: 'Dosen Tetap',
      fakultas: 'Fakultas Informatika',
      programStudi: 'S1 Teknik Informatika',
      mataKuliah: ['IF207 · Jaringan Komputer'],
      nomorTelepon: '0813 5511 2200',
      emailPemulihan: 'sarah.wulandari@gmail.com',
    });

    const studentsData = [
      {
        namaLengkap: 'Nadia Rahma',
        email: 'nadia.rahma@student.cakrawala.ac.id',
        nimOrNip: '231011024',
        kelas: 'TI-3A',
        semester: 'Semester 3',
        angkatan: '2025',
        nomorTelepon: '0812 3456 7024',
        emailPemulihan: 'nadia.rahma@gmail.com',
      },
      {
        namaLengkap: 'Budi Rahardjo',
        email: 'budi.rahardjo@mhs.kampus.ac.id',
        nimOrNip: '231011002',
        kelas: 'TI-3A',
        semester: 'Semester 3',
        angkatan: '2025',
        nomorTelepon: '0812 3456 7002',
        emailPemulihan: 'budi.rahardjo@gmail.com',
      },
      {
        namaLengkap: 'Aditya Pratama',
        email: 'aditya.pratama@student.cakrawala.ac.id',
        nimOrNip: '231011001',
        kelas: 'TI-3A',
        semester: 'Semester 3',
        angkatan: '2025',
        nomorTelepon: '0812 3456 7001',
        emailPemulihan: 'aditya.pratama@gmail.com',
      },
      {
        namaLengkap: 'Bella Safitri',
        email: 'bella.safitri@student.cakrawala.ac.id',
        nimOrNip: '231011005',
        kelas: 'TI-3A',
        semester: 'Semester 3',
        angkatan: '2025',
        nomorTelepon: '0812 3456 7005',
        emailPemulihan: 'bella.safitri@gmail.com',
      },
      {
        namaLengkap: 'Dimas Saputra',
        email: 'dimas.saputra@student.cakrawala.ac.id',
        nimOrNip: '231011012',
        kelas: 'TI-3A',
        semester: 'Semester 3',
        angkatan: '2025',
        nomorTelepon: '0812 3456 7012',
        emailPemulihan: 'dimas.saputra@gmail.com',
      },
      {
        namaLengkap: 'Fajar Maulana',
        email: 'fajar.maulana@student.cakrawala.ac.id',
        nimOrNip: '231011016',
        kelas: 'TI-3A',
        semester: 'Semester 3',
        angkatan: '2025',
        nomorTelepon: '0812 3456 7016',
        emailPemulihan: 'fajar.maulana@gmail.com',
      },
      {
        namaLengkap: 'Siti Aisyah',
        email: 'siti.aisyah@student.cakrawala.ac.id',
        nimOrNip: '231011029',
        kelas: 'TI-3A',
        semester: 'Semester 3',
        angkatan: '2025',
        nomorTelepon: '0812 3456 7029',
        emailPemulihan: 'siti.aisyah@gmail.com',
      },
      {
        namaLengkap: 'Rizky Ramadhan',
        email: 'rizky.ramadhan@student.cakrawala.ac.id',
        nimOrNip: '231011035',
        kelas: 'TI-3B',
        semester: 'Semester 3',
        angkatan: '2025',
        nomorTelepon: '0812 3456 7035',
        emailPemulihan: 'rizky.ramadhan@gmail.com',
      },
    ];

    const students = await User.insertMany(
      studentsData.map((s) => ({
        ...s,
        password: hashedPassword,
        role: 'mahasiswa',
        fakultas: 'Fakultas Informatika',
        programStudi: 'S1 Teknik Informatika',
        statusAkademik: 'Aktif',
      }))
    );

    const [nadia, budi, aditya, bella, dimas, fajar, siti, rizky] = students;

    // 2. Buat Kelas (Course) - tanggalMulai 42 hari lalu -> Pertemuan 7 (bertambah tiap minggu!)
    console.log('Membuat Kelas perkuliahan...');
    const sixWeeksAgo = new Date(Date.now() - 42 * 24 * 60 * 60 * 1000);

    const courseBasisData = await Course.create({
      nama: 'Basis Data',
      kodeMk: 'IF203',
      kelas: 'TI-3A',
      kodeKelas: 'IF203-TI3A',
      sks: 3,
      semester: 'Ganjil 2026/2027',
      deskripsi: 'Konsep dasar perancangan basis data, pemodelan ERD, normalisasi, dan implementasi relasional query SQL.',
      dosen: dosenMaya._id,
      dosenName: dosenMaya.namaLengkap,
      pertemuanTotal: 16,
      pertemuanAktif: 7,
      tanggalMulai: sixWeeksAgo,
      // Siti & Rizky sengaja belum dimasukkan agar dosen bisa mengundang dari MongoDB di fitur Absensi
      enrolledStudents: [nadia._id, budi._id, aditya._id, bella._id, dimas._id, fajar._id],
    });

    const coursePemweb = await Course.create({
      nama: 'Pemrograman Web',
      kodeMk: 'IF205',
      kelas: 'TI-3A',
      kodeKelas: 'IF205-TI3A',
      sks: 3,
      semester: 'Ganjil 2026/2027',
      deskripsi: 'Pengembangan aplikasi web modern menggunakan HTML5, CSS Grid/Flexbox, JavaScript, dan React.',
      dosen: dosenMaya._id,
      dosenName: dosenMaya.namaLengkap,
      pertemuanTotal: 16,
      pertemuanAktif: 7,
      tanggalMulai: sixWeeksAgo,
      enrolledStudents: [nadia._id, budi._id, aditya._id, bella._id, dimas._id],
    });

    const courseJarkom = await Course.create({
      nama: 'Jaringan Komputer',
      kodeMk: 'IF207',
      kelas: 'TI-3A',
      kodeKelas: 'IF207-TI3A',
      sks: 3,
      semester: 'Ganjil 2026/2027',
      deskripsi: 'Arsitektur jaringan komputer, pengalamatan IPv4/CIDR, subnetting, dan routing protokol.',
      dosen: dosenSarah._id,
      dosenName: dosenSarah.namaLengkap,
      pertemuanTotal: 16,
      pertemuanAktif: 7,
      tanggalMulai: sixWeeksAgo,
      enrolledStudents: [nadia._id, budi._id],
    });

    // 3. Buat Materi
    console.log('Membuat Materi perkuliahan...');
    await Material.create([
      {
        course: courseBasisData._id,
        pertemuan: 7,
        topik: 'Normalisasi Basis Data 1NF-3NF',
        judul: 'Slide Materi Normalisasi Data & Dependensi Fungsional',
        deskripsi: 'Konsep ketergantungan fungsional dan tahapan normalisasi dengan contoh perpustakaan digital.',
        sumber: 'drive',
        driveUrl: 'https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/view?usp=sharing',
        previewUrl: 'https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/preview',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
        meta: 'Google Drive • Tautan folder',
        uploadedBy: dosenMaya._id,
      },
      {
        course: courseBasisData._id,
        pertemuan: 6,
        topik: 'Query SQL Lanjutan',
        judul: 'Modul Latihan Query SQL & JOIN',
        deskripsi: 'SELECT, WHERE, ORDER BY, JOIN antartabel, dan fungsi agregat.',
        sumber: 'drive',
        driveUrl: 'https://drive.google.com/file/d/1SqlQueryDemo12345/view',
        previewUrl: 'https://drive.google.com/file/d/1SqlQueryDemo12345/preview',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=1SqlQueryDemo12345',
        meta: 'Google Drive • Berkas',
        uploadedBy: dosenMaya._id,
      },
      {
        course: coursePemweb._id,
        pertemuan: 6,
        topik: 'Desain Responsif',
        judul: 'CSS Flexbox & Grid Layout Modern',
        deskripsi: 'Teknik layout responsif untuk layar mobile hingga desktop.',
        sumber: 'drive',
        driveUrl: 'https://drive.google.com/file/d/1FlexboxGridDemo123/view',
        previewUrl: 'https://drive.google.com/file/d/1FlexboxGridDemo123/preview',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=1FlexboxGridDemo123',
        meta: 'Google Drive • Tautan presentasi',
        uploadedBy: dosenMaya._id,
      },
      {
        course: courseJarkom._id,
        pertemuan: 7,
        topik: 'Subnetting & CIDR',
        judul: 'Modul Perhitungan Subnetting IPv4',
        deskripsi: 'Pembagian blok alamat IP, subnet mask, dan studi kasus topologi kampus.',
        sumber: 'drive',
        driveUrl: 'https://drive.google.com/file/d/1SubnettingDemo123/view',
        previewUrl: 'https://drive.google.com/file/d/1SubnettingDemo123/preview',
        downloadUrl: 'https://drive.google.com/uc?export=download&id=1SubnettingDemo123',
        meta: 'Google Drive • Berkas',
        uploadedBy: dosenSarah._id,
      },
    ]);

    // 4. Buat Tugas & Pengumpulan
    console.log('Membuat Tugas & Pengumpulan...');
    const future3Days = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const future6Days = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000);
    const past2Days = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    const tugasERD = await Assignment.create({
      course: courseBasisData._id,
      mataKuliah: courseBasisData.nama,
      kelas: courseBasisData.kelas,
      judul: 'Perancangan ERD Perpustakaan Digital',
      deskripsi: 'Rancanglah Entity Relationship Diagram (ERD) lengkap dengan entitas, atribut, kardinalitas, dan foreign key untuk sistem perpustakaan digital.',
      instruksi: [
        'Identifikasi minimal 5 entitas beserta atributnya.',
        'Tentukan primary key, foreign key, dan kardinalitas.',
        'Jelaskan relasi dan asumsi desain Anda.',
      ],
      catatanFormat: 'Format file: PDF atau tautan Google Drive / Figma.',
      tanggalDeadline: future3Days.toISOString().split('T')[0],
      jamDeadline: '23:59',
      deadlineTimestamp: future3Days,
      nilaiMaksimal: 100,
      status: 'aktif',
      createdBy: dosenMaya._id,
    });

    const tugasWeb = await Assignment.create({
      course: coursePemweb._id,
      mataKuliah: coursePemweb.nama,
      kelas: coursePemweb.kelas,
      judul: 'Halaman Web Responsif',
      deskripsi: 'Bangun halaman landing page responsif menggunakan Tailwind CSS atau CSS Grid & Flexbox.',
      instruksi: [
        'Pastikan tampilan mendukung layar mobile (360px) hingga desktop (1440px).',
        'Gunakan semantic HTML5 yang baik.',
      ],
      catatanFormat: 'Kumpulkan berkas ZIP atau tautan repository.',
      tanggalDeadline: future6Days.toISOString().split('T')[0],
      jamDeadline: '23:59',
      deadlineTimestamp: future6Days,
      nilaiMaksimal: 100,
      status: 'aktif',
      createdBy: dosenMaya._id,
    });

    const tugasSQL = await Assignment.create({
      course: courseBasisData._id,
      mataKuliah: courseBasisData.nama,
      kelas: courseBasisData.kelas,
      judul: 'Latihan Query SQL',
      deskripsi: 'Kerjakan 10 studi kasus query SQL meliputi SELECT, JOIN, GROUP BY, dan Subquery.',
      instruksi: [
        'Sertakan screenshot hasil eksekusi query pada DBMS.',
        'Tulis sintaks SQL dengan rapi dan beri komentar penjelasan.',
      ],
      catatanFormat: 'Kumpulkan laporan dalam format PDF.',
      tanggalDeadline: past2Days.toISOString().split('T')[0],
      jamDeadline: '23:59',
      deadlineTimestamp: past2Days,
      nilaiMaksimal: 100,
      status: 'penilaian',
      createdBy: dosenMaya._id,
    });

    await Assignment.create({
      course: coursePemweb._id,
      mataKuliah: coursePemweb.nama,
      kelas: coursePemweb.kelas,
      judul: 'Validasi Form JavaScript (Draf)',
      deskripsi: 'Implementasikan validasi input sisi klien menggunakan JavaScript DOM.',
      instruksi: ['Validasi format email kampus dan kekuatan password.'],
      catatanFormat: 'Format ZIP maksimal 10 MB.',
      tanggalDeadline: future6Days.toISOString().split('T')[0],
      jamDeadline: '23:59',
      deadlineTimestamp: future6Days,
      nilaiMaksimal: 100,
      status: 'draf',
      createdBy: dosenMaya._id,
    });

    // Submissions
    await Submission.create([
      {
        assignment: tugasERD._id,
        student: budi._id,
        studentName: budi.namaLengkap,
        nim: budi.nimOrNip,
        kelas: budi.kelas,
        fileName: '231011002_Budi_ERD.pdf',
        link: 'https://drive.google.com/file/d/1ExampleBudiERD/view',
        fileSize: '1.8 MB',
        catatan: 'ERD sudah dilengkapi normalisasi sampai 3NF, Bu.',
        submittedAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
        status: 'tepat',
        nilai: null,
      },
      {
        assignment: tugasERD._id,
        student: aditya._id,
        studentName: aditya.namaLengkap,
        nim: aditya.nimOrNip,
        kelas: aditya.kelas,
        fileName: '231011001_Aditya_ERD.pdf',
        link: 'https://drive.google.com/file/d/1ExampleAdityaERD/view',
        fileSize: '2.1 MB',
        catatan: 'Mohon koreksi jika ada kardinalitas yang kurang tepat.',
        submittedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
        status: 'tepat',
        nilai: 92,
        feedback: 'Struktur entitas sangat rapi dan relasi many-to-many sudah dipecah dengan benar.',
        gradedAt: new Date(Date.now() - 60 * 60 * 1000),
        gradedBy: dosenMaya._id,
      },
      {
        assignment: tugasWeb._id,
        student: nadia._id,
        studentName: nadia.namaLengkap,
        nim: nadia.nimOrNip,
        kelas: nadia.kelas,
        fileName: '231011024_Nadia_Web.zip',
        link: 'https://drive.google.com/file/d/1ExampleNadiaWeb/view',
        fileSize: '4.2 MB',
        catatan: 'Sudah responsif di mobile dan desktop.',
        submittedAt: new Date(Date.now() - 5 * 60 * 60 * 1000),
        status: 'tepat',
        nilai: null,
      },
      {
        assignment: tugasSQL._id,
        student: nadia._id,
        studentName: nadia.namaLengkap,
        nim: nadia.nimOrNip,
        kelas: nadia.kelas,
        fileName: '231011024_Nadia_SQL.pdf',
        link: 'https://drive.google.com/file/d/1ExampleNadiaSQL/view',
        fileSize: '1.4 MB',
        catatan: 'Lengkap dengan screenshot hasil query.',
        submittedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        status: 'tepat',
        nilai: 88,
        feedback: 'Query sudah tepat. Perhatikan konsistensi penulisan alias tabel.',
        gradedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        gradedBy: dosenMaya._id,
      },
      {
        assignment: tugasSQL._id,
        student: dimas._id,
        studentName: dimas.namaLengkap,
        nim: dimas.nimOrNip,
        kelas: dimas.kelas,
        fileName: '231011012_Dimas_SQL.pdf',
        link: 'https://drive.google.com/file/d/1ExampleDimasSQL/view',
        fileSize: '1.1 MB',
        catatan: 'Maaf terlambat mengumpulkan Bu.',
        submittedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        status: 'terlambat',
        nilai: 76,
        feedback: 'Subquery nomor 8 masih bisa disederhanakan menggunakan JOIN.',
        gradedAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
        gradedBy: dosenMaya._id,
      },
    ]);

    // 5. Buat Sesi Absensi & Record Kehadiran
    console.log('Membuat Sesi Absensi & Presensi...');
    const sessionP6 = await AttendanceSession.create({
      course: courseBasisData._id,
      pertemuan: 6,
      topik: 'Query SQL Lanjutan',
      tanggal: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      batasWaktu: '09.30 WIB',
      tokenSesi: '412890',
      isOpen: false,
      closedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      createdBy: dosenMaya._id,
    });

    await AttendanceRecord.create([
      { session: sessionP6._id, student: nadia._id, studentName: nadia.namaLengkap, nim: nadia.nimOrNip, waktu: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), status: 'hadir' },
      { session: sessionP6._id, student: budi._id, studentName: budi.namaLengkap, nim: budi.nimOrNip, waktu: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), status: 'hadir' },
      { session: sessionP6._id, student: aditya._id, studentName: aditya.namaLengkap, nim: aditya.nimOrNip, waktu: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), status: 'hadir' },
      { session: sessionP6._id, student: bella._id, studentName: bella.namaLengkap, nim: bella.nimOrNip, waktu: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), status: 'izin', pengajuan: { jenis: 'Izin', alasan: 'Keperluan keluarga', buktiNama: 'Surat_Izin_Bella.pdf', disetujui: true } },
      { session: sessionP6._id, student: dimas._id, studentName: dimas.namaLengkap, nim: dimas.nimOrNip, waktu: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), status: 'hadir' },
      { session: sessionP6._id, student: fajar._id, studentName: fajar.namaLengkap, nim: fajar.nimOrNip, waktu: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), status: 'alpa' },
    ]);

    const sessionP7 = await AttendanceSession.create({
      course: courseBasisData._id,
      pertemuan: 7,
      topik: 'Normalisasi Basis Data',
      tanggal: new Date().toISOString().split('T')[0],
      batasWaktu: '11.30 WIB',
      tokenSesi: '849201',
      isOpen: true,
      createdBy: dosenMaya._id,
    });

    await AttendanceRecord.create([
      {
        session: sessionP7._id,
        student: aditya._id,
        studentName: aditya.namaLengkap,
        nim: aditya.nimOrNip,
        waktu: new Date(Date.now() - 25 * 60 * 1000),
        status: 'hadir',
      },
      {
        session: sessionP7._id,
        student: budi._id,
        studentName: budi.namaLengkap,
        nim: budi.nimOrNip,
        waktu: new Date(Date.now() - 20 * 60 * 1000),
        status: 'hadir',
      },
      {
        session: sessionP7._id,
        student: dimas._id,
        studentName: dimas.namaLengkap,
        nim: dimas.nimOrNip,
        waktu: new Date(Date.now() - 12 * 60 * 1000),
        status: 'menunggu',
        pengajuan: {
          jenis: 'Sakit',
          alasan: 'Demam tinggi dan disarankan istirahat oleh dokter klinik kampus.',
          buktiNama: 'Surat_Keterangan_Dokter_Dimas.pdf',
          buktiUrl: '',
          disetujui: false,
          ditolak: false,
        },
      },
    ]);

    // 6. Buat Kuis & Attempt
    console.log('Membuat Kuis & Attempt...');
    const quizAktif = await Quiz.create({
      course: courseBasisData._id,
      mataKuliah: courseBasisData.nama,
      kelas: courseBasisData.kelas,
      judul: 'Kuis Normalisasi',
      durasi: 30,
      waktuBuka: new Date(Date.now() - 60 * 60 * 1000),
      waktuTutup: new Date(Date.now() + 6 * 60 * 60 * 1000),
      status: 'Aktif',
      autoGrading: true,
      createdBy: dosenMaya._id,
      questions: [
        {
          id: 1,
          tipe: 'pg',
          bobot: 25,
          tanya: 'Manakah syarat utama sebuah tabel memenuhi bentuk normal pertama (1NF)?',
          opsi: [
            'Setiap atribut hanya memiliki nilai yang atomik',
            'Semua atribut bukan kunci bergantung transitif',
            'Tabel tidak memiliki primary key',
            'Semua data disimpan dalam satu kolom',
          ],
          kunci: 0,
          panduan: '',
        },
        {
          id: 2,
          tipe: 'pg',
          bobot: 25,
          tanya: 'Ketergantungan fungsional di mana atribut non-kunci bergantung hanya pada sebagian composite key disebut...',
          opsi: [
            'Ketergantungan transitif',
            'Ketergantungan parsial (Partial dependency)',
            'Ketergantungan penuh',
            'Ketergantungan multivalued',
          ],
          kunci: 1,
          panduan: '',
        },
        {
          id: 3,
          tipe: 'pg',
          bobot: 25,
          tanya: 'Relasi 2NF yang tidak memiliki ketergantungan transitif antar atribut non-kunci telah memenuhi...',
          opsi: ['UNF', '1NF', '2NF', '3NF'],
          kunci: 3,
          panduan: '',
        },
        {
          id: 4,
          tipe: 'esai',
          bobot: 25,
          tanya: 'Jelaskan perbedaan mendasar antara 2NF dan 3NF!',
          opsi: [],
          kunci: 0,
          panduan: '2NF menghilangkan partial dependency; 3NF menghilangkan transitive dependency.',
        },
      ],
    });

    await Quiz.create({
      course: courseBasisData._id,
      mataKuliah: courseBasisData.nama,
      kelas: courseBasisData.kelas,
      judul: 'Kuis Relasi & JOIN',
      durasi: 30,
      waktuBuka: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      waktuTutup: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000),
      status: 'Terjadwal',
      autoGrading: true,
      createdBy: dosenMaya._id,
      questions: [
        {
          id: 1,
          tipe: 'pg',
          bobot: 50,
          tanya: 'Jenis JOIN yang hanya menampilkan baris dengan nilai cocok pada kedua tabel adalah...',
          opsi: ['INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'CROSS JOIN'],
          kunci: 0,
          panduan: '',
        },
        {
          id: 2,
          tipe: 'esai',
          bobot: 50,
          tanya: 'Jelaskan perbedaan INNER JOIN dan LEFT JOIN beserta contoh query!',
          opsi: [],
          kunci: 0,
          panduan: 'Konsep 25 poin · Contoh query 25 poin',
        },
      ],
    });

    const quizSelesai = await Quiz.create({
      course: courseBasisData._id,
      mataKuliah: courseBasisData.nama,
      kelas: courseBasisData.kelas,
      judul: 'Kuis Dasar SQL',
      durasi: 30,
      waktuBuka: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      waktuTutup: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000),
      status: 'Selesai',
      autoGrading: true,
      createdBy: dosenMaya._id,
      questions: [
        {
          id: 1,
          tipe: 'pg',
          bobot: 20,
          tanya: 'Perintah SQL untuk mengambil data dari tabel adalah...',
          opsi: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
          kunci: 0,
          panduan: '',
        },
        {
          id: 2,
          tipe: 'pg',
          bobot: 20,
          tanya: 'Klausa SQL untuk menyaring baris berdasarkan kondisi adalah...',
          opsi: ['ORDER BY', 'WHERE', 'GROUP BY', 'HAVING'],
          kunci: 1,
          panduan: '',
        },
        {
          id: 3,
          tipe: 'pg',
          bobot: 20,
          tanya: 'Fungsi agregat untuk menghitung jumlah baris adalah...',
          opsi: ['SUM()', 'AVG()', 'COUNT()', 'MAX()'],
          kunci: 2,
          panduan: '',
        },
        {
          id: 4,
          tipe: 'pg',
          bobot: 20,
          tanya: 'Perintah untuk mengurutkan hasil secara menurun adalah...',
          opsi: ['ASC', 'TOP', 'LIMIT', 'ORDER BY kolom DESC'],
          kunci: 3,
          panduan: '',
        },
        {
          id: 5,
          tipe: 'esai',
          bobot: 20,
          tanya: 'Tuliskan query untuk menghitung jumlah peminjaman setiap anggota perpustakaan.',
          opsi: [],
          kunci: 0,
          panduan: 'Harus menyertakan COUNT(*) dan GROUP BY id_anggota.',
        },
      ],
    });

    await QuizAttempt.create([
      {
        quiz: quizAktif._id,
        student: budi._id,
        studentName: budi.namaLengkap,
        nim: budi.nimOrNip,
        startedAt: new Date(Date.now() - 25 * 60 * 1000),
        submittedAt: new Date(Date.now() - 8 * 60 * 1000),
        elapsedSecs: 1020,
        status: 'Menunggu',
        answers: {
          0: { pilihanIndex: 0, isCorrect: true },
          1: { pilihanIndex: 1, isCorrect: true },
          2: { pilihanIndex: 3, isCorrect: true },
          3: { jawabanEsai: '2NF tidak boleh ada partial dependency, 3NF tidak boleh ada transitive dependency.', nilaiEsai: null },
        },
        pgScore: 75,
        esaiScore: 0,
        totalNilai: 75,
        violationLogs: [],
      },
      {
        quiz: quizSelesai._id,
        student: nadia._id,
        studentName: nadia.namaLengkap,
        nim: nadia.nimOrNip,
        startedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        submittedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000 + 26 * 60 * 1000),
        elapsedSecs: 1560,
        status: 'Selesai',
        feedback: 'Fungsi COUNT sudah tepat, perhatikan penggunaan GROUP BY id_anggota.',
        answers: {
          0: { pilihanIndex: 0, isCorrect: true },
          1: { pilihanIndex: 1, isCorrect: true },
          2: { pilihanIndex: 2, isCorrect: true },
          3: { pilihanIndex: 3, isCorrect: true },
          4: { jawabanEsai: 'SELECT id_anggota, COUNT(*) FROM peminjaman GROUP BY id_anggota;', nilaiEsai: 15 },
        },
        pgScore: 80,
        esaiScore: 15,
        totalNilai: 95,
        violationCount: 1,
        violationLogs: [
          { category: 'Pindah Tab', reason: 'Terdeteksi berpindah tab atau meminimalkan browser.', waktu: '09.18.14' },
        ],
      },
      {
        quiz: quizSelesai._id,
        student: aditya._id,
        studentName: aditya.namaLengkap,
        nim: aditya.nimOrNip,
        startedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        submittedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000 + 20 * 60 * 1000),
        elapsedSecs: 1200,
        status: 'Selesai',
        feedback: 'Sangat baik, seluruh jawaban akurat.',
        answers: {
          0: { pilihanIndex: 0, isCorrect: true },
          1: { pilihanIndex: 1, isCorrect: true },
          2: { pilihanIndex: 2, isCorrect: true },
          3: { pilihanIndex: 3, isCorrect: true },
          4: { jawabanEsai: 'SELECT id_anggota, COUNT(*) AS total FROM peminjaman GROUP BY id_anggota;', nilaiEsai: 20 },
        },
        pgScore: 80,
        esaiScore: 20,
        totalNilai: 100,
        violationCount: 0,
        violationLogs: [],
      },
      {
        quiz: quizSelesai._id,
        student: dimas._id,
        studentName: dimas.namaLengkap,
        nim: dimas.nimOrNip,
        startedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        submittedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000 + 28 * 60 * 1000),
        elapsedSecs: 1680,
        status: 'Selesai',
        feedback: 'Cukup baik, pelajari kembali klausa WHERE dan GROUP BY.',
        answers: {
          0: { pilihanIndex: 1, isCorrect: false },
          1: { pilihanIndex: 1, isCorrect: true },
          2: { pilihanIndex: 2, isCorrect: true },
          3: { pilihanIndex: 3, isCorrect: true },
          4: { jawabanEsai: 'SELECT id_anggota, COUNT(*) FROM peminjaman;', nilaiEsai: 10 },
        },
        pgScore: 60,
        esaiScore: 10,
        totalNilai: 70,
        violationCount: 2,
        violationLogs: [
          { category: 'Pindah Tab', reason: 'Terdeteksi berpindah tab.', waktu: '09.15.22' },
          { category: 'Screenshot', reason: 'Terdeteksi menekan PrintScreen.', waktu: '09.21.45' },
        ],
      },
    ]);

    // 7. Notifikasi Real dari MongoDB
    console.log('Membuat Notifikasi di MongoDB...');
    await Notification.create([
      // Notifikasi untuk Nadia (Mahasiswa)
      {
        recipient: nadia._id,
        kategori: 'absensi',
        judul: 'Absensi pertemuan 7 sudah dibuka',
        deskripsi: `Basis Data · Lakukan presensi sebelum pukul ${sessionP7.batasWaktu}`,
        isRead: false,
        targetPath: '/mahasiswa/absensi/if203',
      },
      {
        recipient: nadia._id,
        kategori: 'kuis',
        judul: 'Kuis Normalisasi sudah bisa dikerjakan',
        deskripsi: 'Basis Data · 4 soal, 30 menit. Segera kerjakan sebelum waktu tutup.',
        isRead: false,
        targetPath: '/mahasiswa/kuis',
      },
      {
        recipient: nadia._id,
        kategori: 'materi',
        judul: 'Materi baru: Slide Materi Normalisasi Data',
        deskripsi: 'Dr. Maya Putri, M.Kom. menambahkan materi pertemuan 7 melalui Google Drive.',
        isRead: false,
        targetPath: '/mahasiswa/materi',
      },
      {
        recipient: nadia._id,
        kategori: 'nilai',
        judul: 'Nilai Latihan Query SQL sudah terbit',
        deskripsi: 'Basis Data · Nilai Anda 88/100. Lihat feedback dari Dr. Maya Putri, M.Kom.',
        isRead: true,
        targetPath: '/mahasiswa/tugas',
      },
      // Notifikasi untuk Budi (Mahasiswa)
      {
        recipient: budi._id,
        kategori: 'materi',
        judul: 'Materi baru ditambahkan',
        deskripsi: 'Basis Data · Normalisasi Basis Data 1NF-3NF',
        isRead: false,
        targetPath: '/mahasiswa/materi',
      },
      {
        recipient: budi._id,
        kategori: 'tugas',
        judul: 'Tugas baru diterbitkan',
        deskripsi: 'Basis Data · Perancangan ERD Perpustakaan Digital',
        isRead: false,
        targetPath: '/mahasiswa/tugas',
      },
      // Notifikasi untuk Dr. Maya Putri (Dosen)
      {
        recipient: dosenMaya._id,
        kategori: 'pengajuan',
        judul: 'Dimas Saputra mengajukan Sakit — Pertemuan 7',
        deskripsi: 'Basis Data · Surat Keterangan Dokter terlampir. Memerlukan konfirmasi dosen.',
        isRead: false,
        targetPath: '/absensi',
      },
      {
        recipient: dosenMaya._id,
        kategori: 'pengumpulan',
        judul: 'Budi Rahardjo mengumpulkan tugas',
        deskripsi: 'Perancangan ERD Perpustakaan Digital · 231011002 (TI-3A)',
        isRead: false,
        targetPath: `/tugas/nilai/${tugasERD._id}`,
      },
      {
        recipient: dosenMaya._id,
        kategori: 'kuis',
        judul: 'Budi Rahardjo mengumpulkan Kuis Normalisasi',
        deskripsi: 'Jawaban esai menunggu penilaian dosen.',
        isRead: false,
        targetPath: `/kuis/hasil/${quizAktif._id}`,
      },
      {
        recipient: dosenMaya._id,
        kategori: 'pelanggaran',
        judul: 'Pelanggaran anti-cheating terdeteksi — Kuis Dasar SQL',
        deskripsi: 'Dimas Saputra: 2 pelanggaran (Pindah Tab, Screenshot). Lihat detail di Hasil Kuis.',
        isRead: true,
        targetPath: `/kuis/hasil/${quizSelesai._id}`,
      },
    ]);

    console.log('\n======================================================');
    console.log('🎉 SEED DATA MONGODB BERHASIL DIBUAT DENGAN SEMPURNA!');
    console.log('======================================================');
    console.log('Akun Dosen Utama:');
    console.log('  Email: maya.putri@dosen.cakrawala.ac.id');
    console.log('  Password: password123');
    console.log('\nAkun Dosen Kedua:');
    console.log('  Email: sarah.wulandari@ti.kampus.ac.id');
    console.log('  Password: password123');
    console.log('\nAkun Mahasiswa Utama:');
    console.log('  Email: nadia.rahma@student.cakrawala.ac.id');
    console.log('  Password: password123');
    console.log('\nAkun Mahasiswa Lainnya (total 8 mahasiswa di MongoDB):');
    console.log('  budi.rahardjo@mhs.kampus.ac.id / aditya.pratama@student.cakrawala.ac.id / ...');
    console.log('  Password semua akun: password123');
    console.log('\nToken Presensi Aktif (IF203 P7): 849201');
    console.log('Mahasiswa belum diundang ke IF203 (untuk tes fitur Undang): Siti Aisyah, Rizky Ramadhan');
    console.log('======================================================\n');

    process.exit(0);
  } catch (err) {
    console.error('Seed gagal:', err);
    process.exit(1);
  }
};

seedData();
