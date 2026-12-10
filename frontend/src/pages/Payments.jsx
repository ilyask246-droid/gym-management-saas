import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import Pagination from "../components/Pagination.jsx";
export default function Payments() {
  const [rows, setRows] = useState([]); const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1); const [limit, setLimit] = useState(10);
  const [from, setFrom] = useState(""); const [to, setTo] = useState(""); const [method, setMethod] = useState("");
  function load() {
    const q = new URLSearchParams({ page, limit });
    if (from) q.set("from", from); if (to) q.set("to", to); if (method) q.set("method", method);
    api.get("/payments?" + q).then(d => { setRows(d.data); setMeta(d.meta); }).catch(() => {});
  }
  useEffect(load, [page, limit, method]);
  return (
    <div><h1>Payments {meta && <span className="muted">({meta.total} records · Rs {meta.total_amount?.toLocaleString()} total)</span>}</h1>
      <div className="filters">
        <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
        <button onClick={() => { setPage(1); load(); }}>Apply</button>
        <select value={method} onChange={e => setMethod(e.target.value)}><option value="">All methods</option><option>cash</option><option>card</option><option>bank</option><option>online</option></select>
      </div>
      <div className="card table-wrap"><table>
        <thead><tr><th>Invoice</th><th>Member</th><th>Amount</th><th>Date</th><th>Method</th><th>Period</th><th>Balance After</th><th>Settlement</th></tr></thead>
        <tbody>{rows.map(p => <tr key={p.id}><td>{p.invoice_no}</td><td><Link to={"/members/" + p.member_id}>{p.member_name}</Link></td>
          <td>Rs {p.amount}</td><td>{p.payment_date}</td><td>{p.method}</td><td>{p.period_from} → {p.period_to}</td>
          <td>Rs {p.balance_after}</td><td><span className={"badge " + p.settlement_status}>{p.settlement_status}</span></td></tr>)}</tbody>
      </table></div>
      <Pagination meta={meta} onPage={setPage} onLimit={n => { setLimit(n); setPage(1); }} />
    </div>
  );
}
