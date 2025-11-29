const db = require('../config/database');

class Attendance {
  // Lịch sử chấm công theo nhân viên
  static async getByEmployee(employeeId) {
    const [rows] = await db.query(
      `SELECT *
       FROM ChamCong
       WHERE NhanVienID = ?
       ORDER BY Ngay DESC`,
      [employeeId]
    );
    return rows;
  }

  // Lấy bản ghi chấm công trong ngày (nếu có)
  static async getByEmployeeAndDate(employeeId, date) {
    const [rows] = await db.query(
      `SELECT *
       FROM ChamCong
       WHERE NhanVienID = ? AND Ngay = ?
       LIMIT 1`,
      [employeeId, date]
    );
    return rows[0] || null;
  }

  // Check-in: tạo bản ghi mới với giờ vào hiện tại
  static async createCheckIn(employeeId, date) {
    await db.query(
      `INSERT INTO ChamCong (NhanVienID, Ngay, GioVao)
       VALUES (?, ?, CURTIME())`,
      [employeeId, date]
    );
  }

  // Check-out: cập nhật giờ ra + tổng giờ làm
  static async updateCheckOut(attendanceId) {
    await db.query(
      `UPDATE ChamCong
       SET GioRa = CURTIME(),
           TongGioLam = TIMESTAMPDIFF(MINUTE, GioVao, CURTIME()) / 60
       WHERE MaChamCong = ?`,
      [attendanceId]
    );
  }

  // Bảng tổng cho Admin
  static async getAllWithEmployee() {
    const [rows] = await db.query(
      `SELECT cc.*, nv.HoTen, pb.TenPhongBan
       FROM ChamCong cc
       JOIN NhanVien nv ON cc.NhanVienID = nv.MaNhanVien
       LEFT JOIN PhongBan pb ON nv.PhongBanID = pb.MaPhongBan
       ORDER BY cc.Ngay DESC, nv.HoTen ASC`
    );
    return rows;
  }
}

module.exports = Attendance;
