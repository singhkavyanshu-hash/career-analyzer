-- =========================================
-- AI Career & Skill Analyzer Database
-- =========================================

-- Users
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Resumes
CREATE TABLE resumes (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    resume_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- =========================================
-- Skills
-- =========================================

CREATE TABLE skills (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL
);

-- Skills identified in a user's resume
CREATE TABLE user_skills (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    proficiency VARCHAR(30),
    PRIMARY KEY (user_id, skill_id)
);

-- =========================================
-- Career Roles
-- =========================================

CREATE TABLE careers (
    id SERIAL PRIMARY KEY,
    title VARCHAR(150) UNIQUE NOT NULL,
    description TEXT,
    roadmap JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Skills required for each career
CREATE TABLE career_skills (
    career_id INTEGER NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    importance INTEGER DEFAULT 1 CHECK (importance BETWEEN 1 AND 5),
    PRIMARY KEY (career_id, skill_id)
);
-- =========================================
-- Career Analysis Results
-- =========================================

CREATE TABLE analyses (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    resume_id INTEGER NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    match_score NUMERIC(5,2),
    extracted_skills JSONB,
    career_recommendations JSONB,
    skill_gaps JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);