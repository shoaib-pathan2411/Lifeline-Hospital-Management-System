import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CalendarDays, Plus, Search } from "lucide-react";
import api from "../api/axios";
import Modal from "../components/Modal";
import Pagination from "../components/Pagination";
import { extractApiError } from "../utils/errors";

const INITIAL_FORM = {
  patient: "",
  doctor: "",
  appointment_date: "",
  appointment_time: "",
  reason: "",
  notes: "",
};

export default function Appointments() {
  const location = useLocation();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);

  const [count, setCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);
  const [page, setPage] = useState(1);

  const [viewMode, setViewMode] = useState("all"); // "all" | "today"
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Booking / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Status update modal
  const [statusModalAppt, setStatusModalAppt] = useState(null);
  const [targetStatus, setTargetStatus] = useState("");
  const [statusNotes, setStatusNotes] = useState("");
  const [statusError, setStatusError] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchDropdowns = async () => {
    try {
      const [patRes, docRes] = await Promise.all([
        api.get("/patients/", { params: { is_active: true } }),
        api.get("/doctors/", { params: { is_available: true } }),
      ]);
      setPatients(patRes.data.results || []);
      setDoctors(docRes.data.results || []);
    } catch {
      // Dropdowns remain empty if request fails
    }
  };

  const fetchAppointments = async () => {
    setLoading(true);
    setError("");
    try {
      const endpoint =
        viewMode === "today" ? "/appointments/today/" : "/appointments/";
      const params = { page };
      if (viewMode === "all") {
        if (search.trim()) params.search = search.trim();
        if (statusFilter) params.status = statusFilter;
        if (doctorFilter) params.doctor = doctorFilter;
        if (dateFilter) params.appointment_date = dateFilter;
      }

      const { data } = await api.get(endpoint, { params });
      setAppointments(data.results || []);
      setCount(data.count || 0);
      setHasNext(Boolean(data.next));
      setHasPrev(Boolean(data.previous));
    } catch (err) {
      setError(extractApiError(err, "Failed to load appointments."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDropdowns();
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [page, viewMode, search, statusFilter, doctorFilter, dateFilter]);

  useEffect(() => {
    if (location.state?.openCreate) {
      openCreateModal();
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (appt) => {
    setEditingId(appt.id);
    setForm({
      patient: appt.patient || "",
      doctor: appt.doctor || "",
      appointment_date: appt.appointment_date || "",
      appointment_time: (appt.appointment_time || "").slice(0, 5),
      reason: appt.reason || "",
      notes: appt.notes || "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        patient: Number(form.patient),
        doctor: Number(form.doctor),
        appointment_date: form.appointment_date,
        appointment_time: form.appointment_time,
        reason: form.reason,
        notes: form.notes,
      };
      if (editingId) {
        await api.patch(`/appointments/${editingId}/`, payload);
      } else {
        await api.post("/appointments/", payload);
      }
      setModalOpen(false);
      fetchAppointments();
    } catch (err) {
      setFormError(extractApiError(err, "Failed to save appointment."));
    } finally {
      setSaving(false);
    }
  };

  const openStatusModal = (appt, nextStatus) => {
    setStatusModalAppt(appt);
    setTargetStatus(nextStatus);
    setStatusNotes(appt.notes || "");
    setStatusError("");
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!statusModalAppt) return;
    setUpdatingStatus(true);
    setStatusError("");
    try {
      await api.patch(`/appointments/${statusModalAppt.id}/status/`, {
        status: targetStatus,
        notes: statusNotes,
      });
      setStatusModalAppt(null);
      fetchAppointments();
    } catch (err) {
      setStatusError(extractApiError(err, "Failed to update status."));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async (appt) => {
    if (
      !window.confirm(
        `Delete appointment #${appt.id} for ${appt.patient_name}?`
      )
    ) {
      return;
    }
    setError("");
    try {
      await api.delete(`/appointments/${appt.id}/`);
      fetchAppointments();
    } catch (err) {
      setError(
        extractApiError(
          err,
          "Cannot delete appointment (it may already have a prescription or bill)."
        )
      );
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <CalendarDays size={26} />
            <span>Appointments</span>
          </h1>
          <p className="page-subtitle">
            Schedule consultations, prevent slot conflicts, and manage visit status
          </p>
        </div>

        <button
          type="button"
          className="btn-primary btn-icon"
          onClick={openCreateModal}
        >
          <Plus size={18} />
          <span>Book Appointment</span>
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="page-card">
        {/* View Tabs */}
        <div className="tab-bar">
          <button
            type="button"
            className={`tab-btn ${viewMode === "all" ? "active" : ""}`}
            onClick={() => {
              setViewMode("all");
              setPage(1);
            }}
          >
            All Appointments
          </button>
          <button
            type="button"
            className={`tab-btn ${viewMode === "today" ? "active" : ""}`}
            onClick={() => {
              setViewMode("today");
              setPage(1);
            }}
          >
            Today&apos;s Schedule
          </button>
        </div>

        {viewMode === "all" && (
          <div className="toolbar">
            <div className="search-input">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search patient, doctor, reason..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <select
              className="filter-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <select
              className="filter-select"
              value={doctorFilter}
              onChange={(e) => {
                setDoctorFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Doctors</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name || `Dr. ${d.first_name} ${d.last_name}`}
                </option>
              ))}
            </select>

            <input
              type="date"
              className="filter-select"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>
        )}

        {loading ? (
          <p className="empty-state">Loading appointments...</p>
        ) : appointments.length === 0 ? (
          <p className="empty-state">
            {viewMode === "today"
              ? "No appointments scheduled for today."
              : "No appointments found."}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="data-table styled-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Date &amp; Time</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Workflow &amp; Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => {
                  const isEditable =
                    appt.status === "pending" || appt.status === "confirmed";
                  return (
                    <tr key={appt.id}>
                      <td>#{appt.id}</td>
                      <td className="font-medium">{appt.patient_name}</td>
                      <td>
                        <div>{appt.doctor_name}</div>
                        <small className="text-muted">
                          {appt.department_name}
                        </small>
                      </td>
                      <td>
                        <div className="font-medium">{appt.appointment_date}</div>
                        <small className="text-muted">
                          {(appt.appointment_time || "").slice(0, 5)}
                        </small>
                      </td>
                      <td>{appt.reason || "—"}</td>
                      <td>
                        <span className={`status-badge status-${appt.status}`}>
                          {appt.status}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions wrap-actions">
                          {appt.status === "pending" && (
                            <button
                              type="button"
                              className="btn-sm btn-confirm"
                              onClick={() => openStatusModal(appt, "confirmed")}
                            >
                              Confirm
                            </button>
                          )}
                          {appt.status === "confirmed" && (
                            <button
                              type="button"
                              className="btn-sm btn-complete"
                              onClick={() => openStatusModal(appt, "completed")}
                            >
                              Complete
                            </button>
                          )}
                          {isEditable && (
                            <>
                              <button
                                type="button"
                                className="btn-sm btn-cancel-soft"
                                onClick={() =>
                                  openStatusModal(appt, "cancelled")
                                }
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                className="btn-edit"
                                onClick={() => openEditModal(appt)}
                              >
                                Edit
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => handleDelete(appt)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={page}
          count={count}
          hasNext={hasNext}
          hasPrev={hasPrev}
          onPageChange={setPage}
        />
      </div>

      {/* Book / Reschedule Modal */}
      <Modal
        isOpen={modalOpen}
        title={editingId ? `Reschedule Appointment #${editingId}` : "Book Appointment"}
        onClose={() => setModalOpen(false)}
      >
        {formError && <div className="alert-error">{formError}</div>}
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <label>Patient *</label>
            <select
              value={form.patient}
              onChange={(e) => setForm({ ...form, patient: e.target.value })}
              required
            >
              <option value="">Select patient</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name || `${p.first_name} ${p.last_name}`} ({p.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Doctor *</label>
            <select
              value={form.doctor}
              onChange={(e) => setForm({ ...form, doctor: e.target.value })}
              required
            >
              <option value="">Select available doctor</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name || `Dr. ${d.first_name} ${d.last_name}`} —{" "}
                  {d.department_name} (₹{d.consultation_fee})
                </option>
              ))}
            </select>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Date *</label>
              <input
                type="date"
                value={form.appointment_date}
                onChange={(e) =>
                  setForm({ ...form, appointment_date: e.target.value })
                }
                required
              />
            </div>
            <div className="form-group">
              <label>Time *</label>
              <input
                type="time"
                value={form.appointment_time}
                onChange={(e) =>
                  setForm({ ...form, appointment_time: e.target.value })
                }
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Reason for Visit</label>
            <input
              type="text"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="e.g., Routine cardiac checkup"
            />
          </div>

          <div className="form-group">
            <label>Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update" : "Book Slot"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Status Transition Modal */}
      <Modal
        isOpen={Boolean(statusModalAppt)}
        title={`Mark Appointment #${statusModalAppt?.id} as ${targetStatus}`}
        onClose={() => setStatusModalAppt(null)}
      >
        {statusError && <div className="alert-error">{statusError}</div>}
        <form onSubmit={handleStatusSubmit} className="modal-form">
          <p className="text-muted" style={{ fontSize: "0.92rem" }}>
            Patient: <strong>{statusModalAppt?.patient_name}</strong> · Doctor:{" "}
            <strong>{statusModalAppt?.doctor_name}</strong>
          </p>

          <div className="form-group">
            <label>Clinical / Reception Notes (Optional)</label>
            <textarea
              rows={3}
              value={statusNotes}
              onChange={(e) => setStatusNotes(e.target.value)}
              placeholder="Add consultation summary or cancellation reason..."
            />
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-outline"
              onClick={() => setStatusModalAppt(null)}
            >
              Back
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={updatingStatus}
            >
              {updatingStatus ? "Updating..." : `Confirm ${targetStatus}`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}