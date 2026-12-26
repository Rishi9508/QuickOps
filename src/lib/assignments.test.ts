
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runAssignment } from "./assignment";

let database: Database.Database;

beforeEach(() => {
  database = new Database(":memory:");

  database.exec(`
    CREATE TABLE agents (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      skills TEXT NOT NULL,
      capacity_points INTEGER NOT NULL
    );

    CREATE TABLE requests (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      priority INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      skill TEXT NOT NULL,
      effort_points INTEGER NOT NULL,
      unassigned_reason TEXT
    );

    CREATE TABLE assignments (
      request_id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      assigned_at TEXT NOT NULL,
      FOREIGN KEY (request_id) REFERENCES requests(id),
      FOREIGN KEY (agent_id) REFERENCES agents(id)
    );
  `);
});

afterEach(() => {
  database.close();
});

function addAgent(
  id: string,
  skills: string[],
  capacity: number
) {
  database.prepare(`
    INSERT INTO agents (id, name, skills, capacity_points)
    VALUES (?, ?, ?, ?)
  `).run(id, id, JSON.stringify(skills), capacity);
}

function addRequest(
  id: string,
  priority: number,
  skill: string,
  effort: number,
  createdAt = "2026-12-26T10:00:00.000Z"
) {
  database.prepare(`
    INSERT INTO requests (
      id, title, priority, created_at, skill, effort_points
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, id, priority, createdAt, skill, effort);
}

describe("runAssignment", () => {
  it("assigns requests to agents with matching skills", () => {
    addAgent("A1", ["api"], 5);
    addRequest("R1", 1, "api", 2);

    const result = runAssignment(database);

    expect(result.assignedCount).toBe(1);

    const assignment = database.prepare(
      "SELECT * FROM assignments WHERE request_id = ?"
    ).get("R1") as { agent_id: string };

    expect(assignment.agent_id).toBe("A1");
  });

  it("prioritizes higher priority requests", () => {
    addAgent("A1", ["api"], 3);

    addRequest("R2", 2, "api", 1, "2026-12-26T09:00:00.000Z");
    addRequest("R1", 1, "api", 3, "2026-12-26T10:00:00.000Z");

    const result = runAssignment(database);

    expect(result.assignedCount).toBe(1);

    const assigned = database.prepare(
      "SELECT request_id FROM assignments"
    ).all() as { request_id: string }[];

    expect(assigned[0].request_id).toBe("R1");
  });

  it("does not assign requests when no agent has the required skill", () => {
    addAgent("A1", ["api"], 5);
    addRequest("R1", 1, "security", 1);

    const result = runAssignment(database);

    expect(result.assignedCount).toBe(0);
    expect(result.unassignedRequests).toContainEqual({
      id: "R1",
      reason: "no_matching_skill"
    });
  });

  it("does not exceed agent capacity", () => {
    addAgent("A1", ["api"], 2);
    addRequest("R1", 1, "api", 3);

    const result = runAssignment(database);

    expect(result.assignedCount).toBe(0);
    expect(result.unassignedRequests).toContainEqual({
      id: "R1",
      reason: "no_capacity"
    });
  });

  it("uses agent ID to break capacity ties", () => {
    addAgent("A2", ["api"], 5);
    addAgent("A1", ["api"], 5);
    addRequest("R1", 1, "api", 2);

    runAssignment(database);

    const assignment = database.prepare(
      "SELECT agent_id FROM assignments WHERE request_id = ?"
    ).get("R1") as { agent_id: string };

    expect(assignment.agent_id).toBe("A1");
  });

  it("accounts for capacity already used by existing assignments", () => {
    addAgent("A1", ["api"], 3);

    addRequest("R1", 1, "api", 2);
    addRequest("R2", 1, "api", 2);

    database.prepare(`
      INSERT INTO assignments (request_id, agent_id, assigned_at)
      VALUES (?, ?, ?)
    `).run("R1", "A1", new Date().toISOString());

    const result = runAssignment(database);

    expect(result.assignedCount).toBe(0);
    expect(result.unassignedRequests).toContainEqual({
      id: "R2",
      reason: "no_capacity"
    });
  });

  it("does not create duplicate assignments when run again", () => {
    addAgent("A1", ["api"], 5);
    addRequest("R1", 1, "api", 2);

    const firstRun = runAssignment(database);
    const secondRun = runAssignment(database);

    expect(firstRun.assignedCount).toBe(1);
    expect(secondRun.assignedCount).toBe(0);

    const count = database.prepare(
      "SELECT COUNT(*) AS count FROM assignments"
    ).get() as { count: number };

    expect(count.count).toBe(1);
  });
});
