const express = require("express");
const router = express.Router();

const careers = require("../data/careers");

router.post("/analyze", (req, res) => {
  try {
    const { skills = [], interests = [], education = "" } = req.body;

    const userSkills = skills
      .map((skill) => skill.trim().toLowerCase())
      .filter(Boolean);

    const userInterests = interests
      .map((interest) => interest.trim().toLowerCase())
      .filter(Boolean);

    const recommendations = careers.map((career) => {
      const matchedSkills = career.skills.filter((requiredSkill) =>
        userSkills.some(
          (userSkill) =>
            userSkill === requiredSkill ||
            userSkill.includes(requiredSkill) ||
            requiredSkill.includes(userSkill)
        )
      );

      const skillGaps = career.skills.filter(
        (requiredSkill) => !matchedSkills.includes(requiredSkill)
      );

      let score = Math.round(
        (matchedSkills.length / career.skills.length) * 100
      );

      // Small interest bonus
      const interestMatch = userInterests.some((interest) =>
        career.career.toLowerCase().includes(interest)
      );

      if (interestMatch) {
        score = Math.min(score + 5, 100);
      }

     return {
  career: career.career,
  matchScore: score,
  matchedSkills,
  skillGaps,
  roadmap: career.roadmap
};
    });

    recommendations.sort((a, b) => b.matchScore - a.matchScore);

    res.json({
      success: true,
      education,
      recommendations: recommendations.slice(0, 5)
    });
  } catch (error) {
    console.error("Career analysis error:", error);

    res.status(500).json({
      success: false,
      message: "Career analysis failed"
    });
  }
});

module.exports = router;