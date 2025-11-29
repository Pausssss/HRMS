const Leave = require('../models/Leave');

const ROLES = {
  ADMIN: 'Admin',
  MANAGER: 'Manager',
};

// Nhân viên / Manager gửi yêu cầu nghỉ phép
exports.requestLeave = async (req, res) => {
  try {
    const { loaiNghi, ngayBatDau, ngayKetThuc, lyDo } = req.body;
    const nhanVienID = req.user.maNhanVien;

    if (!nhanVienID) {
      return res
        .status(400)
        .json({ message: 'Tài khoản này chưa gắn với nhân viên' });
    }

    if (!loaiNghi || !ngayBatDau || !ngayKetThuc || !lyDo) {
      return res
        .status(400)
        .json({ message: 'Vui lòng điền đầy đủ thông tin' });
    }

    await Leave.create({ nhanVienID, loaiNghi, ngayBatDau, ngayKetThuc, lyDo });
    res.json({ message: 'Gửi yêu cầu nghỉ phép thành công' });
  } catch (error) {
    console.error('requestLeave error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// Đơn nghỉ phép của CHÍNH MÌNH
exports.getMyLeaveRequests = async (req, res) => {
  try {
    const nhanVienID = req.user.maNhanVien;
    if (!nhanVienID) {
      return res
        .status(400)
        .json({ message: 'Tài khoản này chưa gắn với nhân viên' });
    }

    const data = await Leave.getMyRequests(nhanVienID);
    res.json(data);
  } catch (error) {
    console.error('getMyLeaveRequests error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// Danh sách đơn ĐANG CHỜ duyệt (Admin xem tất cả, Manager xem nhân viên cùng phòng ban)
exports.getPendingLeaves = async (req, res) => {
  try {
    const role = req.user.vaiTro;

    if (![ROLES.ADMIN, ROLES.MANAGER].includes(role)) {
      return res
        .status(403)
        .json({ message: 'Bạn không có quyền xem danh sách này' });
    }

    let data;
    if (role === ROLES.ADMIN) {
      data = await Leave.getPendingForAdmin();
    } else {
      const phongBanId = req.user.phongBanId;
      if (!phongBanId) {
        return res
          .status(400)
          .json({ message: 'Manager chưa được gán phòng ban' });
      }
      data = await Leave.getPendingForManager(phongBanId);
    }

    res.json(data);
  } catch (error) {
    console.error('getPendingLeaves error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// Admin: lịch sử duyệt đơn
exports.getHistoryForAdmin = async (req, res) => {
  try {
    if (req.user.vaiTro !== ROLES.ADMIN) {
      return res
        .status(403)
        .json({ message: 'Chỉ Admin được xem lịch sử duyệt đơn' });
    }

    const data = await Leave.getHistoryForAdmin();
    res.json(data);
  } catch (error) {
    console.error('getHistoryForAdmin error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// Approve / Reject chung
async function handleApproveOrReject(req, res, status) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return res.status(400).json({ message: 'ID đơn không hợp lệ' });
    }

    const currentUser = req.user;
    const role = currentUser.vaiTro;

    if (![ROLES.ADMIN, ROLES.MANAGER].includes(role)) {
      return res
        .status(403)
        .json({ message: 'Bạn không có quyền xử lý đơn nghỉ phép' });
    }

    const request = await Leave.getById(id);
    if (!request) {
      return res.status(404).json({ message: 'Không tìm thấy đơn nghỉ phép' });
    }

    if (request.TrangThai !== 'DangCho') {
      return res
        .status(400)
        .json({ message: 'Đơn nghỉ phép đã được xử lý trước đó' });
    }

    // Check quyền theo role
    if (role === ROLES.MANAGER) {
      // Manager chỉ duyệt Employee cùng phòng ban
      if (
        request.vaiTro !== 'Employee' ||
        request.PhongBanID !== currentUser.phongBanId
      ) {
        return res.status(403).json({
          message:
            'Manager chỉ được duyệt đơn của nhân viên cùng phòng ban',
        });
      }
    } else if (role === ROLES.ADMIN) {
      // Admin duyệt được Employee + Manager
      if (!['Employee', 'Manager'].includes(request.vaiTro)) {
        return res
          .status(403)
          .json({ message: 'Admin chỉ duyệt nhân viên và quản lý' });
      }
    }

    const updated = await Leave.updateStatus(id, status, currentUser.id);
    if (!updated) {
      return res
        .status(400)
        .json({ message: 'Không thể cập nhật trạng thái đơn nghỉ phép' });
    }

    res.json({
      message:
        status === 'DaDuyet'
          ? 'Đã duyệt yêu cầu nghỉ phép'
          : 'Đã từ chối yêu cầu nghỉ phép',
    });
  } catch (error) {
    console.error('approve/reject leave error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
}

exports.approveLeave = (req, res) =>
  handleApproveOrReject(req, res, 'DaDuyet');

exports.rejectLeave = (req, res) =>
  handleApproveOrReject(req, res, 'DaTuChoi');
