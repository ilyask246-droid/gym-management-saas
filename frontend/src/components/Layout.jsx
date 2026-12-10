import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { api, setGymId, getGymId } from "../api/client.js";
export default function Layout() {
  const nav = useNavigate();
  const user = JSON.parse(localStorage.getItem("gym_user") || "{}");
  const [gyms, setGyms] = useState([]);
  const [gymId, setLocalGym] = useState(getGymId() || "");
  useEffect(() => {
    api.get("/gyms?limit=100").then(d => {
      setGyms(d.data);
      if (!getGymId() && d.data.length) { setGymId(d.data[0].id); setLocalGym(String(d.data[0].id)); }
    }).catch(() => {});
  }, []);
  function switchGym(id) { setGymId(id); setLocalGym(id); window.location.reload(); }
  function logout() { localStorage.clear(); nav("/login"); }
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="logo">🏋️ GymSaaS</div>
        {user.role === "super_admin" && (
          <select className="gym-switcher" value={gymId} onChange={e => switchGym(e.target.value)}>
            {gyms.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )}
        <nav>
          <NavLink to="/">📊 Dashboard</NavLink>
          <NavLink to="/members">👥 Members</NavLink>
          <NavLink to="/payments">💳 Payments</NavLink>
          <NavLink to="/finance">💰 Finance</NavLink>
          <NavLink to="/exports">⬇️ Exports</NavLink>
          {user.role === "super_admin" && <NavLink to="/gyms">🏢 Gyms (Clients)</NavLink>}
        </nav>
        <div className="side-user">
          <div>{user.name}</div><small>{user.role}</small>
          <button onClick={logout}>Logout</button>
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}
