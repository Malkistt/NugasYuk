const bcrypt = require('bcryptjs');
const User = require('../models/User');

// Format selisih waktu password update
const formatPasswordAge = (date) => {
  if (!date) return 'Belum pernah diubah';
  const diffDays = Math.floor((Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Hari ini';
  if (diffDays < 7) return `${diffDays} hari lalu`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} minggu lalu`;
  return `${Math.floor(diffDays / 30)} bulan lalu`;
};

// GET /api/users/profile
const getProfile = async (req, res, next) => {
  try {
    const user = req.user.toJSON();
    user.lastPasswordUpdateText = formatPasswordAge(req.user.lastPasswordUpdate);

    return res.status(200).json({
      success: true,
      message: 'Profil berhasil diambil',
      data: user,
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/users/profile
const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan',
      });
    }

    const {
      namaLengkap,
      name,
      nomorTelepon,
      emailPemulihan,
      avatarUrl,
      programStudi,
      fakultas,
      jabatan,
      statusKepegawaian,
      mataKuliah,
      kelas,
      semester,
      angkatan,
      statusAkademik,
    } = req.body;

    if (namaLengkap || name) user.namaLengkap = (namaLengkap || name).trim();
    if (nomorTelepon !== undefined) user.nomorTelepon = nomorTelepon;
    if (emailPemulihan !== undefined) user.emailPemulihan = emailPemulihan;
    if (avatarUrl !== undefined) user.avatarUrl = avatarUrl;
    if (programStudi !== undefined) user.programStudi = programStudi;

    if (user.role === 'dosen') {
      if (fakultas !== undefined) user.fakultas = fakultas;
      if (jabatan !== undefined) user.jabatan = jabatan;
      if (statusKepegawaian !== undefined) user.statusKepegawaian = statusKepegawaian;
      if (mataKuliah !== undefined) user.mataKuliah = Array.isArray(mataKuliah) ? mataKuliah : [mataKuliah];
    } else {
      if (kelas !== undefined) user.kelas = kelas;
      if (semester !== undefined) user.semester = semester;
      if (angkatan !== undefined) user.angkatan = angkatan;
      if (statusAkademik !== undefined) user.statusAkademik = statusAkademik;
    }

    await user.save();

    const updatedUser = user.toJSON();
    updatedUser.lastPasswordUpdateText = formatPasswordAge(user.lastPasswordUpdate);

    return res.status(200).json({
      success: true,
      message: 'Profil berhasil diperbarui',
      data: updatedUser,
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/users/change-password
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi saat ini dan kata sandi baru wajib diisi',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi baru minimal 6 karakter',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan',
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi saat ini salah',
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.lastPasswordUpdate = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Kata sandi berhasil diperbarui',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
};

