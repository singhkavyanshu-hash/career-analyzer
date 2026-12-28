import { useRef, useState } from "react";
import "./App.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5001/api";

function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [skills, setSkills] = useState("");
  const [interests, setInterests] = useState("");
  const [education, setEducation] = useState("");

  const [resumeFile, setResumeFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");

  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedCareer, setSelectedCareer] = useState(null);

  const [view, setView] = useState("analyze"); // "analyze" | "history"
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Discard responses from an old account after logout or session expiry.
  const session = useRef(0);
  const handleLogout = (message = "") => {
    session.current += 1;
    setAuthForm({ name: "", email: "", password: "" });
    setAuthError(message);
    setSkills("");
    setInterests("");
    setEducation("");
    setError("");
    setResumeFile(null);
    setUploadMessage("");
    setUploading(false);
    setHistoryLoading(false);
    setLoading(false);
    localStorage.removeItem("token");
    setToken("");
    setRecommendations([]);
    setSelectedCareer(null);
    setHistory([]);
    setView("analyze");
  };

  const fetchHistory = async () => {
    const requestSession = session.current;
    setHistoryLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/career/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (requestSession !== session.current) return;
      if (response.status === 401 || response.status === 403) {
        handleLogout("Session expired. Please log in again.");
        return;
      }
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load history");
      }
      setHistory(data.history || []);
    } catch (err) {
      if (requestSession !== session.current) return;
      setError(err.message || "Unable to fetch analysis history.");
    } finally {
      if (requestSession === session.current) setHistoryLoading(false);
    }
  };

  const handleOpenHistory = () => {
    setView("history");
    fetchHistory();
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");

    try {
      const endpoint =
        authMode === "login"
          ? `${API_BASE}/auth/login`
          : `${API_BASE}/auth/register`;
      const payload =
        authMode === "login"
          ? { email: authForm.email, password: authForm.password }
          : authForm;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || (!data.token && authMode === "login")) {
        throw new Error(data.message || "Authentication failed");
      }

      if (data.token) {
        localStorage.setItem("token", data.token);
        setAuthForm({ name: "", email: "", password: "" });
        setToken(data.token);
      } else {
        setAuthMode("login");
        setAuthError("Registered! Please log in with your email and password.");
      }
    } catch (err) {
      setAuthError(err.message || "Authentication failed");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const requestSession = session.current;
    e.target.value = "";
    setResumeFile(null);
    setUploading(true);
    setUploadMessage("");
    setError("");

    try {
      const formData = new FormData();
      formData.append("resume", file);

      const response = await fetch(`${API_BASE}/career/upload-resume`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (requestSession !== session.current) return;
      if (response.status === 401 || response.status === 403) {
        handleLogout("Session expired. Please log in again.");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to parse resume");
      }

      const extracted = data.extractedSkills || [];
      if (!extracted.length) {
        setError("No known skills found. Enter your skills manually.");
        return;
      }
      // A new profile should not display recommendations from the previous analysis.
      setRecommendations([]);
      setSelectedCareer(null);
      setResumeFile(file);
      setSkills(extracted.join(", "));
      const method = data.extractionMode === "hybrid" ? "keywords and similarity" : "keywords";
      setUploadMessage(
        `Found ${extracted.length} skills using ${method}. Review or edit below before analyzing.`
      );
    } catch (err) {
      if (requestSession !== session.current) return;
      setError(err.message || "Resume upload failed");
    } finally {
      if (requestSession === session.current) setUploading(false);
    }
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();

    const requestSession = session.current;
    setLoading(true);
    setError("");
    setRecommendations([]);

    try {
      const response = await fetch(`${API_BASE}/career/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
          interests: interests.split(",").map((i) => i.trim()).filter(Boolean),
          education,
        }),
      });

      const data = await response.json();

      if (requestSession !== session.current) return;
      if (response.status === 401 || response.status === 403) {
        handleLogout("Session expired. Please log in again.");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Career analysis failed");
      }

      setRecommendations(data.recommendations || []);
    } catch (err) {
      if (requestSession !== session.current) return;
      setError(
        err.message ||
          "Unable to analyze your profile. Please check whether the backend is running."
      );
    } finally {
      if (requestSession === session.current) setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="app">
        <section className="hero">
          <h1>Career Analyzer</h1>
          <p>
            Sign in to upload your résumé and get career recommendations.
          </p>
        </section>

        <div className="container auth-container">
          <div className="card">
            <div className="auth-tabs">
              <button
                type="button"
                className={authMode === "login" ? "tab active" : "tab"}
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                }}
              >
                Login
              </button>
              <button
                type="button"
                className={authMode === "register" ? "tab active" : "tab"}
                onClick={() => {
                  setAuthMode("register");
                  setAuthError("");
                }}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleAuth}>
              {authMode === "register" && (
                <>
                  <label>Name</label>
                  <input
                    type="text"
                    placeholder="Your name"
                    value={authForm.name}
                    onChange={(e) =>
                      setAuthForm({ ...authForm, name: e.target.value })
                    }
                    required
                  />
                </>
              )}

              <label>Email</label>
              <input
                type="email"
                placeholder="you@example.com"
                value={authForm.email}
                onChange={(e) =>
                  setAuthForm({ ...authForm, email: e.target.value })
                }
                required
              />

              <label>Password</label>
              <input
                type="password"
                placeholder="Enter your password"
                value={authForm.password}
                onChange={(e) =>
                  setAuthForm({ ...authForm, password: e.target.value })
                }
                required
              />

              <button type="submit" disabled={authLoading}>
                {authLoading
                  ? "Please wait..."
                  : authMode === "login"
                  ? "Login"
                  : "Create Account"}
              </button>
            </form>

            {authError && <p className="error">{authError}</p>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {/* Hero Section */}
      <section className="hero">
        <div className="top-bar">
          <div className="nav-tabs">
            <button
              type="button"
              className={view === "analyze" ? "nav-button active" : "nav-button"}
              onClick={() => setView("analyze")}
            >
              Analyzer
            </button>
            <button
              type="button"
              className={view === "history" ? "nav-button active" : "nav-button"}
              onClick={handleOpenHistory}
            >
              History
            </button>
          </div>
          <button className="logout-button" onClick={() => handleLogout()}>
            Logout
          </button>
        </div>
        <h1>Career Analyzer</h1>
        <p>
          Upload your résumé or enter your skills to compare career paths.
        </p>
      </section>

      {view === "analyze" ? (
        <div className="container">
          {/* Input Form */}
          <div className="card">
            <h2>Analyze Your Profile</h2>

            {/* Resume Upload */}
            <div className="upload-box">
              <label htmlFor="resume-upload" className="upload-label">
                {uploading
                  ? "Reading PDF..."
                  : resumeFile
                  ? `Uploaded: ${resumeFile.name} (Click to change)`
                  : "Upload PDF résumé (up to 5 MiB)"}
              </label>
              <input
                id="resume-upload"
                type="file"
                accept=".pdf"
                onChange={handleResumeUpload}
                disabled={uploading || loading}
              />
              <p className="career-description">
                When ML is enabled, résumé excerpts and profile details may be sent to
                Hugging Face for matching. Remove personal details before uploading.
              </p>
              {uploadMessage && <p className="upload-success">{uploadMessage}</p>}
            </div>

            <form onSubmit={handleAnalyze}>
              <label>Skills (comma-separated)</label>
              <textarea
                rows="3"
                disabled={uploading}
                placeholder="Java, JavaScript, React, HTML, CSS..."
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                required
              />

              <label>Interests</label>
              <input
                type="text"
                placeholder="Web Development, Software Engineering..."
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
              />

              <label>Education</label>
              <input
                type="text"
                placeholder="B.Tech Computer Science"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                required
              />

              <button type="submit" disabled={loading || uploading}>
                {loading ? "Analyzing Profile..." : "Analyze My Career"}
              </button>
            </form>

            {error && <p className="error">{error}</p>}
          </div>

          {/* Results Section */}
          {recommendations.length > 0 && (
            <section className="results">
              <div className="results-header">
                <h2>Career Recommendations</h2>
                <p>
                  {recommendations[0].scoringMode === "hybrid"
                    ? "60% weighted skill match + 40% semantic similarity."
                    : "Weighted skills only. Semantic similarity was unavailable."}
                  {" "}An interest that matches part of a role title adds up to 5 points.
                </p>
              </div>

              {recommendations.map((career, index) => (
                <div className="career-card" key={career.career}>
                  <div className="career-header">
                    <div>
                      <span className="rank">#{index + 1}</span>
                      <h3>{career.career}</h3>
                    </div>

                    <span className="match-score">{career.matchScore}% Match</span>
                  </div>

                  {career.description && (
                    <p className="career-description">{career.description}</p>
                  )}

                  <div className="progress">
                    <div
                      className="progress-bar"
                      style={{ width: `${career.matchScore}%` }}
                    />
                  </div>

                  {career.exactScore != null && (
                    <div className="score-breakdown">
                      <span className="score-pill exact">
                        Exact Skill Match: {career.exactScore ?? 0}%
                      </span>
                      {career.semanticScore != null && (
                        <span className="score-pill semantic">
                          ML Semantic Match: {career.semanticScore}%
                        </span>
                      )}
                    </div>
                  )}

                  <div className="skills-section">
                    <div>
                      <h4>Matched Skills</h4>
                      <div className="skill-list">
                        {career.matchedSkills.map((skill) => (
                          <span className="skill matched" key={skill}>
                            {skill}
                          </span>
                        ))}
                        {career.matchedSkills.length === 0 && (
                          <p>No matching skills found.</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <h4>Skills to Learn</h4>
                      <div className="skill-list">
                        {career.skillGaps.map((skill) => (
                          <span className="skill gap" key={skill}>
                            {skill}
                          </span>
                        ))}
                        {career.skillGaps.length === 0 && (
                          <span className="skill matched">
                            All core skills matched!
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    className="roadmap-button"
                    onClick={() => setSelectedCareer(career)}
                  >
                    View Learning Roadmap
                  </button>
                </div>
              ))}
            </section>
          )}
        </div>
      ) : (
        <div className="container">
          <div className="card">
            <h2>Analysis History</h2>
            {error && <p className="error">{error}</p>}
            {historyLoading && <p>Loading past analyses...</p>}
            {!error && !historyLoading && history.length === 0 && (
              <p className="career-description">
                No past analyses yet. Run your first career analysis to see it
                here.
              </p>
            )}
            {!historyLoading &&
              history.map((item) => {
                const topRec = item.career_recommendations?.[0];
                return (
                  <div className="career-card" key={item.analysis_id}>
                    <div className="career-header">
                      <div>
                        <span className="rank">
                          {new Date(item.created_at).toLocaleDateString()}
                        </span>
                        <h3>{topRec?.career || "Career Analysis"}</h3>
                      </div>
                      <span className="match-score">
                        {item.match_score}% Match
                      </span>
                    </div>
                    {topRec?.scoringMode === "skills_only" && (
                      <p className="career-description">Weighted skills only</p>
                    )}
                    {item.education && (
                      <p className="career-description">
                        Education: {item.education}
                      </p>
                    )}
                    <div className="skill-list">
                      {(item.skills || []).map((skill) => (
                        <span className="skill matched" key={skill}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Roadmap Modal */}
      {selectedCareer && (
        <div className="modal-overlay" onClick={() => setSelectedCareer(null)}>
          <div className="roadmap-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="modal-label">CAREER ROADMAP</span>
                <h2>{selectedCareer.career}</h2>
              </div>

              <button
                className="close-button"
                onClick={() => setSelectedCareer(null)}
              >
                ×
              </button>
            </div>

            <div className="roadmap-score">
              <div>
                <span>Your current match</span>
                <strong>{selectedCareer.matchScore}%</strong>
              </div>

              <div className="progress">
                <div
                  className="progress-bar"
                  style={{ width: `${selectedCareer.matchScore}%` }}
                />
              </div>

              {selectedCareer.exactScore != null && (
                <div className="score-breakdown">
                  <span className="score-pill exact">
                    Exact: {selectedCareer.exactScore ?? 0}%
                  </span>
                  {selectedCareer.semanticScore != null && (
                    <span className="score-pill semantic">
                      Semantic: {selectedCareer.semanticScore}%
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="roadmap">
              <h3>Recommended Learning Path</h3>

              {selectedCareer.roadmap.map((step, index) => (
                <div className="roadmap-step" key={index}>
                  <div className="step-number">{index + 1}</div>
                  <div>
                    <strong>
                      {typeof step === "string" ? step : step.title}
                    </strong>
                    {typeof step === "object" && step.description && (
                      <p>{step.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="roadmap-footer">
              <strong>Next recommended action:</strong>
              <p>
                Focus on the missing skills shown in your career analysis and
                build projects that demonstrate them.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;