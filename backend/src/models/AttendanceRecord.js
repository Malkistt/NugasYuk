const mongoose = require('mongoose');

const attendanceRecordSchema = new mongoose.Schema(
  {
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AttendanceSession',
      required: true,
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    nim: {
      type: String,
      required: true,
      trim: true,
    },
    waktu: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['hadir', 'izin', 'sakit', 'alpa', 'menunggu'],
      default: 'hadir',
    },
    pengajuan: {
      jenis: { type: String, default: '' },
      alasan: { type: String, default: '' },
      buktiNama: { type: String, default: '' },
      buktiUrl: { type: String, default: '' },
      disetujui: { type: Boolean, default: false },
      ditolak: { type: Boolean, default: false },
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

        ret.nama = ret.studentName;
        ret.statusCode = ret.status;

        // Status capitalize untuk tampilan UI
        if (ret.status === 'hadir') ret.statusText = 'Hadir';
        else if (ret.status === 'izin') ret.statusText = 'Izin';
        else if (ret.status === 'sakit') ret.statusText = 'Sakit';
        else if (ret.status === 'alpa') ret.statusText = 'Alpa';
        else if (ret.status === 'menunggu') ret.statusText = `${ret.pengajuan?.jenis || 'Izin'} (Menunggu)`;
        else ret.statusText = ret.status;

        if (ret.waktu) {
          const d = new Date(ret.waktu);
          const hours = String(d.getHours()).padStart(2, '0');
          const minutes = String(d.getMinutes()).padStart(2, '0');
          ret.waktuText = `${hours}.${minutes} WIB`;
          ret.waktuFormatted = `${hours}.${minutes} WIB`;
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

// Compound Unique Index: Satu mahasiswa hanya memiliki satu record absensi per sesi (Revision 1)
attendanceRecordSchema.index({ session: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('AttendanceRecord', attendanceRecordSchema);

