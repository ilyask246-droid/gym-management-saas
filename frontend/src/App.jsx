import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Members from "./pages/Members.jsx";
import MemberDetail from "./pages/MemberDetail.jsx";
import Payments from "./pages/Payments.jsx";
import Finance from "./pages/Finance.jsx";
import Exports from "./pages/Exports.jsx";
import Gyms from "./pages/Gyms.jsx";
function Protected({ children }) {
  return localStorage.getItem("gym_token") ? children : <Navigate to="/login" />;
}
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/members" element={<Members />} />
        <Route path="/members/:id" element={<MemberDetail />} />
        <Route path="/payments" element={<Payments />} />
        <Route path="/finance" element={<Finance />} />
        <Route path="/exports" element={<Exports />} />
        <Route path="/gyms" element={<Gyms />} />
      </Route>
    </Routes>
  );
}
