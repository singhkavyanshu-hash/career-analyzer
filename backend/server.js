require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const pool = require("./config/database");
const authRoutes = require("./routes/authRoutes");
const careerRoutes = require("./routes/careerRoutes");

const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/career", careerRoutes);

// Health-check route
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Career Analyzer API is running",
  });
});

// Database test route
app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.json({
      success: true,
      message: "Database connected successfully",
      databaseTime: result.rows[0].now,
    });
  } catch (error) {
    console.error("Database connection error:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

// Temporary one-time seed route (remove after running once)
app.get("/api/seed-once", async (req, res) => {
  try {
    await pool.query(
      "ALTER TABLE careers ADD COLUMN IF NOT EXISTS roadmap JSONB DEFAULT '[]'::jsonb;"
    );

    const rawSql = fs.readFileSync(path.join(__dirname, "seed.sql"), "utf8");
    const cleanSql = rawSql
      .split("\n")
      .filter((line) => !line.trimStart().startsWith("\\"))
      .join("\n");
    await pool.query(cleanSql);
    res.send("Database seeded successfully!");
  } catch (err) {
    res.status(500).send("Seed error: " + err.message);
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});