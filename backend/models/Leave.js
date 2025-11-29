const db = require('../config/database');

class Leave {
  static calculateDays(ngayBatDau, ngayKetThuc) {
    const start = new Date(ngayBatDau);
    const end = new Date(ngayKetThuc);
    const diff = (end - start) / (1000 * 60 * 60 * 24) + 1;
    return diff > 0 ? diff : 0;
  }

  // Tạo đơn nghỉ phép
  static async create({ nhanVienID, loaiNghi, ngayBatDau, ngayKetThuc, lyDo }) {
    const soNgay = this.calculateDays(ngayBatDau, ngayKetThuc);

    const [result] = await db.query(
      `INSERT INTO NghiPhep 
        (NhanVienID, LoaiNghi, NgayBatDau, NgayKetThuc, SoNgay, LyDo, TrangThai)
       VALUES (?, ?, ?, ?, ?, ?, 'DangCho')`,
      [nhanVienID, loaiNghi, ngayBatDau, ngayKetThuc, soNgay, lyDo]
    );
    return result.insertId;
  }

  // Đơn của chính nhân viên
  static async getMyRequests(nhanVienID) {
    const [rows] = await db.query(
      `SELECT * 
       FROM NghiPhep
       WHERE NhanVienID = ?
       ORDER BY NgayBatDau DESC`,
      [nhanVienID]
    );
    return rows;
  }

  // Lấy chi tiết 1 đơn (kèm role + phòng ban)
  static async getById(id) {
    const [rows] = await db.query(
      `SELECT np.*,
              nv.HoTen,
              nv.PhongBanID,
              pb.TenPhongBan,
              vt.TenVaiTro AS vaiTro
       FROM NghiPhep np
       JOIN NhanVien nv ON np.NhanVienID = nv.MaNhanVien
       LEFT JOIN PhongBan pb ON nv.PhongBanID = pb.MaPhongBan
       JOIN NguoiDung nd ON nv.NguoiDungID = nd.MaNguoiDung
       JOIN VaiTro vt ON nd.VaiTroID = vt.MaVaiTro
       WHERE np.MaNghiPhep = ?`,
      [id]
    );
    return rows[0];
  }

  // Pending cho Manager: chỉ thấy Employee cùng phòng ban
  static async getPendingForManager(phongBanId) {
    const [rows] = await db.query(
      `SELECT np.*,
              nv.HoTen,
              nv.PhongBanID,
              pb.TenPhongBan,
              vt.TenVaiTro AS vaiTro
       FROM NghiPhep np
       JOIN NhanVien nv ON np.NhanVienID = nv.MaNhanVien
       LEFT JOIN PhongBan pb ON nv.PhongBanID = pb.MaPhongBan
       JOIN NguoiDung nd ON nv.NguoiDungID = nd.MaNguoiDung
       JOIN VaiTro vt ON nd.VaiTroID = vt.MaVaiTro
       WHERE np.TrangThai = 'DangCho'
         AND nv.PhongBanID = ?
         AND vt.TenVaiTro = 'Employee'
       ORDER BY np.NgayBatDau DESC`,
      [phongBanId]
    );
    return rows;
  }

  // Pending cho Admin: tất cả Employee + Manager
  static async getPendingForAdmin() {
    const [rows] = await db.query(
      `SELECT np.*,
              nv.HoTen,
              nv.PhongBanID,
              pb.TenPhongBan,
              vt.TenVaiTro AS vaiTro
       FROM NghiPhep np
       JOIN NhanVien nv ON np.NhanVienID = nv.MaNhanVien
       LEFT JOIN PhongBan pb ON nv.PhongBanID = pb.MaPhongBan
       JOIN NguoiDung nd ON nv.NguoiDungID = nd.MaNguoiDung
       JOIN VaiTro vt ON nd.VaiTroID = vt.MaVaiTro
       WHERE np.TrangThai = 'DangCho'
         AND vt.TenVaiTro IN ('Employee', 'Manager')
       ORDER BY np.NgayBatDau DESC`,
    );
    return rows;
  }

  // Lịch sử duyệt cho Admin
  static async getHistoryForAdmin() {
    const [rows] = await db.query(
      `SELECT np.*,
              nv.HoTen,
              nv.PhongBanID,
              pb.TenPhongBan,
              vt.TenVaiTro AS vaiTro
       FROM NghiPhep np
       JOIN NhanVien nv ON np.NhanVienID = nv.MaNhanVien
       LEFT JOIN PhongBan pb ON nv.PhongBanID = pb.MaPhongBan
       JOIN NguoiDung nd ON nv.NguoiDungID = nd.MaNguoiDung
       JOIN VaiTro vt ON nd.VaiTroID = vt.MaVaiTro
       WHERE np.TrangThai <> 'DangCho'
       ORDER BY np.NgayBatDau DESC`,
    );
    return rows;
  }

  // Cập nhật trạng thái (duyệt / từ chối)
  static async updateStatus(id, status, approverUserId) {
    const [result] = await db.query(
      `UPDATE NghiPhep
       SET TrangThai = ?, NguoiDuyetID = ?
       WHERE MaNghiPhep = ? AND TrangThai = 'DangCho'`,
      [status, approverUserId, id]
    );
    return result.affectedRows;
  }
}

module.exports = Leave;
