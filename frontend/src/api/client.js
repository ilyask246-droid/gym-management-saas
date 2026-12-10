// API client: attaches JWT + selected gym (X-Gym-Id) to every request.
const BASE = import.meta.env.VITE_API_URL || "/api";
export function getToken() { return localStorage.getItem("gym_token"); }
export function getGymId() { return localStorage.getItem("gym_selected_id"); }
export function setGymId(id) { id ? localStorage.setItem("gym_selected_id", id) : localStorage.removeItem("gym_selected_id"); }
async function request(path, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
  const t = getToken(); if (t) headers.Authorization = "Bearer " + t;
  const g = getGymId(); if (g) headers["X-Gym-Id"] = g;
  const res = await fetch(BASE + path, { ...opts, headers });
  if (res.status === 401) { localStorage.removeItem("gym_token"); window.location.href = "/login"; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
export const api = {
  get: p => request(p),
  post: (p, body) => request(p, { method: "POST", body: JSON.stringify(body) }),
  put: (p, body) => request(p, { method: "PUT", body: JSON.stringify(body) }),
  del: p => request(p, { method: "DELETE" }),
  // File download (CSV/XLSX exports) with auth headers.
  async download(path, filename) {
    const headers = {}; const t = getToken(); if (t) headers.Authorization = "Bearer " + t;
    const g = getGymId(); if (g) headers["X-Gym-Id"] = g;
    const res = await fetch(BASE + path, { headers });
    if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || "Export failed"); }
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    URL.revokeObjectURL(a.href);
  }
};
