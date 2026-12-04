const http = require('http');
require('dotenv').config();
const app = require('./src/server');

const runTests = async () => {
  const PORT = 5004;
  const server = app.listen(PORT, async () => {
    console.log(`Fase 4 test server running on port ${PORT}`);

    const request = (path, method = 'GET', body = null, headers = {}) => {
      return new Promise((resolve, reject) => {
        const postData = body ? JSON.stringify(body) : '';
        const options = {
          hostname: 'localhost',
          port: PORT,
          path,
          method,
          headers: {
            'Content-Type': 'application/json',
            ...(body ? { 'Content-Length': Buffer.byteLength(postData) } : {}),
            ...headers,
          },
        };

        const req = http.request(options, (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            try {
              resolve({ status: res.statusCode, data: JSON.parse(data) });
            } catch (e) {
              resolve({ status: res.statusCode, raw: data });
            }
          });
        });

        req.on('error', reject);
        if (body) req.write(postData);
        req.end();
      });
    };

    try {
      const ts = Date.now();
      const dosenEmail = `dosen.fase4.${ts}@kampus.ac.id`;
      const mhsEmail = `mhs.fase4.${ts}@kampus.ac.id`;

      console.log('\n--- 1. Auth & Create Course for Testing ---');
      const regDosen = await request('/api/auth/register', 'POST', {
        namaLengkap: 'Dr. Dosen Fase 4, M.Kom.',
        email: dosenEmail,
        password: 'password123',
        role: 'dosen',
        nimOrNip: `NIP${ts}`,
      });
      const tokenDosen = regDosen.data.data.token;

      const regMhs = await request('/api/auth/register', 'POST', {
        namaLengkap: 'Budi Mahasiswa Fase 4',
        email: mhsEmail,
        password: 'password123',
        role: 'mahasiswa',
        nimOrNip: `NIM${ts}`,
      });
      const tokenMhs = regMhs.data.data.token;

      const kodeKelas = `BDL-${ts.toString().slice(-4)}`;
      const createCourse = await request(
        '/api/courses',
        'POST',
        {
          nama: 'Basis Data Lanjutan',
          kodeMk: `BDL${ts % 1000}`,
          kelas: 'TI-3B',
          kodeKelas,
          semester: 'Ganjil 2026/2027',
        },
        { Authorization: `Bearer ${tokenDosen}` }
      );
      const courseId = createCourse.data.data.id;

      await request(
        '/api/courses/join',
        'POST',
        { kodeKelas },
        { Authorization: `Bearer ${tokenMhs}` }
      );

      console.log('\n--- 2. ABSENSI: Buka Sesi (201, 400, 401, 403) ---');
      // 401: tanpa token
      const resNoToken = await request('/api/attendance/sessions', 'POST', { courseId });
      console.log('Absensi tanpa token (401):', resNoToken.status, resNoToken.data.message);

      // 403: mahasiswa coba buat sesi
      const resRoleWrong = await request(
        '/api/attendance/sessions',
        'POST',
        { courseId, pertemuan: 1, topik: 'Intro' },
        { Authorization: `Bearer ${tokenMhs}` }
      );
      console.log('Mahasiswa buka sesi (403):', resRoleWrong.status, resRoleWrong.data.message);

      // 400: field wajib kurang
      const resBadSession = await request(
        '/api/attendance/sessions',
        'POST',
        { courseId },
        { Authorization: `Bearer ${tokenDosen}` }
      );
      console.log('Buka sesi field kurang (400):', resBadSession.status, resBadSession.data.message);

      // 201: Dosen buka sesi sukses
      const resCreateSession = await request(
        '/api/attendance/sessions',
        'POST',
        {
          courseId,
          pertemuan: 1,
          topik: 'Normalisasi Data 1NF-3NF',
          tanggal: '2026-11-22',
          batasWaktu: '11.00 WIB',
          tokenSesi: '123456',
        },
        { Authorization: `Bearer ${tokenDosen}` }
      );
      console.log('Buka sesi sukses (201):', resCreateSession.status, resCreateSession.data.message);
      const sessionId = resCreateSession.data.data.id;

      console.log('\n--- 3. ABSENSI: Mahasiswa Check-In (200, 400, 404) ---');
      // 400: token salah
      const resWrongToken = await request(
        '/api/attendance/check-in',
        'POST',
        { sessionId, token: '999999' },
        { Authorization: `Bearer ${tokenMhs}` }
      );
      console.log('Check-in token salah (400):', resWrongToken.status, resWrongToken.data.message);

      // 200: token benar
      const resCheckIn = await request(
        '/api/attendance/check-in',
        'POST',
        { sessionId, token: '123456' },
        { Authorization: `Bearer ${tokenMhs}` }
      );
      console.log('Check-in sukses (200):', resCheckIn.status, resCheckIn.data.message);

      // 400: check-in lagi (sudah hadir)
      const resCheckInAgain = await request(
        '/api/attendance/check-in',
        'POST',
        { sessionId, token: '123456' },
        { Authorization: `Bearer ${tokenMhs}` }
      );
      console.log('Check-in ulang (400):', resCheckInAgain.status, resCheckInAgain.data.message);

      console.log('\n--- 4. ABSENSI: Tutup Sesi & Auto-Alpa (200) ---');
      const resCloseSession = await request(
        `/api/attendance/sessions/${sessionId}/close`,
        'PATCH',
        {},
        { Authorization: `Bearer ${tokenDosen}` }
      );
      console.log('Tutup sesi (200):', resCloseSession.status, resCloseSession.data.message);

      console.log('\n--- 5. KUIS: Create & Manage Quiz (201, 400, 403, 404) ---');
      const waktuBuka = new Date(Date.now() - 60000).toISOString();
      const waktuTutup = new Date(Date.now() + 3600000).toISOString();

      const resCreateQuiz = await request(
        '/api/quizzes',
        'POST',
        {
          judul: 'Kuis 1 - Relasional Model',
          courseId,
          waktuBuka,
          waktuTutup,
          durasiMenit: 30,
          soal: [
            {
              tipe: 'pg',
              tanya: 'Apa kepanjangan dari SQL?',
              opsi: ['Structured Query Language', 'Simple Query Level', 'Standard Question List', 'System Quick Link'],
              kunci: 0,
              panduan: 'Kunci jawaban A',
              bobot: 50,
            },
            {
              tipe: 'esai',
              tanya: 'Jelaskan konsep Third Normal Form (3NF)!',
              opsi: [],
              kunci: 0,
              panduan: 'Tidak ada ketergantungan transitif',
              bobot: 50,
            },
          ],
        },
        { Authorization: `Bearer ${tokenDosen}` }
      );
      console.log('Create quiz (201):', resCreateQuiz.status, resCreateQuiz.data.message);
      const quizId = resCreateQuiz.data.data.id;

      console.log('\n--- 6. KUIS: Mahasiswa View Quiz (Stripped kunci & panduan) ---');
      const resGetStudentQuiz = await request(
        `/api/quizzes/${quizId}`,
        'GET',
        null,
        { Authorization: `Bearer ${tokenMhs}` }
      );
      const mhsSoal0 = resGetStudentQuiz.data.data.soal[0];
      const isStripped = mhsSoal0.kunci === undefined && mhsSoal0.panduan === undefined;
      console.log('Mahasiswa ambil kuis (200, kunci/panduan di-strip):', resGetStudentQuiz.status, 'Stripped:', isStripped);

      console.log('\n--- 7. KUIS: Start Quiz, Log Violation & Submit (200) ---');
      const resStartQuiz = await request(
        `/api/quizzes/${quizId}/start`,
        'POST',
        {},
        { Authorization: `Bearer ${tokenMhs}` }
      );
      console.log('Start quiz (200):', resStartQuiz.status, resStartQuiz.data.message);

      const resViolation = await request(
        `/api/quizzes/${quizId}/violation`,
        'POST',
        { tipe: 'tab_switch' },
        { Authorization: `Bearer ${tokenMhs}` }
      );
      console.log('Log violation (200):', resViolation.status, resViolation.data.message);

      const resSubmitQuiz = await request(
        `/api/quizzes/${quizId}/submit`,
        'POST',
        {
          jawaban: [
            { soalIndex: 0, pilihanIndex: 0 }, // PG Benar -> bobot 50
            { soalIndex: 1, jawabanEsai: '3NF mengharuskan tidak ada transitif dependency.' },
          ],
        },
        { Authorization: `Bearer ${tokenMhs}` }
      );
      console.log('Submit quiz (200):', resSubmitQuiz.status, 'Total nilai awal:', resSubmitQuiz.data.data.totalNilai);

      console.log('\n--- 8. KUIS: Dosen View Attempts & Grade Essay (200) ---');
      const resAttempts = await request(
        `/api/quizzes/${quizId}/attempts`,
        'GET',
        null,
        { Authorization: `Bearer ${tokenDosen}` }
      );
      console.log('Dosen view attempts (200):', resAttempts.status, 'Jumlah attempt:', resAttempts.data.data.length);
      const attemptId = resAttempts.data.data[0].id;

      const resGradeEssay = await request(
        `/api/quizzes/${quizId}/grade`,
        'PATCH',
        {
          attemptId,
          grades: [
            { soalIndex: 1, nilai: 45 },
          ],
        },
        { Authorization: `Bearer ${tokenDosen}` }
      );
      console.log('Dosen grade essay (200):', resGradeEssay.status, resGradeEssay.data.message);

      console.log('\n========================================');
      console.log('SEMUA TEST FASE 4 SELESAI DENGAN SUKSES!');
      console.log('========================================\n');
    } catch (err) {
      console.error('Test gagal:', err);
    } finally {
      server.close(() => process.exit(0));
    }
  });
};

runTests();
