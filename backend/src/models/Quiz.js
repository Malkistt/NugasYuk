const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
  },
  tipe: {
    type: String,
    enum: ['pg', 'esai'],
    default: 'pg',
  },
  bobot: {
    type: Number,
    default: 20,
  },
  tanya: {
    type: String,
    required: true,
    trim: true,
  },
  opsi: {
    type: [String],
    default: [],
  },
  kunci: {
    type: Number, // index 0-3 untuk PG
    default: null,
  },
  panduan: {
    type: String, // panduan penilaian untuk esai
    default: '',
  },
});

const quizSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },
    mataKuliah: {
      type: String,
      trim: true,
    },
    kelas: {
      type: String,
      trim: true,
    },
    judul: {
      type: String,
      required: [true, 'Judul kuis wajib diisi'],
      trim: true,
    },
    durasi: {
      type: Number,
      required: [true, 'Durasi pengerjaan kuis (menit) wajib diisi'],
    },
    waktuBuka: {
      type: Date,
      required: true,
    },
    waktuTutup: {
      type: Date,
      required: true,
    },
    autoGrading: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['Aktif', 'Terjadwal', 'Selesai', 'Draf'],
      default: 'Draf',
    },
    questions: [questionSchema],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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

        // Total poin
        ret.totalPoin = (ret.questions || []).reduce((acc, q) => acc + (q.bobot || 0), 0);
        ret.jumlahSoal = (ret.questions || []).length;
        ret.durasiMenit = ret.durasi;
        ret.soal = ret.questions;

        // Hitung status aktif secara dinamis jika bukan Draf
        const now = Date.now();
        const buka = new Date(ret.waktuBuka).getTime();
        const tutup = new Date(ret.waktuTutup).getTime();

        if (ret.status !== 'Draf') {
          if (now < buka) {
            ret.status = 'Terjadwal';
            ret.statusMahasiswa = 'akan_datang';
          } else if (now >= buka && now <= tutup) {
            ret.status = 'Aktif';
            ret.statusMahasiswa = 'tersedia';
          } else {
            ret.status = 'Selesai';
            ret.statusMahasiswa = 'selesai';
          }
        } else {
          ret.statusMahasiswa = 'draf';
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
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('Quiz', quizSchema);

