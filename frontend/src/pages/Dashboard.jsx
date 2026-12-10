import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from "recharts";
import { api } from "../api/client.js";
const COLORS = ["#6c5ce7", "#00b894", "#fdcb6e", "#e17055", "#0984e3"];
export default function Dashboard() {
  const [o, setO] = useState(null); const [rev, setRev] = useState([]); const [joins, setJoins] = useState([]);
  const [plans, setPlans] = useState([]); const [expiring, setExpiring] = useState([]); const [overdue, setOverdue] = useState([]);
  useEffect(() => {
    api.get("/analytics/overview").then(setO).catch(() => {});
    api.get("/analytics/revenue-by-month").then(d => setRev(d.data)).catch(() => {});
    api.get("/analytics/joins-by-month").then(d => setJoins(d.data)).catch(() => {});
    api.get("/analytics/plan-distribution").then(d => setPlans(d.data)).catch(() => {});
    api.get("/analytics/expiring?days=7").then(d => setExpiring(d.data)).catch(() => {});
    api.get("/analytics/overdue").then(d => setOverdue(d.data)).catch(() => {});
  }, []);
  if (!o) return <p>Loading dashboard…</p>;
  const kpis = [
    ["Total Members", o.total_members], ["Active", o.active_members], ["Expired", o.expired_members],
    ["Revenue This Month", "Rs " + o.revenue_this_month.toLocaleString()],
    ["Total Revenue", "Rs " + o.total_revenue.toLocaleString()],
    ["New Joins (Month)", o.new_joins_this_month],
    ["Expiring in 7 Days", o.expiring_in_7_days], ["Overdue", o.overdue_count],
    ["Outstanding Balance", "Rs " + o.outstanding_balance.toLocaleString()],
  ];
  return (
    <div>
      <h1>Dashboard</h1>
      <div className="kpi-grid">{kpis.map(([l, v]) => <div className="card kpi" key={l}><div className="kpi-value">{v}</div><div className="muted">{l}</div></div>)}</div>
      <div className="grid-2">
        <div className="card"><h3>Revenue by Month</h3>
          <ResponsiveContainer width="100%" height={240}><BarChart data={rev}><XAxis dataKey="month" /><YAxis /><Tooltip /><Bar dataKey="revenue" fill="#6c5ce7" /></BarChart></ResponsiveContainer></div>
        <div className="card"><h3>New Joins by Month</h3>
          <ResponsiveContainer width="100%" height={240}><LineChart data={joins}><XAxis dataKey="month" /><YAxis /><Tooltip /><Line dataKey="joins" stroke="#00b894" strokeWidth={2} /></LineChart></ResponsiveContainer></div>
        <div className="card"><h3>Plan Distribution</h3>
          <ResponsiveContainer width="100%" height={240}><PieChart><Pie data={plans} dataKey="members" nameKey="plan" label>
            {plans.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div>
        <div className="card"><h3>Expiring in 7 Days ({expiring.length})</h3>
          {expiring.slice(0, 6).map(m => <div key={m.id} className="row-between"><Link to={"/members/" + m.id}>{m.full_name}</Link><span>{m.next_due_date}</span></div>)}
          <h3 style={{ marginTop: 16 }}>Overdue Payments ({overdue.length})</h3>
          {overdue.slice(0, 6).map(m => <div key={m.id} className="row-between"><Link to={"/members/" + m.id}>{m.full_name}</Link><span className="badge red">Rs {m.balance_due} due</span></div>)}
        </div>
      </div>
    </div>
  );
}
