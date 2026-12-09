const path = require('path');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Course = require('../models/Course');
const { createNotification, createMassNotification } = require('../utils/notificationHelper');

const stripHtmlToText = (html = '') =>
    String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const parseBoolean = (val) => val === true || val === 'true' || val === 1 || val === '1';

const parseJsonArray = (val) => {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') {
        try {
            const parsed = JSON.parse(val);
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }
    return [];
};

const buildUploadedFilesList = (req) => {
    const collected = [];
    if (req.files && Array.isArray(req.files.files)) {
        collected.push(...req.files.files);
    }
    if (req.files && Array.isArray(req.files.file)) {
        collected.push(...req.files.file);
    }
    if (req.file) {
        collected.push(req.file);
    }
    return collected.map((f) => ({
        nama: f.originalname,
        info: `${path.extname(f.originalname).slice(1).toUpperCase() || 'FILE'} · ${(f.size / (1024 * 1024)).toFixed(1)} MB`,
        url: `/uploads/assignments/${f.filename}`,
        tipe: 'FILE',
    }));
};

const buildLinksList = (body) => {
    const rawLinks = parseJsonArray(body.links);
    const results = rawLinks
        .filter((item) => item && (item.url || typeof item === 'string'))
        .map((item) => {
            const url = String(item.url || item).trim();
            const nama = String(item.nama || item.name || url).trim();
            return {
                nama,
                info: 'Link Google Drive',
                url,
                tipe: 'GDRIVE',
            };
        });

    if (results.length === 0 && (body.lampiranUrl || body.url)) {
        const linkUrl = String(body.lampiranUrl || body.url).trim();
        if (linkUrl) {
            results.push({
                nama: String(body.lampiranNama || linkUrl).trim(),
                info: 'Link Google Drive',
                url: linkUrl,
                tipe: 'GDRIVE',
            });
        }
    }
    return results;
};

// GET /api/assignments
const getAssignments = async(req, res, next) => {
    try {
        const { courseId, status, search } = req.query;

        let query = {};
        if (req.user.role === 'dosen') {
            const myCourses = await Course.find({ dosen: req.user._id }).select('_id');
            query.course = { $in: myCourses.map((c) => c._id) };
        }

        if (courseId && courseId !== 'semua') {
            query.course = courseId;
        }

        if (status && status !== 'semua') {
            query.status = status;
        }

        if (search) {
            query.$or = [
                { judul: { $regex: search, $options: 'i' } },
                { mataKuliah: { $regex: search, $options: 'i' } },
                { deskripsi: { $regex: search, $options: 'i' } },
            ];
        }

        const assignments = await Assignment.find(query).populate('course').sort({ deadlineTimestamp: 1 });

        const assignmentsWithStats = await Promise.all(
            assignments.map(async(assign) => {
                const item = assign.toJSON();
                const totalMahasiswa =
                    assign.course && Array.isArray(assign.course.enrolledStudents) ?
                    assign.course.enrolledStudents.length :
                    0;

                const submissions = await Submission.find({ assignment: assign._id });
                const dikumpulkan = submissions.length;
                const dinilai = submissions.filter((s) => s.nilai !== null).length;
                const belumDinilai = dikumpulkan - dinilai;
                const belumMengumpulkan = Math.max(0, totalMahasiswa - dikumpulkan);

                item.totalMahasiswa = totalMahasiswa;
                item.dikumpulkan = dikumpulkan;
                item.dinilai = dinilai;
                item.belumDinilai = belumDinilai;
                item.pengumpulanMain = `${dikumpulkan}/${totalMahasiswa} mahasiswa`;
                item.pengumpulanSub = `${belumMengumpulkan} belum mengumpulkan`;

                if (item.statusCode === 'aktif') {
                    item.badgeClass = 'bg-[#EAF8F1] text-[#10B981]';
                } else if (item.statusCode === 'penilaian') {
                    item.badgeClass = 'bg-amber-50 text-amber-700';
                } else {
                    item.badgeClass = 'bg-gray-100 text-gray-600';
                }

                return item;
            })
        );

        return res.status(200).json({
            success: true,
            message: 'Daftar tugas berhasil diambil',
            data: assignmentsWithStats,
        });
    } catch (err) {
        next(err);
    }
};

// GET /api/assignments/student
const getStudentAssignments = async(req, res, next) => {
    try {
        const { status, search } = req.query;

        const enrolledCourses = await Course.find({ enrolledStudents: req.user._id }).select('_id');
        let query = {
            course: { $in: enrolledCourses.map((c) => c._id) },
            status: { $ne: 'draf' },
        };

        if (search) {
            query.$or = [
                { judul: { $regex: search, $options: 'i' } },
                { mataKuliah: { $regex: search, $options: 'i' } },
            ];
        }

        const assignments = await Assignment.find(query).populate('course').sort({ deadlineTimestamp: 1 });

        const studentAssignments = await Promise.all(
            assignments.map(async(assign) => {
                const item = assign.toJSON();
                item.kodeMk = (assign.course && assign.course.kodeMk) || item.kodeMk || 'MK';
                item.mataKuliah = (assign.course && assign.course.nama) || item.mataKuliah || 'Mata Kuliah';
                item.kelas = (assign.course && assign.course.kelas) || item.kelas || 'TI-3A';
                item.dosen = (assign.course && assign.course.dosenName) || 'Dosen Pengampu';

                const submission = await Submission.findOne({
                    assignment: assign._id,
                    student: req.user._id,
                });

                if (submission) {
                    const subJson = submission.toJSON();
                    const hasAttachment = Boolean(subJson.fileUrl || subJson.link || subJson.fileName);
                    item.submission = {
                        ...subJson,
                        fileInfo: hasAttachment ?
                            `${subJson.fileSize || 'Berkas'} · Dikumpulkan ${subJson.submittedAtText || ''}` :
                            `Pengumpulan Teks · Dikumpulkan ${subJson.submittedAtText || ''}`,
                        submittedAt: subJson.submittedAtText || subJson.submittedAt,
                        batasGanti: item.deadlineFull,
                    };
                    if (submission.nilai !== null) {
                        item.status = 'sudah_dinilai';
                        const gradedDateText = submission.gradedAt ?
                            new Date(submission.gradedAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                            }) :
                            '';
                        item.penilaian = {
                            nilai: submission.nilai,
                            feedback: submission.feedback,
                            gradedAt: submission.gradedAt,
                            terbitAt: gradedDateText ? `Terbit ${gradedDateText}` : 'Sudah dinilai',
                        };
                    } else {
                        item.status = 'dikumpulkan';
                    }
                } else {
                    item.submission = null;
                    item.status = 'belum_dikumpulkan';
                }

                return item;
            })
        );

        let filtered = studentAssignments;
        if (status && status !== 'semua') {
            if (status === 'belum') filtered = studentAssignments.filter((a) => a.status === 'belum_dikumpulkan');
            else if (status === 'selesai' || status === 'dikumpulkan') filtered = studentAssignments.filter((a) => a.status === 'dikumpulkan');
            else if (status === 'dinilai') filtered = studentAssignments.filter((a) => a.status === 'sudah_dinilai');
        }

        return res.status(200).json({
            success: true,
            message: 'Daftar tugas mahasiswa berhasil diambil',
            data: filtered,
        });
    } catch (err) {
        next(err);
    }
};

// GET /api/assignments/:id
const getAssignmentById = async(req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.id).populate('course');
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Tugas tidak ditemukan',
            });
        }

        const item = assignment.toJSON();
        item.totalMahasiswa =
            assignment.course && Array.isArray(assignment.course.enrolledStudents) ?
            assignment.course.enrolledStudents.length :
            0;
        if (req.user.role === 'dosen') {
            item.dikumpulkan = await Submission.countDocuments({ assignment: assignment._id });
        }
        if (req.user.role === 'mahasiswa') {
            const submission = await Submission.findOne({
                assignment: assignment._id,
                student: req.user._id,
            });
            item.submission = submission ? submission.toJSON() : null;
            if (submission && submission.nilai !== null) {
                item.status = 'sudah_dinilai';
                item.penilaian = {
                    nilai: submission.nilai,
                    feedback: submission.feedback,
                };
            } else if (submission) {
                item.status = 'dikumpulkan';
            } else {
                item.status = 'belum_dikumpulkan';
            }
        }

        return res.status(200).json({
            success: true,
            data: item,
        });
    } catch (err) {
        next(err);
    }
};

// POST /api/assignments
const createAssignment = async(req, res, next) => {
    try {
        const {
            courseId,
            judul,
            deskripsi,
            instruksi,
            catatanFormat,
            wajibTeks,
            tanggalDeadline,
            jamDeadline,
            nilaiMaksimal,
            formatAllowed,
            maxSize,
            status,
        } = req.body;

        if (!courseId || !judul || !tanggalDeadline || !jamDeadline) {
            return res.status(400).json({
                success: false,
                message: 'Mata kuliah, judul tugas, tanggal, dan jam deadline wajib diisi',
            });
        }

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({
                success: false,
                message: 'Kelas tidak ditemukan',
            });
        }

        const deadlineStr = `${tanggalDeadline}T${jamDeadline.replace('.', ':')}:00`;
        const deadlineTimestamp = new Date(deadlineStr);

        const uploadedItems = buildUploadedFilesList(req);
        const linkItems = buildLinksList(req.body);
        const lampiranList = [...uploadedItems, ...linkItems];
        const primaryLampiran = lampiranList[0] ?
            { nama: lampiranList[0].nama, info: lampiranList[0].info, url: lampiranList[0].url } :
            { nama: '', info: '', url: '' };

        const assignment = await Assignment.create({
            course: course._id,
            mataKuliah: course.nama,
            kelas: course.kelas,
            judul: judul.trim(),
            deskripsi: deskripsi || '',
            instruksi: Array.isArray(instruksi) ? instruksi : (instruksi ? [instruksi] : []),
            catatanFormat: catatanFormat || '',
            wajibTeks: parseBoolean(wajibTeks),
            tanggalDeadline,
            jamDeadline,
            deadlineTimestamp: isNaN(deadlineTimestamp.getTime()) ? new Date(Date.now() + 7 * 86400000) : deadlineTimestamp,
            nilaiMaksimal: Number(nilaiMaksimal) || 100,
            formatAllowed: formatAllowed || 'PDF, ZIP',
            maxSize: maxSize || 'Maksimal 20 MB',
            status: status || 'aktif',
            lampiran: primaryLampiran,
            lampiranList,
            createdBy: req.user._id,
        });

        if (assignment.status === 'aktif' && Array.isArray(course.enrolledStudents) && course.enrolledStudents.length > 0) {
            await createMassNotification({
                recipientIds: course.enrolledStudents,
                kategori: 'tugas',
                judul: `Tugas baru: ${assignment.judul}`,
                deskripsi: `${course.nama} · Deadline ${assignment.tanggalDeadline}, ${assignment.jamDeadline} WIB`,
                targetPath: '/mahasiswa/tugas',
            });
        }

        return res.status(201).json({
            success: true,
            message: 'Tugas perkuliahan berhasil dibuat',
            data: assignment.toJSON(),
        });
    } catch (err) {
        next(err);
    }
};

// PUT /api/assignments/:id
const updateAssignment = async(req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.id).populate('course');
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Tugas tidak ditemukan',
            });
        }

        const prevStatus = assignment.status;

        const {
            judul,
            deskripsi,
            instruksi,
            catatanFormat,
            wajibTeks,
            tanggalDeadline,
            jamDeadline,
            nilaiMaksimal,
            formatAllowed,
            maxSize,
            status,
        } = req.body;

        if (judul) assignment.judul = judul.trim();
        if (deskripsi !== undefined) assignment.deskripsi = deskripsi;
        if (instruksi) assignment.instruksi = Array.isArray(instruksi) ? instruksi : [instruksi];
        if (catatanFormat !== undefined) assignment.catatanFormat = catatanFormat;
        if (wajibTeks !== undefined) assignment.wajibTeks = parseBoolean(wajibTeks);
        if (tanggalDeadline) assignment.tanggalDeadline = tanggalDeadline;
        if (jamDeadline) assignment.jamDeadline = jamDeadline;
        if (nilaiMaksimal) assignment.nilaiMaksimal = Number(nilaiMaksimal);
        if (formatAllowed) assignment.formatAllowed = formatAllowed;
        if (maxSize) assignment.maxSize = maxSize;
        if (status) assignment.status = status;

        if (tanggalDeadline || jamDeadline) {
            const dStr = `${assignment.tanggalDeadline}T${assignment.jamDeadline.replace('.', ':')}:00`;
            const dDate = new Date(dStr);
            if (!isNaN(dDate.getTime())) assignment.deadlineTimestamp = dDate;
        }

        const uploadedItems = buildUploadedFilesList(req);
        const linkItems = buildLinksList(req.body);

        if (req.body.existingLampiran !== undefined) {
            const keptExisting = parseJsonArray(req.body.existingLampiran)
                .filter((item) => item && item.nama)
                .map((item) => ({
                    nama: String(item.nama),
                    info: String(item.info || ''),
                    url: String(item.url || ''),
                    tipe: item.tipe === 'GDRIVE' || (item.info && item.info.includes('Google Drive')) ?
                        'GDRIVE' :
                        'FILE',
                }));

            const combinedList = [...keptExisting, ...uploadedItems, ...linkItems];
            assignment.lampiranList = combinedList;
            assignment.lampiran = combinedList[0] ?
                { nama: combinedList[0].nama, info: combinedList[0].info, url: combinedList[0].url } :
                { nama: '', info: '', url: '' };
        } else if (uploadedItems.length > 0 || linkItems.length > 0) {
            const currentList = Array.isArray(assignment.lampiranList) ? assignment.lampiranList : [];
            const combinedList = [...currentList, ...uploadedItems, ...linkItems];
            assignment.lampiranList = combinedList;
            assignment.lampiran = {
                nama: combinedList[0].nama,
                info: combinedList[0].info,
                url: combinedList[0].url,
            };
        }

        await assignment.save();

        if (
            prevStatus === 'draf' &&
            assignment.status === 'aktif' &&
            assignment.course &&
            Array.isArray(assignment.course.enrolledStudents) &&
            assignment.course.enrolledStudents.length > 0
        ) {
            await createMassNotification({
                recipientIds: assignment.course.enrolledStudents,
                kategori: 'tugas',
                judul: `Tugas baru: ${assignment.judul}`,
                deskripsi: `${assignment.course.nama} · Deadline ${assignment.tanggalDeadline}, ${assignment.jamDeadline} WIB`,
                targetPath: '/mahasiswa/tugas',
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Tugas berhasil diperbarui',
            data: assignment.toJSON(),
        });
    } catch (err) {
        next(err);
    }
};

// DELETE /api/assignments/:id
const deleteAssignment = async(req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.id).populate('course');
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Tugas tidak ditemukan',
            });
        }

        await Submission.deleteMany({ assignment: assignment._id });
        await Assignment.findByIdAndDelete(assignment._id);

        return res.status(200).json({
            success: true,
            message: 'Tugas dan pengumpulan berhasil dihapus',
        });
    } catch (err) {
        next(err);
    }
};

// GET /api/assignments/:id/submissions
const getSubmissions = async(req, res, next) => {
    try {
        const { search, filter } = req.query;
        const assignment = await Assignment.findById(req.params.id).populate('course');
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Tugas tidak ditemukan',
            });
        }

        let query = { assignment: assignment._id };

        if (filter === 'dinilai') {
            query.nilai = { $ne: null };
        } else if (filter === 'belum_dinilai') {
            query.nilai = null;
        } else if (filter === 'terlambat') {
            query.status = 'terlambat';
        }

        if (search) {
            query.$or = [
                { studentName: { $regex: search, $options: 'i' } },
                { nim: { $regex: search, $options: 'i' } },
            ];
        }

        const submissions = await Submission.find(query).sort({ submittedAt: 1 });

        return res.status(200).json({
            success: true,
            message: 'Daftar pengumpulan berhasil diambil',
            data: submissions.map((s) => s.toJSON()),
        });
    } catch (err) {
        next(err);
    }
};

// POST /api/assignments/:id/submit
const submitAssignment = async(req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.id).populate('course');
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Tugas tidak ditemukan',
            });
        }

        const now = new Date();
        const submissionStatus =
            now.getTime() <= new Date(assignment.deadlineTimestamp).getTime() ? 'tepat' : 'terlambat';

        const rawCatatan = String(req.body.catatan !== undefined ? req.body.catatan : (req.body.teksJawaban || '')).trim();
        const plainCatatan = stripHtmlToText(rawCatatan);
        const incomingLink = String(req.body.link || '').trim();
        const removeAttachment = parseBoolean(req.body.removeAttachment);

        if (plainCatatan.length > 15000) {
            return res.status(400).json({
                success: false,
                message: 'Teks pengumpulan melebihi batas maksimal 15.000 karakter',
            });
        }

        if (assignment.wajibTeks && !plainCatatan) {
            return res.status(400).json({
                success: false,
                message: 'Teks / deskripsi pengumpulan wajib diisi sesuai ketentuan dosen',
            });
        }

        let submission = await Submission.findOne({
            assignment: assignment._id,
            student: req.user._id,
        });

        let fileName = submission && !removeAttachment ? submission.fileName : '';
        let fileUrl = submission && !removeAttachment ? submission.fileUrl : '';
        let fileSize = submission && !removeAttachment ? submission.fileSize : '';
        let link = submission && !removeAttachment ? submission.link : '';

        if (req.file) {
            fileName = req.file.originalname;
            fileUrl = `/uploads/submissions/${req.file.filename}`;
            fileSize = `${(req.file.size / (1024 * 1024)).toFixed(1)} MB`;
            link = '';
        } else if (incomingLink) {
            fileName = 'Tautan Pengumpulan';
            fileUrl = incomingLink;
            fileSize = 'Tautan Daring';
            link = incomingLink;
        }

        const hasAttachment = Boolean(fileUrl || link || fileName);
        const hasText = Boolean(plainCatatan);

        if (!hasAttachment && !hasText) {
            return res.status(400).json({
                success: false,
                message: 'Sertakan minimal berkas, tautan, atau teks pengumpulan untuk mengirim tugas',
            });
        }

        if (submission) {
            submission.fileName = fileName;
            submission.fileUrl = fileUrl;
            submission.fileSize = fileSize;
            submission.link = link;
            submission.catatan = plainCatatan ? rawCatatan : '';
            submission.status = submissionStatus;
            submission.submittedAt = now;
            await submission.save();
        } else {
            submission = await Submission.create({
                assignment: assignment._id,
                student: req.user._id,
                studentName: req.user.namaLengkap,
                nim: req.user.nimOrNip,
                kelas: req.user.kelas || 'TI-3A',
                fileName,
                fileUrl,
                fileSize,
                link,
                catatan: plainCatatan ? rawCatatan : '',
                status: submissionStatus,
                submittedAt: now,
            });
        }

        await createNotification({
            recipientId: assignment.createdBy,
            kategori: 'pengumpulan',
            judul: `${req.user.namaLengkap} mengumpulkan tugas`,
            deskripsi: `${assignment.judul} · ${req.user.nimOrNip} (${req.user.kelas || 'TI-3A'})`,
            targetPath: `/tugas/nilai/${assignment._id}`,
        });

        return res.status(200).json({
            success: true,
            message: 'Tugas berhasil dikumpulkan',
            data: submission.toJSON(),
        });
    } catch (err) {
        next(err);
    }
};

// POST /api/submissions/:id/grade
const gradeSubmission = async(req, res, next) => {
    try {
        const { nilai, feedback } = req.body;

        if (nilai === undefined || nilai === null) {
            return res.status(400).json({
                success: false,
                message: 'Nilai wajib diisi',
            });
        }

        const submission = await Submission.findById(req.params.id);
        if (!submission) {
            return res.status(404).json({
                success: false,
                message: 'Pengumpulan tidak ditemukan',
            });
        }

        submission.nilai = Number(nilai);
        submission.feedback = feedback || '';
        submission.gradedAt = new Date();
        submission.gradedBy = req.user._id;
        await submission.save();

        const assignment = await Assignment.findById(submission.assignment);

        await createNotification({
            recipientId: submission.student,
            kategori: 'nilai',
            judul: `Nilai tugas ${assignment ? assignment.judul : ''} sudah diterbitkan`,
            deskripsi: `Nilai Anda: ${submission.nilai}/100. Feedback: "${submission.feedback || 'Bagus'}"`,
            targetPath: '/mahasiswa/tugas',
        });

        return res.status(200).json({
            success: true,
            message: 'Nilai dan masukan berhasil disimpan',
            data: submission.toJSON(),
        });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getAssignments,
    getStudentAssignments,
    getAssignmentById,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    getSubmissions,
    submitAssignment,
    gradeSubmission,
};