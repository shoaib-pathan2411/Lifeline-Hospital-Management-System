import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Plus,
  RefreshCw,
  Users,
  Zap,
} from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/dashboard/summary/");
      setData(res.data);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to load dashboard summary."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="page-card">
        <p style={{ color: "#64748b" }}>Loading dashboard data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-card">
        <div className="alert-error">{error}</div>
        <button type="button" className="btn-primary" onClick={fetchDashboard}>
          Retry
        </button>
      </div>
    );
  }

  const { cards, today_appointments = [], recent_patients = [] } = data;

  return (
    <div className="dashboard-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Building2 size={26} />
            <span>LifeLine Hospital Dashboard</span>
          </h1>
          <p className="page-subtitle">
            Welcome back, {user?.first_name || user?.username}! Here is what&apos;s happening today.
          </p>
        </div>

        <button
          type="button"
          className="btn-outline"
          onClick={fetchDashboard}
          title="Refresh data"
        >
          <RefreshCw size={16} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Low Stock Alert Banner */}
      {cards.low_stock_medicines > 0 && (
        <div className="alert-warning">
          <AlertTriangle size={18} />
          <span>
            <strong>Pharmacy Alert:</strong> {cards.low_stock_medicines}{" "}
            medicine{cards.low_stock_medicines > 1 ? "s are" : " is"} running low on stock.
          </span>
          <button
            type="button"
            className="btn-link"
            onClick={() => navigate("/pharmacy")}
          >
            View Pharmacy →
          </button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card kpi-dark" onClick={() => navigate("/doctors")}>
          <span className="kpi-label">Total Doctors</span>
          <span className="kpi-value">{cards.total_doctors}</span>
          <span className="kpi-meta">{cards.available_doctors} available</span>
        </div>

        <div className="kpi-card kpi-blue" onClick={() => navigate("/patients")}>
          <span className="kpi-label">Total Patients</span>
          <span className="kpi-value">{cards.total_patients}</span>
          <span className="kpi-meta">{cards.total_departments} active departments</span>
        </div>

        <div
          className="kpi-card kpi-purple"
          onClick={() => navigate("/appointments")}
        >
          <span className="kpi-label">Appointments</span>
          <span className="kpi-value">{cards.total_appointments}</span>
          <span className="kpi-meta">
            {cards.today_appointments_count} today · {cards.pending_appointments} pending
          </span>
        </div>

        <div className="kpi-card kpi-green" onClick={() => navigate("/billing")}>
          <span className="kpi-label">Total Revenue</span>
          <span className="kpi-value">{formatINR(cards.total_revenue)}</span>
          <span className="kpi-meta">
            Pending dues: {formatINR(cards.pending_dues)}
          </span>
        </div>
      </div>

      {/* Main Content Split: Today's Appointments + Right Column */}
      <div className="dashboard-grid">
        {/* Left: Today's Appointments */}
        <section className="page-card">
          <div className="section-header">
            <h2 className="section-title">
              <CalendarDays size={20} />
              <span>Today&apos;s Appointments</span>
            </h2>
            <button
              type="button"
              className="btn-link"
              onClick={() => navigate("/appointments")}
            >
              View All
            </button>
          </div>

          {today_appointments.length === 0 ? (
            <p className="empty-state">No appointments scheduled for today.</p>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Time</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {today_appointments.map((appt) => (
                    <tr key={appt.id}>
                      <td className="font-medium">{appt.patient_name}</td>
                      <td>
                        <div>{appt.doctor_name}</div>
                        <small className="text-muted">{appt.department_name}</small>
                      </td>
                      <td>{appt.formatted_time}</td>
                      <td>
                        <span className={`status-badge status-${appt.status}`}>
                          {appt.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right: Quick Actions + Recent Patients */}
        <div className="dashboard-side">
          <section className="page-card">
            <h2 className="section-title">
              <Zap size={20} />
              <span>Quick Actions</span>
            </h2>

            <div className="quick-actions">
              {user?.role === "admin" && (
                <button
                  type="button"
                  className="btn-action btn-action-blue"
                  onClick={() => navigate("/doctors", { state: { openCreate: true } })}
                >
                  <Plus size={18} />
                  <span>Add Doctor</span>
                </button>
              )}

              {["admin", "receptionist"].includes(user?.role) && (
                <button
                  type="button"
                  className="btn-action btn-action-green"
                  onClick={() => navigate("/patients", { state: { openCreate: true } })}
                >
                  <Plus size={18} />
                  <span>Add Patient</span>
                </button>
              )}

              <button
                type="button"
                className="btn-action btn-action-purple"
                onClick={() =>
                  navigate("/appointments", { state: { openCreate: true } })
                }
              >
                <Plus size={18} />
                <span>Book Appointment</span>
              </button>
            </div>
          </section>

          <section className="page-card">
            <div className="section-header">
              <h2 className="section-title">
                <Users size={20} />
                <span>Recent Patients</span>
              </h2>
              <button
                type="button"
                className="btn-link"
                onClick={() => navigate("/patients")}
              >
                View All
              </button>
            </div>

            {recent_patients.length === 0 ? (
              <p className="empty-state">No patients registered yet.</p>
            ) : (
              <ul className="recent-list">
                {recent_patients.map((patient) => (
                  <li key={patient.id} className="recent-item">
                    <div>
                      <div className="font-medium">{patient.full_name}</div>
                      <small className="text-muted">
                        {patient.age} yrs · {patient.gender}
                        {patient.disease ? ` · ${patient.disease}` : ""}
                      </small>
                    </div>
                    <span className="recent-phone">{patient.phone}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}