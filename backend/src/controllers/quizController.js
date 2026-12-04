const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const Course = require('../models/Course');
const { createNotification, createMassNotification } = require('../utils/notificationHelper');

// Helper: strip kunci & panduan dari array soal
const stripAnswers = (soal) =>
  (soal || []).map((s) => {
    const obj = typeof s.toObject === 'function' ? s.toObject() : { ...s };
    delete obj.kunci;
    delete obj.panduan;
    return obj;
  });

// ─── DOSEN ────────────────────────────────────────────────────────────────────

// GET /api/quizzes  (dosen)
const getQuizzes = async (req, res, next) => {
  try {
    const { courseId, search, sort } = req.query;

    // Hanya kuis milik kelas dosen ini
    const myCourses = await Course.find({ dosen: req.user._id }).select('_id');
    let query = { course: { $in: myCourses.map((c) => c._id) } };

    if (courseId && courseId !== 'semua') {
      query.course = courseId;
    }

    if (search) {
      query.$or = [
        { judul: { $regex: search, $options: 'i' } },
        { mataKuliah: { $regex: search, $options: 'i' } },
      ];
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'asc') sortOption = { createdAt: 1 };
    else if (sort === 'waktuBuka') sortOption = { waktuBuka: 1 };

    const quizzes = await Quiz.find(query).populate('course').sort(sortOption);

    const result = await Promise.all(
      quizzes.map(async (quiz) => {
        const item = quiz.toJSON();
        item.jumlahSoal = (quiz.questions || []).length;
        item.totalPoin = (quiz.questions || []).reduce((acc, q) => acc + (q.bobot || 0), 0);
        item.jumlahAttempt = await QuizAttempt.countDocuments({ quiz: quiz._id });
        item.totalMahasiswa = quiz.course?.enrolledStudents?.length ?? 0;
        item.courseId = quiz.course?._id ? quiz.course._id.toString() : String(quiz.course || '');
        return item;
      })
    );

    return res.status(200).json({ success: true, message: 'Daftar kuis berhasil diambil', data: result });
  } catch (err) {
    next(err);
  }
};

// GET /api/quizzes/:id/attempts  (dosen)
const getQuizAttempts = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: 'Kuis tidak ditemukan' });

    const attempts = await QuizAttempt.find({ quiz: quiz._id }).populate('student', 'namaLengkap nimOrNip kelas');

    return res.status(200).json({
      success: true,
      message: 'Daftar attempt berhasil diambil',
      data: attempts.map((a) => a.toJSON()),
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/quizzes/:id/grade  (dosen)
const gradeEssay = async (req, res, next) => {
  try {
    const { attemptId, grades, feedback } = req.body;
    // grades: [{ soalIndex, nilai }]

    const attempt = await QuizAttempt.findById(attemptId).populate('quiz');
    if (!attempt) return res.status(404).json({ success: false, message: 'Attempt tidak ditemukan' });

    const quiz = attempt.quiz;
    const soal = quiz.questions || [];

    // Terapkan nilai esai
    if (Array.isArray(grades)) {
      grades.forEach(({ soalIndex, nilai }) => {
        const ans = (attempt.answers || {})[soalIndex];
        if (ans !== undefined) {
          if (typeof attempt.answers === 'object') {
            attempt.answers[soalIndex] = { ...ans, nilaiEsai: Number(nilai) };
          }
        } else {
          attempt.answers[soalIndex] = { jawabanEsai: '', nilaiEsai: Number(nilai), isCorrect: false };
        }
      });
      attempt.markModified('answers');
    }

    if (feedback !== undefined) {
      attempt.feedback = feedback;
    }

    // Recalculate totalNilai = PG + graded esai
    let total = 0;
    let esaiScore = 0;
    soal.forEach((q, idx) => {
      const ans = (attempt.answers || {})[idx];
      if (!ans) return;
      if (q.tipe === 'pg') {
        if (ans.isCorrect) total += q.bobot || 0;
      } else if (q.tipe === 'esai') {
        const val = Number(ans.nilaiEsai) || 0;
        esaiScore += val;
        total += val;
      }
    });

    attempt.esaiScore = grades ? esaiScore : attempt.esaiScore;
    attempt.totalNilai = total;

    // Jika semua esai sudah dinilai, ubah status ke Selesai
    const esaiSoal = soal.filter((q) => q.tipe === 'esai');
    const allGraded = esaiSoal.every((q) => {
      const globalIdx = soal.indexOf(q);
      const ans = (attempt.answers || {})[globalIdx];
      return ans && ans.nilaiEsai !== undefined && ans.nilaiEsai !== null;
    });
    if (allGraded && attempt.status === 'Menunggu') {
      attempt.status = 'Selesai';
    }

    await attempt.save();

    await createNotification({
      recipientId: attempt.student,
      kategori: 'nilai',
      judul: `Nilai ${quiz.judul} telah diperbarui`,
      deskripsi: `Nilai akhir Anda: ${attempt.totalNilai}/${quiz.questions.reduce((acc, q) => acc + (q.bobot || 0), 0)}`,
      targetPath: `/mahasiswa/kuis/${quiz._id}/hasil`,
    });

    return res.status(200).json({ success: true, message: 'Penilaian esai berhasil disimpan', data: attempt.toJSON() });
  } catch (err) {
    next(err);
  }
};

// POST /api/quizzes  (dosen)
const createQuiz = async (req, res, next) => {
  try {
    const { courseId, judul, waktuBuka, waktuTutup, durasiMenit, soal, status, autoGrading } = req.body;

    if (!courseId || !judul || !durasiMenit) {
      return res.status(400).json({
        success: false,
        message: 'courseId, judul, dan durasiMenit wajib diisi',
      });
    }

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ success: false, message: 'Kelas tidak ditemukan' });

    const questions = Array.isArray(soal)
      ? soal.map((s, idx) => ({
          id: idx + 1,
          tipe: s.tipe || 'pg',
          tanya: s.tanya || 'Pertanyaan',
          opsi: s.opsi || [],
          kunci: s.kunci !== undefined ? s.kunci : 0,
          panduan: s.panduan || '',
          bobot: s.bobot || 20,
        }))
      : [];

    const openDate = waktuBuka ? new Date(waktuBuka) : new Date(Date.now() + 24 * 60 * 60 * 1000);
    const closeDate = waktuTutup ? new Date(waktuTutup) : new Date(openDate.getTime() + 3 * 60 * 60 * 1000);

    const quiz = await Quiz.create({
      course: course._id,
      mataKuliah: course.nama,
      kelas: course.kelas,
      judul: judul.trim(),
      waktuBuka: openDate,
      waktuTutup: closeDate,
      durasi: Number(durasiMenit),
      autoGrading: autoGrading !== undefined ? Boolean(autoGrading) : true,
      questions,
      createdBy: req.user._id,
      status: status || 'Terjadwal',
    });

    if (quiz.status !== 'Draf' && course.enrolledStudents?.length > 0) {
      await createMassNotification({
        recipientIds: course.enrolledStudents,
        kategori: 'kuis',
        judul: `Kuis baru: ${quiz.judul}`,
        deskripsi: `${course.nama} (${course.kelas}) · ${quiz.questions.length} soal · ${quiz.durasi} menit.`,
        targetPath: '/mahasiswa/kuis',
      });
    }

    return res.status(201).json({ success: true, message: 'Kuis berhasil dibuat', data: quiz.toJSON() });
  } catch (err) {
    next(err);
  }
};

// PUT /api/quizzes/:id  (dosen)
const updateQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id).populate('course');
    if (!quiz) return res.status(404).json({ success: false, message: 'Kuis tidak ditemukan' });

    const wasDraf = quiz.status === 'Draf';
    const { courseId, judul, waktuBuka, waktuTutup, durasiMenit, soal, status, autoGrading } = req.body;

    let targetCourse = quiz.course;
    if (courseId) {
      const course = await Course.findById(courseId);
      if (course) {
        quiz.course = course._id;
        quiz.mataKuliah = course.nama;
        quiz.kelas = course.kelas;
        targetCourse = course;
      }
    }
    if (judul) quiz.judul = judul.trim();
    if (waktuBuka) quiz.waktuBuka = new Date(waktuBuka);
    if (waktuTutup) quiz.waktuTutup = new Date(waktuTutup);
    if (durasiMenit) quiz.durasi = Number(durasiMenit);
    if (status) quiz.status = status;
    if (autoGrading !== undefined) quiz.autoGrading = Boolean(autoGrading);
    if (Array.isArray(soal)) {
      quiz.questions = soal.map((s, idx) => ({
        id: idx + 1,
        tipe: s.tipe || 'pg',
        tanya: s.tanya || 'Pertanyaan',
        opsi: s.opsi || [],
        kunci: s.kunci !== undefined ? s.kunci : 0,
        panduan: s.panduan || '',
        bobot: s.bobot || 20,
      }));
    }

    await quiz.save();

    if (wasDraf && quiz.status !== 'Draf' && targetCourse?.enrolledStudents?.length > 0) {
      await createMassNotification({
        recipientIds: targetCourse.enrolledStudents,
        kategori: 'kuis',
        judul: `Kuis baru: ${quiz.judul}`,
        deskripsi: `${targetCourse.nama} (${targetCourse.kelas}) · ${quiz.questions.length} soal · ${quiz.durasi} menit.`,
        targetPath: '/mahasiswa/kuis',
      });
    }

    return res.status(200).json({ success: true, message: 'Kuis berhasil diperbarui', data: quiz.toJSON() });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/quizzes/:id  (dosen)
const deleteQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: 'Kuis tidak ditemukan' });

    await QuizAttempt.deleteMany({ quiz: quiz._id });
    await Quiz.findByIdAndDelete(quiz._id);

    return res.status(200).json({ success: true, message: 'Kuis dan semua attempt berhasil dihapus' });
  } catch (err) {
    next(err);
  }
};

// ─── SHARED ───────────────────────────────────────────────────────────────────

// GET /api/quizzes/:id  (semua)
const getQuizById = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id).populate('course');
    if (!quiz) return res.status(404).json({ success: false, message: 'Kuis tidak ditemukan' });

    const item = quiz.toJSON();
    item.totalMahasiswa = quiz.course?.enrolledStudents?.length ?? 0;
    item.courseId = quiz.course?._id ? quiz.course._id.toString() : String(quiz.course || '');

    if (req.user.role === 'mahasiswa') {
      const attempt = await QuizAttempt.findOne({ quiz: quiz._id, student: req.user._id });
      item.attempt = attempt ? attempt.toJSON() : null;
      if (!attempt || !attempt.submittedAt) {
        item.questions = stripAnswers(quiz.questions);
        item.soal = item.questions;
      }
    }

    return res.status(200).json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
};

// ─── MAHASISWA ────────────────────────────────────────────────────────────────

// GET /api/quizzes/student  (mahasiswa)
const getStudentQuizzes = async (req, res, next) => {
  try {
    const enrolledCourses = await Course.find({ enrolledStudents: req.user._id }).select('_id');
    const courseIds = enrolledCourses.map((c) => c._id);

    const quizzes = await Quiz.find({ course: { $in: courseIds }, status: { $ne: 'Draf' } })
      .populate('course')
      .sort({ waktuBuka: 1 });

    const now = Date.now();

    const result = await Promise.all(
      quizzes.map(async (quiz) => {
        const item = quiz.toJSON();

        // Strip kunci & panduan
        item.questions = stripAnswers(quiz.questions);

        // Attach attempt mahasiswa
        const attempt = await QuizAttempt.findOne({ quiz: quiz._id, student: req.user._id });
        item.attempt = attempt ? attempt.toJSON() : null;

        // Hitung status
        const buka = new Date(quiz.waktuBuka).getTime();
        const tutup = new Date(quiz.waktuTutup).getTime();

        if (attempt && (attempt.status === 'Selesai' || attempt.submittedAt)) {
          item.statusMahasiswa = 'selesai';
        } else if (now < buka) {
          item.statusMahasiswa = 'akan_datang';
        } else if (now >= buka && now <= tutup) {
          item.statusMahasiswa = 'tersedia';
        } else {
          item.statusMahasiswa = 'selesai';
        }

        return item;
      })
    );

    return res.status(200).json({ success: true, message: 'Daftar kuis mahasiswa berhasil diambil', data: result });
  } catch (err) {
    next(err);
  }
};

// POST /api/quizzes/:id/start  (mahasiswa)
const startQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: 'Kuis tidak ditemukan' });

    const now = Date.now();
    const buka = new Date(quiz.waktuBuka).getTime();
    const tutup = new Date(quiz.waktuTutup).getTime();

    if (now < buka) {
      return res.status(400).json({ success: false, message: 'Kuis belum dibuka' });
    }
    if (now > tutup) {
      return res.status(400).json({ success: false, message: 'Kuis sudah ditutup' });
    }

    let attempt = await QuizAttempt.findOne({ quiz: quiz._id, student: req.user._id });

    if (!attempt) {
      try {
        attempt = await QuizAttempt.findOneAndUpdate(
          { quiz: quiz._id, student: req.user._id },
          {
            $setOnInsert: {
              quiz: quiz._id,
              student: req.user._id,
              studentName: req.user.namaLengkap || 'Mahasiswa',
              nim: req.user.nimOrNip || '-',
              startedAt: new Date(),
              status: 'Menunggu',
              answers: {},
              totalNilai: 0,
              pgScore: 0,
              esaiScore: 0,
              violationCount: 0,
              violationLogs: [],
            },
          },
          { upsert: true, new: true }
        );
      } catch (dupErr) {
        if (dupErr.code === 11000) {
          attempt = await QuizAttempt.findOne({ quiz: quiz._id, student: req.user._id });
        } else {
          throw dupErr;
        }
      }
    }

    if (attempt && (attempt.submittedAt || attempt.status === 'Selesai')) {
      return res.status(400).json({ success: false, message: 'Kuis sudah dikerjakan' });
    }

    if (!attempt.startedAt) {
      attempt.startedAt = new Date();
      await attempt.save();
    }

    const attemptObj = attempt.toJSON();
    attemptObj.soal = stripAnswers(quiz.questions);

    return res.status(200).json({ success: true, message: 'Kuis dimulai', data: attemptObj });
  } catch (err) {
    next(err);
  }
};

// POST /api/quizzes/:id/violation  (mahasiswa)
const logViolation = async (req, res, next) => {
  try {
    const { tipe } = req.body;

    const quiz = await Quiz.findById(req.params.id).populate('course');
    if (!quiz) return res.status(404).json({ success: false, message: 'Kuis tidak ditemukan' });

    const attempt = await QuizAttempt.findOne({ quiz: quiz._id, student: req.user._id });
    if (!attempt) return res.status(404).json({ success: false, message: 'Attempt tidak ditemukan' });

    attempt.violationLogs.push({
      category: tipe || 'unknown',
      reason: req.body.reason || '',
      waktu: new Date().toISOString(),
    });
    attempt.violationCount = attempt.violationLogs.length;
    await attempt.save();

    // Notifikasi ke dosen kelas
    if (quiz.course?.dosen) {
      await createNotification({
        recipientId: quiz.course.dosen,
        kategori: 'pelanggaran',
        judul: `Pelanggaran kuis: ${req.user.namaLengkap}`,
        deskripsi: `${quiz.judul} · ${tipe || 'unknown'} · ${req.user.nimOrNip}`,
        targetPath: `/kuis/hasil/${quiz._id}`,
      });
    }

    return res.status(200).json({ success: true, message: 'Pelanggaran dicatat', data: attempt.toJSON() });
  } catch (err) {
    next(err);
  }
};

// POST /api/quizzes/:id/submit  (mahasiswa)
const submitQuiz = async (req, res, next) => {
  try {
    const { answers, jawaban, elapsedSecs } = req.body;
    const rawAnswers = answers || jawaban || {};

    const quiz = await Quiz.findById(req.params.id).populate('course');
    if (!quiz) return res.status(404).json({ success: false, message: 'Kuis tidak ditemukan' });

    const attempt = await QuizAttempt.findOne({ quiz: quiz._id, student: req.user._id });
    if (!attempt) return res.status(404).json({ success: false, message: 'Attempt tidak ditemukan' });

    if (attempt.submittedAt || attempt.status === 'Selesai') {
      return res.status(400).json({ success: false, message: 'Kuis sudah dikerjakan' });
    }

    const now = Date.now();
    const startedAt = new Date(attempt.startedAt).getTime();
    const durasiMs = (quiz.durasi || 0) * 60 * 1000;
    const graceMs = 30000;

    if (startedAt + durasiMs + graceMs < now) {
      return res.status(400).json({ success: false, message: 'Waktu pengerjaan sudah habis' });
    }

    const soal = quiz.questions || [];
    let pgScore = 0;
    const finalAnswers = {};

    soal.forEach((q, idx) => {
      const ans = Array.isArray(rawAnswers)
        ? rawAnswers.find((a) => a.soalIndex === idx)
        : rawAnswers[idx] ?? rawAnswers[q.id] ?? rawAnswers[idx + 1];

      if (q.tipe === 'pg') {
        let pilihanIndex = null;
        if (ans !== undefined && ans !== null) {
          if (typeof ans === 'object') {
            pilihanIndex = ans.pilihanIndex !== undefined && ans.pilihanIndex !== null ? Number(ans.pilihanIndex) : null;
          } else if (typeof ans === 'string' && ['A', 'B', 'C', 'D'].includes(ans.toUpperCase())) {
            pilihanIndex = ['A', 'B', 'C', 'D'].indexOf(ans.toUpperCase());
          } else if (!isNaN(Number(ans))) {
            pilihanIndex = Number(ans);
          }
        }
        const isCorrect = pilihanIndex !== null && pilihanIndex === q.kunci;
        if (isCorrect) pgScore += q.bobot || 0;
        finalAnswers[idx] = { pilihanIndex, isCorrect };
      } else {
        const textVal = typeof ans === 'object' ? (ans?.jawabanEsai || '') : (typeof ans === 'string' ? ans : '');
        finalAnswers[idx] = {
          jawabanEsai: textVal,
          nilaiEsai: null,
          isCorrect: false,
        };
      }
    });

    attempt.answers = finalAnswers;
    attempt.pgScore = pgScore;
    attempt.totalNilai = pgScore; // esai belum dinilai
    attempt.submittedAt = new Date();
    attempt.elapsedSecs = Number(elapsedSecs) || Math.max(1, Math.floor((now - startedAt) / 1000));
    attempt.status = soal.some((q) => q.tipe === 'esai') ? 'Menunggu' : 'Selesai';
    attempt.markModified('answers');
    await attempt.save();

    // Notifikasi ke dosen
    if (quiz.course?.dosen) {
      await createNotification({
        recipientId: quiz.course.dosen,
        kategori: 'kuis',
        judul: `${req.user.namaLengkap} mengumpulkan kuis`,
        deskripsi: `${quiz.judul} · ${req.user.nimOrNip}`,
        targetPath: `/kuis/hasil/${quiz._id}`,
      });
    }

    return res.status(200).json({ success: true, message: 'Kuis berhasil dikumpulkan', data: attempt.toJSON() });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getQuizzes,
  getStudentQuizzes,
  getQuizById,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  startQuiz,
  logViolation,
  submitQuiz,
  getQuizAttempts,
  gradeEssay,
};