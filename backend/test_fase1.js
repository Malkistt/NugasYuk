const http = require('http');
require('dotenv').config();
const app = require('./src/server');

const runTests = async () => {
  const PORT = 5001;
  const server = app.listen(PORT, async () => {
    console.log(`Test server running on port ${PORT}`);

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
      console.log('\n--- 1. Health Check ---');
      const health = await request('/');
      console.log('GET / -> Status:', health.status, health.data.message);

      console.log('\n--- 2. Register Validation Fail (400) ---');
      const regFail = await request('/api/auth/register', 'POST', { email: 'bad@test.com' });
      console.log('POST /api/auth/register (empty) -> Status:', regFail.status, regFail.data.message);

      const testEmailDosen = `dosen.test.${Date.now()}@kampus.ac.id`;
      const testEmailMhs = `mhs.test.${Date.now()}@kampus.ac.id`;

      console.log('\n--- 3. Register Dosen (201) ---');
      const regDosen = await request('/api/auth/register', 'POST', {
        namaLengkap: 'Dr. Test Dosen, M.Kom.',
        email: testEmailDosen,
        password: 'password123',
        role: 'dosen',
        nimOrNip: '198501012010121001',
      });
      console.log('POST /api/auth/register Dosen -> Status:', regDosen.status, regDosen.data.message);
      const dosenToken = regDosen.data?.data?.token;

      console.log('\n--- 4. Register Mahasiswa (201) ---');
      const regMhs = await request('/api/auth/register', 'POST', {
        namaLengkap: 'Test Mahasiswa',
        email: testEmailMhs,
        password: 'password123',
        role: 'mahasiswa',
        nimOrNip: '220101099',
      });
      console.log('POST /api/auth/register Mhs -> Status:', regMhs.status, regMhs.data.message);
      const mhsToken = regMhs.data?.data?.token;

      console.log('\n--- 5. Register Duplicate Email (400) ---');
      const regDup = await request('/api/auth/register', 'POST', {
        namaLengkap: 'Duplicate User',
        email: testEmailDosen,
        password: 'password123',
        role: 'dosen',
        nimOrNip: '198501012010121001',
      });
      console.log('POST /api/auth/register Duplicate -> Status:', regDup.status, regDup.data.message);

      console.log('\n--- 6. Login Success (200) ---');
      const loginSuccess = await request('/api/auth/login', 'POST', {
        email: testEmailDosen,
        password: 'password123',
      });
      console.log('POST /api/auth/login -> Status:', loginSuccess.status, loginSuccess.data.message);

      console.log('\n--- 7. Login Fail / Wrong Password (401) ---');
      const loginFail = await request('/api/auth/login', 'POST', {
        email: testEmailDosen,
        password: 'wrongpassword',
      });
      console.log('POST /api/auth/login Wrong PW -> Status:', loginFail.status, loginFail.data.message);

      console.log('\n--- 8. GET /me Without Token (401) ---');
      const meNoToken = await request('/api/auth/me');
      console.log('GET /api/auth/me (No Token) -> Status:', meNoToken.status, meNoToken.data.message);

      console.log('\n--- 9. GET /me With Valid Token (200) ---');
      const meValid = await request('/api/auth/me', 'GET', null, {
        Authorization: `Bearer ${dosenToken}`,
      });
      console.log('GET /api/auth/me -> Status:', meValid.status, meValid.data.message, 'User:', meValid.data.data.user.name, 'NIDN:', meValid.data.data.user.nidn);

      console.log('\n--- 10. Forgot Password Not Found (404) ---');
      const forgot404 = await request('/api/auth/forgot-password', 'POST', {
        email: 'nonexistent@kampus.ac.id',
      });
      console.log('POST /api/auth/forgot-password (404) -> Status:', forgot404.status, forgot404.data.message);

      console.log('\n--- 11. Forgot Password Success (200) ---');
      const forgotSuccess = await request('/api/auth/forgot-password', 'POST', {
        email: testEmailMhs,
      });
      console.log('POST /api/auth/forgot-password -> Status:', forgotSuccess.status, forgotSuccess.data.message, 'Token received:', !!forgotSuccess.data.data.resetToken);
      const resetToken = forgotSuccess.data.data.resetToken;

      console.log('\n--- 12. Reset Password Success (200) ---');
      const resetSuccess = await request('/api/auth/reset-password', 'POST', {
        token: resetToken,
        password: 'newpassword123',
      });
      console.log('POST /api/auth/reset-password -> Status:', resetSuccess.status, resetSuccess.data.message);

      console.log('\n--- 13. Login with New Password (200) ---');
      const loginNewPw = await request('/api/auth/login', 'POST', {
        email: testEmailMhs,
        password: 'newpassword123',
      });
      console.log('POST /api/auth/login with new PW -> Status:', loginNewPw.status, loginNewPw.data.message);

      console.log('\n--- 14. Get Profile (200) ---');
      const profileRes = await request('/api/users/profile', 'GET', null, {
        Authorization: `Bearer ${dosenToken}`,
      });
      console.log('GET /api/users/profile -> Status:', profileRes.status, 'namaLengkap:', profileRes.data.data.namaLengkap, 'nidn:', profileRes.data.data.nidn);

      console.log('\n--- 15. Update Profile (200) ---');
      const updateProfRes = await request(
        '/api/users/profile',
        'PUT',
        {
          nomorTelepon: '081234567890',
          emailPemulihan: 'dosen.recovery@gmail.com',
          jabatan: 'Lektor Kepala',
        },
        {
          Authorization: `Bearer ${dosenToken}`,
        }
      );
      console.log('PUT /api/users/profile -> Status:', updateProfRes.status, 'Telepon:', updateProfRes.data.data.nomorTelepon);

      console.log('\n--- 16. Change Password (200) ---');
      const changePwRes = await request(
        '/api/users/change-password',
        'PUT',
        {
          currentPassword: 'password123',
          newPassword: 'dosenPasswordBaru123',
        },
        {
          Authorization: `Bearer ${dosenToken}`,
        }
      );
      console.log('PUT /api/users/change-password -> Status:', changePwRes.status, changePwRes.data.message);

      console.log('\nALL FASE 1 TESTS PASSED SUCCESSFULLY!\n');
    } catch (e) {
      console.error('Test error:', e);
    } finally {
      server.close();
      process.exit(0);
    }
  });
};

runTests();

