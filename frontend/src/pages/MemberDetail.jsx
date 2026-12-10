import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api/client.js";
export default function MemberDetail() {
  const { id } = useParams();
  const [m, setM] = useState(null); const [history, setHistory] = useState([]);
  const [form, setForm] = useState({}); const [pay, setPay] = useState({ amount: "", method: "cash", payment_date: new Date().toISOString().slice(0, 10) });
  const [msg, setMsg] = useState("");
  function load() {
    api.get("/members/" + id).then(d => { setM(d); setForm(d); }).catch(e => setMsg(e.message));
    api.get("/members/" + id + "/history?limit=100").then(d => setHistory(d.data)).catch(() => {});
  }
  useEffect(load, [id]);
  async function save(e) {
    e.preventDefault();
    try { const d = await api.put("/members/" + id, form); setMsg("Saved. " + (d.changes?.length || 0) + " field(s) changed — see History."); load(); }
    catch (ex) { setMsg(ex.message); }
  }
  async function recordPay(e) {
    e.preventDefault();
    try { const d = await api.post("/payments", { member_id: Number(id), amount: Number(pay.amount), method: pay.method, payment_date: pay.payment_date });
      setMsg("Payment recorded: " + d.payment.invoice_no + " — settlement: " + d.member.settlement_status + ", balance Rs " + d.member.balance_due); load(); }
    catch (ex) { setMsg(ex.message); }
  }
  async function renew() { try { await api.post("/members/" + id + "/renew", { amount: Number(pay.amount) || 0, method: pay.method }); setMsg("Membership renewed ✓"); load(); } catch (ex) { setMsg(ex.message); } }
  if (!m) return <p>{msg || "Loading member…"}</p>;
  const F = (label, key, type = "text") => (
    <label>{label}<input type={type} value={form[key] ?? ""} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>
  );
  return (
    <div>
      <Link to="/members">← Back to members</Link>
      <h1>{m.full_name} <span className={"badge " + m.status}>{m.status}</span> <span className={"badge " + m.settlement_status}>{m.settlement_status}</span></h1>
      {msg && <div className="notice">{msg}</div>}
      <div className="grid-2">
        <div className="card"><h3>Member Details (admin can edit)</h3>
          <form className="form-grid" onSubmit={save}>
            {F("Full name", "full_name")}{F("Email", "email")}{F("Phone", "phone")}{F("Gender", "gender")}
            {F("Date of birth", "date_of_birth", "date")}{F("Address", "address")}
            {F("Emergency contact", "emergency_contact_name")}{F("Emergency phone", "emergency_contact_phone")}
            {F("Join date", "join_date", "date")}{F("Fee amount (Rs)", "fee_amount", "number")}
            {F("Fee paid date", "fee_paid_date", "date")}{F("Next due date", "next_due_date", "date")}
            <label>Status<select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
              <option>active</option><option>expired</option><option>frozen</option><option>cancelled</option></select></label>
            {F("Notes", "notes")}
            <button className="primary">Save Changes</button>
          </form>
          <div className="settlement-box">
            <b>Settlement:</b> Fee Rs {m.fee_amount} · Paid this cycle Rs {m.total_paid_in_cycle} ·
            Balance due <b>Rs {m.balance_due}</b> · {m.settlement_status}{m.is_overdue ? " · OVERDUE" : ""}
          </div>
        </div>
        <div>
          <div className="card"><h3>Record Payment</h3>
            <form className="form-grid" onSubmit={recordPay}>
              <label>Amount (Rs)<input type="number" required value={pay.amount} onChange={e => setPay({ ...pay, amount: e.target.value })} /></label>
              <label>Method<select value={pay.method} onChange={e => setPay({ ...pay, method: e.target.value })}>
                <option>cash</option><option>card</option><option>bank</option><option>online</option></select></label>
              <label>Payment date<input type="date" value={pay.payment_date} onChange={e => setPay({ ...pay, payment_date: e.target.value })} /></label>
              <button className="primary">Record Payment</button>
              <button type="button" onClick={renew}>Renew Membership</button>
            </form>
            <h4>Payments</h4>
            {(m.payments || []).map(p => <div key={p.id} className="row-between"><span>{p.invoice_no} · {p.payment_date} · {p.method}</span><span>Rs {p.amount} ({p.settlement_status}, bal Rs {p.balance_after})</span></div>)}
          </div>
          <div className="card"><h3>History — what was edited, by whom, when</h3>
            <div className="timeline">
              {history.map(h => (
                <div key={h.id} className="timeline-item">
                  <div><b>{h.action}</b>{h.field_name ? " · " + h.field_name : ""}</div>
                  {h.old_value !== null || h.new_value !== null ? <div className="muted">{h.old_value ?? "—"} → {h.new_value ?? "—"}</div> : null}
                  <small>by {h.changed_by_name} ({h.changed_by_role}) · {h.created_at}</small>
                </div>
              ))}
              {history.length === 0 && <p className="muted">No history yet.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
