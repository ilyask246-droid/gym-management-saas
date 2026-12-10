// Audit diffing: compare old vs new member object field-by-field and write
// one audit_logs row per changed field (old_value -> new_value, who, when).
const db = require("../db");
const TRACKED = ["full_name","email","phone","gender","date_of_birth","address",
  "emergency_contact_name","emergency_contact_phone","plan_id","join_date",
  "fee_amount","fee_paid_date","next_due_date","status","notes"];
function logAudit({ gym_id, member_id, action, field_name=null, old_value=null, new_value=null, user }) {
  db.prepare(`INSERT INTO audit_logs
    (gym_id, member_id, entity_type, entity_id, action, field_name, old_value, new_value,
     changed_by_user_id, changed_by_name, changed_by_role)
    VALUES (?,?, 'member', ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    gym_id, member_id, member_id, action, field_name,
    old_value === null || old_value === undefined ? null : String(old_value),
    new_value === null || new_value === undefined ? null : String(new_value),
    user ? user.id : null, user ? user.name : "system", user ? user.role : "system");
}
function diffAndLog(oldObj, newObj, user) {
  const changes = [];
  for (const f of TRACKED) {
    const o = oldObj[f] === undefined ? null : oldObj[f];
    const n = newObj[f] === undefined ? null : newObj[f];
    if (String(o ?? "") !== String(n ?? "")) {
      logAudit({ gym_id: newObj.gym_id, member_id: newObj.id,
        action: f === "status" ? "status_change" : "update",
        field_name: f, old_value: o, new_value: n, user });
      changes.push({ field: f, old_value: o, new_value: n });
    }
  }
  return changes;
}
module.exports = { logAudit, diffAndLog, TRACKED };
