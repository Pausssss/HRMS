const express = require('express');
const router = express.Router();
const leaveController = require('../controllers/leaveController');
const { auth, checkRole } = require('../middleware/auth');

// Nhân viên / Manager gửi yêu cầu nghỉ phép
router.post('/request', auth, leaveController.requestLeave);

// Nhân viên / Manager xem các đơn của CHÍNH MÌNH
router.get('/my-requests', auth, leaveController.getMyLeaveRequests);

// Manager / Admin xem đơn đang chờ mình xử lý
router.get(
  '/pending',
  auth,
  checkRole('Admin', 'Manager'),
  leaveController.getPendingLeaves
);

// Admin xem lịch sử duyệt
router.get(
  '/history',
  auth,
  checkRole('Admin'),
  leaveController.getHistoryForAdmin
);

// Duyệt đơn
router.patch(
  '/:id/approve',
  auth,
  checkRole('Admin', 'Manager'),
  leaveController.approveLeave
);

// Từ chối đơn
router.patch(
  '/:id/reject',
  auth,
  checkRole('Admin', 'Manager'),
  leaveController.rejectLeave
);

module.exports = router;
