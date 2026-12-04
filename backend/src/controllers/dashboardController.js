const Course = require('../models/Course');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const AttendanceSession = require('../models/AttendanceSession');
const AttendanceRecord = require('../models/AttendanceRecord');
const Notification = require('../models/Notification');
const Material = require('../models/Material');

// GET /api/dashboard/dosen
const getDosenDashboard = async (req, res, next) => {
  try {
    const dosenId = req.user._id;

    // 1. Ambil semua kelas yang diampu dosen
    const courses = await Course.find({ dosen: dosenId });
    const courseIds = courses.map((c) => c._id);

    // 2. Metrik Tugas
    const assignments = await Assignment.find({ course: { $in: courseIds } });
    const assignmentIds = assignments.map((a) => a._id);
    const totalTugas = assignments.length;
    const assignmentsJson = assignments.map((a) => a.toJSON());
    const tugasAktif = assignmentsJson.filter((a) => a.status === 'aktif').length;
    const tugasPenilaian = assignmentsJson.filter((a) => a.status === 'penilaian').length;
    const tugasDraf = assignmentsJson.filter((a) => a.status === 'draf').length;

    // 3. Metrik Pengumpulan (Submissions)
    const submissions = await Submission.find({ assignment: { $in: assignmentIds } });
    const totalSubmissions = submissions.length;
    const pendingGradings = submissions.filter((s) => s.nilai === undefined || s.nilai === null).length;

    // 4. Metrik Kuis
    const quizzes = await Quiz.find({ course: { $in: courseIds } });
    const quizzesJson = quizzes.map((q) => q.toJSON());
    const totalKuis = quizzes.length;
    const kuisAktif = quizzesJson.filter((q) => q.status === 'Aktif').length;
    const kuisTerjadwal = quizzesJson.filter((q) => q.status === 'Terjadwal').length;
    const kuisSelesai = quizzesJson.filter((q) => q.status === 'Selesai').length;

    // 5. Metrik Kehadiran Rata-rata
    const sessions = await AttendanceSession.find({ course: { $in: courseIds } });
    const sessionIds = sessions.map((s) => s._id);
    const records = await AttendanceRecord.find({ session: { $in: sessionIds } });
    const totalHadir = records.filter((r) => r.status === 'hadir').length;
    const totalRecords = records.length;
    const rataRataKehadiran = totalRecords > 0 ? Math.round((totalHadir / totalRecords) * 100) : 100;

    // 6. Ringkasan Tugas Terbaru
    const tugasList = await Promise.all(
      assignments.slice(0, 5).map(async (t) => {
        const tJson = t.toJSON();
        const subs = await Submission.find({ assignment: t._id });
        const enrolledCount = courses.find((c) => c._id.toString() === t.course.toString())?.enrolledStudents?.length || 0;
        const belumDinilai = subs.filter((s) => s.nilai === undefined || s.nilai === null).length;

        let badgeText = `${subs.length}/${enrolledCount} masuk`;
        let badgeType = 'primary';
        if (tJson.status === 'penilaian' || belumDinilai > 0) {
          badgeText = `${belumDinilai} belum dinilai`;
          badgeType = 'warning';
        }

        const courseItem = courses.find((c) => c._id.toString() === t.course.toString());
        return {
          id: tJson.id,
          judul: t.judul,
          mk: `${courseItem?.nama || 'Mata Kuliah'} · ${courseItem?.kelas || '-'}`,
          deadline: tJson.deadlineText,
          badgeText,
          badgeType,
          path: '/tugas',
        };
      })
    );

    // 7. Ringkasan Kelas (Mata Kuliah Diampu)
    const mataKuliah = courses.map((c) => {
      const cJson = c.toJSON();
      return {
        id: cJson.kodeMk || cJson.id,
        courseId: cJson.id,
        nama: cJson.nama,
        kelas: cJson.kelas,
        semester: cJson.semester,
        pertemuan: cJson.pertemuanAktif || 1,
        pertemuanTotal: cJson.pertemuanTotal || 16,
        tanggalMulai: cJson.tanggalMulai,
        mahasiswa: cJson.enrolledStudents?.length || 0,
        path: '/absensi',
      };
    });

    // 8. Sesi Absensi Aktif (bila ada)
    const openSession = sessions.find((s) => s.isOpen);
    let activeSession = null;
    if (openSession) {
      const openCourse = courses.find((c) => c._id.toString() === openSession.course.toString());
      const openSessionRecords = records.filter((r) => r.session.toString() === openSession._id.toString());
      const openHadirCount = openSessionRecords.filter((r) => r.status === 'hadir').length;
      activeSession = {
        id: openSession._id.toString(),
        mataKuliah: openCourse?.nama || 'Perkuliahan',
        pertemuan: openSession.pertemuan,
        topik: openSession.topik,
        batasWaktu: openSession.batasWaktu,
        hadirCount: openHadirCount,
        totalMahasiswa: openCourse?.enrolledStudents?.length || 0,
      };
    }

    // 9. Aktivitas Terbaru (dari Notifikasi)
    const notifications = await Notification.find({ recipient: dosenId }).sort({ createdAt: -1 }).limit(5);
    const aktivitasList = notifications.map((n) => ({
      icon: 'Inbox',
      text: n.judul,
      time: n.toJSON().waktu,
      path: n.targetPath || '/tugas',
    }));

    return res.status(200).json({
      success: true,
      message: 'Dashboard dosen berhasil diambil',
      data: {
        stats: [
          {
            title: 'Tugas semester ini',
            value: totalTugas.toString(),
            subtext: `${tugasAktif} aktif · ${tugasPenilaian} penilaian · ${tugasDraf} draf`,
            path: '/tugas',
          },
          {
            title: 'Kuis terjadwal',
            value: totalKuis.toString(),
            subtext: `${kuisAktif} aktif · ${kuisTerjadwal} mendatang · ${kuisSelesai} selesai`,
            path: '/kuis',
          },
          {
            title: 'Pengumpulan masuk',
            value: totalSubmissions.toString(),
            subtext: `${pendingGradings} berkas menunggu penilaian`,
            path: '/tugas',
          },
          {
            title: 'Rata-rata kehadiran',
            value: `${rataRataKehadiran}%`,
            subtext: `${courses[0]?.nama || 'Semua kelas'} · ${sessions.length} pertemuan selesai`,
            path: '/absensi',
          },
        ],
        activeSession,
        tugasList,
        mataKuliah,
        aktivitasList,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/mahasiswa
const getMahasiswaDashboard = async (req, res, next) => {
  try {
    const studentId = req.user._id;

    // 1. Kelas yang diikuti
    const courses = await Course.find({ enrolledStudents: studentId }).populate('dosen');
    const courseIds = courses.map((c) => c._id);

    // 2. Kuis Aktif
    const quizzes = await Quiz.find({ course: { $in: courseIds }, status: { $ne: 'Draf' } });
    const now = Date.now();
    const activeQuizzes = [];
    for (const q of quizzes) {
      const buka = new Date(q.waktuBuka).getTime();
      const tutup = new Date(q.waktuTutup).getTime();
      const attempt = await QuizAttempt.findOne({ quiz: q._id, student: studentId });
      if (now >= buka && now <= tutup && (!attempt || !attempt.submittedAt)) {
        const course = courses.find((c) => c._id.toString() === q.course.toString());
        activeQuizzes.push({
          id: q._id.toString(),
          mataKuliah: course?.nama || q.mataKuliah || 'Mata Kuliah',
          kelas: course?.kelas || q.kelas || 'TI-3A',
          judul: q.judul,
          jumlahSoal: (q.questions || []).length,
          durasiMenit: q.durasi || 30,
          waktuTutupText: new Date(q.waktuTutup).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':'),
          tanggalText: `${new Date(q.waktuBuka).toLocaleDateString('id-ID')} · ${new Date(q.waktuBuka).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}–${new Date(q.waktuTutup).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB`,
        });
      }
    }

    // 3. Tugas Mendatang & Pencapaian Terbaru
    const assignments = await Assignment.find({ course: { $in: courseIds }, status: { $ne: 'draf' } }).sort({ deadlineTimestamp: 1 });
    const assignmentIds = assignments.map((a) => a._id);
    const allStudentSubs = await Submission.find({ assignment: { $in: assignmentIds }, student: studentId }).sort({ gradedAt: -1 });
    const subMap = new Map(allStudentSubs.map((s) => [s.assignment.toString(), s]));

    const unsubmittedAssignments = assignments.filter((a) => !subMap.has(a._id.toString()) && a.toJSON().status !== 'penilaian');
    const upcomingAssignments = assignments.slice(0, 5).map((a) => {
      const aJson = a.toJSON();
      const sub = subMap.get(a._id.toString());
      const course = courses.find((c) => c._id.toString() === a.course.toString());
      return {
        id: aJson.id,
        judul: a.judul,
        mataKuliah: course?.nama || a.mataKuliah || 'Mata Kuliah',
        deadline: aJson.deadlineText,
        sisaWaktu: aJson.sisaWaktu,
        sudahKumpul: !!sub,
        nilai: sub?.nilai ?? null,
      };
    });

    const latestGraded = allStudentSubs.find((s) => s.nilai !== null && s.nilai !== undefined);
    let latestAchievement = null;
    if (latestGraded) {
      const gradedAssign = assignments.find((a) => a._id.toString() === latestGraded.assignment.toString());
      latestAchievement = {
        nilai: latestGraded.nilai,
        judul: gradedAssign?.judul || 'Tugas Perkuliahan',
        terbitText: latestGraded.gradedAt
          ? `Nilai terbit ${new Date(latestGraded.gradedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })}`
          : 'Sudah dinilai',
        feedback: latestGraded.feedback || 'Kerja bagus! Pertahankan prestasimu.',
      };
    }

    // 4. Materi Terbaru
    const materials = await Material.find({ course: { $in: courseIds } }).populate('course').sort({ createdAt: -1 });
    const recentMaterials = materials.slice(0, 4).map((m) => {
      const mJson = m.toJSON();
      return {
        id: mJson.id,
        judul: mJson.judul,
        sumber: mJson.sumber === 'drive' ? 'Google Drive' : mJson.sumber.toUpperCase(),
        mataKuliah: mJson.mataKuliah || m.course?.nama || 'Mata Kuliah',
        pertemuan: `Pertemuan ${mJson.pertemuan}`,
        tanggal: new Date(m.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
        url: mJson.url,
        downloadUrl: mJson.downloadUrl || mJson.url,
      };
    });

    // 5. Statistik Kehadiran & Sesi Terbuka yang Belum Presensi
    const sessions = await AttendanceSession.find({ course: { $in: courseIds } }).sort({ createdAt: -1 });
    const sessionIds = sessions.map((s) => s._id);
    const records = await AttendanceRecord.find({ session: { $in: sessionIds }, student: studentId });
    const recordMap = new Map(records.map((r) => [r.session.toString(), r]));

    const hadirCount = records.filter((r) => r.status === 'hadir').length;
    const totalSelesai = sessions.length;
    const persentaseKehadiran = totalSelesai > 0 ? Math.round((hadirCount / totalSelesai) * 100) : 100;

    const openUnattendedSession = sessions.find((s) => s.isOpen && !recordMap.has(s._id.toString()));
    let activeAttendanceSession = null;
    if (openUnattendedSession) {
      const openCourse = courses.find((c) => c._id.toString() === openUnattendedSession.course.toString());
      activeAttendanceSession = {
        id: openUnattendedSession._id.toString(),
        kodeMk: openCourse?.kodeMk?.toLowerCase() || '',
        mataKuliah: openCourse?.nama || 'Perkuliahan',
        pertemuan: openUnattendedSession.pertemuan,
        batasWaktu: openUnattendedSession.batasWaktu,
      };
    }

    // 6. Total SKS
    const sksDiambil = courses.reduce((acc, c) => acc + (c.sks || 3), 0);

    return res.status(200).json({
      success: true,
      message: 'Dashboard mahasiswa berhasil diambil',
      data: {
        stats: {
          tugasAktif: unsubmittedAssignments.length,
          nearestDeadline: unsubmittedAssignments[0]
            ? `Deadline terdekat ${unsubmittedAssignments[0].tanggalDeadline}`
            : 'Semua tugas sudah dikumpulkan',
          kuisAktif: activeQuizzes.length,
          materiTersedia: materials.length,
          jumlahMataKuliah: courses.length,
          persentaseKehadiran,
          hadirCount,
          totalSelesai,
          sksDiambil,
        },
        activeQuizzes,
        upcomingAssignments,
        recentMaterials,
        activeAttendanceSession,
        latestAchievement,
        courses: courses.map((c) => {
          const cJson = c.toJSON();
          return {
            id: cJson.kodeMk ? cJson.kodeMk.toLowerCase() : cJson.id,
            courseId: cJson.id,
            nama: cJson.nama,
            kodeMk: cJson.kodeMk,
            kelas: cJson.kelas,
            semester: cJson.semester,
            pertemuanAktif: cJson.pertemuanAktif,
            pertemuanTotal: cJson.pertemuanTotal,
            tanggalMulai: cJson.tanggalMulai,
            dosen: cJson.dosenName || c.dosen?.namaLengkap || 'Dosen Pengampu',
          };
        }),
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDosenDashboard,
  getMahasiswaDashboard,
};
