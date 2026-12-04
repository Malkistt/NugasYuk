const express = require('express');
const router = express.Router();
const { verifyToken, authorizeRole } = require('../middlewares/authMiddleware');
const {
  getQuizzes,
  getStudentQuizzes,
  getQuizById,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  startQuiz,
  logViolation,
  submitQuiz,
  getQuizAttempts,
  gradeEssay,
} = require('../controllers/quizController');

// Mahasiswa routes (harus sebelum /:id)
router.get('/student', verifyToken, authorizeRole('mahasiswa'), getStudentQuizzes);

// Dosen routes
router.get('/', verifyToken, authorizeRole('dosen'), getQuizzes);
router.post('/', verifyToken, authorizeRole('dosen'), createQuiz);
router.put('/:id', verifyToken, authorizeRole('dosen'), updateQuiz);
router.delete('/:id', verifyToken, authorizeRole('dosen'), deleteQuiz);
router.get('/:id/attempts', verifyToken, authorizeRole('dosen'), getQuizAttempts);
router.patch('/:id/grade', verifyToken, authorizeRole('dosen'), gradeEssay);

// Shared
router.get('/:id', verifyToken, getQuizById);

// Mahasiswa action routes
router.post('/:id/start', verifyToken, authorizeRole('mahasiswa'), startQuiz);
router.post('/:id/violation', verifyToken, authorizeRole('mahasiswa'), logViolation);
router.post('/:id/submit', verifyToken, authorizeRole('mahasiswa'), submitQuiz);

module.exports = router;
