import { useState } from "react";
import "./App.css";

function App() {
  const [education, setEducation] = useState("");
  const [skills, setSkills] = useState("");
  const [interests, setInterests] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedCareer, setSelectedCareer] = useState(null);

  const analyzeCareer = async (e) => {
    e.preventDefault();

    if (!skills.trim()) {
      setError("Please enter at least one skill.");
      return;
    }

    setLoading(true);
    setError("");
    setResults([]);

    try {
      const response = await fetch(
        "http://localhost:5001/api/career/analyze",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            education,
            skills: skills
              .split(",")
              .map((skill) => skill.trim())
              .filter(Boolean),
            interests: interests
              .split(",")
              .map((interest) => interest.trim())
              .filter(Boolean),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Analysis failed");
      }

      setResults(data.recommendations || []);
    } catch (err) {
      console.error(err);
      setError(
        "Unable to analyze your profile. Make sure the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <header className="hero">
        <h1>AI Career & Skill Analyzer</h1>

        <p>
          Discover careers that match your skills and identify what you
          should learn next.
        </p>
      </header>

      <main className="container">

        {/* Career Analysis Form */}
        <section className="card">
          <h2>Analyze Your Career</h2>

          <form onSubmit={analyzeCareer}>
            <label>Education</label>

            <input
              type="text"
              placeholder="e.g. B.Tech Computer Science"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
            />

            <label>Skills</label>

            <textarea
              placeholder="e.g. Java, JavaScript, React, Node.js, PostgreSQL, DSA"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              rows="4"
            />

            <label>Interests</label>

            <input
              type="text"
              placeholder="e.g. Web Development, Programming"
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
            />

            {error && <p className="error">{error}</p>}

            <button type="submit" disabled={loading}>
              {loading ? "Analyzing..." : "Analyze My Career"}
            </button>
          </form>
        </section>

        {/* Career Results */}
        {results.length > 0 && (
          <section className="results">

            <div className="results-header">
              <h2>Recommended Careers</h2>

              <p>
                Based on your skills, education and interests, these careers
                are the strongest matches for your profile.
              </p>
            </div>

            {results.map((career, index) => (
              <div className="career-card" key={index}>

                <div className="career-header">

                  <div>
                    <span className="rank">
                      #{index + 1}
                    </span>

                    <h3>{career.career}</h3>
                  </div>

                  <span className="match-score">
                    {career.matchScore}% Match
                  </span>

                </div>

                {/* Match Progress */}
                <div className="progress">
                  <div
                    className="progress-bar"
                    style={{
                      width: `${career.matchScore}%`,
                    }}
                  ></div>
                </div>

                {/* Description */}
                <div className="career-description">

                  {career.matchScore >= 70
                    ? "Excellent match based on your current skill set."
                    : career.matchScore >= 40
                    ? "Good match with some additional skills recommended."
                    : "This career requires significant additional skills."}

                </div>

                {/* Skills */}
                <div className="skills-section">

                  <div className="skill-column">

                    <h4>✓ Your Skills</h4>

                    <div className="skill-list">

                      {career.matchedSkills.length > 0 ? (
                        career.matchedSkills.map((skill, i) => (
                          <span
                            className="skill matched"
                            key={i}
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <p>No matching skills yet.</p>
                      )}

                    </div>

                  </div>

                  <div className="skill-column">

                    <h4>⚡ Skills to Learn</h4>

                    <div className="skill-list">

                      {career.skillGaps.length > 0 ? (
                        career.skillGaps.map((skill, i) => (
                          <span
                            className="skill gap"
                            key={i}
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <p>
                          You have all the required skills!
                        </p>
                      )}

                    </div>

                  </div>

                </div>

                {/* Roadmap Button */}
                <button
                  type="button"
                  className="roadmap-button"
                  onClick={() => setSelectedCareer(career)}
                >
                  View Career Roadmap →
                </button>

              </div>
            ))}

          </section>
        )}

      </main>

      {/* Career Roadmap Modal */}
      {selectedCareer && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedCareer(null)}
        >

          <div
            className="roadmap-modal"
            onClick={(e) => e.stopPropagation()}
          >

            {/* Modal Header */}
            <div className="modal-header">

              <div>
                <span className="modal-label">
                  CAREER ROADMAP
                </span>

                <h2>
                  {selectedCareer.career}
                </h2>
              </div>

              <button
                type="button"
                className="close-button"
                onClick={() => setSelectedCareer(null)}
              >
                ×
              </button>

            </div>

            {/* Match Score */}
            <div className="roadmap-score">

              <div>
                <span>Your current match</span>

                <strong>
                  {selectedCareer.matchScore}%
                </strong>
              </div>

              <div className="progress">

                <div
                  className="progress-bar"
                  style={{
                    width: `${selectedCareer.matchScore}%`,
                  }}
                ></div>

              </div>

            </div>

            {/* Roadmap */}
            <div className="roadmap">

              <h3>
                Recommended Learning Path
              </h3>

              {selectedCareer.roadmap &&
                selectedCareer.roadmap.map((step, index) => (

                  <div
                    className="roadmap-step"
                    key={index}
                  >

                    <div className="step-number">
                      {index + 1}
                    </div>

                    <div>

                      <strong>
                        {step}
                      </strong>

                      {index === 0 && (
                        <p>
                          Start here based on your current profile.
                        </p>
                      )}

                      {index ===
                        selectedCareer.roadmap.length - 1 && (
                        <p>
                          Final goal for this career path.
                        </p>
                      )}

                    </div>

                  </div>

                ))}

            </div>

            {/* Footer */}
            <div className="roadmap-footer">

              <strong>
                Next recommended action:
              </strong>

              <p>
                Focus on the missing skills shown in your career
                analysis and build projects that demonstrate them.
              </p>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}

export default App;