// import { useState } from 'react'
// import heroImg from './assets/hero.png'
// import reactLogo from './assets/react.svg'
// import viteLogo from './assets/vite.svg'
// import './App.css'

// function App() {
//   const [count, setCount] = useState(0)

//   return (
//     <>
//       <section id="center">
//         <div className="hero">
//           <img src={heroImg} className="base" width="170" height="179" alt="" />
//           <img src={reactLogo} className="framework" alt="React logo" />
//           <img src={viteLogo} className="vite" alt="Vite logo" />
//         </div>
//         <div>
//           <h1>Get started</h1>
//           <p>
//             Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
//           </p>
//         </div>
//         <button
//           type="button"
//           className="counter"
//           onClick={() => setCount((count) => count + 1)}
//         >
//           Count is {count}
//         </button>
//       </section>

//       <div className="ticks"></div>

//       <section id="next-steps">
//         <div id="docs">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#documentation-icon"></use>
//           </svg>
//           <h2>Documentation</h2>
//           <p>Your questions, answered</p>
//           <ul>
//             <li>
//               <a href="https://vite.dev/" target="_blank">
//                 <img className="logo" src={viteLogo} alt="" />
//                 Explore Vite
//               </a>
//             </li>
//             <li>
//               <a href="https://react.dev/" target="_blank">
//                 <img className="button-icon" src={reactLogo} alt="" />
//                 Learn more
//               </a>
//             </li>
//           </ul>
//         </div>
//         <div id="social">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#social-icon"></use>
//           </svg>
//           <h2>Connect with us</h2>
//           <p>Join the Vite community</p>
//           <ul>
//             <li>
//               <a href="https://github.com/vitejs/vite" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#github-icon"></use>
//                 </svg>
//                 GitHub
//               </a>
//             </li>
//             <li>
//               <a href="https://chat.vite.dev/" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#discord-icon"></use>
//                 </svg>
//                 Discord
//               </a>
//             </li>
//             <li>
//               <a href="https://x.com/vite_js" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#x-icon"></use>
//                 </svg>
//                 X.com
//               </a>
//             </li>
//             <li>
//               <a href="https://bsky.app/profile/vite.dev" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#bluesky-icon"></use>
//                 </svg>
//                 Bluesky
//               </a>
//             </li>
//           </ul>
//         </div>
//       </section>

//       <div className="ticks"></div>
//       <section id="spacer"></section>
//     </>
//   )
// }

// export default App

// import Billing from "./pages/Billing";
// import Appointments from "./pages/Appointments";
// import Pharmacy from "./pages/Pharmacy";
// import Departments from "./pages/Departments";
// import Doctors from "./pages/Doctors";
// import Patients from "./pages/Patients";
// import Dashboard from "./pages/Dashboard";
// import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
// import { AuthProvider } from "./context/AuthContext";
// import Layout from "./components/Layout";
// import ProtectedRoute from "./components/ProtectedRoute";
// import Login from "./pages/Login";

// function ComingSoon({ title }) {
//   return (
//     <div className="page-card">
//       <h1>{title}</h1>
//       <p style={{ color: "#64748b", marginTop: "8px" }}>
//         This module will be connected in the next step.
//       </p>
//     </div>
//   );
// }

// export default function App() {
//   return (
//     <AuthProvider>
//       <BrowserRouter>
//         <Routes>
//           <Route path="/login" element={<Login />} />

//           <Route
//             element={
//               <ProtectedRoute>
//                 <Layout />
//               </ProtectedRoute>
//             }
//           >
//             {/* <Route
//               path="/"
//               element={
//                 <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
//                   <ComingSoon title="LifeLine Hospital Dashboard" />
//                 </ProtectedRoute>
//               } */}

//             <Route
//               path="/"
//               element={
//                 <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
//                   <Dashboard />
//                 </ProtectedRoute>
//               }

//             />
//             {/* <Route path="/patients" element={<ComingSoon title="Patients List" />} />
//             <Route path="/doctors" element={<ComingSoon title="All Doctors" />} /> */}

//             <Route
//                 path="/patients"
//                 element={
//                   <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
//                     <Patients />
//                   </ProtectedRoute>
//                 }
//             />
//             <Route path="/doctors" element={<Doctors />} />
//             <Route path="/departments" element={<Departments />} />
            

//             <Route
//               path="/users"
//               element={
//                 <ProtectedRoute allowedRoles={["admin"]}>
//                   <ComingSoon title="All Users (Admin)" />
//                 </ProtectedRoute>
//               }
//             />
//             <Route path="/departments" element={<ComingSoon title="Departments" />} />
            
//             {/* <Route path="/appointments" element={<ComingSoon title="Appointments" />} />
//             <Route path="/pharmacy" element={<ComingSoon title="Pharmacy & Prescriptions" />} /> */}

//             <Route
//               path="/appointments"
//               element={
//                 <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
//                   <Appointments />
//                 </ProtectedRoute>
//               }
//             />
//             <Route
//               path="/pharmacy"
//               element={
//                 <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
//                   <Pharmacy />
//                 </ProtectedRoute>
//               }
//             />
//             {/* <Route path="*" element={<NotFound />
//             } /> */}
//             {/* <Route path="/billing" element={<ComingSoon title="Billing & Payments" />} /> */}

//             <Route
//               path="/billing"
//               element={
//                 <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
//                   <Billing />
//                 </ProtectedRoute>
//               }
//             />

//             <Route
//               path="/reports"
//               element={
//                 <ProtectedRoute allowedRoles={["admin"]}>
//                   <ComingSoon title="Reports & Revenue Analytics" />
//                 </ProtectedRoute>
//               }
//             />
//             <Route path="/profile" element={<ComingSoon title="My Profile" />} />
//           </Route>

//           <Route path="*" element={<Navigate to="/" replace />} />
//         </Routes>
//       </BrowserRouter>
//     </AuthProvider>
//   );
// }


import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Patients from "./pages/Patients";
import Doctors from "./pages/Doctors";
import Departments from "./pages/Departments";
import Appointments from "./pages/Appointments";
import Pharmacy from "./pages/Pharmacy";
import Billing from "./pages/Billing";
import Reports from "./pages/Reports";
import Users from "./pages/Users";
import Profile from "./pages/Profile";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/"
              element={
                <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patients"
              element={
                <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
                  <Patients />
                </ProtectedRoute>
              }
            />
            <Route path="/doctors" element={<Doctors />} />
            <Route
              path="/users"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <Users />
                </ProtectedRoute>
              }
            />
            <Route path="/departments" element={<Departments />} />
            <Route
              path="/appointments"
              element={
                <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
                  <Appointments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pharmacy"
              element={
                <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
                  <Pharmacy />
                </ProtectedRoute>
              }
            />
            <Route
              path="/billing"
              element={
                <ProtectedRoute allowedRoles={["admin", "doctor", "receptionist"]}>
                  <Billing />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <Reports />
                </ProtectedRoute>
              }
            />
            <Route path="/profile" element={<Profile />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
