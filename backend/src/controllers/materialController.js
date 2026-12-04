const path = require('path');
const Material = require('../models/Material');
const Course = require('../models/Course');
const { parseDriveUrl } = require('../utils/driveParser');
const { createMassNotification, createNotification } = require('../utils/notificationHelper');

// GET /api/materials (Untuk Dosen & Mahasiswa dengan filter, search, sort)
const getMaterials = async (req, res, next) => {
  try {
    const { courseId, search, sortBy, order } = req.query;

    let query = {};

    // Jika filter berdasarkan kelas tertentu
    if (courseId && courseId !== 'semua') {
      query.course = courseId;
    } else {
      // Dosen: materi dari kelas yang diampunya
      // Mahasiswa: materi dari kelas yang diikutinya
      if (req.user.role === 'dosen') {
        const myCourses = await Course.find({ dosen: req.user._id }).select('_id');
        query.course = { $in: myCourses.map((c) => c._id) };
      } else {
        const enrolled = await Course.find({ enrolledStudents: req.user._id }).select('_id');
        query.course = { $in: enrolled.map((c) => c._id) };
      }
    }

    if (search) {
      query.$or = [
        { judul: { $regex: search, $options: 'i' } },
        { topik: { $regex: search, $options: 'i' } },
        { deskripsi: { $regex: search, $options: 'i' } },
      ];
    }

    let sortOption = { createdAt: -1 };
    if (sortBy === 'pertemuan') {
      sortOption = { pertemuan: order === 'asc' ? 1 : -1 };
    } else if (sortBy === 'judul') {
      sortOption = { judul: order === 'asc' ? 1 : -1 };
    } else if (sortBy === 'terlama') {
      sortOption = { createdAt: 1 };
    }

    const materials = await Material.find(query).populate('course').sort(sortOption);

    return res.status(200).json({
      success: true,
      message: 'Daftar materi perkuliahan berhasil diambil',
      data: materials.map((m) => m.toJSON()),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/:id
const getMaterialById = async (req, res, next) => {
  try {
    const material = await Material.findById(req.params.id).populate('course');
    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Materi tidak ditemukan',
      });
    }

    return res.status(200).json({
      success: true,
      data: material.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/materials (Khusus Dosen)
const createMaterial = async (req, res, next) => {
  try {
    const { courseId, pertemuan, topik, judul, deskripsi, sumber, url } = req.body;

    if (!courseId || !pertemuan || !topik || !judul) {
      return res.status(400).json({
        success: false,
        message: 'Mata kuliah, pertemuan, topik, dan judul materi wajib diisi',
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Kelas/Mata kuliah tidak ditemukan',
      });
    }

    let materialType = sumber || 'drive';
    let fileUrl = '';
    let driveUrl = '';
    let previewUrl = '';
    let downloadUrl = '';
    let meta = '';

    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');
      materialType = ['pdf', 'doc', 'docx'].includes(ext) ? ext : 'file';
      fileUrl = `/uploads/materials/${req.file.filename}`;
      downloadUrl = fileUrl;
      previewUrl = fileUrl;
      const sizeMb = (req.file.size / (1024 * 1024)).toFixed(1);
      meta = `${ext.toUpperCase()} • ${sizeMb} MB`;
    } else if (url || req.body.driveUrl) {
      const rawUrl = url || req.body.driveUrl;
      const parsed = parseDriveUrl(rawUrl);
      materialType = 'drive';
      driveUrl = rawUrl;
      previewUrl = parsed.previewUrl;
      downloadUrl = parsed.downloadUrl;
      meta = parsed.isFolder ? 'Google Drive • Tautan folder' : 'Google Drive • Berkas';
    } else {
      return res.status(400).json({
        success: false,
        message: 'Lampiran file atau tautan Google Drive wajib disertakan',
      });
    }

    const material = await Material.create({
      course: course._id,
      pertemuan: Number(pertemuan) || 1,
      topik: topik.trim(),
      judul: judul.trim(),
      deskripsi: deskripsi || '',
      sumber: materialType,
      fileUrl,
      driveUrl,
      previewUrl,
      downloadUrl,
      meta,
      uploadedBy: req.user._id,
    });

    const populatedMaterial = await Material.findById(material._id).populate('course');

    // Trigger notifikasi massal ke seluruh mahasiswa kelas yang terdaftar
    if (course.enrolledStudents && course.enrolledStudents.length > 0) {
      await createMassNotification({
        recipientIds: course.enrolledStudents,
        kategori: 'materi',
        judul: `Materi baru: ${material.judul}`,
        deskripsi: `${req.user.namaLengkap} menambahkan materi pertemuan ${material.pertemuan} pada ${course.nama}`,
        targetPath: '/mahasiswa/materi',
      });
    }

    // Notifikasi status untuk dosen
    await createNotification({
      recipientId: req.user._id,
      kategori: 'materi',
      judul: `Materi ${material.judul} berhasil ditambahkan`,
      deskripsi: `${course.nama} · Pertemuan ${material.pertemuan} dapat diakses mahasiswa`,
      targetPath: '/materi',
    });

    return res.status(201).json({
      success: true,
      message: 'Materi perkuliahan berhasil ditambahkan',
      data: populatedMaterial.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/materials/:id (Khusus Dosen)
const updateMaterial = async (req, res, next) => {
  try {
    const material = await Material.findById(req.params.id);
    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Materi tidak ditemukan',
      });
    }

    const { pertemuan, topik, judul, deskripsi, url } = req.body;

    if (pertemuan !== undefined) material.pertemuan = Number(pertemuan) || material.pertemuan;
    if (topik !== undefined) material.topik = topik.trim();
    if (judul !== undefined) material.judul = judul.trim();
    if (deskripsi !== undefined) material.deskripsi = deskripsi;

    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');
      material.sumber = ['pdf', 'doc', 'docx'].includes(ext) ? ext : 'file';
      material.fileUrl = `/uploads/materials/${req.file.filename}`;
      material.downloadUrl = material.fileUrl;
      material.previewUrl = material.fileUrl;
      const sizeMb = (req.file.size / (1024 * 1024)).toFixed(1);
      material.meta = `${ext.toUpperCase()} • ${sizeMb} MB`;
    } else if (url) {
      const parsed = parseDriveUrl(url);
      material.sumber = 'drive';
      material.driveUrl = url;
      material.previewUrl = parsed.previewUrl;
      material.downloadUrl = parsed.downloadUrl;
      material.meta = parsed.isFolder ? 'Google Drive • Tautan folder' : 'Google Drive • Berkas';
    }

    await material.save();
    const updated = await Material.findById(material._id).populate('course');

    return res.status(200).json({
      success: true,
      message: 'Materi berhasil diperbarui',
      data: updated.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/materials/:id (Khusus Dosen)
const deleteMaterial = async (req, res, next) => {
  try {
    const material = await Material.findById(req.params.id);
    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Materi tidak ditemukan',
      });
    }

    await Material.findByIdAndDelete(req.params.id);

    return res.status(200).json({
      success: true,
      message: 'Materi berhasil dihapus',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getMaterials,
  getMaterialById,
  createMaterial,
  updateMaterial,
  deleteMaterial,
};

