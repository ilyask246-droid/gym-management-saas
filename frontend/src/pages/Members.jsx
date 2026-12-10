import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import Pagination from "../components/Pagination.jsx";
export default function Members() {
  const [rows, setRows] = useState([]); const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1); const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState(""); const [status, setStatus] = useState("");
  const [plans, setPlans] = useState([]); const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", plan_id: "", join_date: new Date().toISOString().slice(0, 10), initial_payment: "", emergency_contact_name: "", emergency_contact_phone: "" });
  const [msg, setMsg] = useState("");
  function load() {
    const q = new URLSearchParams({ page, limit });
    if (search) q.set("search", search); if (status) q.set("status", status);
    api.get("/members?" + q).then(d => { setRows(d.data); setMeta(d.meta); }).catch(e => setMsg(e.message));
  }
  useEffect(load, [page, limit, status]);
  useEffect(() => { api.get("/plans").then(d => setPlans(d.data)).catch(() => {}); }, []);
  async function create(e) {
    e.preventDefault();
    try {
      const body = { ...form, plan_id: form.plan_id ? Number(form.plan_id) : undefined, initial_payment: Number(form.initial_payment) || 0 };
      await api.post("/members", body); setShowForm(false); setMsg("Member onboarded ✓"); setPage(1); load();
    } catch (ex) { setMsg(ex.message); }
  }
  return (
    <div>
      <div className="row-between"><h1>Members {meta && <span className="muted">({meta.total} total)</span>}</h1>
        <button className="primary" onClick={() => setShowForm(!showForm)}>+ Onboard Member</button></div>
      {msg && <div className="notice">{msg}</div>}
      {showForm && (
        <form className="card form-grid" onSubmit={create}>
          <label>Full name*<input required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label>
          <label>Email<input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
          <label>Phone<input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
          <label>Plan<select value={form.plan_id} onChange={e => setForm({ ...form, plan_id: e.target.value })}>
            <option value="">Select plan</option>{plans.map(p => <option key={p.id} value={p.id}>{p.name} — Rs {p.price} / {p.duration_days}d</option>)}</select></label>
          <label>Join date<input type="date" value={form.join_date} onChange={e => setForm({ ...form, join_date: e.target.value })} /></label>
          <label>Initial payment (Rs)<input type="number" value={form.initial_payment} onChange={e => setForm({ ...form, initial_payment: e.target.value })} /></label>
          <label>Emergency contact<input value={form.emergency_contact_name} onChange={e => setForm({ ...form, emergency_contact_name: e.target.value })} /></label>
          <label>Emergency phone<input value={form.emergency_contact_phone} onChange={e => setForm({ ...form, emergency_contact_phone: e.target.value })} /></label>
          <button className="primary">Create Member</button>
        </form>
      )}
      <div className="filters">
        <input placeholder="Search name / email / phone…" value={search} onChange={e => setSearch(e.target.value)} />
        <button onClick={() => { setPage(1); load(); }}>Search</button>
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option><option>active</option><option>expired</option><option>frozen</option><option>cancelled</option>
        </select>
      </div>
      <div className="card table-wrap"><table>
        <thead><tr><th>#</th><th>Name</th><th>Phone</th><th>Plan</th><th>Join Date</th><th>Fee</th><th>Fee Paid</th><th>Next Due</th><th>Status</th><th>Settlement</th><th>Balance</th><th></th></tr></thead>
        <tbody>{rows.map(m => (
          <tr key={m.id}><td>{m.id}</td><td><Link to={"/members/" + m.id}>{m.full_name}</Link></td><td>{m.phone}</td>
          <td>{m.plan_name || "-"}</td><td>{m.join_date}</td><td>Rs {m.fee_amount}</td><td>{m.fee_paid_date || "-"}</td>
          <td>{m.next_due_date}</td><td><span className={"badge " + m.status}>{m.status}</span></td>
          <td><span className={"badge " + m.settlement_status}>{m.settlement_status}{m.is_overdue ? " · overdue" : ""}</span></td>
          <td>Rs {m.balance_due}</td><td><Link to={"/members/" + m.id}>View →</Link></td></tr>
        ))}</tbody></table></div>
      <Pagination meta={meta} onPage={setPage} onLimit={n => { setLimit(n); setPage(1); }} />
    </div>
  );
}
