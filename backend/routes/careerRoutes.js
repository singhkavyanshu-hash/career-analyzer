
const express = require("express");
const router = express.Router();

const pool = require("../config/database");
const authenticateToken = require("../middleware/authMiddleware");

router.post("/analyze", authenticateToken, async (req, res) => {
  let client;

  try {
    const {
      skills = [],
      interests = [],
      education = "",
    } = req.body;

    // Validate input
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

    // Normalize user input
    const userSkills = skills
      .filter((skill) => typeof skill === "string")
      .map((skill) => skill.trim().toLowerCase())
      .filter(Boolean);

    const userInterests = interests
      .filter((interest) => typeof interest === "string")
      .map((interest) => interest.trim().toLowerCase())
      .filter(Boolean);

    // Get a database connection
    client = await pool.connect();

    // Fetch careers and required skills
    const result = await client.query(`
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

    // Group skills under careers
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

    const careers = Array.from(careerMap.values());

    // Calculate recommendations
    const recommendations = careers.map((career) => {
      const matchedSkills = career.skills.filter((requiredSkill) =>
        userSkills.includes(requiredSkill.name)
      );

      const skillGaps = career.skills.filter(
        (requiredSkill) =>
          !userSkills.includes(requiredSkill.name)
      );

      const totalImportance = career.skills.reduce(
        (sum, skill) => sum + skill.importance,
        0
      );

      const matchedImportance = matchedSkills.reduce(
        (sum, skill) => sum + skill.importance,
        0
      );

      let score =
        totalImportance > 0
          ? Math.round(
              (matchedImportance / totalImportance) * 100
            )
          : 0;

      // Interest bonus
      const interestMatch = userInterests.some((interest) =>
        career.career.toLowerCase().includes(interest)
      );

      if (interestMatch) {
        score = Math.min(score + 5, 100);
      }

      return {
        careerId: career.id,
        career: career.career,
        description: career.description,
        matchScore: score,
        matchedSkills: matchedSkills.map((skill) => skill.name),
        skillGaps: skillGaps.map((skill) => skill.name),
        roadmap: career.roadmap,
      };
    });

    // Sort recommendations
    recommendations.sort(
      (a, b) => b.matchScore - a.matchScore
    );

    const topRecommendations = recommendations.slice(0, 5);

    // Start transaction
    await client.query("BEGIN");

    try {
      // Create a profile-based resume record
      const resumeResult = await client.query(
        `INSERT INTO resumes
          (user_id, title, resume_text)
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

      // Save analysis results
      const analysisResult = await client.query(
        `INSERT INTO analyses
          (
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
    console.error("Career analysis error:", error);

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
       ORDER BY a.created_at DESC`,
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


module.exports = router;
