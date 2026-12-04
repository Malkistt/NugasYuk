const express = require('express');
const router = express.Router();
const {
  getMaterials,
  getMaterialById,
  createMaterial,
  updateMaterial,
  deleteMaterial,
} = require('../controllers/materialController');
const { verifyToken, authorizeRole } = require('../middlewares/authMiddleware');
const { materialUpload } = require('../middlewares/uploadMiddleware');

router.get('/', verifyToken, getMaterials);
router.get('/:id', verifyToken, getMaterialById);
router.post('/', verifyToken, authorizeRole('dosen'), materialUpload.single('file'), createMaterial);
router.put('/:id', verifyToken, authorizeRole('dosen'), materialUpload.single('file'), updateMaterial);
router.delete('/:id', verifyToken, authorizeRole('dosen'), deleteMaterial);

module.exports = router;

