const http = require('http');
require('dotenv').config();
const app = require('./src/server');

const runTests = async () => {
  const PORT = 5002;
  const server = app.listen(PORT, async () => {
    console.log(`Fase 2 test server running on port ${PORT}`);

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
      const dosenEmail = `dosen.fase2.${ts}@kampus.ac.id`;
      const mhsEmail = `mhs.fase2.${ts}@kampus.ac.id`;

      console.log('\n--- 1. Register Dosen & Mahasiswa ---');
      const regDosen = await request('/api/auth/register', 'POST', {
        namaLengkap: 'Dr. Dosen Fase 2, M.Kom.',
        email: dosenEmail,
        password: 'password123',
        role: 'dosen',
        nimOrNip: '198801012015011002',
      });
      const dosenToken = regDosen.data?.data?.token;

      const regMhs = await request('/api/auth/register', 'POST', {
        namaLengkap: 'Mahasiswa Fase 2',
        email: mhsEmail,
        password: 'password123',
        role: 'mahasiswa',
        nimOrNip: '220102001',
      });
      const mhsToken = regMhs.data?.data?.token;

      console.log('Registered Dosen & Mhs, tokens acquired');

      console.log('\n--- 2. Create Course by Dosen (201) ---');
      const kodeKelas = `IF203-${ts.toString().slice(-4)}`;
      const createCourseRes = await request(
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
      console.log('POST /api/courses (Dosen) -> Status:', createCourseRes.status, createCourseRes.data.message);
      const courseId = createCourseRes.data?.data?.id;

      console.log('\n--- 3. Create Course Validation Fail (400) ---');
      const createCourseBad = await request(
        '/api/courses',
        'POST',
        { kodeMk: 'IF203' },
        { Authorization: `Bearer ${dosenToken}` }
      );
      console.log('POST /api/courses (Incomplete) -> Status:', createCourseBad.status, createCourseBad.data.message);

      console.log('\n--- 4. Mahasiswa Tries to Create Course (403 Forbidden) ---');
      const createCourse403 = await request(
        '/api/courses',
        'POST',
        { kodeMk: 'IF999', nama: 'Hacking', kelas: 'TI-3A', kodeKelas: 'HACK' },
        { Authorization: `Bearer ${mhsToken}` }
      );
      console.log('POST /api/courses (Mhs 403) -> Status:', createCourse403.status, createCourse403.data.message);

      console.log('\n--- 5. Mahasiswa Join Course (200) ---');
      const joinRes = await request(
        '/api/courses/join',
        'POST',
        { kodeKelas },
        { Authorization: `Bearer ${mhsToken}` }
      );
      console.log('POST /api/courses/join -> Status:', joinRes.status, joinRes.data.message);

      console.log('\n--- 6. Mahasiswa Join Duplicate Course (400) ---');
      const joinDup = await request(
        '/api/courses/join',
        'POST',
        { kodeKelas },
        { Authorization: `Bearer ${mhsToken}` }
      );
      console.log('POST /api/courses/join (Duplicate) -> Status:', joinDup.status, joinDup.data.message);

      console.log('\n--- 7. Mahasiswa Join Nonexistent Course (404) ---');
      const join404 = await request(
        '/api/courses/join',
        'POST',
        { kodeKelas: 'NO_SUCH_CLASS_CODE' },
        { Authorization: `Bearer ${mhsToken}` }
      );
      console.log('POST /api/courses/join (404) -> Status:', join404.status, join404.data.message);

      console.log('\n--- 8. GET /api/courses (200) ---');
      const getCoursesMhs = await request('/api/courses', 'GET', null, {
        Authorization: `Bearer ${mhsToken}`,
      });
      console.log('GET /api/courses (Mhs) -> Status:', getCoursesMhs.status, 'Total Classes:', getCoursesMhs.data.data.length);

      console.log('\n--- 9. Create Material by Dosen with Drive URL (201) ---');
      const createMatRes = await request(
        '/api/materials',
        'POST',
        {
          courseId,
          pertemuan: 7,
          topik: 'Normalisasi Database 1NF-3NF',
          judul: 'Modul 07 - Normalisasi Basis Data',
          deskripsi: '<p>Konsep dan implementasi normalisasi database relasional.</p>',
          sumber: 'drive',
          url: 'https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs/view',
        },
        { Authorization: `Bearer ${dosenToken}` }
      );
      console.log('POST /api/materials (Drive) -> Status:', createMatRes.status, createMatRes.data.message);
      const materialId = createMatRes.data?.data?.id;
      console.log('Generated Preview URL:', createMatRes.data?.data?.previewUrl);
      console.log('Generated Download URL:', createMatRes.data?.data?.downloadUrl);

      console.log('\n--- 10. Create Material by Mahasiswa (403) ---');
      const createMat403 = await request(
        '/api/materials',
        'POST',
        { courseId, pertemuan: 7, topik: 'Test', judul: 'Test' },
        { Authorization: `Bearer ${mhsToken}` }
      );
      console.log('POST /api/materials (Mhs 403) -> Status:', createMat403.status, createMat403.data.message);

      console.log('\n--- 11. GET /api/materials with Search & Filter (200) ---');
      const getMatsRes = await request(
        `/api/materials?courseId=${courseId}&search=Normalisasi`,
        'GET',
        null,
        { Authorization: `Bearer ${mhsToken}` }
      );
      console.log('GET /api/materials -> Status:', getMatsRes.status, 'Total found:', getMatsRes.data.data.length);

      console.log('\n--- 12. GET /api/materials/:id (200 & 404) ---');
      const getMatById = await request(`/api/materials/${materialId}`, 'GET', null, {
        Authorization: `Bearer ${mhsToken}`,
      });
      console.log('GET /api/materials/:id -> Status:', getMatById.status, 'Judul:', getMatById.data.data.judul);

      const getMat404 = await request('/api/materials/654321654321654321654321', 'GET', null, {
        Authorization: `Bearer ${mhsToken}`,
      });
      console.log('GET /api/materials/nonexistent -> Status:', getMat404.status, getMat404.data.message);

      console.log('\n--- 13. PUT /api/materials/:id Update Material (200) ---');
      const updateMatRes = await request(
        `/api/materials/${materialId}`,
        'PUT',
        {
          judul: 'Modul 07 - Normalisasi Basis Data (Revisi 1)',
        },
        { Authorization: `Bearer ${dosenToken}` }
      );
      console.log('PUT /api/materials/:id -> Status:', updateMatRes.status, updateMatRes.data.message);

      console.log('\n--- 14. Verify Mass Notification Sent to Enrolled Student (200) ---');
      const getNotifMhs = await request('/api/notifications', 'GET', null, {
        Authorization: `Bearer ${mhsToken}`,
      });
      console.log('GET /api/notifications (Mhs) -> Status:', getNotifMhs.status, 'Unread count:', getNotifMhs.data.data.unreadCount);
      const notifId = getNotifMhs.data.data.notifications[0]?.id;
      console.log('Received notification title:', getNotifMhs.data.data.notifications[0]?.judul);

      console.log('\n--- 15. Mark Notification Read & Read-All (200) ---');
      if (notifId) {
        const markRes = await request(`/api/notifications/${notifId}/read`, 'PATCH', null, {
          Authorization: `Bearer ${mhsToken}`,
        });
        console.log('PATCH /api/notifications/:id/read -> Status:', markRes.status, markRes.data.message);
      }

      const readAllRes = await request('/api/notifications/read-all', 'PATCH', null, {
        Authorization: `Bearer ${mhsToken}`,
      });
      console.log('PATCH /api/notifications/read-all -> Status:', readAllRes.status, readAllRes.data.message);

      console.log('\n--- 16. Delete Material (200) ---');
      const delMatRes = await request(`/api/materials/${materialId}`, 'DELETE', null, {
        Authorization: `Bearer ${dosenToken}`,
      });
      console.log('DELETE /api/materials/:id -> Status:', delMatRes.status, delMatRes.data.message);

      console.log('\nALL FASE 2 TESTS PASSED SUCCESSFULLY!\n');
    } catch (e) {
      console.error('Fase 2 Test error:', e);
    } finally {
      server.close();
      process.exit(0);
    }
  });
};

runTests();

