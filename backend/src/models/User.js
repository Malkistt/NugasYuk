const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    namaLengkap: {
      type: String,
      required: [true, 'Nama lengkap wajib diisi'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email wajib diisi'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password wajib diisi'],
      select: false,
    },
    role: {
      type: String,
      enum: ['mahasiswa', 'dosen'],
      default: 'mahasiswa',
    },
    nimOrNip: {
      type: String,
      required: [true, 'NIM atau NIDN/NIP wajib diisi'],
      trim: true,
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    nomorTelepon: {
      type: String,
      default: '',
    },
    emailPemulihan: {
      type: String,
      default: '',
    },
    lastPasswordUpdate: {
      type: Date,
      default: Date.now,
    },
    // Khusus Dosen
    jabatan: {
      type: String,
      default: 'Dosen Pengajar',
    },
    statusKepegawaian: {
      type: String,
      default: 'Dosen Tetap',
    },
    fakultas: {
      type: String,
      default: 'Teknologi Informasi',
    },
    programStudi: {
      type: String,
      default: 'Teknik Informatika',
    },
    mataKuliah: {
      type: [String],
      default: [],
    },
    // Khusus Mahasiswa
    kelas: {
      type: String,
      default: 'TI-3A',
    },
    statusAkademik: {
      type: String,
      default: 'Aktif',
    },
    semester: {
      type: String,
      default: 'Semester 4',
    },
    angkatan: {
      type: String,
      default: '2022',
    },
    // Reset Password
    resetPasswordToken: {
      type: String,
      select: false,
    },
    resetPasswordExpire: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: function (doc, ret) {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpire;

        // UI mapping untuk field identitas
        ret.name = ret.namaLengkap;
        ret.emailKampus = ret.email;
        if (ret.role === 'dosen') {
          ret.nidn = ret.nimOrNip;
        } else {
          ret.nim = ret.nimOrNip;
        }
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: function (doc, ret) {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpire;
        ret.name = ret.namaLengkap;
        ret.emailKampus = ret.email;
        if (ret.role === 'dosen') {
          ret.nidn = ret.nimOrNip;
        } else {
          ret.nim = ret.nimOrNip;
        }
        return ret;
      },
    },
  }
);

// Virtual field name alias namaLengkap
userSchema.virtual('name').get(function () {
  return this.namaLengkap;
});

module.exports = mongoose.model('User', userSchema);
