import { useState } from "react";
import { api } from "../api/client.js";
// Export page: pick a date range + format; ONLY records in that range download.
export default function Exports() {
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthAgo); const [to, setTo] = useState(today);
  const [format, setFormat] = useState("csv"); const [msg, setMsg] = useState("");
  async function dl(kind) {
    setMsg("");
    try {
      const ext = format === "csv" ? "csv" : "xlsx";
      await api.download(`/exports/${kind}?from=${from}&to=${to}&format=${format}`, `${kind}_${from}_to_${to}.${ext}`);
      setMsg(kind + " export downloaded ✓ (only records between " + from + " and " + to + ")");
    } catch (e) { setMsg(e.message); }
  }
  return (
    <div><h1>Export Data</h1>{msg && <div className="notice">{msg}</div>}
      <div className="card">
        <p className="muted">Select a date range and format. Members export filters by <b>join date</b>; payments export filters by <b>payment date</b>. Only records inside the range are included.</p>
        <div className="form-grid">
          <label>From date<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
          <label>To date<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
          <label>Format<select value={format} onChange={e => setFormat(e.target.value)}>
            <option value="csv">CSV</option><option value="xlsx">Excel (XLSX)</option></select></label>
        </div>
        <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
          <button className="primary" onClick={() => dl("members")}>⬇️ Download Members</button>
          <button className="primary" onClick={() => dl("payments")}>⬇️ Download Payments</button>
        </div>
      </div>
    </div>
  );
}
