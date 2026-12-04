const express = require('express');
const router = express.Router();
const {
  getCourses,
  createCourse,
  joinCourse,
  getCourseStudents,
  inviteStudents,
} = require('../controllers/courseController');
const { verifyToken, authorizeRole } = require('../middlewares/authMiddleware');

router.get('/', verifyToken, getCourses);
router.post('/', verifyToken, authorizeRole('dosen'), createCourse);
router.post('/join', verifyToken, authorizeRole('mahasiswa'), joinCourse);
router.get('/:id/students', verifyToken, authorizeRole('dosen'), getCourseStudents);
router.post('/:id/invite', verifyToken, authorizeRole('dosen'), inviteStudents);

module.exports = router;

