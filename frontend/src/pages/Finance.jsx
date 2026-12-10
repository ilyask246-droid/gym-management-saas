import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { api } from "../api/client.js";
export default function Finance() {
  const [f, setF] = useState(null); const [rev, setRev] = useState([]);
  const [plans, setPlans] = useState([]); const [plan, setPlan] = useState({ name: "", duration_days: 30, price: "" });
  const [msg, setMsg] = useState("");
  function load() {
    api.get("/analytics/finance").then(setF).catch(() => {});
    api.get("/analytics/revenue-by-month").then(d => setRev(d.data)).catch(() => {});
    api.get("/plans").then(d => setPlans(d.data)).catch(() => {});
  }
  useEffect(load, []);
  async function addPlan(e) { e.preventDefault(); try { await api.post("/plans", { ...plan, price: Number(plan.price), duration_days: Number(plan.duration_days) }); setMsg("Plan added ✓"); load(); } catch (ex) { setMsg(ex.message); } }
  if (!f) return <p>Loading finance…</p>;
  return (
    <div><h1>Gym Finance</h1>{msg && <div className="notice">{msg}</div>}
      <div className="kpi-grid">
        <div className="card kpi"><div className="kpi-value">Rs {f.revenue_today.toLocaleString()}</div><div className="muted">Revenue Today</div></div>
        <div className="card kpi"><div className="kpi-value">Rs {f.revenue_this_month.toLocaleString()}</div><div className="muted">Revenue This Month</div></div>
        <div className="card kpi"><div className="kpi-value">Rs {f.revenue_total.toLocaleString()}</div><div className="muted">Total Revenue</div></div>
      </div>
      <div className="grid-2">
        <div className="card"><h3>Revenue by Month</h3><ResponsiveContainer width="100%" height={240}><BarChart data={rev}><XAxis dataKey="month" /><YAxis /><Tooltip /><Bar dataKey="revenue" fill="#00b894" /></BarChart></ResponsiveContainer></div>
        <div className="card"><h3>Revenue by Method</h3>
          {f.by_method.map(m => <div key={m.method} className="row-between"><span>{m.method} ({m.count} payments)</span><b>Rs {m.total.toLocaleString()}</b></div>)}
          <h3 style={{ marginTop: 16 }}>Recent Payments</h3>
          {f.recent_payments.map(p => <div key={p.id} className="row-between"><span>{p.member_name} · {p.payment_date}</span><span>Rs {p.amount}</span></div>)}
        </div>
        <div className="card"><h3>Membership Plans</h3>
          {plans.map(p => <div key={p.id} className="row-between"><span>{p.name} — {p.duration_days} days</span><b>Rs {p.price}</b></div>)}
          <form className="form-grid" onSubmit={addPlan} style={{ marginTop: 12 }}>
            <label>Plan name<input required value={plan.name} onChange={e => setPlan({ ...plan, name: e.target.value })} /></label>
            <label>Duration (days)<input type="number" value={plan.duration_days} onChange={e => setPlan({ ...plan, duration_days: e.target.value })} /></label>
            <label>Price (Rs)<input type="number" required value={plan.price} onChange={e => setPlan({ ...plan, price: e.target.value })} /></label>
            <button className="primary">Add Plan</button>
          </form>
        </div>
      </div>
    </div>
  );
}
