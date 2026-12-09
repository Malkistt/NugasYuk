const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema({
    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: [true, 'Kelas/Mata kuliah wajib dipilih'],
    },
    judul: {
        type: String,
        required: [true, 'Judul tugas wajib diisi'],
        trim: true,
    },
    mataKuliah: {
        type: String,
        trim: true,
    },
    kelas: {
        type: String,
        trim: true,
    },
    deskripsi: {
        type: String,
        default: '',
    },
    instruksi: {
        type: [String],
        default: [],
    },
    catatanFormat: {
        type: String,
        default: '',
    },
    wajibTeks: {
        type: Boolean,
        default: false,
    },
    tanggalDeadline: {
        type: String,
        required: [true, 'Tanggal deadline wajib diisi'],
    },
    jamDeadline: {
        type: String,
        required: [true, 'Jam deadline wajib diisi'],
    },
    deadlineTimestamp: {
        type: Date,
        required: true,
    },
    nilaiMaksimal: {
        type: Number,
        default: 100,
    },
    formatAllowed: {
        type: String,
        default: 'PDF, ZIP',
    },
    maxSize: {
        type: String,
        default: 'Maksimal 20 MB',
    },
    status: {
        type: String,
        enum: ['aktif', 'penilaian', 'draf'],
        default: 'aktif',
    },
    lampiran: {
        nama: { type: String, default: '' },
        info: { type: String, default: '' },
        url: { type: String, default: '' },
    },
    lampiranList: [{
        nama: { type: String, default: '' },
        info: { type: String, default: '' },
        url: { type: String, default: '' },
        tipe: { type: String, default: 'FILE' },
    }, ],
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
}, {
    timestamps: true,
    toJSON: {
        virtuals: true,
        transform: function(doc, ret) {
            ret.id = ret._id ? ret._id.toString() : ret.id;
            delete ret._id;
            delete ret.__v;

            if (ret.status !== 'draf') {
                if (new Date(ret.deadlineTimestamp).getTime() < Date.now()) {
                    ret.status = 'penilaian';
                    ret.statusCode = 'penilaian';
                } else {
                    ret.status = 'aktif';
                    ret.statusCode = 'aktif';
                }
            } else {
                ret.statusCode = 'draf';
            }

            ret.wajibTeks = Boolean(ret.wajibTeks);

            if (Array.isArray(ret.lampiranList) && ret.lampiranList.length > 0) {
                ret.lampiranList = ret.lampiranList.map((item) => ({
                    nama: item.nama || '',
                    info: item.info || '',
                    url: item.url || '',
                    tipe: item.tipe ||
                        (item.info && item.info.includes('Google Drive') ? 'GDRIVE' : 'FILE'),
                }));
            } else if (ret.lampiran && ret.lampiran.nama) {
                ret.lampiranList = [{
                    nama: ret.lampiran.nama,
                    info: ret.lampiran.info || '',
                    url: ret.lampiran.url || '',
                    tipe: ret.lampiran.info && ret.lampiran.info.includes('Google Drive') ?
                        'GDRIVE' :
                        'FILE',
                }, ];
            } else {
                ret.lampiranList = [];
            }

            if (ret.lampiranList.length > 0) {
                ret.lampiran = {
                    nama: ret.lampiranList[0].nama,
                    info: ret.lampiranList[0].info,
                    url: ret.lampiranList[0].url,
                };
            } else if (!ret.lampiran) {
                ret.lampiran = { nama: '', info: '', url: '' };
            }

            ret.mk =
                ret.mataKuliah && ret.kelas ?
                `${ret.mataKuliah} · ${ret.kelas}` :
                ret.mataKuliah || 'Mata Kuliah';
            ret.deadlineDate = ret.tanggalDeadline;
            ret.deadlineTime = `${ret.jamDeadline} WIB`;
            ret.deadlineText = `${ret.tanggalDeadline}, ${ret.jamDeadline} WIB`;
            ret.deadlineFull = `${ret.tanggalDeadline} · ${ret.jamDeadline} WIB`;

            const diffMs = new Date(ret.deadlineTimestamp).getTime() - Date.now();
            if (diffMs <= 0) {
                ret.sisaWaktu = 'Deadline telah lewat';
            } else {
                const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                const diffHours = Math.floor(
                    (diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
                );
                if (diffDays > 0) {
                    ret.sisaWaktu = `${diffDays} hari lagi`;
                } else {
                    ret.sisaWaktu = `${diffHours} jam lagi`;
                }
            }

            return ret;
        },
    },
    toObject: {
        virtuals: true,
        transform: function(doc, ret) {
            ret.id = ret._id ? ret._id.toString() : ret.id;
            delete ret._id;
            delete ret.__v;
            return ret;
        },
    },
});

module.exports = mongoose.model('Assignment', assignmentSchema);