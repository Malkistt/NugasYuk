const AttendanceSession = require('../models/AttendanceSession');
const AttendanceRecord = require('../models/AttendanceRecord');
const Course = require('../models/Course');
const { createNotification, createMassNotification } = require('../utils/notificationHelper');

// GET /api/attendance/sessions (Dosen: ambil sesi absensi)
const getSessions = async (req, res, next) => {
  try {
    const { courseId } = req.query;
    let query = {};

    if (courseId && courseId !== 'semua') {
      query.course = courseId;
    } else if (req.user.role === 'dosen') {
      const myCourses = await Course.find({ dosen: req.user._id }).select('_id');
      query.course = { $in: myCourses.map((c) => c._id) };
    }

    const sessions = await AttendanceSession.find(query).populate('course').sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Daftar sesi absensi berhasil diambil',
      data: sessions.map((s) => s.toJSON()),
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/attendance/sessions (Dosen: buka sesi absensi baru)
const createSession = async (req, res, next) => {
  try {
    const { courseId, pertemuan, topik, tanggal, batasWaktu, tokenSesi } = req.body;

    if (!courseId || !pertemuan || !topik) {
      return res.status(400).json({
        success: false,
        message: 'Mata kuliah, nomor pertemuan, dan topik perkuliahan wajib diisi',
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Kelas tidak ditemukan',
      });
    }

    // Generate 6 digit token acak jika tidak ditentukan
    const generatedToken = tokenSesi || String(Math.floor(100000 + Math.random() * 900000));

    const session = await AttendanceSession.create({
      course: course._id,
      pertemuan: Number(pertemuan) || 1,
      topik: topik.trim(),
      tanggal: tanggal || new Date().toISOString().split('T')[0],
      batasWaktu: batasWaktu || '09.30 WIB',
      tokenSesi: generatedToken,
      isOpen: true,
      createdBy: req.user._id,
    });

    // Kirim notifikasi massal ke mahasiswa bahwa absensi telah dibuka
    if (course.enrolledStudents && course.enrolledStudents.length > 0) {
      await createMassNotification({
        recipientIds: course.enrolledStudents,
        kategori: 'absensi',
        judul: `Absensi pertemuan ${session.pertemuan} sudah dibuka`,
        deskripsi: `${course.nama} · Lakukan presensi sebelum ${session.batasWaktu}`,
        targetPath: `/mahasiswa/absensi/${course.kodeMk.toLowerCase()}`,
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Sesi absensi perkuliahan berhasil dibuka',
      data: session.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/attendance/sessions/:id/close (Dosen: tutup sesi absensi)
// Revision 5: Saat sesi ditutup, generate record 'alpa' untuk mahasiswa yang belum check-in!
const closeSession = async (req, res, next) => {
  try {
    const session = await AttendanceSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Sesi absensi tidak ditemukan',
      });
    }

    session.isOpen = false;
    session.closedAt = new Date();
    await session.save();

    const course = await Course.findById(session.course).populate('enrolledStudents');
    if (course && course.enrolledStudents && course.enrolledStudents.length > 0) {
      const existingRecords = await AttendanceRecord.find({ session: session._id });
      const recordedStudentIds = new Set(existingRecords.map((r) => r.student.toString()));

      const absentRecords = [];
      course.enrolledStudents.forEach((student) => {
        if (!recordedStudentIds.has(student._id.toString())) {
          absentRecords.push({
            session: session._id,
            student: student._id,
            studentName: student.namaLengkap,
            nim: student.nimOrNip,
            waktu: new Date(),
            status: 'alpa',
          });
        }
      });

      if (absentRecords.length > 0) {
        await AttendanceRecord.insertMany(absentRecords, { ordered: false }).catch(() => {});
      }

      const allFinalRecords = await AttendanceRecord.find({ session: session._id });
      const hadirTotal = allFinalRecords.filter((r) => r.status === 'hadir').length;
      const alpaTotal = allFinalRecords.filter((r) => r.status === 'alpa').length;
      await createNotification({
        recipientId: req.user._id,
        kategori: 'absensi',
        judul: `Sesi absensi Pertemuan ${session.pertemuan} ditutup`,
        deskripsi: `${course.nama} · ${hadirTotal} Hadir, ${alpaTotal} Alpa dari ${course.enrolledStudents.length} mahasiswa.`,
        targetPath: '/absensi',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Sesi absensi berhasil ditutup dan rekapitulasi alpa telah diperbarui',
      data: session.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/attendance/sessions/:id/records (Dosen: ambil rekap mahasiswa pada sesi tsb)
const getSessionRecords = async (req, res, next) => {
  try {
    const session = await AttendanceSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Sesi absensi tidak ditemukan',
      });
    }

    const course = await Course.findById(session.course).populate('enrolledStudents');
    const records = await AttendanceRecord.find({ session: session._id }).sort({ waktu: 1 });
    const recordByStudent = new Map(records.map((r) => [r.student.toString(), r.toJSON()]));

    // Hitung rekap kehadiran tiap mahasiswa di semua sesi mata kuliah ini
    const allCourseSessions = await AttendanceSession.find({ course: session.course }).select('_id');
    const allSessionIds = allCourseSessions.map((s) => s._id);
    const allRecords = await AttendanceRecord.find({ session: { $in: allSessionIds } });

    const hadirCountMap = new Map();
    allRecords.forEach((r) => {
      if (r.status === 'hadir') {
        const sid = r.student.toString();
        hadirCountMap.set(sid, (hadirCountMap.get(sid) || 0) + 1);
      }
    });
    const totalSessions = allCourseSessions.length || 1;

    const enrolledStudents = course?.enrolledStudents || [];
    const merged = [];
    const seenStudentIds = new Set();

    enrolledStudents.forEach((student) => {
      const sid = student._id.toString();
      seenStudentIds.add(sid);
      const existing = recordByStudent.get(sid);
      const hadirCount = hadirCountMap.get(sid) || 0;
      const rekapPct = `${Math.round((hadirCount / totalSessions) * 100)}% (${hadirCount}/${totalSessions})`;

      if (existing) {
        merged.push({
          ...existing,
          rekap: rekapPct,
        });
      } else {
        merged.push({
          id: `unrecorded_${sid}`,
          session: session._id.toString(),
          student: sid,
          studentName: student.namaLengkap,
          nama: student.namaLengkap,
          nim: student.nimOrNip,
          status: session.isOpen ? 'belum' : 'alpa',
          statusCode: session.isOpen ? 'belum' : 'alpa',
          statusText: session.isOpen ? 'Belum presensi' : 'Alpa',
          waktuText: '—',
          waktuFormatted: '—',
          pengajuan: null,
          rekap: rekapPct,
        });
      }
    });

    // Sertakan record jika ada mahasiswa yang punya record tapi sudah keluar dari enrolledStudents
    records.forEach((r) => {
      const json = r.toJSON();
      const sid = json.student.toString();
      if (!seenStudentIds.has(sid)) {
        const hadirCount = hadirCountMap.get(sid) || 0;
        merged.push({
          ...json,
          rekap: `${Math.round((hadirCount / totalSessions) * 100)}% (${hadirCount}/${totalSessions})`,
        });
      }
    });

    return res.status(200).json({
      success: true,
      message: 'Daftar kehadiran berhasil diambil',
      data: merged,
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/attendance/records/:recordId/verify (Dosen: setujui/tolak izin/sakit)
const verifyExcuse = async (req, res, next) => {
  try {
    const { action } = req.body; // 'approve' | 'reject'
    const record = await AttendanceRecord.findById(req.params.recordId);
    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Pengajuan kehadiran tidak ditemukan',
      });
    }

    if (action === 'approve') {
      const jenis = (record.pengajuan?.jenis || 'izin').toLowerCase();
      record.status = ['izin', 'sakit'].includes(jenis) ? jenis : 'izin';
      if (record.pengajuan) {
        record.pengajuan.disetujui = true;
        record.pengajuan.ditolak = false;
      }
    } else {
      record.status = 'alpa';
      if (record.pengajuan) {
        record.pengajuan.disetujui = false;
        record.pengajuan.ditolak = true;
      }
    }

    await record.save();

    const session = await AttendanceSession.findById(record.session).populate('course');
    await createNotification({
      recipientId: record.student,
      kategori: 'absensi',
      judul: `Pengajuan ${record.pengajuan?.jenis || 'izin'} ${action === 'approve' ? 'disetujui' : 'ditolak'}`,
      deskripsi: `${session?.course?.nama || 'Perkuliahan'} · Pertemuan ${session?.pertemuan || '-'}`,
      targetPath: session?.course?.kodeMk ? `/mahasiswa/absensi/${session.course.kodeMk.toLowerCase()}` : '/mahasiswa/absensi',
    });

    return res.status(200).json({
      success: true,
      message: `Pengajuan berhasil ${action === 'approve' ? 'disetujui' : 'ditolak'}`,
      data: record.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/attendance/records/:recordId/status (Dosen: ubah status manual)
const updateRecordStatus = async (req, res, next) => {
  try {
    const { status, sessionId, studentId } = req.body;
    if (!['hadir', 'izin', 'sakit', 'alpa'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status kehadiran tidak valid',
      });
    }

    let record = null;
    if (req.params.recordId && !req.params.recordId.startsWith('unrecorded_')) {
      record = await AttendanceRecord.findById(req.params.recordId);
    }

    if (!record && sessionId && studentId) {
      const User = require('../models/User');
      const student = await User.findById(studentId);
      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Mahasiswa tidak ditemukan',
        });
      }
      record = await AttendanceRecord.findOne({ session: sessionId, student: studentId });
      if (!record) {
        record = new AttendanceRecord({
          session: sessionId,
          student: student._id,
          studentName: student.namaLengkap,
          nim: student.nimOrNip,
          waktu: new Date(),
          status,
        });
      }
    }

    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Data kehadiran tidak ditemukan',
      });
    }

    record.status = status;
    record.waktu = new Date();
    await record.save();

    const session = await AttendanceSession.findById(record.session).populate('course');
    if (session) {
      await createNotification({
        recipientId: record.student,
        kategori: 'absensi',
        judul: `Status absensi Pertemuan ${session.pertemuan} diperbarui`,
        deskripsi: `${session.course?.nama || 'Perkuliahan'} · Status Anda diubah dosen menjadi ${status.toUpperCase()}.`,
        targetPath: session.course?.kodeMk
          ? `/mahasiswa/absensi/${session.course.kodeMk.toLowerCase()}`
          : '/mahasiswa/absensi',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Status kehadiran berhasil diperbarui',
      data: record.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/attendance/student/courses (Mahasiswa: ringkasan mata kuliah & riwayat kehadiran)
const getStudentCoursesAttendance = async (req, res, next) => {
  try {
    const courses = await Course.find({ enrolledStudents: req.user._id });

    const result = await Promise.all(
      courses.map(async (course) => {
        // Cari sesi aktif untuk matkul ini
        const activeSession = await AttendanceSession.findOne({
          course: course._id,
          isOpen: true,
        }).sort({ createdAt: -1 });

        // Cari riwayat kehadiran mahasiswa di semua sesi matkul ini
        const allSessions = await AttendanceSession.find({ course: course._id }).sort({ pertemuan: -1 });
        const sessionIds = allSessions.map((s) => s._id);

        const studentRecords = await AttendanceRecord.find({
          session: { $in: sessionIds },
          student: req.user._id,
        });

        const recordMap = new Map();
        studentRecords.forEach((r) => recordMap.set(r.session.toString(), r));

        const riwayat = allSessions.map((s) => {
          const rec = recordMap.get(s._id.toString());
          const recJson = rec ? rec.toJSON() : null;
          return {
            id: s._id.toString(),
            pertemuan: s.pertemuan,
            topik: s.topik,
            tanggal: s.tanggal,
            waktu: recJson ? recJson.waktuText : '-',
            status: rec
              ? rec.status === 'menunggu'
                ? 'Menunggu'
                : recJson.statusText
              : s.isOpen
              ? 'Belum presensi'
              : 'Alpa',
            statusCode: rec ? rec.status : s.isOpen ? 'belum' : 'alpa',
            pengajuan:
              rec && rec.pengajuan && rec.pengajuan.jenis
                ? {
                    jenis: rec.pengajuan.jenis,
                    alasan: rec.pengajuan.alasan,
                    namaFile: rec.pengajuan.buktiNama || 'Lampiran',
                  }
                : null,
          };
        });

        // Cek status sesi aktif mahasiswa
        let sesiAktifData = null;
        if (activeSession) {
          const activeRec = recordMap.get(activeSession._id.toString());
          const activeRecJson = activeRec ? activeRec.toJSON() : null;
          let statusLabel = 'Belum presensi';
          if (activeRec) {
            if (activeRec.status === 'menunggu') statusLabel = 'Menunggu persetujuan';
            else statusLabel = 'Sudah presensi';
          }
          sesiAktifData = {
            id: activeSession._id.toString(),
            pertemuan: activeSession.pertemuan,
            topik: activeSession.topik,
            tanggal: activeSession.tanggal,
            batasWaktu: activeSession.batasWaktu,
            status: statusLabel,
            statusCode: activeRec ? activeRec.status : 'belum',
            waktuPresensi: activeRecJson?.waktuText || '',
            jenisPengajuan: activeRec?.pengajuan?.jenis || '',
          };
        }

        const finalizedRecords = studentRecords.filter((r) => r.status !== 'menunggu');
        const totalHadir = finalizedRecords.filter((r) => r.status === 'hadir').length;
        const closedOrRecordedCount = allSessions.filter((s) => {
          const rec = recordMap.get(s._id.toString());
          return !s.isOpen || (rec && rec.status !== 'menunggu');
        }).length;
        const persentase = closedOrRecordedCount > 0 ? Math.min(100, Math.round((totalHadir / closedOrRecordedCount) * 100)) : 100;

        return {
          id: course.kodeMk.toLowerCase(),
          courseId: course._id.toString(),
          kodeMk: course.kodeMk,
          mataKuliah: course.nama,
          kelas: course.kelas,
          dosen: course.dosenName || 'Dosen Pengampu',
          semester: course.semester,
          persentase,
          totalHadir,
          sesiAktif: sesiAktifData,
          riwayat,
        };
      })
    );

    return res.status(200).json({
      success: true,
      message: 'Data absensi mahasiswa berhasil diambil',
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/attendance/check-in (Mahasiswa: input token 6 digit)
const checkIn = async (req, res, next) => {
  try {
    const { sessionId, token } = req.body;

    if (!sessionId || !token) {
      return res.status(400).json({
        success: false,
        message: 'ID sesi dan token absensi wajib diisi',
      });
    }

    const session = await AttendanceSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Sesi absensi tidak ditemukan',
      });
    }

    if (!session.isOpen) {
      return res.status(400).json({
        success: false,
        message: 'Sesi absensi telah ditutup',
      });
    }

    if (session.tokenSesi !== token.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Kode token absensi salah',
      });
    }

    // Revision 1: Compound unique index upsert
    let record = await AttendanceRecord.findOne({
      session: session._id,
      student: req.user._id,
    });

    if (record) {
      if (record.status === 'hadir') {
        return res.status(400).json({
          success: false,
          message: 'Anda sudah melakukan presensi pada sesi ini',
        });
      }
      record.status = 'hadir';
      record.waktu = new Date();
      await record.save();
    } else {
      record = await AttendanceRecord.create({
        session: session._id,
        student: req.user._id,
        studentName: req.user.namaLengkap,
        nim: req.user.nimOrNip,
        waktu: new Date(),
        status: 'hadir',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Presensi kehadiran berhasil dicatat',
      data: record.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/attendance/submit-excuse (Mahasiswa: pengajuan izin / sakit)
const submitExcuse = async (req, res, next) => {
  try {
    const { sessionId, jenis, alasan } = req.body;

    if (!sessionId || !jenis || !alasan) {
      return res.status(400).json({
        success: false,
        message: 'Sesi, jenis pengajuan, dan alasan wajib diisi',
      });
    }

    const session = await AttendanceSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Sesi absensi tidak ditemukan',
      });
    }

    let buktiNama = '';
    let buktiUrl = '';
    if (req.file) {
      buktiNama = req.file.originalname;
      buktiUrl = `/uploads/attendance/${req.file.filename}`;
    }

    let record = await AttendanceRecord.findOne({
      session: session._id,
      student: req.user._id,
    });

    if (record) {
      record.status = 'menunggu';
      record.waktu = new Date();
      record.pengajuan = {
        jenis: jenis.trim(),
        alasan: alasan.trim(),
        buktiNama,
        buktiUrl,
        disetujui: false,
        ditolak: false,
      };
      await record.save();
    } else {
      record = await AttendanceRecord.create({
        session: session._id,
        student: req.user._id,
        studentName: req.user.namaLengkap,
        nim: req.user.nimOrNip,
        waktu: new Date(),
        status: 'menunggu',
        pengajuan: {
          jenis: jenis.trim(),
          alasan: alasan.trim(),
          buktiNama,
          buktiUrl,
          disetujui: false,
          ditolak: false,
        },
      });
    }

    // Revision 4: Trigger notifikasi pengajuan izin/sakit ke Dosen
    await createNotification({
      recipientId: session.createdBy,
      kategori: 'pengajuan',
      judul: `${req.user.namaLengkap} mengajukan ${jenis} — Pertemuan ${session.pertemuan}`,
      deskripsi: `Alasan: "${alasan.trim()}". Memerlukan konfirmasi dosen.`,
      targetPath: '/absensi',
    });

    return res.status(200).json({
      success: true,
      message: `Pengajuan ${jenis} berhasil dikirim dan menunggu verifikasi dosen`,
      data: record.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSessions,
  createSession,
  closeSession,
  getSessionRecords,
  verifyExcuse,
  updateRecordStatus,
  getStudentCoursesAttendance,
  checkIn,
  submitExcuse,
};

