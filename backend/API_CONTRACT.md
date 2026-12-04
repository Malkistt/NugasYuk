# API Contract — LMS NugasYuk

Dokumen ini mendefinisikan seluruh kontrak API antara Frontend (`client/`) dan Backend (`backend/`) untuk platform LMS NugasYuk.
Semua respons API wajib mengikuti format amplop standar:
```json
{
  "success": true,
  "message": "Pesan status atau deskripsi aksi",
  "data": { ... } atau [ ... ]
}
```
Untuk respons error:
```json
{
  "success": false,
  "message": "Pesan kesalahan atau validasi gagal",
  "errors": [ ... ] // opsional jika ada rincian validasi field
}
```

Status HTTP yang digunakan:
- `200 OK`: Permintaan berhasil (GET, PUT, PATCH, DELETE berhasil).
- `201 Created`: Pembuatan resource baru berhasil (POST register, create materi, submission, kuis, dll).
- `400 Bad Request`: Validasi input gagal, format payload salah, atau parameter wajib tidak lengkap.
- `401 Unauthorized`: Token tidak ada, tidak valid, atau telah kadaluarsa.
- `403 Forbidden`: Role pengguna tidak berhak mengakses endpoint (misal: Mahasiswa akses endpoint Dosen).
- `404 Not Found`: Resource yang diminta tidak ditemukan.
- `500 Internal Server Error`: Kesalahan server internal.

---

## 1. Modul Autentikasi & Profil (Fase 1)

### 1.1 Register
- **Halaman UI:** `client/src/pages/auth/RegisterPage.jsx`
- **Method & Endpoint:** `POST /api/auth/register`
- **Akses:** Publik
- **Request Body:**
  ```json
  {
    "namaLengkap": "Budi Santoso",
    "email": "budi@kampus.ac.id",
    "password": "password123",
    "role": "mahasiswa", // "dosen" | "mahasiswa"
    "nimOrNip": "220101001"
  }
  ```
- **Response `201 Created`:**
  ```json
  {
    "success": true,
    "message": "Registrasi berhasil",
    "data": {
      "user": {
        "id": "6741ab...",
        "namaLengkap": "Budi Santoso",
        "email": "budi@kampus.ac.id",
        "role": "mahasiswa",
        "nimOrNip": "220101001"
      },
      "token": "eyJhbGciOi..."
    }
  }
  ```

### 1.2 Login
- **Halaman UI:** `client/src/pages/auth/LoginPage.jsx`
- **Method & Endpoint:** `POST /api/auth/login`
- **Akses:** Publik
- **Request Body:**
  ```json
  {
    "email": "budi@kampus.ac.id",
    "password": "password123"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "Login berhasil",
    "data": {
      "user": {
        "id": "6741ab...",
        "namaLengkap": "Budi Santoso",
        "email": "budi@kampus.ac.id",
        "role": "mahasiswa",
        "nimOrNip": "220101001",
        "avatarUrl": ""
      },
      "token": "eyJhbGciOi..."
    }
  }
  ```

### 1.3 Get Current User (`/me`)
- **Digunakan oleh:** `AuthContext.jsx`, Inisialisasi Auth Guard
- **Method & Endpoint:** `GET /api/auth/me`
- **Headers:** `Authorization: Bearer <token>`
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "Data pengguna berhasil diambil",
    "data": {
      "user": {
        "id": "6741ab...",
        "namaLengkap": "Budi Santoso",
        "email": "budi@kampus.ac.id",
        "role": "mahasiswa",
        "nimOrNip": "220101001",
        "avatarUrl": ""
      }
    }
  }
  ```

### 1.4 Forgot Password
- **Halaman UI:** `client/src/pages/auth/ForgotPasswordPage.jsx`
- **Method & Endpoint:** `POST /api/auth/forgot-password`
- **Akses:** Publik
- **Request Body:**
  ```json
  {
    "email": "budi@kampus.ac.id"
  }
  ```
- **Response `200 OK` (Dev Mode mengembalikan token reset):**
  ```json
  {
    "success": true,
    "message": "Tautan pemulihan kata sandi telah dibuat",
    "data": {
      "resetToken": "a1f9e8...",
      "resetLink": "/reset-password?token=a1f9e8..."
    }
  }
  ```

### 1.5 Reset Password
- **Halaman UI:** `client/src/pages/auth/ResetPasswordPage.jsx`
- **Method & Endpoint:** `POST /api/auth/reset-password`
- **Akses:** Publik
- **Request Body:**
  ```json
  {
    "token": "a1f9e8...",
    "password": "newpassword123"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "Kata sandi berhasil diperbarui, silakan login kembali"
  }
  ```

### 1.6 Get & Update Profil Dosen
- **Halaman UI:** `client/src/pages/dosen/ProfilDosen.jsx`
- **Method & Endpoint:**
  - `GET /api/users/profile`
  - `PUT /api/users/profile`
  - `PUT /api/users/change-password`
- **Akses:** Private (`role: dosen`)
- **Response `GET /api/users/profile`:**
  ```json
  {
    "success": true,
    "data": {
      "id": "6741ab...",
      "namaLengkap": "Dr. Ir. Sarah Wulandari, M.Kom.",
      "nidn": "0412088501",
      "jabatan": "Lektor Kepala",
      "statusKepegawaian": "Dosen Tetap",
      "fakultas": "Teknologi Informasi",
      "programStudi": "Teknik Informatika",
      "mataKuliah": ["Algoritma Pemrograman", "Basis Data", "Sistem Terdistribusi"],
      "emailKampus": "sarah.wulandari@ti.kampus.ac.id",
      "nomorTelepon": "+62 812-3456-7890",
      "emailPemulihan": "sarah.w@gmail.com",
      "avatarUrl": "https://images.unsplash.com/...",
      "lastPasswordUpdate": "2 bulan lalu"
    }
  }
  ```
- **Payload `PUT /api/users/profile`:**
  ```json
  {
    "namaLengkap": "Dr. Ir. Sarah Wulandari, M.Kom.",
    "nomorTelepon": "+62 812-3456-7890",
    "emailPemulihan": "sarah.w@gmail.com",
    "avatarUrl": "https://..."
  }
  ```
- **Payload `PUT /api/users/change-password`:**
  ```json
  {
    "currentPassword": "passwordLama123",
    "newPassword": "passwordBaru123"
  }
  ```

### 1.7 Get & Update Profil Mahasiswa
- **Halaman UI:** `client/src/pages/mahasiswa/ProfilMahasiswa.jsx`
- **Method & Endpoint:**
  - `GET /api/users/profile`
  - `PUT /api/users/profile`
  - `PUT /api/users/change-password`
- **Akses:** Private (`role: mahasiswa`)
- **Response `GET /api/users/profile`:**
  ```json
  {
    "success": true,
    "data": {
      "id": "6741ab...",
      "namaLengkap": "Budi Rahardjo",
      "nim": "210401045",
      "kelas": "TI-4A",
      "statusAkademik": "Aktif",
      "programStudi": "Teknik Informatika",
      "semester": "Semester 4",
      "angkatan": "2021",
      "emailKampus": "budi.rahardjo@mhs.kampus.ac.id",
      "nomorTelepon": "+62 813-9876-5432",
      "emailPemulihan": "budi.personal@gmail.com",
      "avatarUrl": "https://images.unsplash.com/...",
      "lastPasswordUpdate": "3 minggu lalu"
    }
  }
  ```

---

## 2. Modul Kelas & Materi Perkuliahan (Fase 2)

### 2.1 Get Courses & Join Class
- **Method & Endpoint:**
  - `GET /api/courses` (Dosen: kelas yang diampu; Mahasiswa: kelas yang diikuti)
  - `POST /api/courses/join` (Mahasiswa join kelas via kode kelas)
  - `POST /api/courses` (Dosen membuat kelas baru)
- **Response `GET /api/courses`:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "c1",
        "kodeMk": "IF203",
        "nama": "Basis Data",
        "kelas": "TI-3A",
        "semester": "Genap 2023/2024",
        "dosenName": "Dr. Ir. Sarah Wulandari, M.Kom.",
        "pertemuanAktif": 7,
        "pertemuanTotal": 16
      }
    ]
  }
  ```
- **Payload `POST /api/courses/join`:**
  ```json
  {
    "kodeKelas": "IF203-TI3A"
  }
  ```

### 2.2 Kelola Materi (Dosen)
- **Halaman UI:** `client/src/pages/dosen/MateriDosen.jsx`
- **Endpoints:**
  - `GET /api/materials?courseId=...&search=...&sortBy=...&order=...`
  - `POST /api/materials` (Upload file multipart/form-data atau link Google Drive)
  - `PUT /api/materials/:id`
  - `DELETE /api/materials/:id`
- **Akses:** Private (`role: dosen`)
- **Request Body (Multipart Form atau JSON):**
  - `courseId`: string ID kelas
  - `pertemuan`: number / string (misal: `7` atau `Pertemuan 7 · Normalisasi Database`)
  - `topik`: string (misal: `Normalisasi 1NF sampai 3NF`)
  - `judul`: string (misal: `Modul 07 - BCNF.pdf`)
  - `deskripsi`: string HTML
  - `sumber`: `drive` | `pdf` | `doc`
  - `file`: binary upload (jika sumber bukan drive)
  - `url`: link Google Drive (jika sumber drive)
- **Response Object Item Materi:**
  ```json
  {
    "id": "m1",
    "courseId": "c1",
    "mkCode": "IF203",
    "mkName": "Basis Data",
    "pertemuan": "Pertemuan 7 · Normalisasi Database",
    "topik": "Normalisasi 1NF, 2NF, 3NF dan BCNF",
    "judul": "Modul 07 - Normalisasi Database.pdf",
    "deskripsi": "<p>Materi pertemuan ke-7 membahas bentuk normalisasi...</p>",
    "sumber": "drive",
    "url": "https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs/view",
    "previewUrl": "https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs/preview",
    "downloadUrl": "https://drive.google.com/uc?export=download&id=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs",
    "meta": "Google Drive · PDF · 2.4 MB",
    "createdAt": "2024-03-20T10:00:00.000Z"
  }
  ```

### 2.3 Lihat Materi (Mahasiswa)
- **Halaman UI:** `client/src/pages/mahasiswa/MateriMahasiswa.jsx`
- **Endpoints:**
  - `GET /api/materials/student?courseId=...&search=...`
  - `GET /api/materials/:id`
- **Akses:** Private (`role: mahasiswa`)
- **Response:** Sama dengan item materi di atas, disertai status akses dan link unduh/pratinjau yang valid.

---

## 3. Modul Notifikasi (Fase 2)

- **Halaman UI:** `client/src/pages/dosen/NotifikasiDosen.jsx`, `client/src/pages/mahasiswa/NotifikasiMahasiswa.jsx`
- **Context:** `client/src/context/NotificationContext.jsx`
- **Endpoints:**
  - `GET /api/notifications?unreadOnly=false&category=...`
  - `PATCH /api/notifications/:id/read`
  - `PATCH /api/notifications/read-all`
  - `DELETE /api/notifications/:id`
- **Akses:** Private (Semua role terautentikasi)
- **Response Format:**
  ```json
  {
    "success": true,
    "data": {
      "unreadCount": 3,
      "notifications": [
        {
          "id": "n1",
          "kategori": "pengajuan", // 'pengajuan'|'pengumpulan'|'pelanggaran'|'kuis'|'penilaian'|'materi'|'absensi'|'deadline'
          "judul": "Pengajuan Izin Masuk",
          "deskripsi": "Ahmad Fauzi (210401088) mengajukan izin untuk Pertemuan 7 Basis Data",
          "waktu": "10 menit yang lalu",
          "isRead": false,
          "targetPath": "/dosen/absensi"
        }
      ]
    }
  }
  ```

---

## 4. Modul Tugas & Pengumpulan (Fase 3)

### 4.1 Kelola Tugas (Dosen)
- **Halaman UI:** `client/src/pages/dosen/DaftarTugasDosen.jsx`, `client/src/pages/dosen/FormTugasDosen.jsx`
- **Endpoints:**
  - `GET /api/assignments?courseId=...&status=...&search=...`
  - `POST /api/assignments` (Buat tugas baru)
  - `GET /api/assignments/:id`
  - `PUT /api/assignments/:id`
  - `DELETE /api/assignments/:id`
- **Akses:** Private (`role: dosen`)
- **Payload Buat/Edit Tugas:**
  ```json
  {
    "courseId": "c1",
    "judul": "Tugas 04 — Perancangan ERD dan Skema Relasi",
    "mataKuliah": "Basis Data",
    "kelas": "TI-3A",
    "deskripsi": "<p>Rancanglah ERD untuk studi kasus sistem perpustakaan digital...</p>",
    "tanggalDeadline": "2024-04-15",
    "jamDeadline": "23:59",
    "nilaiMaksimal": 100,
    "formatAllowed": "PDF, ZIP",
    "maxSize": 10,
    "status": "aktif", // 'aktif' | 'penilaian' | 'draf'
    "lampiran": {
      "nama": "Panduan_Tugas_04.pdf",
      "url": "/uploads/assignments/panduan.pdf",
      "info": "PDF · 512 KB"
    }
  }
  ```
- **Response Item Tugas:**
  ```json
  {
    "id": "t1",
    "courseId": "c1",
    "mk": "Basis Data",
    "mataKuliah": "Basis Data",
    "kelas": "TI-3A",
    "judul": "Tugas 04 — Perancangan ERD dan Skema Relasi",
    "deskripsi": "<p>Rancanglah ERD...</p>",
    "tanggalDeadline": "2024-04-15",
    "jamDeadline": "23:59",
    "deadlineTimestamp": "2024-04-15T23:59:00.000Z",
    "deadlineText": "15 Apr 2024, 23:59 WIB",
    "deadlineFull": "Senin, 15 April 2024 - 23:59 WIB",
    "nilaiMaksimal": 100,
    "formatAllowed": "PDF, ZIP",
    "maxSize": 10,
    "status": "aktif",
    "lampiran": {
      "nama": "Panduan_Tugas_04.pdf",
      "info": "PDF · 512 KB",
      "url": "/uploads/assignments/panduan.pdf"
    },
    "totalMahasiswa": 38,
    "dikumpulkan": 34,
    "dinilai": 28,
    "belumDinilai": 6
  }
  ```

### 4.2 Penilaian Tugas (Dosen)
- **Halaman UI:** `client/src/pages/dosen/PenilaianTugasDosen.jsx`
- **Endpoints:**
  - `GET /api/assignments/:id/submissions?filter=...&search=...`
  - `POST /api/submissions/:id/grade`
- **Akses:** Private (`role: dosen`)
- **Payload `POST /api/submissions/:id/grade`:**
  ```json
  {
    "nilai": 88,
    "feedback": "Pengerjaan ERD sudah sangat rapi. Perhatikan normalisasi tabel transaksi."
  }
  ```
- **Response Item Pengumpulan:**
  ```json
  {
    "id": "sub1",
    "assignmentId": "t1",
    "studentId": "mhs1",
    "studentName": "Ahmad Fauzi",
    "nim": "210401088",
    "kelas": "TI-3A",
    "fileName": "Tugas04_AhmadFauzi_210401088.pdf",
    "fileUrl": "/uploads/submissions/Tugas04_AhmadFauzi.pdf",
    "fileSize": "2.4 MB",
    "catatan": "Tugas sudah disesuaikan dengan revisi pertemuan 6.",
    "submittedAt": "14 Apr 2024, 21:15 WIB",
    "status": "tepat", // 'tepat' | 'terlambat'
    "nilai": 88,
    "feedback": "Pengerjaan ERD sudah sangat rapi...",
    "gradedAt": "16 Apr 2024, 10:00 WIB"
  }
  ```

### 4.3 Tugas & Pengumpulan (Mahasiswa)
- **Halaman UI:** `client/src/pages/mahasiswa/TugasMahasiswa.jsx`
- **Endpoints:**
  - `GET /api/assignments/student?filter=...&search=...` (Filter: 'semua' | 'belum' | 'selesai' | 'dinilai')
  - `POST /api/assignments/:id/submit` (Multipart file upload atau URL)
- **Akses:** Private (`role: mahasiswa`)
- **Payload Pengumpulan:**
  - `file`: binary file (multer disk storage)
  - `catatan`: string teks catatan mahasiswa
  - `link`: string (opsional jika pengumpulan tautan)

---

## 5. Modul Absensi & Kehadiran (Fase 4)

### 5.1 Sesi & Rekap Absensi (Dosen)
- **Halaman UI:** `client/src/pages/dosen/AbsensiDosen.jsx`
- **Endpoints:**
  - `GET /api/attendance/sessions?courseId=...`
  - `POST /api/attendance/sessions` (Buka sesi absensi baru)
  - `PATCH /api/attendance/sessions/:id/close` (Tutup sesi absensi)
  - `GET /api/attendance/sessions/:id/records` (Daftar absensi mahasiswa)
  - `PATCH /api/attendance/records/:recordId/verify` (Setujui/tolak izin/sakit)
  - `PATCH /api/attendance/records/:recordId/status` (Ubah status hadir manual)
- **Payload Buka Sesi:**
  ```json
  {
    "courseId": "c1",
    "pertemuan": 7,
    "topik": "Normalisasi Database",
    "tanggal": "2024-04-18",
    "batasWaktu": "10:30",
    "tokenSesi": "847291"
  }
  ```
- **Response Record Absensi Mahasiswa:**
  ```json
  {
    "id": "rec1",
    "studentId": "mhs1",
    "studentName": "Ahmad Fauzi",
    "nim": "210401088",
    "waktu": "09.04 WIB",
    "status": "hadir", // 'hadir' | 'izin' | 'sakit' | 'alpa' | 'menunggu'
    "pengajuan": {
      "jenis": "Izin",
      "alasan": "Mengikuti lomba karya tulis ilmiah nasional",
      "buktiNama": "Surat_Tugas_Lomba.pdf",
      "buktiUrl": "/uploads/attendance/Surat_Tugas_Lomba.pdf",
      "disetujui": false,
      "ditolak": false
    }
  }
  ```

### 5.2 Input & Riwayat Absensi (Mahasiswa)
- **Halaman UI:** `client/src/pages/mahasiswa/AbsensiMahasiswa.jsx`, `client/src/pages/mahasiswa/DetailAbsensiMahasiswa.jsx`
- **Endpoints:**
  - `GET /api/attendance/student/courses` (Ringkasan persentase kehadiran per mata kuliah)
  - `GET /api/attendance/student/active-session` (Sesi aktif yang butuh input token)
  - `POST /api/attendance/check-in` (Input token 6 digit untuk hadir)
  - `POST /api/attendance/submit-excuse` (Pengajuan Izin/Sakit dengan upload file bukti)
  - `GET /api/attendance/student/records?courseId=...` (Riwayat pertemuan 1-16)
- **Payload Check-in Token:**
  ```json
  {
    "sessionId": "ses1",
    "token": "847291"
  }
  ```
- **Payload Pengajuan Izin/Sakit:**
  - `sessionId`: string ID sesi
  - `jenis`: `Izin` | `Sakit`
  - `alasan`: string
  - `bukti`: file binary (Surat dokter / surat tugas)

---

## 6. Modul Kuis & Ujian (Fase 4)

### 6.1 Kelola Kuis & Hasil Kuis (Dosen)
- **Halaman UI:** `client/src/pages/dosen/KelolaKuisDosen.jsx`, `client/src/pages/dosen/HasilKuisDosen.jsx`
- **Endpoints:**
  - `GET /api/quizzes?courseId=...&search=...`
  - `POST /api/quizzes` (Buat kuis)
  - `GET /api/quizzes/:id`
  - `PUT /api/quizzes/:id`
  - `DELETE /api/quizzes/:id`
  - `GET /api/quizzes/:id/attempts` (Rekap pengerjaan mahasiswa & log kecurangan)
  - `POST /api/quiz-attempts/:attemptId/grade-essay` (Beri nilai soal esai manual)
- **Payload Pembuatan Kuis:**
  ```json
  {
    "courseId": "c1",
    "mataKuliah": "Basis Data",
    "kelas": "TI-3A",
    "judul": "Kuis 02 — Normalisasi dan ERD",
    "durasi": 45,
    "waktuBuka": "2024-04-20T08:00:00.000Z",
    "waktuTutup": "2024-04-20T12:00:00.000Z",
    "autoGrading": true,
    "status": "Aktif", // 'Aktif' | 'Terjadwal' | 'Selesai' | 'Draf'
    "questions": [
      {
        "id": 1,
        "tipe": "pg",
        "bobot": 10,
        "tanya": "Bentuk normalisasi yang menghilangkan ketergantungan parsial adalah...",
        "opsi": ["1NF", "2NF", "3NF", "BCNF"],
        "kunci": 1,
        "panduan": ""
      },
      {
        "id": 2,
        "tipe": "esai",
        "bobot": 20,
        "tanya": "Jelaskan perbedaan antara Boyce-Codd Normal Form (BCNF) dengan Third Normal Form (3NF)!",
        "opsi": [],
        "kunci": null,
        "panduan": "Kriteria: sebutkan determinan kandidat kunci dan dependensi transitif."
      }
    ]
  }
  ```
- **Response Detail Rekap Mahasiswa (`/api/quizzes/:id/attempts`):**
  ```json
  {
    "id": "att1",
    "studentId": "mhs1",
    "studentName": "Ahmad Fauzi",
    "nim": "210401088",
    "startedAt": "09:00 WIB",
    "submittedAt": "09:38 WIB",
    "elapsedSecs": 2280,
    "pgScore": 60,
    "esaiScore": 25,
    "totalNilai": 85,
    "status": "Selesai", // 'Selesai' | 'Menunggu'
    "violationCount": 2,
    "violationLogs": [
      {
        "category": "Pindah Tab",
        "reason": "Membuka tab lain di peramban",
        "waktu": "09:14:22 WIB"
      }
    ]
  }
  ```

### 6.2 Pengerjaan Kuis (Mahasiswa)
- **Halaman UI:** `client/src/pages/mahasiswa/KuisMahasiswa.jsx`, `client/src/pages/mahasiswa/PengerjaanKuisMahasiswa.jsx`, `client/src/pages/mahasiswa/HasilKuisMahasiswa.jsx`
- **Endpoints:**
  - `GET /api/quizzes/student` (Daftar kuis aktif, terjadwal, dan riwayat selesai)
  - `GET /api/quizzes/:id/take` (Mulai kuis, dapat daftar soal tanpa kunci jawaban)
  - `POST /api/quizzes/:id/violation` (Catat pelanggaran pindah tab/window blur)
  - `POST /api/quizzes/:id/submit` (Kirim jawaban PG & Esai)
  - `GET /api/quizzes/:id/result` (Hasil skor, ulasan jawaban, dan status penilaian)
- **Payload Submit Kuis:**
  ```json
  {
    "answers": {
      "1": 1,
      "2": "Perbedaannya terletak pada penanganan atribut non-prime dan determinan..."
    },
    "violationLogs": [
      {
        "category": "Pindah Tab",
        "reason": "Membuka tab lain di peramban",
        "waktu": "09:14:22 WIB"
      }
    ]
  }
  ```

---

## 7. Modul Dashboard & Agregasi Statistik (Fase 5)

### 7.1 Dashboard Dosen
- **Halaman UI:** `client/src/pages/dosen/DashboardDosen.jsx`
- **Method & Endpoint:** `GET /api/dashboard/dosen`
- **Akses:** Private (`role: dosen`)
- **Response Format:**
  ```json
  {
    "success": true,
    "data": {
      "stats": {
        "totalKelas": 4,
        "totalMahasiswa": 142,
        "tugasAktif": 3,
        "perluDinilai": 18
      },
      "activeClasses": [
        {
          "id": "c1",
          "kodeMk": "IF203",
          "nama": "Basis Data",
          "kelas": "TI-3A",
          "totalMahasiswa": 38,
          "pertemuanAktif": 7,
          "pertemuanTotal": 16,
          "kehadiranRataRata": 92
        }
      ],
      "pendingGradings": [
        {
          "id": "t1",
          "judul": "Tugas 04 — Perancangan ERD",
          "mk": "Basis Data",
          "kelas": "TI-3A",
          "deadlineText": "15 Apr 2024",
          "belumDinilai": 6,
          "totalTerkumpul": 34
        }
      ],
      "recentActivities": [
        {
          "id": "act1",
          "tipe": "pengumpulan",
          "pesan": "Ahmad Fauzi mengumpulkan Tugas 04",
          "waktu": "15 menit lalu"
        }
      ]
    }
  }
  ```

### 7.2 Dashboard Mahasiswa
- **Halaman UI:** `client/src/pages/mahasiswa/DashboardMahasiswa.jsx`
- **Method & Endpoint:** `GET /api/dashboard/mahasiswa`
- **Akses:** Private (`role: mahasiswa`)
- **Response Format:**
  ```json
  {
    "success": true,
    "data": {
      "stats": {
        "ipk": 3.78,
        "sksDiambil": 21,
        "tugasMendatang": 2,
        "kehadiranRataRata": 96
      },
      "upcomingAssignments": [
        {
          "id": "t1",
          "judul": "Tugas 04 — Perancangan ERD",
          "mk": "Basis Data",
          "deadlineText": "15 Apr 2024, 23:59 WIB",
          "sisaWaktu": "2 hari lagi",
          "status": "belum_dikumpulkan"
        }
      ],
      "activeQuizzes": [
        {
          "id": "q1",
          "judul": "Kuis 02 — Normalisasi",
          "mk": "Basis Data",
          "durasi": 45,
          "waktuBuka": "20 Apr 2024, 08:00 WIB",
          "status": "Siap Dikerjakan"
        }
      ],
      "attendanceSummary": [
        {
          "courseId": "c1",
          "mk": "Basis Data",
          "hadir": 6,
          "total": 7,
          "persentase": 86
        }
      ]
    }
  }
  ```

---

## 8. Ringkasan Mapping File Service Frontend

| File Service di `client/src/services/` | Endpoint Backend Utama |
|---|---|
| `api.js` | Axios instance, interceptor auth header token, redirect 401 |
| `authService.js` | `/api/auth/register`, `/login`, `/me`, `/forgot-password`, `/reset-password`, `/profile`, `/change-password` |
| `materiService.js` | `/api/materials`, `/api/materials/student`, `/api/courses` |
| `tugasService.js` | `/api/assignments`, `/api/assignments/student`, `/api/submissions` |
| `absensiService.js` | `/api/attendance/sessions`, `/api/attendance/records`, `/api/attendance/check-in`, `/api/attendance/submit-excuse` |
| `kuisService.js` | `/api/quizzes`, `/api/quizzes/student`, `/api/quiz-attempts` |

