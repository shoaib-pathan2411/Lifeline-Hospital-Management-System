import { useEffect, useState } from "react";
import { Plus, Search, UserCog } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import Pagination from "../components/Pagination";
import { extractApiError } from "../utils/errors";

const ROLES = [
  { value: "admin", label: "Admin" },
  { value: "doctor", label: "Doctor" },
  { value: "receptionist", label: "Receptionist" },
  { value: "patient", label: "Patient" },
];

const INITIAL_FORM = {
  username: "",
  email: "",
  first_name: "",
  last_name: "",
  password: "",
  role: "receptionist",
  phone: "",
  doctor: "",
  patient: "",
  is_active: true,
};

export default function Users() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);

  const [count, setCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchLinkOptions = async () => {
    try {
      const [docRes, patRes] = await Promise.all([
        api.get("/doctors/"),
        api.get("/patients/"),
      ]);
      setDoctors(docRes.data.results || []);
      setPatients(patRes.data.results || []);
    } catch {
      // Optional link dropdowns
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page };
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.profile__role = roleFilter;
      if (activeFilter !== "") params.is_active = activeFilter;

      const { data } = await api.get("/users/", { params });
      setUsers(data.results || []);
      setCount(data.count || 0);
      setHasNext(Boolean(data.next));
      setHasPrev(Boolean(data.previous));
    } catch (err) {
      setError(extractApiError(err, "Failed to load users."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLinkOptions();
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [page, search, roleFilter, activeFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingId(u.id);
    setForm({
      username: u.username || "",
      email: u.email || "",
      first_name: u.first_name || "",
      last_name: u.last_name || "",
      password: "",
      role: u.role || "receptionist",
      phone: u.phone || "",
      doctor: u.doctor ?? "",
      patient: u.patient ?? "",
      is_active: u.is_active,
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
        username: form.username,
        email: form.email,
        first_name: form.first_name,
        last_name: form.last_name,
        role: form.role,
        phone: form.phone,
        is_active: form.is_active,
        doctor: form.role === "doctor" && form.doctor ? Number(form.doctor) : null,
        patient: form.role === "patient" && form.patient ? Number(form.patient) : null,
      };
      if (form.password.trim()) {
        payload.password = form.password;
      }

      if (editingId) {
        await api.patch(`/users/${editingId}/`, payload);
      } else {
        await api.post("/users/", payload);
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err) {
      setFormError(extractApiError(err, "Failed to save user."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`Delete user "${u.username}"?`)) return;
    setError("");
    try {
      await api.delete(`/users/${u.id}/`);
      fetchUsers();
    } catch (err) {
      setError(extractApiError(err, "Cannot delete user."));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <UserCog size={26} />
            <span>All Users</span>
          </h1>
          <p className="page-subtitle">
            Manage hospital staff accounts, roles, and access control
          </p>
        </div>

        <button
          type="button"
          className="btn-primary btn-icon"
          onClick={openCreateModal}
        >
          <Plus size={18} />
          <span>Add User</span>
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="page-card">
        <div className="toolbar">
          <div className="search-input">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search username, name, email, phone..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="filter-select"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Roles</option>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Status</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>

        {loading ? (
          <p className="empty-state">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="empty-state">No users found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table styled-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="font-medium">
                          {u.first_name || u.last_name
                            ? `${u.first_name} ${u.last_name}`.trim()
                            : u.username}
                          {isSelf && (
                            <span className="text-muted"> (You)</span>
                          )}
                        </div>
                        <small className="text-muted">@{u.username}</small>
                      </td>
                      <td>{u.email || "—"}</td>
                      <td>{u.phone || "—"}</td>
                      <td>
                        <span className={`role-pill role-${u.role}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`status-badge ${
                            u.is_active ? "status-completed" : "status-cancelled"
                          }`}
                        >
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn-edit"
                            onClick={() => openEditModal(u)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => handleDelete(u)}
                            disabled={isSelf}
                            title={
                              isSelf
                                ? "Cannot delete your own account"
                                : "Delete user"
                            }
                            style={
                              isSelf
                                ? { opacity: 0.45, cursor: "not-allowed" }
                                : undefined
                            }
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

      {/* Add / Edit User Modal */}
      <Modal
        isOpen={modalOpen}
        title={editingId ? "Edit User" : "Create User Account"}
        onClose={() => setModalOpen(false)}
      >
        {formError && <div className="alert-error">{formError}</div>}
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-grid-2">
            <div className="form-group">
              <label>First Name</label>
              <input
                type="text"
                value={form.first_name}
                onChange={(e) =>
                  setForm({ ...form, first_name: e.target.value })
                }
              />
            </div>
            <div className="form-group">
              <label>Last Name</label>
              <input
                type="text"
                value={form.last_name}
                onChange={(e) =>
                  setForm({ ...form, last_name: e.target.value })
                }
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Username *</label>
              <input
                type="text"
                value={form.username}
                onChange={(e) =>
                  setForm({ ...form, username: e.target.value })
                }
                required
              />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Role *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>

          {form.role === "doctor" && (
            <div className="form-group">
              <label>Link to Doctor Record (Optional)</label>
              <select
                value={form.doctor}
                onChange={(e) => setForm({ ...form, doctor: e.target.value })}
              >
                <option value="">None</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name || `Dr. ${d.first_name} ${d.last_name}`} (
                    {d.department_name})
                  </option>
                ))}
              </select>
            </div>
          )}

          {form.role === "patient" && (
            <div className="form-group">
              <label>Link to Patient Record (Optional)</label>
              <select
                value={form.patient}
                onChange={(e) => setForm({ ...form, patient: e.target.value })}
              >
                <option value="">None</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name || `${p.first_name} ${p.last_name}`} ({p.phone})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label>
              {editingId
                ? "New Password (leave blank to keep current)"
                : "Password (min 8 characters) *"}
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={!editingId}
              minLength={editingId && !form.password ? undefined : 8}
              placeholder={editingId ? "Optional password reset" : "Enter strong password"}
            />
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) =>
                setForm({ ...form, is_active: e.target.checked })
              }
            />
            <span>Account active</span>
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
              {saving ? "Saving..." : editingId ? "Update User" : "Create User"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}