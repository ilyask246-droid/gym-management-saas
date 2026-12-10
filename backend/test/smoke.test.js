// Smoke test: boots the API on a test port and checks core flows. Run: npm test
const { spawn } = require("child_process");
const PORT = 4199, BASE = `http://localhost:${PORT}/api`;
const wait = ms => new Promise(r => setTimeout(r, ms));
async function main() {
  const srv = spawn("node", ["src/server.js"], { env: { ...process.env, PORT, JWT_SECRET: "test-secret" }, stdio: "ignore" });
  let fails = 0; const check = (name, ok) => { console.log((ok ? "PASS" : "FAIL") + " " + name); if (!ok) fails++; };
  try {
    await wait(1500);
    const login = await (await fetch(BASE + "/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@powerhouse.com", password: "admin123" }) })).json();
    check("login", !!login.token);
    const H = { Authorization: "Bearer " + login.token, "Content-Type": "application/json" };
    const m10 = await (await fetch(BASE + "/members?page=1&limit=10", { headers: H })).json();
    check("pagination limit=10", m10.data.length === 10 && m10.meta.total >= 28);
    const m100 = await (await fetch(BASE + "/members?page=1&limit=100", { headers: H })).json();
    check("pagination limit=100", m100.data.length >= 28 && m100.meta.limit === 100);
    const mOver = await (await fetch(BASE + "/members?page=1&limit=500", { headers: H })).json();
    check("pagination clamp to 100", mOver.meta.limit === 100);
    const created = await (await fetch(BASE + "/members", { method: "POST", headers: H, body: JSON.stringify({ full_name: "Smoke Test Member", phone: "0300-111", fee_amount: 3000, join_date: "2026-12-01" }) })).json();
    check("create member", !!created.id);
    const edited = await (await fetch(BASE + "/members/" + created.id, { method: "PUT", headers: H, body: JSON.stringify({ phone: "0300-222", fee_amount: 3500 }) })).json();
    check("edit member diff", edited.changes && edited.changes.length === 2);
    const hist = await (await fetch(BASE + "/members/" + created.id + "/history", { headers: H })).json();
    check("audit history old->new + who + when", hist.data.some(h => h.field_name === "phone" && h.old_value === "0300-111" && h.new_value === "0300-222" && h.changed_by_name && h.created_at));
    const p1 = await (await fetch(BASE + "/payments", { method: "POST", headers: H, body: JSON.stringify({ member_id: created.id, amount: 1500, method: "cash", payment_date: "2026-12-02" }) })).json();
    check("partial payment balance", p1.member.balance_due === 2000 && p1.member.settlement_status === "partial");
    const p2 = await (await fetch(BASE + "/payments", { method: "POST", headers: H, body: JSON.stringify({ member_id: created.id, amount: 2000, method: "bank", payment_date: "2026-12-03" }) })).json();
    check("settlement to zero", p2.member.balance_due === 0 && p2.member.settlement_status === "settled");
    const csv = await (await fetch(BASE + "/exports/members?from=2026-12-01&to=2026-12-01&format=csv", { headers: H })).text();
    check("CSV export in-range only", csv.includes("Smoke Test Member") && csv.trim().split("\n").length >= 2);
    const csvOut = await (await fetch(BASE + "/exports/members?from=2020-01-01&to=2020-01-31&format=csv", { headers: H })).text();
    check("CSV export excludes out-of-range", !csvOut.includes("Smoke Test Member"));
    const xlsx = await fetch(BASE + "/exports/payments?from=2026-12-01&to=2026-12-31&format=xlsx", { headers: H });
    check("XLSX export", xlsx.ok && (xlsx.headers.get("content-type") || "").includes("spreadsheet"));
    const an = await (await fetch(BASE + "/analytics/overview", { headers: H })).json();
    check("analytics overview", an.total_members >= 28 && typeof an.revenue_this_month === "number");
    // Tenant isolation: PowerHouse admin asking for gym 2 must get 403.
    const cross = await fetch(BASE + "/members?gym_id=2", { headers: H });
    check("tenant isolation 403", cross.status === 403);
  } finally { srv.kill(); }
  console.log(fails === 0 ? "ALL SMOKE TESTS PASSED" : fails + " FAILURES");
  process.exit(fails ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
