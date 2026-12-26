
import { db } from "@/lib/db";

export async function GET() {
  const agents = db.prepare(`
    SELECT
      a.id,
      a.name,
      a.skills,
      a.capacity_points AS capacityPoints,
      COALESCE(SUM(r.effort_points), 0) AS usedCapacity
    FROM agents a
    LEFT JOIN assignments ass ON ass.agent_id = a.id
    LEFT JOIN requests r ON r.id = ass.request_id
    GROUP BY a.id
    ORDER BY a.id
  `).all() as {
    id: string;
    name: string;
    skills: string;
    capacityPoints: number;
    usedCapacity: number;
  }[];

  return Response.json(
    agents.map(agent => ({
      ...agent,
      skills: JSON.parse(agent.skills),
      remainingCapacity: agent.capacityPoints - agent.usedCapacity
    }))
  );
}
