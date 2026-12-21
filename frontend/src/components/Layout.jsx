import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  Building2,
  CalendarDays,
  FileBarChart2,
  LogOut,
  Pill,
  Receipt,
  Stethoscope,
  UserCircle,
  Users,
  UserCog,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const navItems = [
    { to: "/", label: "Dashboard", icon: Activity, roles: ["admin", "doctor", "receptionist"] },
    { to: "/patients", label: "Patients", icon: Users, roles: ["admin", "doctor", "receptionist"] },
    { to: "/doctors", label: "All Doctors", icon: Stethoscope, roles: ["admin", "doctor", "receptionist", "patient"] },
    { to: "/users", label: "All Users", icon: UserCog, roles: ["admin"] },
    { to: "/departments", label: "Departments", icon: Building2, roles: ["admin", "doctor", "receptionist", "patient"] },
    { to: "/appointments", label: "Appointments", icon: CalendarDays, roles: ["admin", "doctor", "receptionist"] },
    { to: "/pharmacy", label: "Pharmacy", icon: Pill, roles: ["admin", "doctor", "receptionist"] },
    { to: "/billing", label: "Billing", icon: Receipt, roles: ["admin", "doctor", "receptionist"] },
    { to: "/reports", label: "Reports", icon: FileBarChart2, roles: ["admin"] },
    { to: "/profile", label: "Profile", icon: UserCircle, roles: ["admin", "doctor", "receptionist", "patient"] },
  ];

  const visibleNavItems = navItems.filter((item) => item.roles.includes(user?.role));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h2>LifeLine Medical Center</h2>
        </div>

        <nav className="sidebar-nav">
          {visibleNavItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                isActive ? "nav-item active" : "nav-item"
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-badge">
            <div className="user-name">
              {user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}
            </div>
            <span className={`role-pill role-${user?.role}`}>{user?.role}</span>
          </div>
          <button type="button" className="btn-logout" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}