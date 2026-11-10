import { useState } from "react";
import "./App.css";

const API_URL = "http://localhost:5001/api/career";

function App() {
  const [skills, setSkills] = useState("");
  const [interests, setInterests] = useState("");
  const [education, setEducation] = useState("");

  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedCareer, setSelectedCareer] = useState(null);

  const handleAnalyze = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setRecommendations([]);

    try {
      const response = await fetch(`${API_URL}/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
          interests: interests.split(",").map((i) => i.trim()).filter(Boolean),
          education,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Career analysis failed");
      }

      setRecommendations(data.recommendations || []);
    } catch (err) {
      console.error("Analysis error:", err);
      setError(
        "Unable to analyze your profile. Please check whether the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">

      {/* Hero Section */}
      <section className="hero">
        <h1>Career Analyzer</h1>
        <p>
          Discover your ideal career path based on your skills,
          interests and education.
        </p>
      </section>

      <div className="container">

        {/* Input Form */}
        <div className="card">
          <h2>Analyze Your Profile</h2>

          <form onSubmit={handleAnalyze}>

            <label>Skills</label>
            <textarea
              rows="3"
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

            <button type="submit" disabled={loading}>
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
                Based on your skills, interests and educational background.
              </p>
            </div>

            {recommendations.map((career, index) => (
              <div className="career-card" key={career.career}>

                <div className="career-header">
                  <div>
                    <span className="rank">#{index + 1}</span>
                    <h3>{career.career}</h3>
                  </div>

                  <span className="match-score">
                    {career.matchScore}% Match
                  </span>
                </div>

                <div className="progress">
                  <div
                    className="progress-bar"
                    style={{ width: `${career.matchScore}%` }}
                  />
                </div>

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

      {/* Roadmap Modal */}
      {selectedCareer && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedCareer(null)}
        >
          <div
            className="roadmap-modal"
            onClick={(e) => e.stopPropagation()}
          >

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
                  style={{
                    width: `${selectedCareer.matchScore}%`,
                  }}
                />
              </div>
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
                Focus on the missing skills shown in your career analysis
                and build projects that demonstrate them.
              </p>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default App;