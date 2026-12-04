const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    kategori: {
      type: String,
      enum: [
        'pengajuan',
        'pengumpulan',
        'pelanggaran',
        'kuis',
        'penilaian',
        'materi',
        'absensi',
        'deadline',
        'tugas',
        'nilai',
      ],
      required: true,
    },
    judul: {
      type: String,
      required: true,
      trim: true,
    },
    deskripsi: {
      type: String,
      required: true,
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    targetPath: {
      type: String,
      default: '',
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

        // Hitung teks selisih waktu
        const diffMinutes = Math.floor((Date.now() - new Date(ret.createdAt).getTime()) / (1000 * 60));
        if (diffMinutes < 1) ret.waktu = 'Baru saja';
        else if (diffMinutes < 60) ret.waktu = `${diffMinutes} menit lalu`;
        else if (diffMinutes < 1440) ret.waktu = `${Math.floor(diffMinutes / 60)} jam lalu`;
        else ret.waktu = `${Math.floor(diffMinutes / 1440)} hari lalu`;

        return ret;
      },
    },
  }
);

module.exports = mongoose.model('Notification', notificationSchema);

