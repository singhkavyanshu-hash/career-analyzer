# Career Analyzer

A full-stack web application that analyzes PDF resumes and user skills to generate ranked career recommendations using a hybrid scoring engine (60% weighted exact skill match + 40% ML semantic similarity) along with personalized learning roadmaps.

## Live Demo
- **Frontend:** https://career-analyzer-frontend-xtx6.onrender.com
- **Backend API:** https://career-analyzer-backend.onrender.com

> *Note: Hosted on Render's free tier, so the first request after inactivity may take ~30–50 seconds to wake up.*

## Features
- **Authentication:** Secure user registration and login.
- **Resume Parsing:** Upload PDF resumes to automatically extract skills.
- **Hybrid Recommendation Engine:** Ranks career paths using `60% weighted exact skill match + 40% ML semantic similarity`.
- **Learning Roadmaps:** Displays matched skills, skills to learn, and step-by-step roadmaps for each role.
- **Analysis History:** Persists past analyses in PostgreSQL so users can revisit them anytime.

## Tech Stack
- **Frontend:** React
- **Backend:** Node.js, Express
- **Database:** PostgreSQL
- **Deployment:** Render

## Local Setup

1. **Clone the repository**
   ```bash
   git clone [https://github.com/singhkavyanshu-hash/career-analyzer.git](https://github.com/singhkavyanshu-hash/career-analyzer.git)
   cd career-analyzer