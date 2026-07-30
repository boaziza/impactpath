import { Route, Routes } from "react-router-dom";
import { Layout } from "./layout/Layout";
import { RequireAuth } from "./auth/RequireAuth";
import { Home } from "./pages/Home";
import { RegisterChoice } from "./pages/RegisterChoice";
import { RegisterStudent } from "./pages/RegisterStudent";
import { RegisterEmployer } from "./pages/RegisterEmployer";
import { RegisterStaff } from "./pages/RegisterStaff";
import { RegisterSuccess } from "./pages/RegisterSuccess";
import { VerifyEmail } from "./pages/VerifyEmail";
import { Login } from "./pages/Login";
import { ForgotPassword } from "./pages/ForgotPassword";
import { ResetPassword } from "./pages/ResetPassword";
import { StudentProfile } from "./pages/StudentProfile";
import { Matches } from "./pages/Matches";
import { MyApplications } from "./pages/MyApplications";
import { EmployerDashboard } from "./pages/EmployerDashboard";
import { PostOpportunity } from "./pages/PostOpportunity";
import { OpportunityApplicants } from "./pages/OpportunityApplicants";
import { AdminDashboard } from "./pages/AdminDashboard";
import { Notifications } from "./pages/Notifications";

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />

        {/* Auth */}
        <Route path="/register" element={<RegisterChoice />} />
        <Route path="/register/student" element={<RegisterStudent />} />
        <Route path="/register/employer" element={<RegisterEmployer />} />
        <Route path="/register/staff" element={<RegisterStaff />} />
        <Route path="/register/success" element={<RegisterSuccess />} />
        <Route path="/verify" element={<VerifyEmail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/password/forgot" element={<ForgotPassword />} />
        <Route path="/password/reset" element={<ResetPassword />} />

        {/* Student */}
        <Route path="/profile" element={<RequireAuth role="STUDENT"><StudentProfile /></RequireAuth>} />
        <Route path="/matches" element={<RequireAuth role="STUDENT"><Matches /></RequireAuth>} />
        <Route path="/applications" element={<RequireAuth role="STUDENT"><MyApplications /></RequireAuth>} />

        {/* Employer */}
        <Route path="/employer" element={<RequireAuth role="EMPLOYER"><EmployerDashboard /></RequireAuth>} />
        <Route path="/employer/post" element={<RequireAuth role="EMPLOYER"><PostOpportunity /></RequireAuth>} />
        <Route path="/employer/opportunities/:id" element={<RequireAuth role="EMPLOYER"><OpportunityApplicants /></RequireAuth>} />

        {/* Admin */}
        <Route path="/admin" element={<RequireAuth role="ADMIN"><AdminDashboard /></RequireAuth>} />

        {/* Any authenticated user */}
        <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
      </Route>
    </Routes>
  );
}

export default App;
