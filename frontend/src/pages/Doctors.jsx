import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Plus, Search, Stethoscope } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import Pagination from "../components/Pagination";
import { extractApiError } from "../utils/errors";

const INITIAL_FORM = {
  department: "",
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  specialization: "",
  consultation_fee: "",
  is_available: true,
};

export default function Doctors() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const location = useLocation();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [count, setCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [availFilter, setAvailFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchDepartments = async () => {
    try {
      const { data } = await api.get("/departments/", { params: { is_active: true } });
      setDepartments(data.results || []);
    } catch {
      // Dropdown stays empty if request fails
    }
  };

  const fetchDoctors = async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page };
      if (search.trim()) params.search = search.trim();
      if (deptFilter) params.department = deptFilter;
      if (availFilter !== "") params.is_available = availFilter;

      const { data } = await api.get("/doctors/", { params });
      setDoctors(data.results || []);
      setCount(data.count || 0);
      setHasNext(Boolean(data.next));
      setHasPrev(Boolean(data.previous));
    } catch (err) {
      setError(extractApiError(err, "Failed to load doctors."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [page, search, deptFilter, availFilter]);

  useEffect(() => {
    if (location.state?.openCreate && isAdmin) {
      openCreateModal();
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, isAdmin]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (doc) => {
    setEditingId(doc.id);
    setForm({
      department: doc.department || "",
      first_name: doc.first_name || "",
      last_name: doc.last_name || "",
      email: doc.email || "",
      phone: doc.phone || "",
      specialization: doc.specialization || "",
      consultation_fee: doc.consultation_fee || "",
      is_available: doc.is_available,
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
        ...form,
        department: Number(form.department),
      };
      if (editingId) {
        await api.patch(`/doctors/${editingId}/`, payload);
      } else {
        await api.post("/doctors/", payload);
      }
      setModalOpen(false);
      fetchDoctors();
    } catch (err) {
      setFormError(extractApiError(err, "Failed to save doctor."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (doc) => {
    const name = doc.full_name || `Dr. ${doc.first_name} ${doc.last_name}`;
    if (!window.confirm(`Delete ${name}?`)) return;
    setError("");
    try {
      await api.delete(`/doctors/${doc.id}/`);
      fetchDoctors();
    } catch (err) {
      setError(extractApiError(err, "Cannot delete doctor."));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Stethoscope size={26} />
            <span>All Doctors</span>
          </h1>
          <p className="page-subtitle">Manage doctors, specializations, and consultation fees</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn-primary btn-icon" onClick={openCreateModal}>
            <Plus size={18} />
            <span>Add Doctor</span>
          </button>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="page-card">
        <div className="toolbar">
          <div className="search-input">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search name, specialization, phone..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="filter-select"
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={availFilter}
            onChange={(e) => {
              setAvailFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Availability</option>
            <option value="true">Available</option>
            <option value="false">Unavailable</option>
          </select>
        </div>

        {loading ? (
          <p className="empty-state">Loading doctors...</p>
        ) : doctors.length === 0 ? (
          <p className="empty-state">No doctors found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table styled-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Specialization</th>
                  <th>Phone</th>
                  <th>Fee (₹)</th>
                  <th>Status</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <div className="font-medium">
                        {doc.full_name || `Dr. ${doc.first_name} ${doc.last_name}`}
                      </div>
                      <small className="text-muted">{doc.email}</small>
                    </td>
                    <td>{doc.department_name}</td>
                    <td>{doc.specialization}</td>
                    <td>{doc.phone}</td>
                    <td className="font-medium">₹{doc.consultation_fee}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          doc.is_available ? "status-completed" : "status-cancelled"
                        }`}
                      >
                        {doc.is_available ? "Available" : "Unavailable"}
                      </span>
                    </td>
                    {isAdmin && (
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn-edit"
                            onClick={() => openEditModal(doc)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => handleDelete(doc)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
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

      <Modal
        isOpen={modalOpen}
        title={editingId ? "Edit Doctor" : "Add Doctor"}
        onClose={() => setModalOpen(false)}
      >
        {formError && <div className="alert-error">{formError}</div>}
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-grid-2">
            <div className="form-group">
              <label>First Name *</label>
              <input
                type="text"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Last Name *</label>
              <input
                type="text"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Department *</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                required
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Specialization *</label>
              <input
                type="text"
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                placeholder="e.g., Interventional Cardiology"
                required
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Phone *</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Consultation Fee (₹) *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.consultation_fee}
              onChange={(e) => setForm({ ...form, consultation_fee: e.target.value })}
              required
            />
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.is_available}
              onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
            />
            <span>Available for appointments</span>
          </label>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}