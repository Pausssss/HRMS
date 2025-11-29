import { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const AttendanceCalendar = () => {
  const { user } = useAuth();
  const role = user?.vaiTro;

  const [personal, setPersonal] = useState([]);
  const [allRecords, setAllRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeHistory, setEmployeeHistory] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]); // đơn nghỉ của nhân viên

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [error, setError] = useState('');

  // Tháng hiện tại dùng cho calendar của Nhân viên
  const [currentMonth, setCurrentMonth] = useState(() => new Date());

  // ================= LOAD DATA =================
  const loadPersonal = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/attendance/personal');
      setPersonal(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được dữ liệu chấm công');
    } finally {
      setLoading(false);
    }
  };

  const loadMyLeaves = async () => {
    try {
      const res = await api.get('/leave/my-requests');
      setLeaveRequests(res.data || []);
    } catch (err) {
      console.error('loadMyLeaves error:', err.response?.data || err.message);
    }
  };

  const loadAll = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/attendance/table');
      setAllRecords(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được dữ liệu');
    } finally {
      setLoading(false);
    }
  };

  const loadManagerEmployees = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/attendance/manager/employees');
      setEmployees(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được danh sách nhân viên');
    } finally {
      setLoading(false);
    }
  };

  const loadEmployeeHistory = async (employee) => {
    if (!employee) return;
    try {
      setLoading(true);
      setError('');
      const res = await api.get(`/attendance/employee/${employee.MaNhanVien}/history`);
      setSelectedEmployee(res.data.employee);
      setEmployeeHistory(res.data.records || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được lịch sử chấm công');
    } finally {
      setLoading(false);
    }
  };

  // ================= ACTION =================

  const handleCheck = async (employeeId, type) => {
    try {
      setActionLoading(`${type}-${employeeId}`);
      setError('');
      const url =
        type === 'in'
          ? `/attendance/employee/${employeeId}/check-in`
          : `/attendance/employee/${employeeId}/check-out`;
      await api.post(url);
      if (selectedEmployee?.MaNhanVien === employeeId) {
        await loadEmployeeHistory({ MaNhanVien: employeeId });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Lỗi khi chấm công');
    } finally {
      setActionLoading(null);
    }
  };

  // ================= EFFECT =================
  useEffect(() => {
    if (!user) return;
    if (role === 'Employee') {
      loadPersonal();
      loadMyLeaves(); // lấy đơn nghỉ của chính mình
    }
    if (role === 'Manager') loadManagerEmployees();
    if (role === 'Admin') loadAll();
  }, [role, user]);

  // ================= HELPERS =================

  const getStatusText = (item) => {
    const hasIn = !!item.GioVao;
    const hasOut = !!item.GioRa;

    if (!hasIn && !hasOut) return 'Chưa chấm công';
    if (hasIn && !hasOut) return 'Đã check-in (chưa check-out)';
    if (hasIn && hasOut) {
      const hours =
        item.TongGioLam != null ? Number(item.TongGioLam).toFixed(2) : null;
      return hours ? `Hoàn thành (${hours} giờ)` : 'Hoàn thành';
    }
    return 'Không rõ';
  };

  const renderStatus = (item) => {
    const text = getStatusText(item);
    let classes =
      'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ';

    if (text.startsWith('Hoàn thành')) {
      classes += 'bg-green-100 text-green-700';
    } else if (text.startsWith('Đã check-in')) {
      classes += 'bg-blue-100 text-blue-700';
    } else if (text === 'Chưa chấm công') {
      classes += 'bg-gray-100 text-gray-600';
    } else {
      classes += 'bg-gray-100 text-gray-600';
    }

    return <span className={classes}>{text}</span>;
  };

  const formatDate = (d) =>
    d ? new Date(d).toLocaleDateString('vi-VN') : '';

  // map ngày → bản ghi chấm công (cho calendar)
  const buildRecordMap = () => {
    const map = {};
    personal.forEach((r) => {
      if (!r.Ngay) return;
      const key = new Date(r.Ngay).toISOString().slice(0, 10); // YYYY-MM-DD
      map[key] = r; // mỗi ngày 1 bản ghi
    });
    return map;
  };

  const recordMap = buildRecordMap();

  // kiểm tra 1 ngày có nằm trong đơn nghỉ phép ĐÃ DUYỆT không
  const isLeaveDay = (dateObj) => {
    if (!leaveRequests.length) return false;
    const d = new Date(dateObj);
    d.setHours(0, 0, 0, 0);

    return leaveRequests.some((req) => {
      if (req.TrangThai !== 'DaDuyet') return false;
      const start = new Date(req.NgayBatDau);
      const end = new Date(req.NgayKetThuc);
      start.setHours(0, 0, 0, 0);
      end.setHours(0, 0, 0, 0);
      return d >= start && d <= end;
    });
  };

  // tạo mảng 42 ngày (6 tuần x 7 ngày) cho tháng hiện tại
  const buildCalendarDays = () => {
    const days = [];
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth(); // 0-11
    const firstOfMonth = new Date(year, month, 1);
    const start = new Date(firstOfMonth);
    const weekday = start.getDay(); // 0=CN
    start.setDate(start.getDate() - weekday); // lùi về Chủ nhật đầu tiên trong lưới

    const cursor = new Date(start);
    for (let i = 0; i < 42; i++) {
      days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    return days;
  };

  const calendarDays = buildCalendarDays();

  const goPrevMonth = () => {
    setCurrentMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  };

  const goNextMonth = () => {
    setCurrentMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  };

  if (!user) return null;

  const approvedLeaveCount = leaveRequests.filter(
    (r) => r.TrangThai === 'DaDuyet'
  ).length;

  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      <h1 className="text-3xl font-bold text-gray-800 mb-2">Chấm công</h1>
      <p className="text-gray-600 mb-6">
        {role === 'Admin' && 'Admin xem lịch sử chấm công của toàn bộ nhân viên.'}
        {role === 'Manager' &&
          'Manager chấm công cho nhân viên trong phòng ban và xem lịch sử chấm công.'}
        {role === 'Employee' &&
          'Nhân viên xem lịch sử chấm công của chính mình theo dạng lịch, có đánh dấu ngày nghỉ phép đã duyệt.'}
      </p>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm">
          {error}
        </div>
      )}

      {loading && (
        <div className="mb-4 text-gray-500 text-sm">Đang tải dữ liệu...</div>
      )}

      {/* =============== EMPLOYEE CALENDAR VIEW =============== */}
      {role === 'Employee' && (
        <div className="bg-white shadow-lg rounded-2xl p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xl font-semibold">Lịch chấm công theo tháng</h2>
            <div className="flex items-center space-x-2 text-sm">
              <button
                onClick={goPrevMonth}
                className="px-3 py-1 border rounded hover:bg-gray-100"
              >
                Tháng trước
              </button>
              <span className="font-medium">
                Tháng {currentMonth.getMonth() + 1}/{currentMonth.getFullYear()}
              </span>
              <button
                onClick={goNextMonth}
                className="px-3 py-1 border rounded hover:bg-gray-100"
              >
                Tháng sau
              </button>
            </div>
          </div>

          {approvedLeaveCount > 0 && (
            <p className="mb-3 text-sm text-purple-700">
              Bạn có {approvedLeaveCount} đơn nghỉ phép <strong>đã được duyệt</strong>.  
              Những ngày trong khoảng đó sẽ hiển thị nhãn{' '}
              <strong>“Nghỉ phép (đã duyệt)”</strong> trên lịch.
            </p>
          )}

          <table className="w-full text-xs border">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-2 py-1 border">CN</th>
                <th className="px-2 py-1 border">T2</th>
                <th className="px-2 py-1 border">T3</th>
                <th className="px-2 py-1 border">T4</th>
                <th className="px-2 py-1 border">T5</th>
                <th className="px-2 py-1 border">T6</th>
                <th className="px-2 py-1 border">T7</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 6 }).map((_, weekIndex) => (
                <tr key={weekIndex}>
                  {calendarDays
                    .slice(weekIndex * 7, weekIndex * 7 + 7)
                    .map((day) => {
                      const key = day.toISOString().slice(0, 10);
                      const rec = recordMap[key];
                      const isCurrentMonthCell =
                        day.getMonth() === currentMonth.getMonth() &&
                        day.getFullYear() === currentMonth.getFullYear();
                      const leave = isLeaveDay(day);

                      return (
                        <td
                          key={key}
                          className={`border align-top p-1 min-h-[70px] ${
                            isCurrentMonthCell
                              ? 'bg-white'
                              : 'bg-gray-50 text-gray-300'
                          }`}
                        >
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[11px] font-semibold">
                              {day.getDate()}
                            </span>
                          </div>

                          {rec ? (
                            <div className="text-[11px] leading-tight space-y-1">
                              <div>Vào: {rec.GioVao || '-'}</div>
                              <div>Ra: {rec.GioRa || '-'}</div>
                              <div>
                                Giờ:{' '}
                                {rec.TongGioLam != null
                                  ? Number(rec.TongGioLam).toFixed(2)
                                  : '-'}
                              </div>
                              {leave && (
                                <div className="mt-1 inline-block px-1 py-[2px] rounded bg-purple-100 text-purple-700">
                                  Nghỉ phép (đã duyệt)
                                </div>
                              )}
                            </div>
                          ) : leave ? (
                            <div className="text-[11px] leading-tight space-y-1">
                              <div className="inline-block px-1 py-[2px] rounded bg-purple-100 text-purple-700">
                                Nghỉ phép (đã duyệt)
                              </div>
                            </div>
                          ) : (
                            <div className="text-[11px] text-gray-400">
                              Không có dữ liệu
                            </div>
                          )}
                        </td>
                      );
                    })}
                </tr>
              ))}
            </tbody>
          </table>

          {personal.length === 0 && (
            <p className="mt-3 text-gray-500 text-sm">
              Chưa có dữ liệu chấm công.
            </p>
          )}
        </div>
      )}

      {/* =============== MANAGER VIEW =============== */}
      {role === 'Manager' && (
        <div className="space-y-8">
          {/* Danh sách nhân viên để chấm công */}
          <div className="bg-white shadow-lg rounded-2xl p-6">
            <h2 className="text-xl font-semibold mb-4">
              Danh sách nhân viên trong phòng ban
            </h2>
            {employees.length === 0 ? (
              <p className="text-gray-500 text-sm">Phòng ban chưa có nhân viên.</p>
            ) : (
              <table className="min-w-full text-sm border">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-3 py-2 border text-left">Mã NV</th>
                    <th className="px-3 py-2 border text-left">Họ tên</th>
                    <th className="px-3 py-2 border text-center">Hành động</th>
                    <th className="px-3 py-2 border text-center">Lịch sử</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp) => (
                    <tr key={emp.MaNhanVien}>
                      <td className="px-3 py-2 border">{emp.MaNhanVien}</td>
                      <td className="px-3 py-2 border">{emp.HoTen}</td>
                      <td className="px-3 py-2 border text-center space-x-2">
                        <button
                          onClick={() => handleCheck(emp.MaNhanVien, 'in')}
                          disabled={actionLoading === `in-${emp.MaNhanVien}`}
                          className="px-3 py-1 rounded bg-green-600 text-white text-xs hover:bg-green-700 disabled:opacity-60"
                        >
                          Check-in
                        </button>
                        <button
                          onClick={() => handleCheck(emp.MaNhanVien, 'out')}
                          disabled={actionLoading === `out-${emp.MaNhanVien}`}
                          className="px-3 py-1 rounded bg-blue-600 text-white text-xs hover:bg-blue-700 disabled:opacity-60"
                        >
                          Check-out
                        </button>
                      </td>
                      <td className="px-3 py-2 border text-center">
                        <button
                          onClick={() => loadEmployeeHistory(emp)}
                          className="px-3 py-1 rounded border text-xs hover:bg-gray-100"
                        >
                          Xem lịch sử
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Lịch sử chấm công của nhân viên được chọn */}
          <div className="bg-white shadow-lg rounded-2xl p-6">
            <h2 className="text-xl font-semibold mb-4">
              {selectedEmployee
                ? `Lịch sử chấm công: ${selectedEmployee.HoTen}`
                : 'Chọn nhân viên để xem lịch sử chấm công'}
            </h2>
            {selectedEmployee && (
              <>
                {employeeHistory.length === 0 ? (
                  <p className="text-gray-500 text-sm">
                    Nhân viên chưa có dữ liệu chấm công.
                  </p>
                ) : (
                  <table className="min-w-full text-sm border">
                    <thead className="bg-gray-100">
                      <tr>
                        <th className="px-3 py-2 border">Ngày</th>
                        <th className="px-3 py-2 border">Giờ vào</th>
                        <th className="px-3 py-2 border">Giờ ra</th>
                        <th className="px-3 py-2 border">Tổng giờ</th>
                        <th className="px-3 py-2 border">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employeeHistory.map((item) => (
                        <tr key={item.MaChamCong}>
                          <td className="px-3 py-2 border">
                            {formatDate(item.Ngay)}
                          </td>
                          <td className="px-3 py-2 border">{item.GioVao || '-'}</td>
                          <td className="px-3 py-2 border">{item.GioRa || '-'}</td>
                          <td className="px-3 py-2 border">
                            {item.TongGioLam != null
                              ? Number(item.TongGioLam).toFixed(2)
                              : '-'}
                          </td>
                          <td className="px-3 py-2 border">
                            {renderStatus(item)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* =============== ADMIN VIEW =============== */}
      {role === 'Admin' && (
        <div className="bg-white shadow-lg rounded-2xl p-6">
          <h2 className="text-xl font-semibold mb-4">
            Lịch sử chấm công của tất cả nhân viên
          </h2>
          {allRecords.length === 0 ? (
            <p className="text-gray-500 text-sm">Chưa có dữ liệu chấm công.</p>
          ) : (
            <table className="min-w-full text-sm border">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-3 py-2 border">Ngày</th>
                  <th className="px-3 py-2 border">Nhân viên</th>
                  <th className="px-3 py-2 border">Phòng ban</th>
                  <th className="px-3 py-2 border">Giờ vào</th>
                  <th className="px-3 py-2 border">Giờ ra</th>
                  <th className="px-3 py-2 border">Tổng giờ</th>
                  <th className="px-3 py-2 border">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {allRecords.map((item) => (
                  <tr key={item.MaChamCong}>
                    <td className="px-3 py-2 border">
                      {formatDate(item.Ngay)}
                    </td>
                    <td className="px-3 py-2 border">{item.HoTen}</td>
                    <td className="px-3 py-2 border">
                      {item.TenPhongBan || '-'}
                    </td>
                    <td className="px-3 py-2 border">{item.GioVao || '-'}</td>
                    <td className="px-3 py-2 border">{item.GioRa || '-'}</td>
                    <td className="px-3 py-2 border">
                      {item.TongGioLam != null
                        ? Number(item.TongGioLam).toFixed(2)
                        : '-'}
                    </td>
                    <td className="px-3 py-2 border">{renderStatus(item)}</td>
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

export default AttendanceCalendar;
