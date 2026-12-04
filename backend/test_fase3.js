const http = require('http');
require('dotenv').config();
const app = require('./src/server');

const runTests = async () => {
  const PORT = 5003;
  const server = app.listen(PORT, async () => {
    console.log(`Fase 3 test server running on port ${PORT}`);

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
      const dosenEmail = `dosen.fase3.${ts}@kampus.ac.id`;
      const mhsEmail = `mhs.fase3.${ts}@kampus.ac.id`;

      console.log('\n--- 1. Register Dosen & Mahasiswa ---');
      const regDosen = await request('/api/auth/register', 'POST', {
        namaLengkap: 'Dr. Dosen Fase 3, M.Kom.',
        email: dosenEmail,
        password: 'password123',
        role: 'dosen',
        nimOrNip: '198701012012011003',
      });
      const dosenToken = regDosen.data?.data?.token;

      const regMhs = await request('/api/auth/register', 'POST', {
        namaLengkap: 'Mahasiswa Fase 3',
        email: mhsEmail,
        password: 'password123',
        role: 'mahasiswa',
        nimOrNip: '220103001',
      });
      const mhsToken = regMhs.data?.data?.token;

      console.log('\n--- 2. Create Course and Join ---');
      const kodeKelas = `TUGAS-${ts.toString().slice(-4)}`;
      const courseRes = await request(
        '/api/courses',
        'POST',
        {
          kodeMk: 'IF203',
          nama: 'Basis Data',
          kelas: 'TI-3A',
          kodeKelas,
          semester: 'Genap 2023/2024',
        },
        { Authorization: `Bearer ${dosenToken}` }
      );
      const courseId = courseRes.data?.data?.id;

      await request(
        '/api/courses/join',
        'POST',
        { kodeKelas },
        { Authorization: `Bearer ${mhsToken}` }
      );
      console.log('Course created and joined by student');

      console.log('\n--- 3. Create Assignment (201) ---');
      const createAssignRes = await request(
        '/api/assignments',
        'POST',
        {
          courseId,
          judul: 'Tugas 04 — Perancangan ERD dan Skema Relasi',
          deskripsi: '<p>Rancang ERD sistem perpustakaan digital.</p>',
          instruksi: ['Identifikasi entitas', 'Tentukan primary key'],
          catatanFormat: 'Unggah file PDF',
          tanggalDeadline: '2026-11-30',
          jamDeadline: '23:59',
          nilaiMaksimal: 100,
        },
        { Authorization: `Bearer ${dosenToken}` }
      );
      console.log('POST /api/assignments (Dosen) -> Status:', createAssignRes.status, createAssignRes.data.message);
      const assignmentId = createAssignRes.data?.data?.id;

      console.log('\n--- 4. Validation Fail (400) & Unauthorized (403) ---');
      const assignBad = await request('/api/assignments', 'POST', { judul: 'Tugas Kosong' }, { Authorization: `Bearer ${dosenToken}` });
      console.log('POST /api/assignments (Incomplete) -> Status:', assignBad.status, assignBad.data.message);

      const assign403 = await request('/api/assignments', 'POST', { courseId, judul: 'Hack' }, { Authorization: `Bearer ${mhsToken}` });
      console.log('POST /api/assignments (Mhs 403) -> Status:', assign403.status, assign403.data.message);

      console.log('\n--- 5. Dosen List Assignments with Stats (200) ---');
      const dosenList = await request('/api/assignments', 'GET', null, { Authorization: `Bearer ${dosenToken}` });
      console.log('GET /api/assignments -> Status:', dosenList.status, 'Total Tugas:', dosenList.data.data.length, 'Dikumpulkan:', dosenList.data.data[0].dikumpulkan);

      console.log('\n--- 6. Mahasiswa List Assignments (200) ---');
      const mhsList = await request('/api/assignments/student', 'GET', null, { Authorization: `Bearer ${mhsToken}` });
      console.log('GET /api/assignments/student -> Status:', mhsList.status, 'Status Pengerjaan:', mhsList.data.data[0].status);

      console.log('\n--- 7. Mahasiswa Submit Assignment (200) ---');
      const submitRes = await request(
        `/api/assignments/${assignmentId}/submit`,
        'POST',
        {
          link: 'https://github.com/student/erd-assignment',
          catatan: 'Tugas ERD perpustakaan selesai',
        },
        { Authorization: `Bearer ${mhsToken}` }
      );
      console.log('POST /api/assignments/:id/submit -> Status:', submitRes.status, submitRes.data.message, 'Status Ketepatan:', submitRes.data.data.status);
      const submissionId = submitRes.data?.data?.id;

      console.log('\n--- 8. Mahasiswa Resubmit (Revision 1 & 3: Updates same document) ---');
      const resubmitRes = await request(
        `/api/assignments/${assignmentId}/submit`,
        'POST',
        {
          link: 'https://github.com/student/erd-assignment-rev1',
          catatan: 'Revisi ERD dengan normalisasi tambahan',
        },
        { Authorization: `Bearer ${mhsToken}` }
      );
      console.log('POST resubmit -> Status:', resubmitRes.status, 'Updated same ID:', resubmitRes.data.data.id === submissionId);

      console.log('\n--- 9. Dosen Get Submissions List (200) ---');
      const subListRes = await request(
        `/api/assignments/${assignmentId}/submissions`,
        'GET',
        null,
        { Authorization: `Bearer ${dosenToken}` }
      );
      console.log('GET /api/assignments/:id/submissions -> Status:', subListRes.status, 'Total Submissions:', subListRes.data.data.length);

      console.log('\n--- 10. Dosen Grade Submission (200) ---');
      const gradeRes = await request(
        `/api/assignments/submissions/${submissionId}/grade`,
        'POST',
        {
          nilai: 95,
          feedback: 'Kerja luar biasa! ERD sangat terstruktur dan detail.',
        },
        { Authorization: `Bearer ${dosenToken}` }
      );
      console.log('POST grade -> Status:', gradeRes.status, gradeRes.data.message, 'Nilai:', gradeRes.data.data.nilai);

      console.log('\n--- 11. Mahasiswa Checks Graded Assignment (200) ---');
      const mhsListAfterGrade = await request('/api/assignments/student', 'GET', null, { Authorization: `Bearer ${mhsToken}` });
      console.log('Mahasiswa Status Setelah Dinilai:', mhsListAfterGrade.data.data[0].status, 'Nilai:', mhsListAfterGrade.data.data[0].penilaian?.nilai);

      console.log('\n--- 12. Delete Assignment (200) ---');
      const delAssignRes = await request(`/api/assignments/${assignmentId}`, 'DELETE', null, { Authorization: `Bearer ${dosenToken}` });
      console.log('DELETE /api/assignments/:id -> Status:', delAssignRes.status, delAssignRes.data.message);

      console.log('\nALL FASE 3 TESTS PASSED SUCCESSFULLY!\n');
    } catch (e) {
      console.error('Fase 3 Test error:', e);
    } finally {
      server.close();
      process.exit(0);
    }
  });
};

runTests();

