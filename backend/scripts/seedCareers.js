const pool = require("../config/database");
const careers = require("../data/careers");

// Keep the weights from the original three-role SQL seed. New skills default to 1.
const weights = {
  "Frontend Developer": {
    html: 5, css: 5, javascript: 5, react: 5, typescript: 3,
  },
  "Backend Developer": {
    javascript: 4, "node.js": 5, "express.js": 5, postgresql: 4, sql: 4, "rest api": 5,
  },
  "Full Stack Developer": {
    html: 3, css: 3, javascript: 5, react: 5, "node.js": 5,
    "express.js": 4, postgresql: 4, sql: 3, "rest api": 4,
  },
};

async function seedCareers() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Upgrade older databases without replaying the full schema.
    await client.query(`
      ALTER TABLE careers ADD COLUMN IF NOT EXISTS roadmap JSONB NOT NULL DEFAULT '[]'::jsonb
    `);

    const skillIds = new Map();
    for (const { career, skills, roadmap } of careers) {
      const { rows: [role] } = await client.query(
        `INSERT INTO careers (title, roadmap)
         VALUES ($1, $2::jsonb)
         ON CONFLICT (title) DO UPDATE SET roadmap = CASE
           WHEN careers.roadmap IS NULL OR careers.roadmap = '[]'::jsonb
             THEN EXCLUDED.roadmap
           ELSE careers.roadmap
         END
         RETURNING id`,
        [career, JSON.stringify(roadmap)]
      );
      for (const name of skills) {
        if (!skillIds.has(name)) {
          await client.query("INSERT INTO skills (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [name]);
          const { rows: [skill] } = await client.query("SELECT id FROM skills WHERE name = $1", [name]);
          skillIds.set(name, skill.id);
        }
        await client.query(
          `INSERT INTO career_skills (career_id, skill_id, importance)
           VALUES ($1, $2, $3)
           ON CONFLICT (career_id, skill_id) DO NOTHING`,
          [role.id, skillIds.get(name), weights[career]?.[name] ?? 1]
        );
      }
    }
    await client.query("COMMIT");
    console.log(`Seed complete: ${careers.length} roles, ${skillIds.size} distinct skills.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

seedCareers().catch((error) => {
  console.error("Career seed failed:", error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
