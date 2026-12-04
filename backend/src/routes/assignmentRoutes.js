const express = require('express');
const router = express.Router();
const {
  getAssignments,
  getStudentAssignments,
  getAssignmentById,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  getSubmissions,
  submitAssignment,
  gradeSubmission,
} = require('../controllers/assignmentController');
const { verifyToken, authorizeRole } = require('../middlewares/authMiddleware');
const { assignmentUpload, submissionUpload } = require('../middlewares/uploadMiddleware');

router.get('/student', verifyToken, authorizeRole('mahasiswa'), getStudentAssignments);
router.get('/', verifyToken, authorizeRole('dosen'), getAssignments);
router.get('/:id', verifyToken, getAssignmentById);
router.post('/', verifyToken, authorizeRole('dosen'), assignmentUpload.single('file'), createAssignment);
router.put('/:id', verifyToken, authorizeRole('dosen'), assignmentUpload.single('file'), updateAssignment);
router.delete('/:id', verifyToken, authorizeRole('dosen'), deleteAssignment);

router.get('/:id/submissions', verifyToken, authorizeRole('dosen'), getSubmissions);
router.post('/:id/submit', verifyToken, authorizeRole('mahasiswa'), submissionUpload.single('file'), submitAssignment);
router.post('/submissions/:id/grade', verifyToken, authorizeRole('dosen'), gradeSubmission);

module.exports = router;

