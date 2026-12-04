# Dokumentasi Pengujian End-to-End NugasYuk

Panduan ini berisi langkah-langkah pengujian seluruh fitur web LMS NugasYuk (Dosen dan Mahasiswa) secara end-to-end dengan data nyata dari API.

---

## 1. Akun Pengujian (Seed Data)

Setelah menjalankan `node seed.js` di direktori `backend/`, akun berikut tersedia untuk digunakan:

### Akun Dosen
- **Email:** `sarah.wulandari@ti.kampus.ac.id`
- **Password:** `password123`
- **Nama:** Dr. Sarah Wulandari, M.Kom.
- **NIP:** 198705122015042001
- **Kelas Tersedia:** Basis Data (TI-3A), Kode Gabung: `IF203-TI3A`

### Akun Mahasiswa 1
- **Email:** `budi.rahardjo@mhs.kampus.ac.id`
- **Password:** `password123`
- **Nama:** Budi Rahardjo
- **NIM:** 231011001

### Akun Mahasiswa 2
- **Email:** `nadia.rahma@student.cakrawala.ac.id`
- **Password:** `password123`
- **Nama:** Nadia Rahma
- **NIM:** 231011024

---

## 2. Persiapan Server & Frontend

### Menjalankan Backend
```bash
cd backend
npm install
npm run dev
# Backend berjalan di http://localhost:5000
```

### Menjalankan Frontend
```bash
cd client
npm install
npm run dev
# Frontend berjalan di http://localhost:5173
```

### Reset Data / Seeding Ulang
```bash
cd backend
node seed.js
```

---

## 3. Skenario Pengujian Alur Utama (End-to-End)

### Skenario A: Autentikasi & Profil (Fase 1)
1. Buka `http://localhost:5173/login`.
2. Login sebagai Dosen (`sarah.wulandari@ti.kampus.ac.id` / `password123`) -> Otomatis diarahkan ke Dashboard Dosen `/dashboard`.
3. Buka menu Profil Dosen `/profil` -> Periksa data profil sesuai database, lakukan pengubahan data (telepon/alamat) -> Perubahan tersimpan.
4. Logout -> Buka halaman Lupa Password `/lupa-password` -> Masukkan email, token reset password tercetak di response / console.
5. Gunakan token untuk reset password di `/reset-password?token=...` -> Password berhasil diubah.

### Skenario B: Kelas, Materi, & Notifikasi (Fase 2)
1. Login sebagai Dosen -> Masuk ke menu **Materi** `/materi`.
2. Tambahkan materi baru pertemuan 8 dengan tautan Google Drive -> Tersimpan dan muncul di daftar materi.
3. Notifikasi massal terkirim ke mahasiswa di kelas.
4. Login sebagai Mahasiswa (`nadia.rahma@student.cakrawala.ac.id` / `password123`).
5. Buka **Notifikasi** `/mahasiswa/notifikasi` -> Ada notifikasi materi baru.
6. Buka **Materi** `/mahasiswa/materi` -> Materi pertemuan 7 dan 8 muncul lengkap dengan tombol preview dan unduh Google Drive.

### Skenario C: Tugas & Pengumpulan (Fase 3)
1. Dosen membuat tugas baru di menu **Tugas** -> **Buat Tugas** `/tugas/baru`.
2. Isi judul, instruksi, deadline, dan simpan.
3. Login sebagai Mahasiswa -> Buka menu **Tugas** `/mahasiswa/tugas`.
4. Pilih tugas yang belum dikumpulkan -> Masukkan link pengumpulan atau upload file PDF -> Kumpulkan tugas.
5. Status tugas berubah menjadi "Sudah dikumpulkan".
6. Login kembali sebagai Dosen -> Buka detail pengumpulan tugas `/tugas/penilaian/:id` -> Berikan nilai dan feedback -> Simpan.
7. Nilai tampil di halaman tugas mahasiswa.

### Skenario D: Absensi & Presensi Token (Fase 4)
1. Dosen membuka menu **Absensi** `/absensi`.
2. Klik tombol **Buka sesi** -> Token 6 digit acak aktif ditampilkan.
3. Login sebagai Mahasiswa -> Buka menu **Absensi** `/mahasiswa/absensi/if203`.
4. Klik **Presensi sekarang** -> Masukkan 6 digit token sesi -> Presensi berhasil dicatat sebagai "Hadir".
5. Untuk simulasi Izin/Sakit: mahasiswa dapat membuka modal pengajuan izin dan melampirkan file surat.
6. Dosen melihat pengajuan izin di panel absensi dan dapat menyetujui atau menolak.
7. Dosen menutup sesi -> Sistem otomatis menetapkan status "Alpa" untuk mahasiswa yang belum presensi.

### Skenario E: Kuis & Mode Integritas (Fase 4)
1. Dosen membuka menu **Kuis** `/kuis` -> Dapat membuat kuis baru (soal PG & Esai).
2. Mahasiswa membuka menu **Kuis** `/mahasiswa/kuis` -> Klik **Mulai Kuis**.
3. Sistem mengonfirmasi Mode Fokus (Fullscreen & pelacakan integritas).
4. Mahasiswa menjawab soal PG dan Esai, timer durasi berjalan.
5. Klik **Kumpulkan Kuis** -> Soal PG dinilai otomatis oleh server.
6. Dosen membuka hasil kuis `/kuis/hasil` -> Memberikan nilai untuk soal esai -> Nilai total terbarui.

### Skenario F: Dashboard Terintegrasi (Fase 5)
1. Dashboard Dosen (`/dashboard`): Menampilkan statistik aktif agregasi tugas, kuis, berkas pengumpulan, dan kehadiran rata-rata seluruh kelas.
2. Dashboard Mahasiswa (`/mahasiswa/dashboard`): Menampilkan kuis aktif yang dapat langsung dikerjakan, deadline terdekat, dan ringkasan persentase kehadiran semester.

---

## 4. Menjalankan Tes Otomatisasi Backend (Unit & Integration)

Tersedia skrip pengujian berbasis skenario HTTP (200, 201, 400, 401, 403, 404):

```bash
cd backend
node test_fase1.js   # Tes Autentikasi, JWT, Profil, Password (16 skenario)
node test_fase2.js   # Tes Kelas, Materi, Google Drive, Notifikasi (16 skenario)
node test_fase3.js   # Tes Tugas, Pengumpulan, Resubmit, Penilaian (12 skenario)
node test_fase4.js   # Tes Sesi Absensi, Token Check-In, Kuis, Scoring (12 skenario)
```
Semua skrip di atas selesai dengan status sukses `200 OK` / `201 Created` serta memvalidasi skenario penolakan (`400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`).
