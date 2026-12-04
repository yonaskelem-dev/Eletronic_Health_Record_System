import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import { api } from "./lib/apiClient";
import { LoginPage } from "./features/auth/pages/LoginPage";
import { User } from "./features/auth/types";
import { DashboardPage } from "./features/dashboard/pages/DashboardPage";
import { DoctorsPage } from "./features/doctors/pages/DoctorsPage";
import { NewDoctorPage } from "./features/doctors/pages/NewDoctorPage";
import { PatientsPage } from "./features/patients/pages/PatientsPage";
import { NewPatientPage } from "./features/patients/pages/NewPatientPage";
import { VisitsPage } from "./features/visits/pages/VisitsPage";

function ProtectedApp() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    api<User>("/auth/me")
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  async function logout() {
    await api<void>("/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    navigate("/login");
  }

  if (checking) return <main className="loading">Loading...</main>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="app-shell">
      <aside>
        <h2>
          Black Lion
          <br />
          Hospital
        </h2>
        <nav>
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/doctors">Doctors</NavLink>
          <NavLink to="/patients">Patients</NavLink>
          <NavLink to="/visits">Visits</NavLink>
        </nav>
      </aside>
      <main className="content">
        <header className="app-header">
          <span>Signed in as {user.username}</span>
          <button className="link-button" onClick={logout}>
            Sign out
          </button>
        </header>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/doctors" element={<DoctorsPage />} />
          <Route path="/doctors/new" element={<NewDoctorPage />} />
          <Route path="/patients" element={<PatientsPage />} />
          <Route path="/patients/new" element={<NewPatientPage />} />
          <Route path="/visits" element={<VisitsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/*" element={<ProtectedApp />} />
      </Routes>
    </BrowserRouter>
  );
}
