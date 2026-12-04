const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
    assignment: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Assignment',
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
    kelas: {
        type: String,
        default: 'TI-3A',
        trim: true,
    },
    fileName: {
        type: String,
        default: '',
    },
    fileUrl: {
        type: String,
        default: '',
    },
    fileSize: {
        type: String,
        default: '',
    },
    catatan: {
        type: String,
        default: '',
    },
    link: {
        type: String,
        default: '',
    },
    status: {
        type: String,
        enum: ['tepat', 'terlambat'],
        default: 'tepat',
    },
    submittedAt: {
        type: Date,
        default: Date.now,
    },
    nilai: {
        type: Number,
        default: null,
    },
    feedback: {
        type: String,
        default: '',
    },
    gradedAt: {
        type: Date,
        default: null,
    },
    gradedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
}, {
    timestamps: true,
    toJSON: {
        virtuals: true,
        transform: function(doc, ret) {
            ret.id = ret._id ? ret._id.toString() : ret.id;
            delete ret._id;
            delete ret.__v;

            ret.nama = ret.studentName;
            ret.statusCode = ret.status;
            ret.statusText = ret.status === 'tepat' ? 'Tepat waktu' : 'Terlambat';
            ret.file = ret.fileName;
            ret.teksJawaban = ret.catatan || '';

            if (ret.submittedAt) {
                const d = new Date(ret.submittedAt);
                const hours = String(d.getHours()).padStart(2, '0');
                const minutes = String(d.getMinutes()).padStart(2, '0');
                const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
                ret.submittedAtText = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}, ${hours}.${minutes} WIB`;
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

submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('Submission', submissionSchema);