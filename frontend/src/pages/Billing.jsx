import { useEffect, useState } from "react";
import {
  CreditCard,
  Eye,
  Plus,
  Printer,
  Receipt,
  Search,
} from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import Pagination from "../components/Pagination";
import { extractApiError } from "../utils/errors";

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "net_banking", label: "Net Banking" },
  { value: "insurance", label: "Insurance" },
];

const INITIAL_BILL_FORM = {
  appointment: "",
  lab_charges: "0.00",
  other_charges: "0.00",
  discount: "0.00",
  tax_percent: "0.00",
  notes: "",
};

const INITIAL_PAYMENT_FORM = {
  amount: "",
  payment_method: "upi",
  transaction_reference: "",
  notes: "",
};

function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

function formatDateTime(isoString) {
  if (!isoString) return "—";
  return new Date(isoString).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Billing() {
  const { user } = useAuth();
  const canWrite = ["admin", "receptionist"].includes(user?.role);

  const [activeTab, setActiveTab] = useState("bills"); // "bills" | "payments"

  // --- Bills State ---
  const [bills, setBills] = useState([]);
  const [billCount, setBillCount] = useState(0);
  const [billHasNext, setBillHasNext] = useState(false);
  const [billHasPrev, setBillHasPrev] = useState(false);
  const [billPage, setBillPage] = useState(1);
  const [billSearch, setBillSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [billLoading, setBillLoading] = useState(true);
  const [billError, setBillError] = useState("");

  // Bill Create/Edit Modal
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState(null);
  const [billForm, setBillForm] = useState(INITIAL_BILL_FORM);
  const [billFormError, setBillFormError] = useState("");
  const [savingBill, setSavingBill] = useState(false);
  const [eligibleAppointments, setEligibleAppointments] = useState([]);

  // Payment Modal
  const [payingBill, setPayingBill] = useState(null);
  const [paymentForm, setPaymentForm] = useState(INITIAL_PAYMENT_FORM);
  const [paymentFormError, setPaymentFormError] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);

  // Receipt View Modal
  const [viewingBill, setViewingBill] = useState(null);

  // --- Payments Ledger State ---
  const [payments, setPayments] = useState([]);
  const [payCount, setPayCount] = useState(0);
  const [payHasNext, setPayHasNext] = useState(false);
  const [payHasPrev, setPayHasPrev] = useState(false);
  const [payPage, setPayPage] = useState(1);
  const [paySearch, setPaySearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [payLoading, setPayLoading] = useState(true);
  const [payError, setPayError] = useState("");

  const fetchBills = async () => {
    setBillLoading(true);
    setBillError("");
    try {
      const params = { page: billPage };
      if (billSearch.trim()) params.search = billSearch.trim();
      if (statusFilter) params.payment_status = statusFilter;

      const { data } = await api.get("/bills/", { params });
      setBills(data.results || []);
      setBillCount(data.count || 0);
      setBillHasNext(Boolean(data.next));
      setBillHasPrev(Boolean(data.previous));
    } catch (err) {
      setBillError(extractApiError(err, "Failed to load bills."));
    } finally {
      setBillLoading(false);
    }
  };

  const fetchPayments = async () => {
    setPayLoading(true);
    setPayError("");
    try {
      const params = { page: payPage };
      if (paySearch.trim()) params.search = paySearch.trim();
      if (methodFilter) params.payment_method = methodFilter;

      const { data } = await api.get("/payments/", { params });
      setPayments(data.results || []);
      setPayCount(data.count || 0);
      setPayHasNext(Boolean(data.next));
      setPayHasPrev(Boolean(data.previous));
    } catch (err) {
      setPayError(extractApiError(err, "Failed to load payments."));
    } finally {
      setPayLoading(false);
    }
  };

  const fetchEligibleAppointments = async () => {
    try {
      const [confRes, compRes] = await Promise.all([
        api.get("/appointments/", { params: { status: "confirmed" } }),
        api.get("/appointments/", { params: { status: "completed" } }),
      ]);
      setEligibleAppointments([
        ...(confRes.data.results || []),
        ...(compRes.data.results || []),
      ]);
    } catch {
      // Dropdown remains empty on failure
    }
  };

  useEffect(() => {
    fetchBills();
  }, [billPage, billSearch, statusFilter]);

  useEffect(() => {
    if (activeTab === "payments") {
      fetchPayments();
    }
  }, [activeTab, payPage, paySearch, methodFilter]);

  // --- Bill Handlers ---
  const openCreateBill = () => {
    fetchEligibleAppointments();
    setEditingBill(null);
    setBillForm(INITIAL_BILL_FORM);
    setBillFormError("");
    setBillModalOpen(true);
  };

  const openEditBill = (bill) => {
    setEditingBill(bill);
    setBillForm({
      appointment: bill.appointment,
      lab_charges: bill.lab_charges || "0.00",
      other_charges: bill.other_charges || "0.00",
      discount: bill.discount || "0.00",
      tax_percent: bill.tax_percent || "0.00",
      notes: bill.notes || "",
    });
    setBillFormError("");
    setBillModalOpen(true);
  };

  const handleBillSubmit = async (e) => {
    e.preventDefault();
    setSavingBill(true);
    setBillFormError("");
    try {
      const payload = {
        lab_charges: billForm.lab_charges || "0.00",
        other_charges: billForm.other_charges || "0.00",
        discount: billForm.discount || "0.00",
        tax_percent: billForm.tax_percent || "0.00",
        notes: billForm.notes,
      };
      if (editingBill) {
        await api.patch(`/bills/${editingBill.id}/`, payload);
      } else {
        await api.post("/bills/", {
          ...payload,
          appointment: Number(billForm.appointment),
        });
      }
      setBillModalOpen(false);
      fetchBills();
    } catch (err) {
      setBillFormError(extractApiError(err, "Failed to save bill."));
    } finally {
      setSavingBill(false);
    }
  };

  const handleDeleteBill = async (bill) => {
    if (!window.confirm(`Delete invoice ${bill.bill_number}?`)) return;
    setBillError("");
    try {
      await api.delete(`/bills/${bill.id}/`);
      fetchBills();
    } catch (err) {
      setBillError(extractApiError(err, "Cannot delete bill."));
    }
  };

  // --- Payment Handlers ---
  const openPaymentModal = (bill) => {
    setPayingBill(bill);
    setPaymentForm({
      amount: bill.balance_due,
      payment_method: "upi",
      transaction_reference: "",
      notes: "",
    });
    setPaymentFormError("");
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!payingBill) return;
    setSavingPayment(true);
    setPaymentFormError("");
    try {
      await api.post("/payments/", {
        bill: payingBill.id,
        amount: paymentForm.amount,
        payment_method: paymentForm.payment_method,
        transaction_reference: paymentForm.transaction_reference,
        notes: paymentForm.notes,
      });
      setPayingBill(null);
      fetchBills();
      if (activeTab === "payments") {
        fetchPayments();
      }
    } catch (err) {
      setPaymentFormError(extractApiError(err, "Failed to record payment."));
    } finally {
      setSavingPayment(false);
    }
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">
            <Receipt size={26} />
            <span>Billing &amp; Payments</span>
          </h1>
          <p className="page-subtitle">
            Generate appointment invoices, collect partial or full payments, and print receipts
          </p>
        </div>

        {activeTab === "bills" && canWrite && (
          <button
            type="button"
            className="btn-primary btn-icon"
            onClick={openCreateBill}
          >
            <Plus size={18} />
            <span>Generate Bill</span>
          </button>
        )}
      </div>

      <div className="page-card no-print">
        <div className="tab-bar">
          <button
            type="button"
            className={`tab-btn ${activeTab === "bills" ? "active" : ""}`}
            onClick={() => setActiveTab("bills")}
          >
            Invoices
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "payments" ? "active" : ""}`}
            onClick={() => setActiveTab("payments")}
          >
            Payments Ledger
          </button>
        </div>

        {/* ==================== TAB 1: INVOICES ==================== */}
        {activeTab === "bills" && (
          <>
            {billError && <div className="alert-error">{billError}</div>}

            <div className="toolbar">
              <div className="search-input">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search invoice #, patient name, phone..."
                  value={billSearch}
                  onChange={(e) => {
                    setBillSearch(e.target.value);
                    setBillPage(1);
                  }}
                />
              </div>

              <select
                className="filter-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setBillPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="unpaid">Unpaid</option>
                <option value="partial">Partial</option>
                <option value="paid">Paid</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {billLoading ? (
              <p className="empty-state">Loading invoices...</p>
            ) : bills.length === 0 ? (
              <p className="empty-state">No invoices found.</p>
            ) : (
              <div className="table-responsive">
                <table className="data-table styled-table">
                  <thead>
                    <tr>
                      <th>Invoice #</th>
                      <th>Patient &amp; Doctor</th>
                      <th>Charges</th>
                      <th>Total</th>
                      <th>Paid / Due</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills.map((bill) => {
                      const canPay =
                        canWrite &&
                        bill.payment_status !== "cancelled" &&
                        Number(bill.balance_due) > 0;
                      const canEdit =
                        canWrite &&
                        (bill.payment_status === "unpaid" ||
                          bill.payment_status === "partial");

                      return (
                        <tr key={bill.id}>
                          <td>
                            <div className="font-medium">{bill.bill_number}</div>
                            <small className="text-muted">
                              Appt #{bill.appointment}
                            </small>
                          </td>
                          <td>
                            <div className="font-medium">{bill.patient_name}</div>
                            <small className="text-muted">
                              {bill.doctor_name}
                            </small>
                          </td>
                          <td>
                            <small className="text-muted">
                              Consult: ₹{bill.consultation_fee} · Meds: ₹
                              {bill.medicine_charges}
                            </small>
                            {(Number(bill.lab_charges) > 0 ||
                              Number(bill.other_charges) > 0) && (
                              <div>
                                <small className="text-muted">
                                  Lab/Other: ₹
                                  {(
                                    Number(bill.lab_charges) +
                                    Number(bill.other_charges)
                                  ).toFixed(2)}
                                </small>
                              </div>
                            )}
                          </td>
                          <td className="font-medium">
                            {formatINR(bill.total_amount)}
                          </td>
                          <td>
                            <div style={{ color: "#15803d", fontWeight: 600 }}>
                              Paid: {formatINR(bill.paid_amount)}
                            </div>
                            <small
                              style={{
                                color:
                                  Number(bill.balance_due) > 0
                                    ? "#b91c1c"
                                    : "#64748b",
                              }}
                            >
                              Due: {formatINR(bill.balance_due)}
                            </small>
                          </td>
                          <td>
                            <span
                              className={`status-badge status-${bill.payment_status}`}
                            >
                              {bill.payment_status}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions wrap-actions">
                              {canPay && (
                                <button
                                  type="button"
                                  className="btn-sm btn-pay"
                                  onClick={() => openPaymentModal(bill)}
                                >
                                  <CreditCard size={14} /> Pay
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn-sm btn-view"
                                onClick={() => setViewingBill(bill)}
                              >
                                <Eye size={14} /> Receipt
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  className="btn-edit"
                                  onClick={() => openEditBill(bill)}
                                >
                                  Edit
                                </button>
                              )}
                              {canWrite && (
                                <button
                                  type="button"
                                  className="btn-delete"
                                  onClick={() => handleDeleteBill(bill)}
                                >
                                  Delete
                                </button>
                              )}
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
              page={billPage}
              count={billCount}
              hasNext={billHasNext}
              hasPrev={billHasPrev}
              onPageChange={setBillPage}
            />
          </>
        )}

        {/* ==================== TAB 2: PAYMENTS LEDGER ==================== */}
        {activeTab === "payments" && (
          <>
            {payError && <div className="alert-error">{payError}</div>}

            <div className="toolbar">
              <div className="search-input">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search invoice # or transaction ref..."
                  value={paySearch}
                  onChange={(e) => {
                    setPaySearch(e.target.value);
                    setPayPage(1);
                  }}
                />
              </div>

              <select
                className="filter-select"
                value={methodFilter}
                onChange={(e) => {
                  setMethodFilter(e.target.value);
                  setPayPage(1);
                }}
              >
                <option value="">All Payment Methods</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            {payLoading ? (
              <p className="empty-state">Loading payments...</p>
            ) : payments.length === 0 ? (
              <p className="empty-state">No payments recorded yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="data-table styled-table">
                  <thead>
                    <tr>
                      <th>Date &amp; Time</th>
                      <th>Invoice #</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th>Amount</th>
                      <th>Bill Status</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((pay) => (
                      <tr key={pay.id}>
                        <td>{formatDateTime(pay.paid_at)}</td>
                        <td className="font-medium">{pay.bill_number}</td>
                        <td style={{ textTransform: "uppercase" }}>
                          {pay.payment_method.replace("_", " ")}
                        </td>
                        <td>{pay.transaction_reference || "—"}</td>
                        <td
                          className="font-medium"
                          style={{ color: "#15803d" }}
                        >
                          {formatINR(pay.amount)}
                        </td>
                        <td>
                          <span
                            className={`status-badge status-${pay.bill_payment_status}`}
                          >
                            {pay.bill_payment_status}
                          </span>
                        </td>
                        <td>{pay.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <Pagination
              page={payPage}
              count={payCount}
              hasNext={payHasNext}
              hasPrev={payHasPrev}
              onPageChange={setPayPage}
            />
          </>
        )}
      </div>

      {/* ==================== MODAL: GENERATE / EDIT BILL ==================== */}
      <Modal
        isOpen={billModalOpen}
        title={
          editingBill
            ? `Edit Invoice ${editingBill.bill_number}`
            : "Generate New Invoice"
        }
        onClose={() => setBillModalOpen(false)}
      >
        {billFormError && <div className="alert-error">{billFormError}</div>}
        <form onSubmit={handleBillSubmit} className="modal-form">
          {editingBill ? (
            <div className="detail-grid">
              <div>
                <small className="text-muted">Consultation Fee (Locked)</small>
                <div className="font-medium">
                  {formatINR(editingBill.consultation_fee)}
                </div>
              </div>
              <div>
                <small className="text-muted">Medicine Charges (Locked)</small>
                <div className="font-medium">
                  {formatINR(editingBill.medicine_charges)}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="form-group">
                <label>Confirmed / Completed Appointment *</label>
                <select
                  value={billForm.appointment}
                  onChange={(e) =>
                    setBillForm({ ...billForm, appointment: e.target.value })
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
              <p className="text-muted">
                Doctor consultation fee and prescribed medicine charges are
                automatically pulled and snapshotted by the server.
              </p>
            </>
          )}

          <div className="form-grid-2">
            <div className="form-group">
              <label>Lab Charges (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={billForm.lab_charges}
                onChange={(e) =>
                  setBillForm({ ...billForm, lab_charges: e.target.value })
                }
              />
            </div>
            <div className="form-group">
              <label>Other Charges (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={billForm.other_charges}
                onChange={(e) =>
                  setBillForm({ ...billForm, other_charges: e.target.value })
                }
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label>Discount (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={billForm.discount}
                onChange={(e) =>
                  setBillForm({ ...billForm, discount: e.target.value })
                }
              />
            </div>
            <div className="form-group">
              <label>Tax (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={billForm.tax_percent}
                onChange={(e) =>
                  setBillForm({ ...billForm, tax_percent: e.target.value })
                }
              />
            </div>
          </div>

          <div className="form-group">
            <label>Notes</label>
            <textarea
              rows={2}
              value={billForm.notes}
              onChange={(e) =>
                setBillForm({ ...billForm, notes: e.target.value })
              }
              placeholder="e.g., ECG + cardiac consultation + 15-day medicines"
            />
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-outline"
              onClick={() => setBillModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={savingBill}>
              {savingBill
                ? "Saving..."
                : editingBill
                ? "Update Bill"
                : "Generate Bill"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ==================== MODAL: RECORD PAYMENT ==================== */}
      <Modal
        isOpen={Boolean(payingBill)}
        title={`Record Payment — ${payingBill?.bill_number}`}
        onClose={() => setPayingBill(null)}
      >
        {paymentFormError && (
          <div className="alert-error">{paymentFormError}</div>
        )}
        {payingBill && (
          <form onSubmit={handlePaymentSubmit} className="modal-form">
            <div className="detail-grid">
              <div>
                <small className="text-muted">Patient</small>
                <div className="font-medium">{payingBill.patient_name}</div>
              </div>
              <div>
                <small className="text-muted">Invoice Total</small>
                <div className="font-medium">
                  {formatINR(payingBill.total_amount)}
                </div>
              </div>
              <div>
                <small className="text-muted">Already Paid</small>
                <div style={{ color: "#15803d", fontWeight: 600 }}>
                  {formatINR(payingBill.paid_amount)}
                </div>
              </div>
              <div>
                <small className="text-muted">Balance Due</small>
                <div style={{ color: "#b91c1c", fontWeight: 700 }}>
                  {formatINR(payingBill.balance_due)}
                </div>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label>Payment Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={paymentForm.amount}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, amount: e.target.value })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label>Payment Method *</label>
                <select
                  value={paymentForm.payment_method}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      payment_method: e.target.value,
                    })
                  }
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Transaction Reference (UPI / Card / UTR)</label>
              <input
                type="text"
                value={paymentForm.transaction_reference}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    transaction_reference: e.target.value,
                  })
                }
                placeholder="e.g., UPI2026122199881"
              />
            </div>

            <div className="form-group">
              <label>Notes</label>
              <input
                type="text"
                value={paymentForm.notes}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, notes: e.target.value })
                }
                placeholder="e.g., Partial payment at reception"
              />
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-outline"
                onClick={() => setPayingBill(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={savingPayment}
              >
                {savingPayment ? "Recording..." : "Submit Payment"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ==================== MODAL: PRINTABLE RECEIPT ==================== */}
      <Modal
        isOpen={Boolean(viewingBill)}
        title={`Invoice Receipt — ${viewingBill?.bill_number}`}
        onClose={() => setViewingBill(null)}
      >
        {viewingBill && (
          <div className="receipt-box">
            <div className="receipt-header">
              <div>
                <h3>LifeLine Medical Center</h3>
                <small className="text-muted">
                  Official Hospital Billing Receipt
                </small>
              </div>
              <span
                className={`status-badge status-${viewingBill.payment_status}`}
              >
                {viewingBill.payment_status}
              </span>
            </div>

            <div className="detail-grid" style={{ marginBottom: "16px" }}>
              <div>
                <small className="text-muted">Invoice Number</small>
                <div className="font-medium">{viewingBill.bill_number}</div>
              </div>
              <div>
                <small className="text-muted">Issued On</small>
                <div>{formatDateTime(viewingBill.created_at)}</div>
              </div>
              <div>
                <small className="text-muted">Patient</small>
                <div className="font-medium">{viewingBill.patient_name}</div>
              </div>
              <div>
                <small className="text-muted">Consulting Doctor</small>
                <div className="font-medium">{viewingBill.doctor_name}</div>
              </div>
            </div>

            <table className="data-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th style={{ textAlign: "right" }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Doctor Consultation Fee</td>
                  <td style={{ textAlign: "right" }}>
                    {formatINR(viewingBill.consultation_fee)}
                  </td>
                </tr>
                <tr>
                  <td>Pharmacy / Medicine Charges</td>
                  <td style={{ textAlign: "right" }}>
                    {formatINR(viewingBill.medicine_charges)}
                  </td>
                </tr>
                <tr>
                  <td>Lab Charges</td>
                  <td style={{ textAlign: "right" }}>
                    {formatINR(viewingBill.lab_charges)}
                  </td>
                </tr>
                <tr>
                  <td>Other Charges</td>
                  <td style={{ textAlign: "right" }}>
                    {formatINR(viewingBill.other_charges)}
                  </td>
                </tr>
                {Number(viewingBill.discount) > 0 && (
                  <tr>
                    <td>Discount</td>
                    <td style={{ textAlign: "right", color: "#15803d" }}>
                      - {formatINR(viewingBill.discount)}
                    </td>
                  </tr>
                )}
                {Number(viewingBill.tax_amount) > 0 && (
                  <tr>
                    <td>Tax ({viewingBill.tax_percent}%)</td>
                    <td style={{ textAlign: "right" }}>
                      {formatINR(viewingBill.tax_amount)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="receipt-summary">
              <div>
                <span>Grand Total</span>
                <strong>{formatINR(viewingBill.total_amount)}</strong>
              </div>
              <div>
                <span>Total Paid</span>
                <strong style={{ color: "#15803d" }}>
                  {formatINR(viewingBill.paid_amount)}
                </strong>
              </div>
              <div>
                <span>Balance Due</span>
                <strong
                  style={{
                    color:
                      Number(viewingBill.balance_due) > 0
                        ? "#b91c1c"
                        : "#15803d",
                  }}
                >
                  {formatINR(viewingBill.balance_due)}
                </strong>
              </div>
            </div>

            {viewingBill.payments?.length > 0 && (
              <div style={{ marginTop: "16px" }}>
                <small
                  className="text-muted"
                  style={{ display: "block", marginBottom: "6px" }}
                >
                  Payment History
                </small>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th style={{ textAlign: "right" }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewingBill.payments.map((p) => (
                      <tr key={p.id}>
                        <td>{formatDateTime(p.paid_at)}</td>
                        <td style={{ textTransform: "uppercase" }}>
                          {p.payment_method.replace("_", " ")}
                        </td>
                        <td>{p.transaction_reference || "—"}</td>
                        <td
                          className="font-medium"
                          style={{ textAlign: "right" }}
                        >
                          {formatINR(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {viewingBill.notes && (
              <p className="text-muted" style={{ marginTop: "12px" }}>
                <strong>Notes:</strong> {viewingBill.notes}
              </p>
            )}

            <div className="modal-footer no-print">
              <button
                type="button"
                className="btn-outline"
                onClick={() => setViewingBill(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn-primary btn-icon"
                onClick={() => window.print()}
              >
                <Printer size={16} />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}