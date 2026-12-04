const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    kodeMk: {
      type: String,
      required: [true, 'Kode mata kuliah wajib diisi'],
      trim: true,
      uppercase: true,
    },
    nama: {
      type: String,
      required: [true, 'Nama mata kuliah wajib diisi'],
      trim: true,
    },
    kelas: {
      type: String,
      required: [true, 'Kelas wajib diisi'],
      trim: true,
    },
    kodeKelas: {
      type: String,
      required: [true, 'Kode kelas unik wajib diisi'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    semester: {
      type: String,
      default: 'Ganjil 2026/2027',
    },
    sks: {
      type: Number,
      default: 3,
    },
    deskripsi: {
      type: String,
      default: '',
    },
    dosen: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    dosenName: {
      type: String,
      trim: true,
    },
    pertemuanTotal: {
      type: Number,
      default: 16,
    },
    pertemuanAktif: {
      type: Number,
      default: 7,
    },
    tanggalMulai: {
      type: Date,
      default: () => new Date(Date.now() - 42 * 24 * 60 * 60 * 1000),
    },
    enrolledStudents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: function (doc, ret) {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        delete ret._id;
        delete ret.__v;
        if (ret.tanggalMulai) {
          const diffDays = Math.floor((Date.now() - new Date(ret.tanggalMulai).getTime()) / (1000 * 60 * 60 * 24));
          const weeksPassed = Math.max(0, Math.floor(diffDays / 7));
          ret.pertemuanAktif = Math.min(ret.pertemuanTotal || 16, Math.max(1, 1 + weeksPassed));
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
        if (ret.tanggalMulai) {
          const diffDays = Math.floor((Date.now() - new Date(ret.tanggalMulai).getTime()) / (1000 * 60 * 60 * 24));
          const weeksPassed = Math.max(0, Math.floor(diffDays / 7));
          ret.pertemuanAktif = Math.min(ret.pertemuanTotal || 16, Math.max(1, 1 + weeksPassed));
        }
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('Course', courseSchema);

