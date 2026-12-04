const mongoose = require('mongoose');
const Course = require('../models/Course');
const User = require('../models/User');
const { createNotification, createMassNotification } = require('../utils/notificationHelper');

const serializeCourse = (courseDoc) => {
  const obj = typeof courseDoc.toJSON === 'function' ? courseDoc.toJSON() : { ...courseDoc };
  const resolvedId = String(courseDoc._id || obj.id || obj._id || '');
  return {
    ...obj,
    id: resolvedId,
    _id: resolvedId,
  };
};

// GET /api/courses
const getCourses = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const userIdStr = String(userId);
    const possibleIds = mongoose.Types.ObjectId.isValid(userIdStr)
      ? [userId, userIdStr]
      : [userIdStr];

    let query = {};
    if (req.user.role === 'dosen') {
      query = {
        $or: [
          { dosen: { $in: possibleIds } },
          { lecturer: { $in: possibleIds } },
          { createdBy: { $in: possibleIds } },
        ],
      };
    } else {
      query = { enrolledStudents: { $in: possibleIds } };
    }

    const courses = await Course.find(query).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Daftar kelas berhasil diambil',
      data: courses.map(serializeCourse),
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/courses (Khusus Dosen)
const createCourse = async (req, res, next) => {
  try {
    const { kodeMk, nama, kelas, kodeKelas, semester, pertemuanTotal, tanggalMulai } = req.body;

    if (!kodeMk || !nama || !kelas || !kodeKelas) {
      return res.status(400).json({
        success: false,
        message: 'Kode mata kuliah, nama, kelas, dan kode kelas wajib diisi',
      });
    }

    const cleanKodeKelas = kodeKelas.toUpperCase().trim();
    const existing = await Course.findOne({ kodeKelas: cleanKodeKelas });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Kode kelas sudah digunakan untuk mata kuliah lain',
      });
    }

    const course = await Course.create({
      kodeMk: kodeMk.toUpperCase().trim(),
      nama: nama.trim(),
      kelas: kelas.trim(),
      kodeKelas: cleanKodeKelas,
      semester: semester || 'Ganjil 2026/2027',
      pertemuanTotal: pertemuanTotal || 16,
      pertemuanAktif: 1,
      tanggalMulai: tanggalMulai ? new Date(tanggalMulai) : new Date(),
      dosen: req.user._id,
      dosenName: req.user.namaLengkap,
      enrolledStudents: [],
    });

    return res.status(201).json({
      success: true,
      message: 'Kelas perkuliahan berhasil dibuat',
      data: serializeCourse(course),
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/courses/join (Khusus Mahasiswa)
const joinCourse = async (req, res, next) => {
  try {
    const { kodeKelas } = req.body;

    if (!kodeKelas) {
      return res.status(400).json({
        success: false,
        message: 'Kode kelas wajib diisi',
      });
    }

    const cleanKode = kodeKelas.toUpperCase().trim();
    const course = await Course.findOne({ kodeKelas: cleanKode });
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Kelas dengan kode tersebut tidak ditemukan',
      });
    }

    const isEnrolled = course.enrolledStudents.some(
      (studentId) => studentId.toString() === req.user._id.toString()
    );

    if (isEnrolled) {
      return res.status(400).json({
        success: false,
        message: 'Anda sudah terdaftar di dalam kelas ini',
      });
    }

    course.enrolledStudents.push(req.user._id);
    await course.save();

    await createNotification({
      recipientId: course.dosen,
      kategori: 'absensi',
      judul: `${req.user.namaLengkap} bergabung ke kelas ${course.nama} (${course.kelas})`,
      deskripsi: `NIM ${req.user.nimOrNip} masuk menggunakan kode kelas ${course.kodeKelas}.`,
      targetPath: '/absensi',
    });

    return res.status(200).json({
      success: true,
      message: `Berhasil bergabung dengan kelas ${course.nama} (${course.kelas})`,
      data: serializeCourse(course),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/courses/:id/students (Khusus Dosen: daftar semua mahasiswa di MongoDB + status enrolled di kelas ini)
const getCourseStudents = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'ID kelas tidak valid',
      });
    }

    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Kelas tidak ditemukan',
      });
    }

    if (course.dosen.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki akses ke kelas ini',
      });
    }

    const { search } = req.query;
    const query = { role: 'mahasiswa' };
    if (search && search.trim()) {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [
        { namaLengkap: regex },
        { nimOrNip: regex },
        { email: regex },
        { kelas: regex },
      ];
    }

    const students = await User.find(query).sort({ namaLengkap: 1 });
    const enrolledSet = new Set(course.enrolledStudents.map((id) => id.toString()));

    const data = students.map((s) => {
      const obj = s.toJSON();
      const sid = String(s._id || obj.id);
      return {
        id: sid,
        namaLengkap: obj.namaLengkap,
        nimOrNip: obj.nimOrNip,
        email: obj.email,
        kelas: obj.kelas,
        programStudi: obj.programStudi,
        avatarUrl: obj.avatarUrl || '',
        isEnrolled: enrolledSet.has(sid),
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar mahasiswa berhasil diambil',
      data,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/courses/:id/invite (Khusus Dosen: undang mahasiswa dari MongoDB ke kelas)
const inviteStudents = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'ID kelas tidak valid',
      });
    }

    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Kelas tidak ditemukan',
      });
    }

    if (course.dosen.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki akses untuk mengundang ke kelas ini',
      });
    }

    const rawIds = req.body.studentIds || (req.body.studentId ? [req.body.studentId] : []);
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Pilih minimal satu mahasiswa untuk diundang',
      });
    }

    const validStudents = await User.find({
      _id: { $in: rawIds },
      role: 'mahasiswa',
    });

    if (validStudents.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Mahasiswa tidak ditemukan di database',
      });
    }

    const enrolledSet = new Set(course.enrolledStudents.map((id) => id.toString()));
    const newlyAdded = [];

    for (const student of validStudents) {
      const sid = student._id.toString();
      if (!enrolledSet.has(sid)) {
        course.enrolledStudents.push(student._id);
        enrolledSet.add(sid);
        newlyAdded.push(student);
      }
    }

    if (newlyAdded.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Mahasiswa yang dipilih sudah terdaftar di kelas ini',
      });
    }

    await course.save();

    await createMassNotification({
      recipientIds: newlyAdded.map((s) => s._id),
      kategori: 'absensi',
      judul: `Anda diundang ke kelas ${course.nama} (${course.kelas})`,
      deskripsi: `${req.user.namaLengkap} menambahkan Anda ke mata kuliah ${course.kodeMk} · ${course.nama}.`,
      targetPath: `/mahasiswa/absensi/${course.kodeMk.toLowerCase()}`,
    });

    return res.status(200).json({
      success: true,
      message: `${newlyAdded.length} mahasiswa berhasil diundang ke kelas ${course.nama}`,
      data: {
        course: serializeCourse(course),
        invitedCount: newlyAdded.length,
        invitedStudents: newlyAdded.map((s) => ({
          id: s._id.toString(),
          namaLengkap: s.namaLengkap,
          nimOrNip: s.nimOrNip,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getCourses,
  createCourse,
  joinCourse,
  getCourseStudents,
  inviteStudents,
};