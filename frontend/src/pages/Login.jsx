import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
export default function Login() {
  const [email, setEmail] = useState("admin@powerhouse.com");
  const [password, setPassword] = useState("admin123");
  const [err, setErr] = useState("");
  const nav = useNavigate();
  async function submit(e) {
    e.preventDefault(); setErr("");
    try {
      const d = await api.post("/auth/login", { email, password });
      localStorage.setItem("gym_token", d.token);
      localStorage.setItem("gym_user", JSON.stringify(d.user));
      localStorage.removeItem("gym_selected_id");
      nav("/");
    } catch (ex) { setErr(ex.message); }
  }
  return (
    <div className="login-wrap"><form className="card login-card" onSubmit={submit}>
      <h1>🏋️ GymSaaS</h1><p className="muted">Gym Management SaaS — sign in</p>
      {err && <div className="error">{err}</div>}
      <label>Email<input value={email} onChange={e => setEmail(e.target.value)} required /></label>
      <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
      <button className="primary">Login</button>
      <div className="demo-box">
        <b>Demo logins</b>
        <div>SaaS Owner: owner@gymsaas.com / owner123</div>
        <div>Gym Admin: admin@powerhouse.com / admin123</div>
        <div>Staff: staff1@gymsaas.com / staff123</div>
      </div>
    </form></div>
  );
}
