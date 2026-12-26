
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const dataDir = path.join(process.cwd(), "data");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, "quickops.db");

const globalForDb = globalThis as typeof globalThis & {
  quickopsDb?: Database.Database;
};

export const db =
  globalForDb.quickopsDb ?? new Database(dbPath);

if (process.env.NODE_ENV !== "production") {
  globalForDb.quickopsDb = db;
}

db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    skills TEXT NOT NULL,
    capacity_points INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS requests (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    priority INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    skill TEXT NOT NULL,
    effort_points INTEGER NOT NULL,
    unassigned_reason TEXT
  );

  CREATE TABLE IF NOT EXISTS assignments (
    request_id TEXT PRIMARY KEY,
    agent_id TEXT NOT NULL,
    assigned_at TEXT NOT NULL,
    FOREIGN KEY (request_id) REFERENCES requests(id),
    FOREIGN KEY (agent_id) REFERENCES agents(id)
  );
`);

const agentCount = db.prepare(
  "SELECT COUNT(*) as count FROM agents"
).get() as { count: number };

if (agentCount.count === 0) {
  const seedPath = path.join(dataDir, "seed.json");
  const seed = JSON.parse(fs.readFileSync(seedPath, "utf-8"));

  const insertAgents = db.prepare(`
    INSERT INTO agents (id, name, skills, capacity_points)
    VALUES (?, ?, ?, ?)
  `);

  const insertRequests = db.prepare(`
    INSERT INTO requests (
      id, title, priority, created_at, skill, effort_points
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertSeed = db.transaction(() => {
    for (const agent of seed.agents) {
      insertAgents.run(
        agent.id,
        agent.name,
        JSON.stringify(agent.skills),
        agent.capacityPoints
      );
    }

    for (const request of seed.requests) {
      insertRequests.run(
        request.id,
        request.title,
        request.priority,
        request.createdAt,
        request.skill,
        request.effortPoints
      );
    }
  });

  insertSeed();
}
