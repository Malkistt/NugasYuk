const mongoose = require('mongoose');

const materialSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Mata kuliah/kelas wajib dipilih'],
    },
    pertemuan: {
      type: Number,
      required: [true, 'Nomor pertemuan wajib diisi'],
    },
    topik: {
      type: String,
      required: [true, 'Topik materi wajib diisi'],
      trim: true,
    },
    judul: {
      type: String,
      required: [true, 'Judul materi wajib diisi'],
      trim: true,
    },
    deskripsi: {
      type: String,
      default: '',
    },
    sumber: {
      type: String,
      enum: ['drive', 'pdf', 'doc', 'file'],
      required: true,
    },
    fileUrl: {
      type: String,
      default: '',
    },
    driveUrl: {
      type: String,
      default: '',
    },
    previewUrl: {
      type: String,
      default: '',
    },
    downloadUrl: {
      type: String,
      default: '',
    },
    meta: {
      type: String,
      default: '',
    },
    uploadedBy: {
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

        // UI mapping untuk konsistensi tampilan
        ret.judulFile = ret.judul;
        ret.tipe = ret.sumber;
        ret.tipeLabel = ret.sumber === 'drive' ? 'Google Drive' : ret.sumber.toUpperCase();
        ret.url = ret.sumber === 'drive' ? (ret.previewUrl || ret.driveUrl) : ret.fileUrl;
        ret.timestamp = new Date(ret.createdAt).getTime();

        if (ret.course && typeof ret.course === 'object') {
          ret.mkCode = ret.course.kodeMk;
          ret.mkName = `${ret.course.kodeMk} · ${ret.course.nama} — ${ret.course.kelas}`;
          ret.mataKuliah = ret.course.nama;
          ret.kelas = ret.course.kelas;
          ret.courseId = ret.course.id || (ret.course._id ? ret.course._id.toString() : undefined);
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
        ret.judulFile = ret.judul;
        ret.tipe = ret.sumber;
        ret.tipeLabel = ret.sumber === 'drive' ? 'Google Drive' : ret.sumber.toUpperCase();
        ret.url = ret.sumber === 'drive' ? (ret.previewUrl || ret.driveUrl) : ret.fileUrl;
        ret.timestamp = new Date(ret.createdAt).getTime();
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('Material', materialSchema);

