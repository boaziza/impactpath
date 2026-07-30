import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import "./Home.css";

export function Home() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div>
      <section className="hero">
        <div>
          <span className="hero-eyebrow">Built for ALU students</span>
          <h1>Find work that matches your mission, not just your keywords.</h1>
          <p className="hero-lede">
            ImpactPath ranks internships and jobs by how well they align with the impact you want to
            make — your sectors, your skills, your goals — so you spend less time scrolling and more
            time applying to roles that fit.
          </p>
          {!isAuthenticated && (
            <div className="hero-actions">
              <Link to="/register" className="btn btn-primary">
                Get started
              </Link>
              <Link to="/login" className="btn btn-secondary">
                Log in
              </Link>
            </div>
          )}
          {isAuthenticated && user?.role === "STUDENT" && (
            <div className="hero-actions">
              <Link to="/matches" className="btn btn-primary">
                View my matches
              </Link>
            </div>
          )}
          {isAuthenticated && user?.role === "EMPLOYER" && (
            <div className="hero-actions">
              <Link to="/employer" className="btn btn-primary">
                Go to my dashboard
              </Link>
            </div>
          )}
          {isAuthenticated && user?.role === "ADMIN" && (
            <div className="hero-actions">
              <Link to="/admin" className="btn btn-primary">
                Go to admin dashboard
              </Link>
            </div>
          )}
        </div>
        <div className="hero-card" aria-hidden="true">
          <div className="hero-card-row">
            <span className="label">AgriTech Data Analyst Intern</span>
            <span className="score-badge">90<small>match</small></span>
          </div>
          <div className="hero-card-row">
            <span className="label">Clean Energy Product Intern</span>
            <span className="score-badge mid">65<small>match</small></span>
          </div>
          <div className="hero-card-row">
            <span className="label">Community Impact Coordinator</span>
            <span className="score-badge low">53<small>match</small></span>
          </div>
        </div>
      </section>

      <section className="how-it-works">
        <div className="how-step">
          <div className="step-num">01</div>
          <h3>Build a mission profile</h3>
          <p>Your impact goals, target sectors, and skills — not just a resume upload.</p>
        </div>
        <div className="how-step">
          <div className="step-num">02</div>
          <h3>Get ranked matches</h3>
          <p>A weighted scoring engine ranks every opportunity against your profile.</p>
        </div>
        <div className="how-step">
          <div className="step-num">03</div>
          <h3>Apply and track</h3>
          <p>Submit with one click and follow your application status end to end.</p>
        </div>
      </section>
    </div>
  );
}
