import { useEffect, useState } from "react";
import { Building2, Plus, Search } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import Pagination from "../components/Pagination";
import { extractApiError } from "../utils/errors";

const INITIAL_FORM = {
  name: "",
  description: "",
  is_active: true,
};

export default function Departments() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [departments, setDepartments] = useState([]);
  const [count, setCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchDepartments = async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page };
      if (search.trim()) params.search = search.trim();
      if (activeFilter !== "") params.is_active = activeFilter;

      const { data } = await api.get("/departments/", { params });
      setDepartments(data.results || []);
      setCount(data.count || 0);
      setHasNext(Boolean(data.next));
      setHasPrev(Boolean(data.previous));
    } catch (err) {
      setError(extractApiError(err, "Failed to load departments."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, [page, search, activeFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (dept) => {
    setEditingId(dept.id);
    setForm({
      name: dept.name || "",
      description: dept.description || "",
      is_active: dept.is_active,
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
        await api.patch(`/departments/${editingId}/`, form);
      } else {
        await api.post("/departments/", form);
      }
      setModalOpen(false);
      fetchDepartments();
    } catch (err) {
      setFormError(extractApiError(err, "Failed to save department."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dept) => {
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    setError("");
    try {
      await api.delete(`/departments/${dept.id}/`);
      fetchDepartments();
    } catch (err) {
      setError(extractApiError(err, "Cannot delete department."));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Building2 size={26} />
            <span>Departments</span>
          </h1>
          <p className="page-subtitle">Manage hospital departments and doctor assignments</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn-primary btn-icon" onClick={openCreateModal}>
            <Plus size={18} />
            <span>Add Department</span>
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
              placeholder="Search departments..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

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
          <p className="empty-state">Loading departments...</p>
        ) : departments.length === 0 ? (
          <p className="empty-state">No departments found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table styled-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Description</th>
                  <th>Doctors</th>
                  <th>Status</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {departments.map((dept) => (
                  <tr key={dept.id}>
                    <td className="font-medium">{dept.name}</td>
                    <td>{dept.description || "—"}</td>
                    <td>{dept.doctors_count}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          dept.is_active ? "status-completed" : "status-cancelled"
                        }`}
                      >
                        {dept.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {isAdmin && (
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn-edit"
                            onClick={() => openEditModal(dept)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => handleDelete(dept)}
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
        title={editingId ? "Edit Department" : "Add Department"}
        onClose={() => setModalOpen(false)}
      >
        {formError && <div className="alert-error">{formError}</div>}
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <label>Department Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Cardiology"
              required
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Brief overview of services"
            />
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            <span>Active department</span>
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