
const express = require("express");
const cors = require("cors");
require("dotenv").config();
const pool = require("./db");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.send("Backend Server is Running!");
});

app.get("/api/health", (req, res) => {
    res.json({
        status: "Success",
        message: "Backend API is working!"
    });
});

const PORT = process.env.PORT || 5000;
async function initializeDatabase() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS projects (
                id SERIAL PRIMARY KEY,
                name VARCHAR(150) NOT NULL,
                client VARCHAR(150),
                status VARCHAR(30) DEFAULT 'Planning',
                progress INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS tasks (
                id SERIAL PRIMARY KEY,
                title VARCHAR(200) NOT NULL,
                project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
                priority VARCHAR(20) DEFAULT 'Medium',
                status VARCHAR(30) DEFAULT 'Pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        console.log("Projects and Tasks tables are ready!");
    } catch (error) {
        console.error("Database initialization failed:", error.message);
    }
}

initializeDatabase();

// GET all projects
app.get("/api/projects", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM projects ORDER BY id DESC"
        );
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// CREATE a project
app.post("/api/projects", async (req, res) => {
    try {
        const { name, client, status, progress } = req.body;

        if (!name) {
            return res.status(400).json({
                error: "Project name is required"
            });
        }

        const result = await pool.query(
            `INSERT INTO projects (name, client, status, progress)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [name, client || null, status || "Planning", progress ?? 0]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET all tasks with project names
app.get("/api/tasks", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT tasks.*, projects.name AS project
            FROM tasks
            LEFT JOIN projects ON tasks.project_id = projects.id
            ORDER BY tasks.id DESC
        `);

        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// CREATE a task
app.post("/api/tasks", async (req, res) => {
    try {
        const { title, project_id, priority, status } = req.body;

        if (!title) {
            return res.status(400).json({
                error: "Task title is required"
            });
        }

        const result = await pool.query(
            `INSERT INTO tasks (title, project_id, priority, status)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [
                title,
                project_id || null,
                priority || "Medium",
                status || "Pending"
            ]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// UPDATE a task
app.patch("/api/tasks/:id", async (req, res) => {
    try {
        const { status, priority } = req.body;

        const result = await pool.query(
            `UPDATE tasks
             SET status = COALESCE($1, status),
                 priority = COALESCE($2, priority)
             WHERE id = $3
             RETURNING *`,
            [status ?? null, priority ?? null, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Task not found" });
        }

        res.json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE a task
app.delete("/api/tasks/:id", async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM tasks WHERE id = $1 RETURNING *",
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Task not found" });
        }

        res.json({
            message: "Task deleted successfully",
            task: result.rows[0]
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
