const express = require('express');
const router = express.Router();
const { verifyToken, authorizeRole } = require('../middlewares/authMiddleware');
const { getDosenDashboard, getMahasiswaDashboard } = require('../controllers/dashboardController');

router.get('/dosen', verifyToken, authorizeRole('dosen'), getDosenDashboard);
router.get('/mahasiswa', verifyToken, authorizeRole('mahasiswa'), getMahasiswaDashboard);

module.exports = router;
