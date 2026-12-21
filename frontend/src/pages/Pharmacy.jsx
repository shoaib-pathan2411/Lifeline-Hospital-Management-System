import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Eye,
  Pill,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import Pagination from "../components/Pagination";
import { extractApiError } from "../utils/errors";

const CATEGORIES = ["tablet", "capsule", "syrup", "injection", "ointment", "other"];

const INITIAL_MED_FORM = {
  name: "",
  generic_name: "",
  category: "tablet",
  unit_price: "",
  stock_quantity: 0,
  reorder_level: 10,
  expiry_date: "",
  is_active: true,
};

const EMPTY_RX_ITEM = {
  medicine: "",
  dosage: "",
  duration_days: 5,
  quantity: 1,
  instructions: "",
};

const INITIAL_RX_FORM = {
  appointment: "",
  diagnosis: "",
  advice: "",
  follow_up_date: "",
  items: [{ ...EMPTY_RX_ITEM }],
};

export default function Pharmacy() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const canWriteRx = ["admin", "doctor"].includes(user?.role);

  const [activeTab, setActiveTab] = useState("medicines"); // "medicines" | "prescriptions"

  // --- Medicines State ---
  const [medicines, setMedicines] = useState([]);
  const [medCount, setMedCount] = useState(0);
  const [medHasNext, setMedHasNext] = useState(false);
  const [medHasPrev, setMedHasPrev] = useState(false);
  const [medPage, setMedPage] = useState(1);
  const [medSearch, setMedSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [medLoading, setMedLoading] = useState(true);
  const [medError, setMedError] = useState("");

  const [medModalOpen, setMedModalOpen] = useState(false);
  const [editingMedId, setEditingMedId] = useState(null);
  const [medForm, setMedForm] = useState(INITIAL_MED_FORM);
  const [medFormError, setMedFormError] = useState("");
  const [savingMed, setSavingMed] = useState(false);

  // --- Prescriptions State ---
  const [prescriptions, setPrescriptions] = useState([]);
  const [rxCount, setRxCount] = useState(0);
  const [rxHasNext, setRxHasNext] = useState(false);
  const [rxHasPrev, setRxHasPrev] = useState(false);
  const [rxPage, setRxPage] = useState(1);
  const [rxSearch, setRxSearch] = useState("");
  const [rxLoading, setRxLoading] = useState(true);
  const [rxError, setRxError] = useState("");

  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [editingRxId, setEditingRxId] = useState(null);
  const [rxForm, setRxForm] = useState(INITIAL_RX_FORM);
  const [rxFormError, setRxFormError] = useState("");
  const [savingRx, setSavingRx] = useState(false);
  const [viewingRx, setViewingRx] = useState(null);

  // Dropdown data for Prescription form
  const [eligibleAppointments, setEligibleAppointments] = useState([]);
  const [allMedicines, setAllMedicines] = useState([]);

  const fetchMedicines = async () => {
    setMedLoading(true);
    setMedError("");
    try {
      const endpoint = lowStockOnly ? "/medicines/low-stock/" : "/medicines/";
      const params = { page: medPage };
      if (!lowStockOnly) {
        if (medSearch.trim()) params.search = medSearch.trim();
        if (catFilter) params.category = catFilter;
      }
      const { data } = await api.get(endpoint, { params });
      setMedicines(data.results || []);
      setMedCount(data.count || 0);
      setMedHasNext(Boolean(data.next));
      setMedHasPrev(Boolean(data.previous));
    } catch (err) {
      setMedError(extractApiError(err, "Failed to load medicines."));
    } finally {
      setMedLoading(false);
    }
  };

  const fetchPrescriptions = async () => {
    setRxLoading(true);
    setRxError("");
    try {
      const params = { page: rxPage };
      if (rxSearch.trim()) params.search = rxSearch.trim();
      const { data } = await api.get("/prescriptions/", { params });
      setPrescriptions(data.results || []);
      setRxCount(data.count || 0);
      setRxHasNext(Boolean(data.next));
      setRxHasPrev(Boolean(data.previous));
    } catch (err) {
      setRxError(extractApiError(err, "Failed to load prescriptions."));
    } finally {
      setRxLoading(false);
    }
  };

  const fetchRxDropdowns = async () => {
    try {
      const [confRes, compRes, medRes] = await Promise.all([
        api.get("/appointments/", { params: { status: "confirmed" } }),
        api.get("/appointments/", { params: { status: "completed" } }),
        api.get("/medicines/", { params: { is_active: true } }),
      ]);
      const combined = [
        ...(confRes.data.results || []),
        ...(compRes.data.results || []),
      ];
      setEligibleAppointments(combined);
      setAllMedicines(medRes.data.results || []);
    } catch {
      // Dropdowns stay empty on failure
    }
  };

  useEffect(() => {
    fetchMedicines();
  }, [medPage, medSearch, catFilter, lowStockOnly]);

  useEffect(() => {
    if (activeTab === "prescriptions") {
      fetchPrescriptions();
      fetchRxDropdowns();
    }
  }, [activeTab, rxPage, rxSearch]);

  // --- Medicine Handlers ---
  const openCreateMed = () => {
    setEditingMedId(null);
    setMedForm(INITIAL_MED_FORM);
    setMedFormError("");
    setMedModalOpen(true);
  };

  const openEditMed = (med) => {
    setEditingMedId(med.id);
    setMedForm({
      name: med.name || "",
      generic_name: med.generic_name || "",
      category: med.category || "tablet",
      unit_price: med.unit_price || "",
      stock_quantity: med.stock_quantity ?? 0,
      reorder_level: med.reorder_level ?? 10,
      expiry_date: med.expiry_date || "",
      is_active: med.is_active,
    });
    setMedFormError("");
    setMedModalOpen(true);
  };

  const handleMedSubmit = async (e) => {
    e.preventDefault();
    setSavingMed(true);
    setMedFormError("");
    try {
      const payload = {
        ...medForm,
        stock_quantity: Number(medForm.stock_quantity),
        reorder_level: Number(medForm.reorder_level),
        expiry_date: medForm.expiry_date || null,
      };
      if (editingMedId) {
        await api.patch(`/medicines/${editingMedId}/`, payload);
      } else {
        await api.post("/medicines/", payload);
      }
      setMedModalOpen(false);
      fetchMedicines();
    } catch (err) {
      setMedFormError(extractApiError(err, "Failed to save medicine."));
    } finally {
      setSavingMed(false);
    }
  };

  const handleDeleteMed = async (med) => {
    if (!window.confirm(`Delete medicine "${med.name}"?`)) return;
    setMedError("");
    try {
      await api.delete(`/medicines/${med.id}/`);
      fetchMedicines();
    } catch (err) {
      setMedError(extractApiError(err, "Cannot delete medicine."));
    }
  };

  // --- Prescription Handlers ---
  const openCreateRx = () => {
    fetchRxDropdowns();
    setEditingRxId(null);
    setRxForm({
      ...INITIAL_RX_FORM,
      items: [{ ...EMPTY_RX_ITEM }],
    });
    setRxFormError("");
    setRxModalOpen(true);
  };

  const openEditRx = (rx) => {
    fetchRxDropdowns();
    setEditingRxId(rx.id);
    setRxForm({
      appointment: rx.appointment,
      diagnosis: rx.diagnosis || "",
      advice: rx.advice || "",
      follow_up_date: rx.follow_up_date || "",
      items: (rx.items || []).map((item) => ({
        medicine: item.medicine,
        dosage: item.dosage,
        duration_days: item.duration_days,
        quantity: item.quantity,
        instructions: item.instructions || "",
      })),
    });
    setRxFormError("");
    setRxModalOpen(true);
  };

  const updateRxItem = (index, field, value) => {
    const updated = rxForm.items.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item
    );
    setRxForm({ ...rxForm, items: updated });
  };

  const addRxItem = () => {
    setRxForm({ ...rxForm, items: [...rxForm.items, { ...EMPTY_RX_ITEM }] });
  };

  const removeRxItem = (index) => {
    if (rxForm.items.length === 1) return;
    setRxForm({
      ...rxForm,
      items: rxForm.items.filter((_, idx) => idx !== index),
    });
  };

  const estimatedTotal = rxForm.items.reduce((sum, item) => {
    const med = allMedicines.find((m) => String(m.id) === String(item.medicine));
    if (!med) return sum;
    return sum + Number(med.unit_price || 0) * Number(item.quantity || 0);
  }, 0);

  const handleRxSubmit = async (e) => {
    e.preventDefault();
    setSavingRx(true);
    setRxFormError("");
    try {
      const payload = {
        diagnosis: rxForm.diagnosis,
        advice: rxForm.advice,
        follow_up_date: rxForm.follow_up_date || null,
        items: rxForm.items.map((item) => ({
          medicine: Number(item.medicine),
          dosage: item.dosage,
          duration_days: Number(item.duration_days),
          quantity: Number(item.quantity),
          instructions: item.instructions,
        })),
      };

      if (editingRxId) {
        await api.patch(`/prescriptions/${editingRxId}/`, payload);
      } else {
        await api.post("/prescriptions/", {
          ...payload,
          appointment: Number(rxForm.appointment),
        });
      }
      setRxModalOpen(false);
      fetchPrescriptions();
      fetchMedicines();
    } catch (err) {
      setRxFormError(extractApiError(err, "Failed to save prescription."));
    } finally {
      setSavingRx(false);
    }
  };

  const handleDeleteRx = async (rx) => {
    if (
      !window.confirm(
        `Delete Prescription #${rx.id}? Deducted medicine stock will be restored automatically.`
      )
    ) {
      return;
    }
    setRxError("");
    try {
      await api.delete(`/prescriptions/${rx.id}/`);
      fetchPrescriptions();
      fetchMedicines();
    } catch (err) {
      setRxError(extractApiError(err, "Failed to delete prescription."));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Pill size={26} />
            <span>Pharmacy &amp; Prescriptions</span>
          </h1>
          <p className="page-subtitle">
            Track medicine stock levels and issue prescriptions with automatic inventory deduction
          </p>
        </div>

        {activeTab === "medicines" && isAdmin && (
          <button
            type="button"
            className="btn-primary btn-icon"
            onClick={openCreateMed}
          >
            <Plus size={18} />
            <span>Add Medicine</span>
          </button>
        )}

        {activeTab === "prescriptions" && canWriteRx && (
          <button
            type="button"
            className="btn-primary btn-icon"
            onClick={openCreateRx}
          >
            <Plus size={18} />
            <span>New Prescription</span>
          </button>
        )}
      </div>

      <div className="page-card">
        {/* Main Module Tabs */}
        <div className="tab-bar">
          <button
            type="button"
            className={`tab-btn ${activeTab === "medicines" ? "active" : ""}`}
            onClick={() => setActiveTab("medicines")}
          >
            Medicine Inventory
          </button>
          <button
            type="button"
            className={`tab-btn ${
              activeTab === "prescriptions" ? "active" : ""
            }`}
            onClick={() => setActiveTab("prescriptions")}
          >
            Prescriptions
          </button>
        </div>

        {/* ==================== TAB 1: MEDICINES ==================== */}
        {activeTab === "medicines" && (
          <>
            {medError && <div className="alert-error">{medError}</div>}

            <div className="toolbar">
              {!lowStockOnly && (
                <>
                  <div className="search-input">
                    <Search size={16} />
                    <input
                      type="text"
                      placeholder="Search medicine or generic name..."
                      value={medSearch}
                      onChange={(e) => {
                        setMedSearch(e.target.value);
                        setMedPage(1);
                      }}
                    />
                  </div>

                  <select
                    className="filter-select"
                    value={catFilter}
                    onChange={(e) => {
                      setCatFilter(e.target.value);
                      setMedPage(1);
                    }}
                  >
                    <option value="">All Categories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c.charAt(0).toUpperCase() + c.slice(1)}
                      </option>
                    ))}
                  </select>
                </>
              )}

              <button
                type="button"
                className={lowStockOnly ? "btn-warning-active" : "btn-outline"}
                onClick={() => {
                  setLowStockOnly((prev) => !prev);
                  setMedPage(1);
                }}
              >
                <AlertTriangle size={16} />
                <span>
                  {lowStockOnly ? "Showing Low Stock Only" : "Low Stock Only"}
                </span>
              </button>
            </div>

            {medLoading ? (
              <p className="empty-state">Loading medicines...</p>
            ) : medicines.length === 0 ? (
              <p className="empty-state">
                {lowStockOnly
                  ? "All active medicines are sufficiently stocked."
                  : "No medicines found."}
              </p>
            ) : (
              <div className="table-responsive">
                <table className="data-table styled-table">
                  <thead>
                    <tr>
                      <th>Medicine</th>
                      <th>Category</th>
                      <th>Unit Price</th>
                      <th>Stock</th>
                      <th>Expiry</th>
                      <th>Status</th>
                      {isAdmin && <th>Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {medicines.map((med) => (
                      <tr key={med.id}>
                        <td>
                          <div className="font-medium">{med.name}</div>
                          {med.generic_name && (
                            <small className="text-muted">
                              {med.generic_name}
                            </small>
                          )}
                        </td>
                        <td style={{ textTransform: "capitalize" }}>
                          {med.category}
                        </td>
                        <td className="font-medium">₹{med.unit_price}</td>
                        <td>
                          <span className="font-medium">
                            {med.stock_quantity}
                          </span>{" "}
                          <small className="text-muted">
                            (min {med.reorder_level})
                          </small>
                          {med.is_low_stock && (
                            <div>
                              <span className="status-badge status-cancelled">
                                Low Stock
                              </span>
                            </div>
                          )}
                        </td>
                        <td>{med.expiry_date || "—"}</td>
                        <td>
                          <span
                            className={`status-badge ${
                              med.is_active
                                ? "status-completed"
                                : "status-cancelled"
                            }`}
                          >
                            {med.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        {isAdmin && (
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn-edit"
                                onClick={() => openEditMed(med)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-delete"
                                onClick={() => handleDeleteMed(med)}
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
              page={medPage}
              count={medCount}
              hasNext={medHasNext}
              hasPrev={medHasPrev}
              onPageChange={setMedPage}
            />
          </>
        )}

        {/* ==================== TAB 2: PRESCRIPTIONS ==================== */}
        {activeTab === "prescriptions" && (
          <>
            {rxError && <div className="alert-error">{rxError}</div>}

            <div className="toolbar">
              <div className="search-input">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search diagnosis, patient, doctor..."
                  value={rxSearch}
                  onChange={(e) => {
                    setRxSearch(e.target.value);
                    setRxPage(1);
                  }}
                />
              </div>
            </div>

            {rxLoading ? (
              <p className="empty-state">Loading prescriptions...</p>
            ) : prescriptions.length === 0 ? (
              <p className="empty-state">No prescriptions found.</p>
            ) : (
              <div className="table-responsive">
                <table className="data-table styled-table">
                  <thead>
                    <tr>
                      <th>Rx #</th>
                      <th>Patient &amp; Doctor</th>
                      <th>Diagnosis</th>
                      <th>Medicines</th>
                      <th>Est. Cost</th>
                      <th>Follow-up</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prescriptions.map((rx) => (
                      <tr key={rx.id}>
                        <td>
                          <div className="font-medium">#{rx.id}</div>
                          <small className="text-muted">
                            Appt #{rx.appointment}
                          </small>
                        </td>
                        <td>
                          <div className="font-medium">{rx.patient_name}</div>
                          <small className="text-muted">{rx.doctor_name}</small>
                        </td>
                        <td>{rx.diagnosis}</td>
                        <td>{rx.items?.length || 0} item(s)</td>
                        <td className="font-medium">
                          ₹{rx.estimated_medicine_cost}
                        </td>
                        <td>{rx.follow_up_date || "—"}</td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn-sm btn-view"
                              onClick={() => setViewingRx(rx)}
                            >
                              <Eye size={14} /> View
                            </button>
                            {canWriteRx && (
                              <>
                                <button
                                  type="button"
                                  className="btn-edit"
                                  onClick={() => openEditRx(rx)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn-delete"
                                  onClick={() => handleDeleteRx(rx)}
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <Pagination
              page={rxPage}
              count={rxCount}
              hasNext={rxHasNext}
              hasPrev={rxHasPrev}
              onPageChange={setRxPage}
            />
          </>
        )}
      </div>

      {/* ==================== MODAL: ADD / EDIT MEDICINE ==================== */}
      <Modal
        isOpen={medModalOpen}
        title={editingMedId ? "Edit Medicine" : "Add Medicine"}
        onClose={() => setMedModalOpen(false)}
      >
        {medFormError && <div className="alert-error">{medFormError}</div>}
        <form onSubmit={handleMedSubmit} className="modal-form">
          <div className="form-grid-2">
            <div className="form-group">
              <label>Medicine Name *</label>
              <input
                type="text"
                value={medForm.name}
                onChange={(e) =>
                  setMedForm({ ...medForm, name: e.target.value })
                }
                placeholder="e.g., Ecosprin 75mg"
                required
              />
            </div>
            <div className="form-group">
              <label>Generic Name</label>
              <input
                type="text"
                value={medForm.generic_name}
                onChange={(e) =>
                  setMedForm({ ...medForm, generic_name: e.target.value })
                }
                placeholder="e.g., Aspirin"
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Category *</label>
              <select
                value={medForm.category}
                onChange={(e) =>
                  setMedForm({ ...medForm, category: e.target.value })
                }
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Unit Price (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={medForm.unit_price}
                onChange={(e) =>
                  setMedForm({ ...medForm, unit_price: e.target.value })
                }
                required
              />
            </div>
          </div>

          <div className="form-grid-3">
            <div className="form-group">
              <label>Stock Qty *</label>
              <input
                type="number"
                min="0"
                value={medForm.stock_quantity}
                onChange={(e) =>
                  setMedForm({ ...medForm, stock_quantity: e.target.value })
                }
                required
              />
            </div>
            <div className="form-group">
              <label>Reorder Level *</label>
              <input
                type="number"
                min="0"
                value={medForm.reorder_level}
                onChange={(e) =>
                  setMedForm({ ...medForm, reorder_level: e.target.value })
                }
                required
              />
            </div>
            <div className="form-group">
              <label>Expiry Date</label>
              <input
                type="date"
                value={medForm.expiry_date}
                onChange={(e) =>
                  setMedForm({ ...medForm, expiry_date: e.target.value })
                }
              />
            </div>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={medForm.is_active}
              onChange={(e) =>
                setMedForm({ ...medForm, is_active: e.target.checked })
              }
            />
            <span>Active in pharmacy catalog</span>
          </label>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-outline"
              onClick={() => setMedModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={savingMed}>
              {savingMed ? "Saving..." : editingMedId ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ==================== MODAL: CREATE / EDIT PRESCRIPTION ==================== */}
      <Modal
        isOpen={rxModalOpen}
        title={
          editingRxId ? `Edit Prescription #${editingRxId}` : "New Prescription"
        }
        onClose={() => setRxModalOpen(false)}
      >
        {rxFormError && <div className="alert-error">{rxFormError}</div>}
        <form onSubmit={handleRxSubmit} className="modal-form">
          {!editingRxId && (
            <div className="form-group">
              <label>Confirmed / Completed Appointment *</label>
              <select
                value={rxForm.appointment}
                onChange={(e) =>
                  setRxForm({ ...rxForm, appointment: e.target.value })
                }
                required
              >
                <option value="">Select appointment</option>
                {eligibleAppointments.map((appt) => (
                  <option key={appt.id} value={appt.id}>
                    #{appt.id} — {appt.patient_name} with {appt.doctor_name} (
                    {appt.appointment_date}, {appt.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label>Diagnosis *</label>
            <textarea
              rows={2}
              value={rxForm.diagnosis}
              onChange={(e) =>
                setRxForm({ ...rxForm, diagnosis: e.target.value })
              }
              required
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Advice</label>
              <input
                type="text"
                value={rxForm.advice}
                onChange={(e) =>
                  setRxForm({ ...rxForm, advice: e.target.value })
                }
                placeholder="Diet, rest, precautions..."
              />
            </div>
            <div className="form-group">
              <label>Follow-up Date</label>
              <input
                type="date"
                value={rxForm.follow_up_date}
                onChange={(e) =>
                  setRxForm({ ...rxForm, follow_up_date: e.target.value })
                }
              />
            </div>
          </div>

          {/* Dynamic Medicine Rows */}
          <div className="rx-items-section">
            <div className="section-header" style={{ marginBottom: "10px" }}>
              <label style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                Prescribed Medicines *
              </label>
              <button
                type="button"
                className="btn-outline"
                onClick={addRxItem}
              >
                + Add Medicine
              </button>
            </div>

            {rxForm.items.map((item, idx) => (
              <div key={idx} className="rx-item-card">
                <div className="rx-item-top">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Medicine *</label>
                    <select
                      value={item.medicine}
                      onChange={(e) =>
                        updateRxItem(idx, "medicine", e.target.value)
                      }
                      required
                    >
                      <option value="">Select medicine</option>
                      {allMedicines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} — ₹{m.unit_price} (Stock: {m.stock_quantity})
                        </option>
                      ))}
                    </select>
                  </div>

                  {rxForm.items.length > 1 && (
                    <button
                      type="button"
                      className="btn-icon-danger"
                      onClick={() => removeRxItem(idx)}
                      title="Remove item"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                <div className="form-grid-3">
                  <div className="form-group">
                    <label>Dosage *</label>
                    <input
                      type="text"
                      value={item.dosage}
                      onChange={(e) =>
                        updateRxItem(idx, "dosage", e.target.value)
                      }
                      placeholder="e.g., 1-0-1"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Days *</label>
                    <input
                      type="number"
                      min="1"
                      value={item.duration_days}
                      onChange={(e) =>
                        updateRxItem(idx, "duration_days", e.target.value)
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Qty *</label>
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) =>
                        updateRxItem(idx, "quantity", e.target.value)
                      }
                      required
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: "8px" }}>
                  <input
                    type="text"
                    value={item.instructions}
                    onChange={(e) =>
                      updateRxItem(idx, "instructions", e.target.value)
                    }
                    placeholder="Instructions (e.g., After meals)"
                  />
                </div>
              </div>
            ))}

            <div className="rx-total-bar">
              <span>Estimated Medicine Cost:</span>
              <strong>₹{estimatedTotal.toFixed(2)}</strong>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-outline"
              onClick={() => setRxModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={savingRx}>
              {savingRx ? "Saving..." : editingRxId ? "Update Rx" : "Create Rx"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ==================== MODAL: VIEW PRESCRIPTION ==================== */}
      <Modal
        isOpen={Boolean(viewingRx)}
        title={`Prescription #${viewingRx?.id} (Appt #${viewingRx?.appointment})`}
        onClose={() => setViewingRx(null)}
      >
        {viewingRx && (
          <div className="rx-detail">
            <div className="detail-grid">
              <div>
                <small className="text-muted">Patient</small>
                <div className="font-medium">{viewingRx.patient_name}</div>
              </div>
              <div>
                <small className="text-muted">Doctor</small>
                <div className="font-medium">{viewingRx.doctor_name}</div>
              </div>
              <div>
                <small className="text-muted">Visit Date</small>
                <div>{viewingRx.appointment_date}</div>
              </div>
              <div>
                <small className="text-muted">Follow-up</small>
                <div>{viewingRx.follow_up_date || "None"}</div>
              </div>
            </div>

            <div style={{ margin: "14px 0" }}>
              <small className="text-muted">Diagnosis</small>
              <p className="font-medium">{viewingRx.diagnosis}</p>
              {viewingRx.advice && (
                <>
                  <small className="text-muted">Advice</small>
                  <p>{viewingRx.advice}</p>
                </>
              )}
            </div>

            <table className="data-table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Dosage</th>
                  <th>Qty</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {viewingRx.items?.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="font-medium">{item.medicine_name}</div>
                      {item.instructions && (
                        <small className="text-muted">{item.instructions}</small>
                      )}
                    </td>
                    <td>
                      {item.dosage} ({item.duration_days}d)
                    </td>
                    <td>{item.quantity}</td>
                    <td className="font-medium">₹{item.line_total}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="rx-total-bar" style={{ marginTop: "14px" }}>
              <span>Total Medicine Cost:</span>
              <strong>₹{viewingRx.estimated_medicine_cost}</strong>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}