const express = require("express");
const ExcelJS = require("exceljs");
const db = require("../db");
const { auth, resolveGym, requireGym } = require("../middleware/auth");
const { withSettlement } = require("../utils/settlement");
const r = express.Router();
r.use(auth, resolveGym, requireGym);

// Date-range export: ONLY records inside [from, to] are downloaded.
// format=csv -> .csv ; format=xls|xlsx -> real Excel workbook (exceljs).
function validateRange(req, res) {
  const { from, to } = req.query;
  if (!from || !to) { res.status(400).json({ error: "from and to query params required (YYYY-MM-DD)" }); return null; }
  if (from > to) { res.status(400).json({ error: "from must be <= to" }); return null; }
  return { from, to };
}
function csvEscape(v) {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
async function sendExport(res, rows, columns, format, filenameBase) {
  const fmt = String(format || "csv").toLowerCase();
  if (fmt === "csv") {
    const lines = [columns.join(",")];
    rows.forEach(row => lines.push(columns.map(c => csvEscape(row[c])).join(",")));
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.csv"`);
    return res.send(lines.join("\n"));
  }
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Export");
  ws.columns = columns.map(c => ({ header: c, key: c, width: 18 }));
  ws.getRow(1).font = { bold: true };
  rows.forEach(row => ws.addRow(row));
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.xlsx"`);
  await wb.xlsx.write(res); res.end();
}
r.get("/members", async (req, res) => {
  const range = validateRange(req, res); if (!range) return;
  const rows = db.prepare(`SELECT m.*, p.name AS plan_name FROM members m
    LEFT JOIN membership_plans p ON p.id = m.plan_id
    WHERE m.gym_id = ? AND m.join_date BETWEEN ? AND ? ORDER BY m.join_date`)
    .all(req.gymId, range.from, range.to).map(withSettlement);
  const cols = ["id","full_name","email","phone","gender","plan_name","join_date","fee_amount","fee_paid_date","next_due_date","status","settlement_status","balance_due","emergency_contact_name","emergency_contact_phone"];
  await sendExport(res, rows, cols, req.query.format, `members_${range.from}_to_${range.to}`);
});
r.get("/payments", async (req, res) => {
  const range = validateRange(req, res); if (!range) return;
  const rows = db.prepare(`SELECT p.*, m.full_name AS member_name FROM payments p
    JOIN members m ON m.id = p.member_id
    WHERE p.gym_id = ? AND p.payment_date BETWEEN ? AND ? ORDER BY p.payment_date`)
    .all(req.gymId, range.from, range.to);
  const cols = ["id","invoice_no","member_name","amount","payment_date","method","period_from","period_to","balance_after","settlement_status"];
  await sendExport(res, rows, cols, req.query.format, `payments_${range.from}_to_${range.to}`);
});
module.exports = r;
