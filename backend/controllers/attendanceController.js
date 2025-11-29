const Attendance = require('../models/Attendance');
const db = require('../config/database');

const ROLES = {
  ADMIN: 'Admin',
  MANAGER: 'Manager',
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

async function getEmployeeBasic(id) {
  const [rows] = await db.query(
    'SELECT MaNhanVien, HoTen, PhongBanID FROM NhanVien WHERE MaNhanVien = ?',
    [id]
  );
  return rows[0];
}

function requireAdminOrManager(req) {
  if (![ROLES.ADMIN, ROLES.MANAGER].includes(req.user.vaiTro)) {
    const err = new Error('Bạn không có quyền xem lịch sử chấm công');
    err.statusCode = 403;
    throw err;
  }
}

function requireSameDeptIfManager(req, employee) {
  if (
    req.user.vaiTro === ROLES.MANAGER &&
    employee.PhongBanID !== req.user.phongBanId
  ) {
    const err = new Error('Bạn chỉ được thao tác với nhân viên cùng phòng ban');
    err.statusCode = 403;
    throw err;
  }
}

// ============= API =============
// Employee / Manager: lịch sử chấm công của chính mình
exports.getPersonalAttendance = async (req, res) => {
  try {
    const employeeId = req.user.maNhanVien;
    if (!employeeId) {
      return res
        .status(400)
        .json({ message: 'Tài khoản này chưa gắn với nhân viên' });
    }

    const data = await Attendance.getByEmployee(employeeId);
    res.json(data);
  } catch (error) {
    console.error('getPersonalAttendance error:', error);
    res
      .status(error.statusCode || 500)
      .json({ message: error.message || 'Lỗi server' });
  }
};

// Manager: danh sách nhân viên cùng phòng ban
exports.getManagerEmployees = async (req, res) => {
  try {
    if (req.user.vaiTro !== ROLES.MANAGER) {
      return res.status(403).json({ message: 'Chỉ Manager được dùng chức năng này' });
    }

    const phongBanId = req.user.phongBanId;
    if (!phongBanId) {
      return res.status(400).json({ message: 'Manager chưa được gán phòng ban' });
    }

    const [rows] = await db.query(
      `SELECT MaNhanVien, HoTen, PhongBanID
       FROM NhanVien
       WHERE PhongBanID = ? AND TrangThai = 'ConLam'`,
      [phongBanId]
    );

    res.json(rows);
  } catch (error) {
    console.error('getManagerEmployees error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// Manager: check-in cho nhân viên
exports.checkInForEmployee = async (req, res) => {
  try {
    if (req.user.vaiTro !== ROLES.MANAGER) {
      return res.status(403).json({ message: 'Chỉ Manager được phép chấm công' });
    }

    const employeeId = Number(req.params.id);
    if (!employeeId) {
      return res.status(400).json({ message: 'ID nhân viên không hợp lệ' });
    }

    const employee = await getEmployeeBasic(employeeId);
    if (!employee) {
      return res.status(404).json({ message: 'Không tìm thấy nhân viên' });
    }

    requireSameDeptIfManager(req, employee);

    const date = today();
    const record = await Attendance.getByEmployeeAndDate(employeeId, date);

    if (record && record.GioVao) {
      return res
        .status(400)
        .json({ message: 'Hôm nay nhân viên đã check-in' });
    }

    if (!record) {
      await Attendance.createCheckIn(employeeId, date);
    } else {
      // Trường hợp hiếm: có record nhưng chưa có GioVao
      await db.query(
        `UPDATE ChamCong
         SET GioVao = CURTIME()
         WHERE MaChamCong = ?`,
        [record.MaChamCong]
      );
    }

    res.json({ message: 'Check-in thành công' });
  } catch (error) {
    console.error('checkInForEmployee error:', error);
    res
      .status(error.statusCode || 500)
      .json({ message: error.message || 'Lỗi server' });
  }
};

// Manager: check-out cho nhân viên
exports.checkOutForEmployee = async (req, res) => {
  try {
    if (req.user.vaiTro !== ROLES.MANAGER) {
      return res.status(403).json({ message: 'Chỉ Manager được phép chấm công' });
    }

    const employeeId = Number(req.params.id);
    if (!employeeId) {
      return res.status(400).json({ message: 'ID nhân viên không hợp lệ' });
    }

    const employee = await getEmployeeBasic(employeeId);
    if (!employee) {
      return res.status(404).json({ message: 'Không tìm thấy nhân viên' });
    }

    requireSameDeptIfManager(req, employee);

    const date = today();
    const record = await Attendance.getByEmployeeAndDate(employeeId, date);

    if (!record || !record.GioVao) {
      return res
        .status(400)
        .json({ message: 'Nhân viên chưa check-in hôm nay' });
    }

    if (record.GioRa) {
      return res
        .status(400)
        .json({ message: 'Nhân viên đã check-out hôm nay' });
    }

    await Attendance.updateCheckOut(record.MaChamCong);
    res.json({ message: 'Check-out thành công' });
  } catch (error) {
    console.error('checkOutForEmployee error:', error);
    res
      .status(error.statusCode || 500)
      .json({ message: error.message || 'Lỗi server' });
  }
};

// Manager/Admin: lịch sử chấm công của 1 nhân viên
exports.getEmployeeAttendanceHistory = async (req, res) => {
  try {
    requireAdminOrManager(req);

    const employeeId = Number(req.params.id);
    if (!employeeId) {
      return res.status(400).json({ message: 'ID nhân viên không hợp lệ' });
    }

    const employee = await getEmployeeBasic(employeeId);
    if (!employee) {
      return res.status(404).json({ message: 'Không tìm thấy nhân viên' });
    }

    requireSameDeptIfManager(req, employee);

    const records = await Attendance.getByEmployee(employeeId);
    res.json({ employee, records });
  } catch (error) {
    console.error('getEmployeeAttendanceHistory error:', error);
    res
      .status(error.statusCode || 500)
      .json({ message: error.message || 'Lỗi server' });
  }
};

// Admin: bảng tổng lịch sử chấm công
exports.getAllAttendance = async (req, res) => {
  try {
    if (req.user.vaiTro !== ROLES.ADMIN) {
      return res.status(403).json({ message: 'Chỉ Admin được xem bảng tổng' });
    }

    const data = await Attendance.getAllWithEmployee();
    res.json(data);
  } catch (error) {
    console.error('getAllAttendance error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};
