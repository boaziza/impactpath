import { Route, Routes } from "react-router-dom";
import { Layout } from "./layout/Layout";
import { RequireAuth } from "./auth/RequireAuth";
import { Home } from "./pages/Home";
import { RegisterChoice } from "./pages/RegisterChoice";
import { RegisterStudent } from "./pages/RegisterStudent";
import { RegisterEmployer } from "./pages/RegisterEmployer";
import { RegisterSuccess } from "./pages/RegisterSuccess";
import { VerifyEmail } from "./pages/VerifyEmail";
import { Login } from "./pages/Login";
import { ForgotPassword } from "./pages/ForgotPassword";
import { ResetPassword } from "./pages/ResetPassword";
import { StudentProfile } from "./pages/StudentProfile";

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/register" element={<RegisterChoice />} />
        <Route path="/register/student" element={<RegisterStudent />} />
        <Route path="/register/employer" element={<RegisterEmployer />} />
        <Route path="/register/success" element={<RegisterSuccess />} />
        <Route path="/verify" element={<VerifyEmail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/password/forgot" element={<ForgotPassword />} />
        <Route path="/password/reset" element={<ResetPassword />} />
        <Route
          path="/profile"
          element={
            <RequireAuth role="STUDENT">
              <StudentProfile />
            </RequireAuth>
          }
        />
      </Route>
    </Routes>
  );
}

export default App;
