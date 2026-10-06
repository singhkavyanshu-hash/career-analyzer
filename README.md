# Career & Skill Analyzer

A full-stack career recommendation platform that analyzes a user's education, skills, and interests to recommend suitable career paths, identify skill gaps, and provide personalized learning roadmaps.

## Features

- Skill-based career recommendations
- Career match percentage
- Matched-skill analysis
- Skill-gap identification
- Career-specific learning roadmaps
- Multiple technical career paths
- Responsive React interface
- REST API powered by Node.js and Express
- PostgreSQL database integration
- JWT-based authentication

## Tech Stack

### Frontend
- React.js
- Vite
- JavaScript
- CSS

### Backend
- Node.js
- Express.js
- REST API
<<<<<<< HEAD
- JWT
- bcrypt
=======
>>>>>>> 5296886 (feat: add career analysis and learning roadmap)

### Database
- PostgreSQL

### Tools
- Git
- GitHub
- VS Code
- Postman

<<<<<<< HEAD
## How It Works

The application takes the user's education, technical skills, and areas of interest, then compares the supplied skills with the skill requirements defined for different career paths.

The career match score is calculated as:

```text
Match Score =
(Number of matched skills / Total required skills) × 100
```

The system ranks career paths and displays:

1. Career match percentage
2. Matching skills
3. Skills to learn
4. Recommended learning roadmap

## Supported Career Paths

- Full Stack Developer
- Frontend Developer
- Backend Developer
- Software Developer
- Data Analyst
- Data Scientist
- Machine Learning Engineer
- Cybersecurity Analyst

## Project Structure

```text
career-analyzer/
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── data/
│   ├── middleware/
│   ├── routes/
│   ├── server.js
│   └── package.json
│
├── database/
│   └── schema.sql
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   └── package.json
│
├── .gitignore
└── README.md
```

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/singhkavyanshu-hash/career-analyzer.git
cd career-analyzer
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

### 3. Configure environment variables

Create `backend/.env`:

```env
PORT=5001
DB_USER=your_database_user
DB_HOST=localhost
DB_NAME=career_analyzer
DB_PASSWORD=your_database_password
DB_PORT=5432
JWT_SECRET=your_jwt_secret
```

Never commit your `.env` file.

### 4. Start the backend

```bash
npm start
```

Backend:

```text
http://localhost:5001
```

### 5. Install frontend dependencies

Open another terminal:

```bash
cd frontend
npm install
```

### 6. Start the frontend

```bash
npm run dev
```

Frontend:

```text
http://localhost:5173
```

## API

### Career Analysis

```http
POST /api/career/analyze
```

Example request:

```json
{
  "education": "B.Tech Computer Science",
  "skills": [
    "Java",
    "JavaScript",
    "React",
    "Node.js",
    "PostgreSQL",
    "DSA"
  ],
  "interests": [
    "Web Development",
    "Programming"
  ]
}
```

## Screenshots

Add screenshots of:
- Career Analyzer form
- Career recommendations
- Career roadmap

## Future Improvements

- Resume upload and automatic skill extraction
- AI-powered career explanations
- Job-role recommendations
- Personalized learning plans
- User dashboard
- Career analysis history
- Job platform integration

## Author

**Kavyanshu Singh**

B.Tech Computer Science & Engineering  
Indian Institute of Information Technology, Una

GitHub: https://github.com/singhkavyanshu-hash
=======
## 🧠 How It Works

The application takes the user's:

- Education
- Technical skills
- Areas of interest

and compares the provided skills against the skill requirements
defined for different career paths.

The system calculates a career match score using:

```text
Match Score =
(Number of matched skills / Total required skills) × 100
>>>>>>> 5296886 (feat: add career analysis and learning roadmap)
