const Notification = require('../models/Notification');
const Course = require('../models/Course');

// GET /api/notifications
const getNotifications = async (req, res, next) => {
  try {
    const { category, unreadOnly } = req.query;

    let query = { recipient: req.user._id };

    if (category && category !== 'semua') {
      if (category === 'belum_dibaca') {
        query.isRead = false;
      } else if (category === 'sudah_dibaca') {
        query.isRead = true;
      } else {
        query.kategori = category;
      }
    }

    if (unreadOnly === 'true') {
      query.isRead = false;
    }

    const notifications = await Notification.find(query).sort({ createdAt: -1 });
    const unreadCount = await Notification.countDocuments({ recipient: req.user._id, isRead: false });

    return res.status(200).json({
      success: true,
      message: 'Notifikasi berhasil diambil',
      data: {
        unreadCount,
        notifications: notifications.map((n) => n.toJSON()),
      },
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/notifications/:id/read
const markAsRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notifikasi tidak ditemukan',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Notifikasi ditandai sebagai sudah dibaca',
      data: notification.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/notifications/read-all
const markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });

    return res.status(200).json({
      success: true,
      message: 'Semua notifikasi ditandai sebagai sudah dibaca',
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/notifications/:id
const deleteNotification = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notifikasi tidak ditemukan',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Notifikasi berhasil dihapus',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};

