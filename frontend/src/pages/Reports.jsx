import { useEffect, useState } from "react";
import { FileBarChart2, RefreshCw } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/axios";
import { extractApiError } from "../utils/errors";

const PIE_COLORS = ["#2980b9", "#27ae60", "#8e44ad", "#f39c12", "#e74c3c"];

function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

export default function Reports() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchReport = async (overrideStart = startDate, overrideEnd = endDate) => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (overrideStart) params.start_date = overrideStart;
      if (overrideEnd) params.end_date = overrideEnd;

      const { data } = await api.get("/reports/overview/", { params });
      setReport(data);

      // Sync inputs with server's default 30-day range on first load
      if (!overrideStart && data.date_range?.start_date) {
        setStartDate(data.date_range.start_date);
      }
      if (!overrideEnd && data.date_range?.end_date) {
        setEndDate(data.date_range.end_date);
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to load analytics report."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport("", "");
  }, []);

  const handleApplyFilter = (e) => {
    e.preventDefault();
    fetchReport(startDate, endDate);
  };

  const handleReset = () => {
    setStartDate("");
    setEndDate("");
    fetchReport("", "");
  };

  const dailyData = (report?.daily_revenue || []).map((row) => ({
    date: row.date,
    revenue: Number(row.revenue || 0),
  }));

  const methodData = (report?.revenue_by_payment_method || []).map((row) => ({
    name: row.payment_method.replace("_", " ").toUpperCase(),
    value: Number(row.total || 0),
    transactions: row.transactions,
  }));

  const deptData = (report?.revenue_by_department || []).map((row) => ({
    department: row.department_name,
    revenue: Number(row.total_revenue || 0),
    payments: row.payments_count,
  }));

  const statusData = report?.appointments_by_status
    ? Object.entries(report.appointments_by_status).map(([key, val]) => ({
        status: key.charAt(0).toUpperCase() + key.slice(1),
        count: val,
      }))
    : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <FileBarChart2 size={26} />
            <span>Reports &amp; Revenue Analytics</span>
          </h1>
          <p className="page-subtitle">
            Financial collection, department performance, and appointment insights
          </p>
        </div>
      </div>

      {/* Date Range Filter Bar */}
      <form className="page-card report-filter-bar" onSubmit={handleApplyFilter}>
        <div className="form-group">
          <label>Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <div className="report-filter-actions">
          <button type="submit" className="btn-primary">
            Apply Range
          </button>
          <button type="button" className="btn-outline" onClick={handleReset}>
            <RefreshCw size={15} />
            <span>Last 30 Days</span>
          </button>
        </div>
      </form>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="page-card">
          <p className="empty-state">Generating analytics report...</p>
        </div>
      ) : !report ? null : (
        <>
          {/* Summary KPI Row */}
          <div className="kpi-grid">
            <div className="kpi-card kpi-blue" style={{ cursor: "default" }}>
              <span className="kpi-label">Total Billed</span>
              <span className="kpi-value">
                {formatINR(report.revenue_summary.total_billed)}
              </span>
              <span className="kpi-meta">
                {report.revenue_summary.bills_count} invoice(s) generated
              </span>
            </div>

            <div className="kpi-card kpi-green" style={{ cursor: "default" }}>
              <span className="kpi-label">Total Collected</span>
              <span className="kpi-value">
                {formatINR(report.revenue_summary.total_collected)}
              </span>
              <span className="kpi-meta">
                {report.revenue_summary.paid_bills_count} fully paid
              </span>
            </div>

            <div className="kpi-card kpi-dark" style={{ cursor: "default" }}>
              <span className="kpi-label">Pending Dues</span>
              <span className="kpi-value">
                {formatINR(report.revenue_summary.pending_dues)}
              </span>
              <span className="kpi-meta">
                {report.revenue_summary.unpaid_or_partial_count} unpaid / partial
              </span>
            </div>

            <div className="kpi-card kpi-purple" style={{ cursor: "default" }}>
              <span className="kpi-label">Appointments in Range</span>
              <span className="kpi-value">
                {statusData.reduce((acc, s) => acc + s.count, 0)}
              </span>
              <span className="kpi-meta">
                {report.appointments_by_status.completed || 0} completed ·{" "}
                {report.appointments_by_status.cancelled || 0} cancelled
              </span>
            </div>
          </div>

          {/* Charts Row 1: Daily Revenue & Payment Methods */}
          <div className="charts-grid">
            <section className="page-card">
              <h2 className="section-title" style={{ marginBottom: "16px" }}>
                Daily Revenue Trend (₹)
              </h2>
              {dailyData.length === 0 ? (
                <p className="empty-state">No payments recorded in this date range.</p>
              ) : (
                <div style={{ width: "100%", height: 270 }}>
                  <ResponsiveContainer>
                    <AreaChart data={dailyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        name="Revenue"
                        stroke="#27ae60"
                        fill="#bbf7d0"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="page-card">
              <h2 className="section-title" style={{ marginBottom: "16px" }}>
                Revenue by Payment Method
              </h2>
              {methodData.length === 0 ? (
                <p className="empty-state">No payment method data available.</p>
              ) : (
                <div style={{ width: "100%", height: 270 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={methodData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={90}
                        paddingAngle={3}
                      >
                        {methodData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          {/* Charts Row 2: Department Revenue & Appointments by Status */}
          <div className="charts-grid" style={{ marginTop: "20px" }}>
            <section className="page-card">
              <h2 className="section-title" style={{ marginBottom: "16px" }}>
                Revenue by Department (₹)
              </h2>
              {deptData.length === 0 ? (
                <p className="empty-state">No department revenue in this range.</p>
              ) : (
                <div style={{ width: "100%", height: 260 }}>
                  <ResponsiveContainer>
                    <BarChart data={deptData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="department" fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Bar
                        dataKey="revenue"
                        name="Collected Revenue"
                        fill="#2980b9"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="page-card">
              <h2 className="section-title" style={{ marginBottom: "16px" }}>
                Appointments by Status
              </h2>
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={statusData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="status" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Appointments"
                      fill="#8e44ad"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Doctor Performance Table */}
          <section className="page-card" style={{ marginTop: "20px" }}>
            <h2 className="section-title" style={{ marginBottom: "16px" }}>
              Doctor Performance
            </h2>
            {report.doctor_performance.length === 0 ? (
              <p className="empty-state">
                No doctor appointment activity in this date range.
              </p>
            ) : (
              <div className="table-responsive">
                <table className="data-table styled-table">
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>Department</th>
                      <th>Total Appointments</th>
                      <th>Completed</th>
                      <th>Collected Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.doctor_performance.map((doc) => (
                      <tr key={doc.doctor_id}>
                        <td className="font-medium">{doc.doctor_name}</td>
                        <td>{doc.department_name}</td>
                        <td>{doc.total_appointments}</td>
                        <td>{doc.completed_appointments}</td>
                        <td className="font-medium" style={{ color: "#15803d" }}>
                          {formatINR(doc.collected_revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}