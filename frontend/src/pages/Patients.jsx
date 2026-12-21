import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Plus, Search, Users } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import Pagination from "../components/Pagination";
import { extractApiError } from "../utils/errors";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const INITIAL_FORM = {
  first_name: "",
  last_name: "",
  date_of_birth: "",
  gender: "Male",
  blood_group: "",
  phone: "",
  email: "",
  address: "",
  disease: "",
  emergency_contact: "",
  is_active: true,
};

export default function Patients() {
  const { user } = useAuth();
  const canWrite = ["admin", "receptionist"].includes(user?.role);
  const location = useLocation();
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [count, setCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [bloodFilter, setBloodFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchPatients = async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page };
      if (search.trim()) params.search = search.trim();
      if (genderFilter) params.gender = genderFilter;
      if (bloodFilter) params.blood_group = bloodFilter;

      const { data } = await api.get("/patients/", { params });
      setPatients(data.results || []);
      setCount(data.count || 0);
      setHasNext(Boolean(data.next));
      setHasPrev(Boolean(data.previous));
    } catch (err) {
      setError(extractApiError(err, "Failed to load patients."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, [page, search, genderFilter, bloodFilter]);

  useEffect(() => {
    if (location.state?.openCreate && canWrite) {
      openCreateModal();
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, canWrite]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingId(p.id);
    setForm({
      first_name: p.first_name || "",
      last_name: p.last_name || "",
      date_of_birth: p.date_of_birth || "",
      gender: p.gender || "Male",
      blood_group: p.blood_group || "",
      phone: p.phone || "",
      email: p.email || "",
      address: p.address || "",
      disease: p.disease || "",
      emergency_contact: p.emergency_contact || "",
      is_active: p.is_active,
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      if (editingId) {
        await api.patch(`/patients/${editingId}/`, form);
      } else {
        await api.post("/patients/", form);
      }
      setModalOpen(false);
      fetchPatients();
    } catch (err) {
      setFormError(extractApiError(err, "Failed to save patient."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    const name = p.full_name || `${p.first_name} ${p.last_name}`;
    if (!window.confirm(`Delete patient "${name}"?`)) return;
    setError("");
    try {
      await api.delete(`/patients/${p.id}/`);
      fetchPatients();
    } catch (err) {
      setError(extractApiError(err, "Cannot delete patient."));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Users size={26} />
            <span>Patients List</span>
          </h1>
          <p className="page-subtitle">View and manage registered patient records</p>
        </div>
        {canWrite && (
          <button type="button" className="btn-primary btn-icon" onClick={openCreateModal}>
            <Plus size={18} />
            <span>Add Patient</span>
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
              placeholder="Search name, phone, disease..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="filter-select"
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>

          <select
            className="filter-select"
            value={bloodFilter}
            onChange={(e) => {
              setBloodFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Blood Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="empty-state">Loading patients...</p>
        ) : patients.length === 0 ? (
          <p className="empty-state">No patients found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table styled-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Age</th>
                  <th>Gender</th>
                  <th>Blood</th>
                  <th>Phone</th>
                  <th>Disease</th>
                  {canWrite && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="font-medium">
                        {p.full_name || `${p.first_name} ${p.last_name}`}
                      </div>
                      {p.email && <small className="text-muted">{p.email}</small>}
                    </td>
                    <td>{p.age}</td>
                    <td style={{ textTransform: "capitalize" }}>{p.gender}</td>
                    <td>{p.blood_group || "—"}</td>
                    <td>{p.phone}</td>
                    <td>{p.disease || "—"}</td>
                    {canWrite && (
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn-edit"
                            onClick={() => openEditModal(p)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => handleDelete(p)}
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
        title={editingId ? "Edit Patient" : "Add Patient"}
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

          <div className="form-grid-3">
            <div className="form-group">
              <label>Date of Birth *</label>
              <input
                type="date"
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Gender *</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                required
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Blood Group</label>
              <select
                value={form.blood_group}
                onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
              >
                <option value="">Select</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Phone (10+ digits) *</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Emergency Contact</label>
              <input
                type="text"
                value={form.emergency_contact}
                onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Disease / Condition</label>
              <input
                type="text"
                value={form.disease}
                onChange={(e) => setForm({ ...form, disease: e.target.value })}
                placeholder="e.g., Hypertension"
              />
            </div>
          </div>

          <div className="form-group">
            <label>Address</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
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
              {saving ? "Saving..." : editingId ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}