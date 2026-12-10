// Payment settlement logic.
// A member owes `fee_amount` for the current billing cycle
// [cycle_start_date, next_due_date]. Payments whose period overlaps the
// current cycle count toward it. balance = fee - paid_in_cycle.
// balance == 0 -> "settled"; balance > 0 -> "partial" (or "unpaid" if 0 paid);
// balance > 0 after next_due_date -> overdue.
const db = require("../db");
function paidInCycle(member) {
  const row = db.prepare(
    `SELECT COALESCE(SUM(amount),0) AS s FROM payments
     WHERE member_id = ? AND payment_date >= ?`
  ).get(member.id, member.cycle_start_date);
  return row.s;
}
function computeSettlement(member) {
  const paid = paidInCycle(member);
  const fee = Number(member.fee_amount) || 0;
  const balance = Math.max(0, Math.round((fee - paid) * 100) / 100);
  const today = new Date().toISOString().slice(0, 10);
  const isOverdue = balance > 0 && member.next_due_date < today && member.status !== "cancelled";
  const status = balance === 0 ? "settled" : paid === 0 ? "unpaid" : "partial";
  return { total_paid_in_cycle: paid, balance_due: balance, settlement_status: status, is_overdue: isOverdue };
}
function withSettlement(member) {
  if (!member) return member;
  return { ...member, ...computeSettlement(member) };
}
module.exports = { computeSettlement, withSettlement, paidInCycle };
