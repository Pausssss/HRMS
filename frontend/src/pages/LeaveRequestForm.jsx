import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../contexts/AuthContext";

const LeaveRequestForm = () => {
  const { user } = useAuth();
  const role = user?.vaiTro;

  // ------- STATE -------
  const [form, setForm] = useState({
    loaiNghi: "PhepNam",
    ngayBatDau: "",
    ngayKetThuc: "",
    lyDo: "",
  });

  const [myRequests, setMyRequests] = useState([]);
  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isEmployee = role === "Employee";
  const isManager = role === "Manager";
  const isAdmin = role === "Admin";

  const canCreateRequest = isEmployee || isManager;
  const canSeePending = isManager || isAdmin;

  // ------- HELPER -------
  const formatDate = (d) =>
    d ? new Date(d).toLocaleDateString("vi-VN") : "";

  const leaveTypeLabel = (t) => {
    if (t === "PhepNam") return "Nghỉ phép năm";
    if (t === "Om") return "Nghỉ ốm";
    if (t === "ViecRieng") return "Nghỉ việc riêng";
    return t;
  };

  const statusLabel = (s) => {
    if (s === "DangCho") return "Đang chờ";
    if (s === "DaDuyet") return "Đã duyệt";
    if (s === "TuChoi") return "Đã từ chối";
    return s;
  };

  // ------- LOAD DATA -------
  const loadMyRequests = async () => {
    try {
      const res = await api.get("/leave/my-requests");
      setMyRequests(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được đơn nghỉ phép của bạn");
    }
  };

  const loadPending = async () => {
    try {
      const res = await api.get("/leave/pending");
      setPending(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được danh sách chờ duyệt");
    }
  };

  const loadHistory = async () => {
    try {
      const res = await api.get("/leave/history");
      setHistory(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được lịch sử duyệt");
    }
  };

  // Chỉ gọi API phù hợp theo role
  useEffect(() => {
    if (!user) return;

    setError("");
    setSuccess("");

    if (canCreateRequest) {
      loadMyRequests();
    }
    if (canSeePending) {
      loadPending();
    }
    if (isAdmin) {
      loadHistory();
    }
  }, [role]);

  // ------- HANDLERS -------
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError("");
      setSuccess("");

      await api.post("/leave/request", form);

      setSuccess("Gửi yêu cầu nghỉ phép thành công");
      setForm({
        loaiNghi: "PhepNam",
        ngayBatDau: "",
        ngayKetThuc: "",
        lyDo: "",
      });

      if (canCreateRequest) await loadMyRequests();
      if (canSeePending) await loadPending();
    } catch (err) {
      setError(err.response?.data?.message || "Lỗi khi gửi yêu cầu nghỉ phép");
    } finally {
      setLoading(false);
    }
  };

  const handleApproveOrReject = async (id, type) => {
    try {
      setActionLoading(`${type}-${id}`);
      setError("");
      setSuccess("");

      const url =
        type === "approve" ? `/leave/${id}/approve` : `/leave/${id}/reject`;
      await api.patch(url);

      setSuccess(
        type === "approve"
          ? "Đã duyệt yêu cầu nghỉ phép"
          : "Đã từ chối yêu cầu nghỉ phép"
      );

      await loadPending();
      if (isAdmin) await loadHistory();
    } catch (err) {
      setError(err.response?.data?.message || "Lỗi khi xử lý đơn nghỉ phép");
    } finally {
      setActionLoading(null);
    }
  };

  if (!user) return null;

  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      <h1 className="text-3xl font-bold text-gray-800 mb-2">Nghỉ phép</h1>
      <p className="text-gray-600 mb-6">
        {isEmployee && "Nhân viên tạo đơn nghỉ và xem lịch sử của chính mình."}
        {isManager &&
          "Manager tạo đơn nghỉ, duyệt đơn của nhân viên cùng phòng ban và xem đơn của mình."}
        {isAdmin &&
          "Admin duyệt đơn nghỉ của toàn bộ Manager và Employee, đồng thời xem lịch sử duyệt."}
      </p>

      {error && (
        <div className="mb-4 p-3 rounded bg-red-50 text-red-600 text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-3 rounded bg-green-50 text-green-700 text-sm">
          {success}
        </div>
      )}

      {/* FORM TẠO ĐƠN – chỉ Employee + Manager */}
      {canCreateRequest && (
        <div className="bg-white shadow rounded-2xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Tạo yêu cầu nghỉ phép</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm mb-1">Loại nghỉ</label>
              <select
                name="loaiNghi"
                value={form.loaiNghi}
                onChange={handleChange}
                className="w-full border rounded px-3 py-2 text-sm"
              >
                <option value="PhepNam">Nghỉ phép năm</option>
                <option value="Om">Nghỉ ốm</option>
                <option value="ViecRieng">Nghỉ việc riêng</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm mb-1">Ngày bắt đầu</label>
                <input
                  type="date"
                  name="ngayBatDau"
                  value={form.ngayBatDau}
                  onChange={handleChange}
                  className="w-full border rounded px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm mb-1">Ngày kết thúc</label>
                <input
                  type="date"
                  name="ngayKetThuc"
                  value={form.ngayKetThuc}
                  onChange={handleChange}
                  className="w-full border rounded px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm mb-1">Lý do</label>
              <textarea
                name="lyDo"
                value={form.lyDo}
                onChange={handleChange}
                rows={3}
                className="w-full border rounded px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "Đang gửi..." : "Gửi yêu cầu"}
            </button>
          </form>
        </div>
      )}

      {/* ĐƠN CỦA TÔI – KHÔNG hiển thị cho Admin */}
      {!isAdmin && (
        <div className="bg-white shadow rounded-2xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Đơn nghỉ phép của tôi</h2>
          {myRequests.length === 0 ? (
            <p className="text-gray-500 text-sm">Chưa có đơn nghỉ phép nào.</p>
          ) : (
            <table className="min-w-full text-sm border">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-3 py-2 border">Từ ngày</th>
                  <th className="px-3 py-2 border">Đến ngày</th>
                  <th className="px-3 py-2 border">Loại nghỉ</th>
                  <th className="px-3 py-2 border">Số ngày</th>
                  <th className="px-3 py-2 border">Lý do</th>
                  <th className="px-3 py-2 border">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {myRequests.map((item) => (
                  <tr key={item.MaNghiPhep}>
                    <td className="px-3 py-2 border">
                      {formatDate(item.NgayBatDau)}
                    </td>
                    <td className="px-3 py-2 border">
                      {formatDate(item.NgayKetThuc)}
                    </td>
                    <td className="px-3 py-2 border">
                      {leaveTypeLabel(item.LoaiNghi)}
                    </td>
                    <td className="px-3 py-2 border">{item.SoNgay}</td>
                    <td className="px-3 py-2 border max-w-xs truncate">
                      {item.LyDo}
                    </td>
                    <td className="px-3 py-2 border">
                      {statusLabel(item.TrangThai)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ĐƠN ĐANG CHỜ DUYỆT – Manager + Admin */}
      {canSeePending && (
        <div className="bg-white shadow rounded-2xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Đơn đang chờ duyệt</h2>
          {pending.length === 0 ? (
            <p className="text-gray-500 text-sm">Không có đơn nào đang chờ.</p>
          ) : (
            <table className="min-w-full text-sm border">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-3 py-2 border">Nhân viên</th>
                  <th className="px-3 py-2 border">Phòng ban</th>
                  <th className="px-3 py-2 border">Loại nghỉ</th>
                  <th className="px-3 py-2 border">Từ</th>
                  <th className="px-3 py-2 border">Đến</th>
                  <th className="px-3 py-2 border">Số ngày</th>
                  <th className="px-3 py-2 border">Lý do</th>
                  <th className="px-3 py-2 border">Hành động</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((item) => (
                  <tr key={item.MaNghiPhep}>
                    <td className="px-3 py-2 border">
                      {item.HoTen} ({item.vaiTro})
                    </td>
                    <td className="px-3 py-2 border">
                      {item.TenPhongBan || "-"}
                    </td>
                    <td className="px-3 py-2 border">
                      {leaveTypeLabel(item.LoaiNghi)}
                    </td>
                    <td className="px-3 py-2 border">
                      {formatDate(item.NgayBatDau)}
                    </td>
                    <td className="px-3 py-2 border">
                      {formatDate(item.NgayKetThuc)}
                    </td>
                    <td className="px-3 py-2 border">{item.SoNgay}</td>
                    <td className="px-3 py-2 border max-w-xs truncate">
                      {item.LyDo}
                    </td>
                    <td className="px-3 py-2 border text-center space-x-2">
                      <button
                        onClick={() =>
                          handleApproveOrReject(item.MaNghiPhep, "approve")
                        }
                        disabled={
                          actionLoading === `approve-${item.MaNghiPhep}`
                        }
                        className="px-3 py-1 rounded bg-green-600 text-white text-xs hover:bg-green-700 disabled:opacity-60"
                      >
                        Duyệt
                      </button>
                      <button
                        onClick={() =>
                          handleApproveOrReject(item.MaNghiPhep, "reject")
                        }
                        disabled={
                          actionLoading === `reject-${item.MaNghiPhep}`
                        }
                        className="px-3 py-1 rounded bg-red-600 text-white text-xs hover:bg-red-700 disabled:opacity-60"
                      >
                        Từ chối
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* LỊCH SỬ DUYỆT – chỉ Admin */}
      {isAdmin && (
        <div className="bg-white shadow rounded-2xl p-6">
          <h2 className="text-xl font-semibold mb-4">
            Lịch sử duyệt đơn nghỉ phép
          </h2>
          {history.length === 0 ? (
            <p className="text-gray-500 text-sm">Chưa có lịch sử duyệt.</p>
          ) : (
            <table className="min-w-full text-sm border">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-3 py-2 border">Nhân viên</th>
                  <th className="px-3 py-2 border">Phòng ban</th>
                  <th className="px-3 py-2 border">Loại nghỉ</th>
                  <th className="px-3 py-2 border">Từ</th>
                  <th className="px-3 py-2 border">Đến</th>
                  <th className="px-3 py-2 border">Số ngày</th>
                  <th className="px-3 py-2 border">Lý do</th>
                  <th className="px-3 py-2 border">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.MaNghiPhep}>
                    <td className="px-3 py-2 border">
                      {item.HoTen} ({item.vaiTro})
                    </td>
                    <td className="px-3 py-2 border">
                      {item.TenPhongBan || "-"}
                    </td>
                    <td className="px-3 py-2 border">
                      {leaveTypeLabel(item.LoaiNghi)}
                    </td>
                    <td className="px-3 py-2 border">
                      {formatDate(item.NgayBatDau)}
                    </td>
                    <td className="px-3 py-2 border">
                      {formatDate(item.NgayKetThuc)}
                    </td>
                    <td className="px-3 py-2 border">{item.SoNgay}</td>
                    <td className="px-3 py-2 border max-w-xs truncate">
                      {item.LyDo}
                    </td>
                    <td className="px-3 py-2 border">
                      {statusLabel(item.TrangThai)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};

export default LeaveRequestForm;
