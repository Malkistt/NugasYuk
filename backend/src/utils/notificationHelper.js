const Notification = require('../models/Notification');

/**
 * Membuat satu notifikasi untuk pengguna tertentu
 */
const createNotification = async ({ recipientId, kategori, judul, deskripsi, targetPath = '' }) => {
  try {
    return await Notification.create({
      recipient: recipientId,
      kategori,
      judul,
      deskripsi,
      targetPath,
    });
  } catch (err) {
    console.error('[NOTIF HELPER ERROR]:', err.message);
    return null;
  }
};

/**
 * Membuat notifikasi massal (misal untuk seluruh mahasiswa kelas) menggunakan insertMany
 */
const createMassNotification = async ({ recipientIds, kategori, judul, deskripsi, targetPath = '' }) => {
  try {
    if (!Array.isArray(recipientIds) || recipientIds.length === 0) return [];

    const notifications = recipientIds.map((id) => ({
      recipient: id,
      kategori,
      judul,
      deskripsi,
      targetPath,
    }));

    return await Notification.insertMany(notifications);
  } catch (err) {
    console.error('[MASS NOTIF ERROR]:', err.message);
    return [];
  }
};

module.exports = {
  createNotification,
  createMassNotification,
};

