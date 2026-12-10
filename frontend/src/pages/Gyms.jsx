import { useEffect, useState } from "react";
import { api, setGymId } from "../api/client.js";
import Pagination from "../components/Pagination.jsx";
// Super-admin view: every gym is a separate SaaS client/tenant.
export default function Gyms() {
  const [rows, setRows] = useState([]); const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1); const [limit, setLimit] = useState(10);
  const [form, setForm] = useState({ gym_name: "", owner_name: "", email: "", password: "", city: "", phone: "" });
  const [msg, setMsg] = useState("");
  function load() { api.get(`/gyms?page=${page}&limit=${limit}`).then(d => { setRows(d.data); setMeta(d.meta); }).catch(e => setMsg(e.message)); }
  useEffect(load, [page, limit]);
  async function create(e) {
    e.preventDefault();
    try { await api.post("/auth/register-gym", form); setMsg("New gym client created ✓ (admin login: " + form.email + ")"); load(); }
    catch (ex) { setMsg(ex.message); }
  }
  return (
    <div><h1>Gyms (SaaS Clients) {meta && <span className="muted">({meta.total} total)</span>}</h1>{msg && <div className="notice">{msg}</div>}
      <form className="card form-grid" onSubmit={create}>
        <label>Gym name*<input required value={form.gym_name} onChange={e => setForm({ ...form, gym_name: e.target.value })} /></label>
        <label>Owner name<input value={form.owner_name} onChange={e => setForm({ ...form, owner_name: e.target.value })} /></label>
        <label>Admin email*<input required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
        <label>Admin password*<input required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
        <label>City<input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></label>
        <label>Phone<input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
        <button className="primary">+ Create Gym Client</button>
      </form>
      <div className="card table-wrap"><table>
        <thead><tr><th>#</th><th>Gym</th><th>City</th><th>Owner</th><th>Status</th><th>Total Members</th><th>Active</th><th>Total Revenue</th><th></th></tr></thead>
        <tbody>{rows.map(g => <tr key={g.id}><td>{g.id}</td><td>{g.name}</td><td>{g.city}</td><td>{g.owner_name}</td>
          <td><span className="badge active">{g.status}</span></td><td>{g.total_members}</td><td>{g.active_members}</td>
          <td>Rs {g.total_revenue?.toLocaleString()}</td>
          <td><button onClick={() => { setGymId(g.id); window.location.href = "/"; }}>Open Dashboard →</button></td></tr>)}</tbody>
      </table></div>
      <Pagination meta={meta} onPage={setPage} onLimit={n => { setLimit(n); setPage(1); }} />
    </div>
  );
}
