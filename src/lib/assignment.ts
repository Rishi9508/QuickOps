
import Database from "better-sqlite3";
import { db } from "./db";

type Agent = {
  id: string;
  name: string;
  skills: string[];
  capacityPoints: number;
  remainingCapacity: number;
};

type AgentRow = {
  id: string;
  name: string;
  skills: string;
  capacityPoints: number;
};

type Request = {
  id: string;
  title: string;
  priority: number;
  createdAt: string;
  skill: string;
  effortPoints: number;
};

export function runAssignment(database: Database.Database = db) {
  return database.transaction(() => {
    const agents = (database.prepare(`
      SELECT id, name, skills, capacity_points AS capacityPoints
      FROM agents
      ORDER BY id ASC
    `).all() as AgentRow[]).map(agent => ({
      ...agent,
      skills: JSON.parse(agent.skills) as string[],
      remainingCapacity: agent.capacityPoints
    })) as Agent[];

    const usage = database.prepare(`
      SELECT a.agent_id AS agentId,
             SUM(r.effort_points) AS usedCapacity
      FROM assignments a
      JOIN requests r ON r.id = a.request_id
      GROUP BY a.agent_id
    `).all() as { agentId: string; usedCapacity: number }[];

    for (const item of usage) {
      const agent = agents.find(a => a.id === item.agentId);

      if (agent) {
        agent.remainingCapacity -= item.usedCapacity;
      }
    }

    const requests = database.prepare(`
      SELECT r.id, r.title, r.priority,
             r.created_at AS createdAt,
             r.skill, r.effort_points AS effortPoints
      FROM requests r
      WHERE NOT EXISTS (
        SELECT 1 FROM assignments a
        WHERE a.request_id = r.id
      )
      ORDER BY r.priority ASC, r.created_at ASC, r.id ASC
    `).all() as Request[];

    const insertAssignment = database.prepare(`
      INSERT INTO assignments (request_id, agent_id, assigned_at)
      VALUES (?, ?, ?)
    `);

    const updateReason = database.prepare(`
      UPDATE requests
      SET unassigned_reason = ?
      WHERE id = ?
    `);

    let assignedCount = 0;

    for (const request of requests) {
      const matchingAgents = agents.filter(agent =>
        agent.skills.includes(request.skill)
      );

      if (matchingAgents.length === 0) {
        updateReason.run("no_matching_skill", request.id);
        continue;
      }

      const eligibleAgents = matchingAgents
        .filter(agent => agent.remainingCapacity >= request.effortPoints)
        .sort((a, b) =>
          b.remainingCapacity - a.remainingCapacity ||
          a.id.localeCompare(b.id)
        );

      if (eligibleAgents.length === 0) {
        updateReason.run("no_capacity", request.id);
        continue;
      }

      const agent = eligibleAgents[0];

      insertAssignment.run(
        request.id,
        agent.id,
        new Date().toISOString()
      );

      updateReason.run(null, request.id);

      agent.remainingCapacity -= request.effortPoints;
      assignedCount++;
    }

    const unassignedRequests = database.prepare(`
      SELECT id, unassigned_reason AS reason
      FROM requests
      WHERE NOT EXISTS (
        SELECT 1 FROM assignments
        WHERE assignments.request_id = requests.id
      )
      ORDER BY priority ASC, created_at ASC, id ASC
    `).all();

    return {
      assignedCount,
      unassignedRequests
    };
  })();
}
