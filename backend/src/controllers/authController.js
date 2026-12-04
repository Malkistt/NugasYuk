const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const generateToken = (userId, role) => {
  const secret = process.env.JWT_SECRET || 'nugasyuk_jwt_secret_dev_key';
  return jwt.sign({ id: userId, role }, secret, {
    expiresIn: '7d',
  });
};

// POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const { namaLengkap, name, email, password, role, nimOrNip } = req.body;

    const fullName = (namaLengkap || name || '').trim();
    if (!fullName || !email || !password || !nimOrNip) {
      return res.status(400).json({
        success: false,
        message: 'Nama lengkap, email, password, dan NIM/NIDN wajib diisi',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email sudah terdaftar dalam sistem',
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      namaLengkap: fullName,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: role === 'dosen' ? 'dosen' : 'mahasiswa',
      nimOrNip: nimOrNip.trim(),
    });

    const token = generateToken(user._id, user.role);

    return res.status(201).json({
      success: true,
      message: 'Registrasi berhasil',
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email dan password wajib diisi',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Email atau kata sandi tidak valid',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Email atau kata sandi tidak valid',
      });
    }

    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      success: true,
      message: 'Login berhasil',
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
const getMe = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      message: 'Data pengguna berhasil diambil',
      data: {
        user: req.user.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/forgot-password
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email wajib diisi',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Akun dengan email tersebut tidak ditemukan',
      });
    }

    // Generate random raw token
    const rawToken = crypto.randomBytes(20).toString('hex');

    // Hash token untuk disimpan di DB
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpire = Date.now() + 30 * 60 * 1000; // 30 menit
    await user.save();

    console.log(`[AUTH] Reset Password Token untuk ${email}: ${rawToken}`);

    return res.status(200).json({
      success: true,
      message: 'Tautan pemulihan kata sandi telah dibuat',
      data: {
        resetToken: rawToken,
        resetLink: `/reset-password?token=${rawToken}`,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/reset-password
const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({
        success: false,
        message: 'Token dan kata sandi baru wajib diisi',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi minimal 6 karakter',
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Token pemulihan tidak valid atau sudah kedaluwarsa',
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    user.lastPasswordUpdate = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Kata sandi berhasil diperbarui, silakan login kembali',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  getMe,
  forgotPassword,
  resetPassword,
};

