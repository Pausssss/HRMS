const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { auth, checkRole } = require('../middleware/auth');

// Nhân viên / Manager xem lịch sử của CHÍNH MÌNH
router.get('/personal', auth, attendanceController.getPersonalAttendance);

// Manager: danh sách nhân viên cùng phòng ban
router.get(
  '/manager/employees',
  auth,
  checkRole('Manager'),
  attendanceController.getManagerEmployees
);

// Manager chấm công cho nhân viên
router.post(
  '/employee/:id/check-in',
  auth,
  checkRole('Manager'),
  attendanceController.checkInForEmployee
);

router.post(
  '/employee/:id/check-out',
  auth,
  checkRole('Manager'),
  attendanceController.checkOutForEmployee
);

// Manager/Admin xem lịch sử chấm công của 1 nhân viên
router.get(
  '/employee/:id/history',
  auth,
  checkRole('Admin', 'Manager'),
  attendanceController.getEmployeeAttendanceHistory
);

// Admin xem bảng tổng
router.get(
  '/table',
  auth,
  checkRole('Admin'),
  attendanceController.getAllAttendance
);

module.exports = router;
