import { Link } from "react-router-dom";

export function RegisterChoice() {
  return (
    <div className="form-page">
      <h1>Create your account</h1>
      <p className="form-subtitle">Are you a student, an employer, or ALU staff?</p>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        <Link to="/register/student" className="btn btn-primary">
          I'm an ALU student
        </Link>
        <Link to="/register/employer" className="btn btn-secondary">
          I'm hiring / offering opportunities
        </Link>
        <Link to="/register/staff" className="btn btn-secondary">
          I'm ALU staff
        </Link>
      </div>
      <p className="form-links" style={{ justifyContent: "center", marginTop: "1.5rem" }}>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
