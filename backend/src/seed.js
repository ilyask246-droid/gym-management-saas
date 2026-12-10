// Seed: 3 gyms x 28 members + payments (settled / partial / overdue mix).
// Run: npm run seed   (safe to re-run: it clears existing data first)
const bcrypt = require("bcryptjs");
const db = require("./db");
db.exec("DELETE FROM audit_logs; DELETE FROM payments; DELETE FROM members; DELETE FROM membership_plans; DELETE FROM users; DELETE FROM gyms;");
const hash = p => bcrypt.hashSync(p, 10);
db.prepare("INSERT INTO users (gym_id,name,email,password_hash,role) VALUES (NULL,'SaaS Owner','owner@gymsaas.com',?,'super_admin')").run(hash("owner123"));
const firstNames = ["Ali","Sara","Ahmed","Fatima","Usman","Ayesha","Bilal","Hira","Omar","Zainab","Hassan","Maryam","Yusuf","Noor","Ibrahim","Khadija","Tariq","Amna","Faisal","Sana","Kamran","Iqra","Adnan","Mahnoor","Shahid","Rabia","Noman","Areeba"];
const gymDefs = [
  { name: "PowerHouse Fitness", city: "Lahore", admin: "admin@powerhouse.com" },
  { name: "Iron Paradise Gym", city: "Karachi", admin: "admin@ironparadise.com" },
  { name: "FitLife Studio", city: "Islamabad", admin: "admin@fitlife.com" },
];
function d(offsetDays) { const x = new Date(Date.now() + offsetDays * 864e5); return x.toISOString().slice(0, 10); }
gymDefs.forEach((gd, gi) => {
  const slug = gd.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const g = db.prepare("INSERT INTO gyms (name,slug,owner_name,email,phone,city,address) VALUES (?,?,?,?,?,?,?)")
    .run(gd.name, slug, "Gym Owner " + (gi + 1), gd.admin, "0300-000000" + gi, gd.city, "Main Boulevard, " + gd.city);
  const gymId = g.lastInsertRowid;
  const admin = db.prepare("INSERT INTO users (gym_id,name,email,password_hash,role) VALUES (?,?,?,?,'gym_admin')")
    .run(gymId, gd.name + " Admin", gd.admin, hash("admin123"));
  db.prepare("INSERT INTO users (gym_id,name,email,password_hash,role) VALUES (?,?,?,?,'staff')")
    .run(gymId, "Front Desk", "staff" + (gi + 1) + "@gymsaas.com", hash("staff123"));
  const plans = [];
  [["Monthly", 30, 3000], ["Quarterly", 90, 8000], ["Annual", 365, 25000]].forEach(([n, dur, price]) => {
    plans.push(db.prepare("INSERT INTO membership_plans (gym_id,name,duration_days,price) VALUES (?,?,?,?)").run(gymId, n, dur, price).lastInsertRowid);
  });
  for (let i = 0; i < 28; i++) {
    const planIdx = i % 3;
    const plan = db.prepare("SELECT * FROM membership_plans WHERE id=?").get(plans[planIdx]);
    const joinOffset = -((i * 13) % 150) - 5;               // spread joins over ~5 months
    const join = d(joinOffset);
    const cycleStart = d(-(i % 25));                          // current cycle started recently
    const nextDue = d(plan.duration_days - (i % 25) - (i % 5 === 0 ? plan.duration_days : 0)); // some overdue
    const status = i % 9 === 0 ? "expired" : i % 11 === 0 ? "frozen" : "active";
    const m = db.prepare(`INSERT INTO members (gym_id,plan_id,full_name,email,phone,gender,address,
      emergency_contact_name,emergency_contact_phone,join_date,cycle_start_date,fee_amount,fee_paid_date,next_due_date,status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(gymId, plan.id,
      firstNames[i] + " " + ["Khan","Malik","Sheikh","Butt","Chaudhry"][i % 5],
      firstNames[i].toLowerCase() + (gi * 100 + i) + "@example.com", "03" + (10 + i) + "-12345" + (10 + i),
      i % 2 ? "female" : "male", "Street " + (i + 1) + ", " + gd.city,
      "Emergency " + firstNames[i], "0300-99999" + (10 + i), join, cycleStart, plan.price,
      cycleStart, nextDue, status);
    const memberId = m.lastInsertRowid;
    db.prepare(`INSERT INTO audit_logs (gym_id,member_id,entity_type,entity_id,action,changed_by_user_id,changed_by_name,changed_by_role)
      VALUES (?,?,'member',?,'create',?,?, 'gym_admin')`).run(gymId, memberId, memberId, admin.lastInsertRowid, gd.name + " Admin");
    // Payments: pattern cycles settled / partial / unpaid
    const mode = i % 3;
    const pay = (amount, date, method) => {
      const ins = db.prepare(`INSERT INTO payments (gym_id,member_id,invoice_no,amount,payment_date,method,period_from,period_to,recorded_by)
        VALUES (?,?,?,?,?,?,?,?,?)`).run(gymId, memberId, "INV-" + gymId + "-SEED-" + memberId + "-" + amount, amount, date, method, cycleStart, nextDue, admin.lastInsertRowid);
      return ins.lastInsertRowid;
    };
    if (mode === 0) { // settled in one payment
      const pid = pay(plan.price, cycleStart, ["cash","card","bank"][i % 3]);
      db.prepare("UPDATE payments SET balance_after=0, settlement_status='settled' WHERE id=?").run(pid);
    } else if (mode === 1) { // partial: half now
      const half = Math.round(plan.price / 2);
      const pid = pay(half, cycleStart, "cash");
      db.prepare("UPDATE payments SET balance_after=?, settlement_status='partial' WHERE id=?").run(plan.price - half, pid);
    } // mode 2: unpaid (overdue if past due)
    // Historical payment last month for revenue charts
    pay(plan.price, d(joinOffset + 10), "bank");
    db.prepare("UPDATE payments SET balance_after=0, settlement_status='settled' WHERE member_id=? AND payment_date=?").run(memberId, d(joinOffset + 10));
  }
});
console.log("Seed complete: 3 gyms, 84 members, payments + audit history.");
console.log("Logins: owner@gymsaas.com/owner123 | admin@powerhouse.com/admin123 | admin@ironparadise.com/admin123 | admin@fitlife.com/admin123");
