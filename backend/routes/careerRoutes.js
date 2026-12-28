const express = require("express");
const axios = require("axios");
const router = express.Router();
const multer = require("multer");
const FormData = require("form-data");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
});

function readResume(req, res, next) {
  upload.single("resume")(req, res, (error) => {
    if (!error) return next();
    const tooLarge = error.code === "LIMIT_FILE_SIZE";
    return res.status(tooLarge ? 413 : 400).json({
      success: false,
      message: tooLarge ? "PDF must be smaller than 5 MiB." : "Upload one PDF in the resume field.",
    });
  });
}

const pool = require("../config/database");
const authenticateToken = require("../middleware/authMiddleware");

// Use the same aliases when FastAPI is unavailable and Express scores the profile.
const skillAliases = new Map([["html5", "html"], ["css3", "css"]]);
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://127.0.0.1:8000";

router.post("/analyze", authenticateToken, async (req, res) => {
  let client;

  try {
    const {
      skills = [],
      interests = [],
      education = "",
    } = req.body || {};

    if (!Array.isArray(skills) || !Array.isArray(interests)) {
      return res.status(400).json({
        success: false,
        message: "Skills and interests must be arrays",
      });
    }

    if (typeof education !== "string") {
      return res.status(400).json({
        success: false,
        message: "Education must be a string",
      });
    }

    const userSkills = [...new Set(
      skills
        .filter((skill) => typeof skill === "string")
        .map((skill) => skill.trim().toLowerCase())
        .filter(Boolean)
        .map((skill) => skillAliases.get(skill) ?? skill)
    )];

    const userInterests = interests
      .filter((interest) => typeof interest === "string")
      .map((interest) => interest.trim().toLowerCase())
      .filter(Boolean);

    if (!userSkills.length) {
      return res.status(400).json({ success: false, message: "Enter at least one skill." });
    }

    // Don't hold a pooled connection while waiting for the ML service.
    const result = await pool.query(`
      SELECT
        c.id,
        c.title,
        c.description,
        c.roadmap,
        s.name AS skill,
        cs.importance
      FROM careers c
      LEFT JOIN career_skills cs
        ON c.id = cs.career_id
      LEFT JOIN skills s
        ON cs.skill_id = s.id
      ORDER BY c.id, s.name
    `);

    const careerMap = new Map();

    result.rows.forEach((row) => {
      if (!careerMap.has(row.id)) {
        careerMap.set(row.id, {
          id: row.id,
          career: row.title,
          description: row.description,
          roadmap: row.roadmap || [],
          skills: [],
        });
      }

      if (row.skill) {
        careerMap.get(row.id).skills.push({
          name: row.skill.toLowerCase(),
          importance: row.importance || 1,
        });
      }
    });

    const careers = Array.from(careerMap.values()).filter((career) => career.skills.length);
    if (!careers.length) {
      return res.status(503).json({
        success: false,
        message: "No career skills configured. Run npm run seed in backend.",
      });
    }
    let topRecommendations = [];

    // Call Python ML Service
    try {
      const mlResponse = await axios.post(`${ML_SERVICE_URL}/analyze`, {
        user_skills: userSkills,
        user_interests: userInterests,
        education,
        careers,
      }, { timeout: 35000 });
      const received = mlResponse.data?.recommendations;
      if (!Array.isArray(received) || !received.length ||
          received.some((item) => !Number.isFinite(item?.matchScore) ||
            !Array.isArray(item.roadmap) || !Array.isArray(item.matchedSkills) ||
            !Array.isArray(item.skillGaps))) {
        throw new Error("Unexpected ML response");
      }
      topRecommendations = received;
    } catch (mlError) {
      console.warn("ML Service unavailable, falling back to rule-based scoring:", mlError.message);

      const recommendations = careers.map((career) => {
        const matchedSkills = career.skills.filter((requiredSkill) =>
          userSkills.includes(requiredSkill.name)
        );
        const skillGaps = career.skills.filter(
          (requiredSkill) => !userSkills.includes(requiredSkill.name)
        );
        const totalImportance = career.skills.reduce((sum, skill) => sum + skill.importance, 0);
        const matchedImportance = matchedSkills.reduce((sum, skill) => sum + skill.importance, 0);

        const exactScore = totalImportance > 0 ? Math.round((matchedImportance / totalImportance) * 100) : 0;
        let score = exactScore;
        const interestMatch = userInterests.some((interest) =>
          career.career.toLowerCase().includes(interest)
        );
        if (interestMatch) score = Math.min(score + 5, 100);

        return {
          careerId: career.id,
          career: career.career,
          description: career.description,
          matchScore: score,
          exactScore,
          semanticScore: null,
          scoringMode: "skills_only",
          matchedSkills: matchedSkills.map((skill) => skill.name),
          skillGaps: skillGaps.map((skill) => skill.name),
          roadmap: career.roadmap,
        };
      });

      recommendations.sort((a, b) => b.matchScore - a.matchScore);
      topRecommendations = recommendations.slice(0, 5);
    }

    client = await pool.connect();
    await client.query("BEGIN");

    try {
      const resumeResult = await client.query(
        `INSERT INTO resumes (user_id, title, resume_text)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [
          req.user.id,
          "Career Profile Analysis",
          JSON.stringify({
            skills: userSkills,
            interests: userInterests,
            education,
          }),
        ]
      );

      const resumeId = resumeResult.rows[0].id;

      const analysisResult = await client.query(
        `INSERT INTO analyses (
            user_id,
            resume_id,
            match_score,
            extracted_skills,
            career_recommendations,
            skill_gaps
          )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, created_at`,
        [
          req.user.id,
          resumeId,
          topRecommendations[0]?.matchScore || 0,
          JSON.stringify({
            skills: userSkills,
            interests: userInterests,
            education,
          }),
          JSON.stringify(topRecommendations),
          JSON.stringify(
            topRecommendations.map((career) => ({
              careerId: career.careerId,
              career: career.career,
              skillGaps: career.skillGaps,
            }))
          ),
        ]
      );

      await client.query("COMMIT");

      return res.status(200).json({
        success: true,
        message: "Career analysis completed and saved successfully",
        analysisId: analysisResult.rows[0].id,
        createdAt: analysisResult.rows[0].created_at,
        education,
        recommendations: topRecommendations,
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  } catch (error) {
    console.error("Career analysis error:", error.code || error.message);
    return res.status(500).json({
      success: false,
      message: "Career analysis failed",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

// GET: Retrieve logged-in user's career analysis history
router.get("/history", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT
          a.id AS analysis_id,
          a.created_at,
          a.match_score,
          a.career_recommendations,
          a.skill_gaps,
          a.extracted_skills->>'education' AS education,
          a.extracted_skills->'skills' AS skills,
          a.extracted_skills->'interests' AS interests,
          r.title AS resume_title
       FROM analyses a
       JOIN resumes r
         ON a.resume_id = r.id
       WHERE a.user_id = $1
       ORDER BY a.created_at DESC, a.id DESC`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      history: result.rows,
    });
  } catch (error) {
    console.error("Career history error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve career analysis history",
    });
  }
});
router.post("/upload-resume", authenticateToken, readResume, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: "No PDF file uploaded" });
  }

  try {
    if (req.file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return res.status(415).json({ success: false, message: "Upload a PDF document." });
    }
    const skillRows = await pool.query("SELECT name FROM skills");
    const knownSkills = skillRows.rows.map((r) => r.name);

    const form = new FormData();
    form.append("file", req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    });
    form.append("known_skills", JSON.stringify(knownSkills));

    const parseResponse = await axios.post(`${ML_SERVICE_URL}/parse-resume`, form, {
      headers: form.getHeaders(),
      timeout: 65000,
    });

    return res.status(200).json({
      success: true,
      filename: parseResponse.data.filename,
      extractionMode: parseResponse.data.extraction_mode,
      extractedSkills: parseResponse.data.extracted_skills,
    });
  } catch (error) {
    // Do not log Axios request bodies: they can contain a complete resume.
    const status = error.response?.status;
    if ([413, 415, 422].includes(status)) {
      return res.status(status).json({
        success: false,
        message: error.response.data?.detail || "Use a readable, text-based PDF.",
      });
    }
    console.error("Resume parsing error:", error.code || status || "unknown");
    return res.status(502).json({
      success: false,
      message: "Resume parsing unavailable. Try again or enter skills manually.",
    });
  }
});

module.exports = router;