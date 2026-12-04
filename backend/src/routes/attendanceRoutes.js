const express = require('express');
const router = express.Router();
const { verifyToken, authorizeRole } = require('../middlewares/authMiddleware');
const { attendanceUpload } = require('../middlewares/uploadMiddleware');
const {
  getSessions, createSession, closeSession, getSessionRecords,
  verifyExcuse, updateRecordStatus, getStudentCoursesAttendance, checkIn, submitExcuse
} = require('../controllers/attendanceController');

// Dosen routes
router.get('/sessions', verifyToken, authorizeRole('dosen'), getSessions);
router.post('/sessions', verifyToken, authorizeRole('dosen'), createSession);
router.patch('/sessions/:id/close', verifyToken, authorizeRole('dosen'), closeSession);
router.get('/sessions/:id/records', verifyToken, authorizeRole('dosen'), getSessionRecords);
router.patch('/records/:recordId/verify', verifyToken, authorizeRole('dosen'), verifyExcuse);
router.patch('/records/:recordId/status', verifyToken, authorizeRole('dosen'), updateRecordStatus);

// Mahasiswa routes
router.get('/student/courses', verifyToken, authorizeRole('mahasiswa'), getStudentCoursesAttendance);
router.post('/check-in', verifyToken, authorizeRole('mahasiswa'), checkIn);
router.post('/submit-excuse', verifyToken, authorizeRole('mahasiswa'), attendanceUpload.single('file'), submitExcuse);

module.exports = router;
