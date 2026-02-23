import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("polls.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT CHECK(role IN ('admin', 'user'))
  );

  CREATE TABLE IF NOT EXISTS polls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT,
    status TEXT DEFAULT 'active'
  );

  CREATE TABLE IF NOT EXISTS options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    poll_id INTEGER,
    text TEXT,
    FOREIGN KEY(poll_id) REFERENCES polls(id)
  );

  CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    poll_id INTEGER,
    option_id INTEGER,
    ip_address TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(poll_id) REFERENCES polls(id),
    FOREIGN KEY(option_id) REFERENCES options(id)
  );

  CREATE TABLE IF NOT EXISTS vote_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    poll_id INTEGER,
    option_id INTEGER,
    ip_address TEXT,
    timestamp DATETIME,
    released_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(poll_id) REFERENCES polls(id),
    FOREIGN KEY(option_id) REFERENCES options(id)
  );
`);

// Seed Data if empty
const pollCount = db.prepare("SELECT COUNT(*) as count FROM polls").get() as { count: number };
if (pollCount.count === 0) {
  const insertUser = db.prepare("INSERT INTO users (username, password, role) VALUES (?, ?, ?)");
  insertUser.run("admin", "admin123", "admin");
  insertUser.run("user1", "user123", "user");

  const insertPoll = db.prepare("INSERT INTO polls (question) VALUES (?)");
  const poll1 = insertPoll.run("What is your favorite programming language?").lastInsertRowid;
  const poll2 = insertPoll.run("Which frontend framework do you prefer?").lastInsertRowid;

  const insertOption = db.prepare("INSERT INTO options (poll_id, text) VALUES (?, ?)");
  insertOption.run(poll1, "TypeScript");
  insertOption.run(poll1, "PHP");
  insertOption.run(poll1, "Python");
  insertOption.run(poll1, "Rust");

  insertOption.run(poll2, "React");
  insertOption.run(poll2, "Vue");
  insertOption.run(poll2, "Angular");
  insertOption.run(poll2, "Svelte");
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer);
  const PORT = 3000;

  app.use(express.json());

  // Helper to get results
  const getPollResults = (pollId: number) => {
    const results = db.prepare(`
      SELECT o.id, COUNT(v.id) as count
      FROM options o
      LEFT JOIN votes v ON o.id = v.option_id
      WHERE o.poll_id = ?
      GROUP BY o.id
    `).all(pollId) as { id: number; count: number }[];
    
    const resultMap: { [key: number]: number } = {};
    results.forEach(r => resultMap[r.id] = r.count);
    return resultMap;
  };

  // Auth
  app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    const user = db.prepare("SELECT id, username, role FROM users WHERE username = ? AND password = ?").get(username, password) as any;
    if (user) {
      res.json(user);
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  // Polls
  app.get("/api/polls", (req, res) => {
    const polls = db.prepare("SELECT * FROM polls WHERE status = 'active'").all();
    res.json(polls);
  });

  app.get("/api/polls/:id", (req, res) => {
    const pollId = req.params.id;
    const poll = db.prepare("SELECT * FROM polls WHERE id = ?").get(pollId) as any;
    if (!poll) return res.status(404).json({ error: "Poll not found" });

    const options = db.prepare(`
      SELECT o.*, COUNT(v.id) as vote_count
      FROM options o
      LEFT JOIN votes v ON o.id = v.option_id
      WHERE o.poll_id = ?
      GROUP BY o.id
    `).all(pollId);

    res.json({ ...poll, options });
  });

  // Voting
  app.post("/api/polls/:id/vote", (req, res) => {
    const pollId = parseInt(req.params.id);
    const { optionId } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const ipStr = Array.isArray(ip) ? ip[0] : ip || "unknown";

    // Check if already voted
    const existingVote = db.prepare("SELECT id FROM votes WHERE poll_id = ? AND ip_address = ?").get(pollId, ipStr);
    if (existingVote) {
      return res.status(403).json({ error: "You have already voted in this poll from this IP." });
    }

    // Insert vote
    db.prepare("INSERT INTO votes (poll_id, option_id, ip_address) VALUES (?, ?, ?)").run(pollId, optionId, ipStr);

    // Broadcast update
    const results = getPollResults(pollId);
    io.emit(`poll-update-${pollId}`, results);

    res.json({ success: true, results });
  });

  // Admin: Get Vote History
  app.get("/api/admin/polls/:id/history", (req, res) => {
    const pollId = req.params.id;
    
    const activeVotes = db.prepare(`
      SELECT v.*, o.text as option_text, 'active' as status
      FROM votes v
      JOIN options o ON v.option_id = o.id
      WHERE v.poll_id = ?
    `).all(pollId);

    const history = db.prepare(`
      SELECT h.*, o.text as option_text, 'released' as status
      FROM vote_history h
      JOIN options o ON h.option_id = o.id
      WHERE h.poll_id = ?
    `).all(pollId);

    res.json({ activeVotes, history });
  });

  // Admin: Release IP
  app.post("/api/admin/release", (req, res) => {
    const { voteId } = req.body;
    
    const vote = db.prepare("SELECT * FROM votes WHERE id = ?").get(voteId) as any;
    if (!vote) return res.status(404).json({ error: "Vote not found" });

    const transaction = db.transaction(() => {
      // Move to history
      db.prepare("INSERT INTO vote_history (poll_id, option_id, ip_address, timestamp) VALUES (?, ?, ?, ?)").run(
        vote.poll_id, vote.option_id, vote.ip_address, vote.timestamp
      );
      // Delete from active votes
      db.prepare("DELETE FROM votes WHERE id = ?").run(voteId);
    });

    transaction();

    // Broadcast update
    const results = getPollResults(vote.poll_id);
    io.emit(`poll-update-${vote.poll_id}`, results);

    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  io.on("connection", (socket) => {
    console.log("Client connected");
    socket.on("disconnect", () => console.log("Client disconnected"));
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
