const mongoose = require('mongoose');

const quizAttemptSchema = new mongoose.Schema(
  {
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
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
    startedAt: {
      type: Date,
      default: Date.now,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    elapsedSecs: {
      type: Number,
      default: 0,
    },
    answers: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    pgScore: {
      type: Number,
      default: 0,
    },
    esaiScore: {
      type: Number,
      default: 0,
    },
    totalNilai: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Selesai', 'Menunggu'],
      default: 'Selesai',
    },
    feedback: {
      type: String,
      default: '',
    },
    violationCount: {
      type: Number,
      default: 0,
    },
    violationLogs: [
      {
        category: { type: String, required: true },
        reason: { type: String, default: '' },
        waktu: { type: String, default: '' },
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

// Compound Unique Index: Satu mahasiswa hanya memiliki satu attempt per kuis (Revision 1)
quizAttemptSchema.index({ quiz: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('QuizAttempt', quizAttemptSchema);

