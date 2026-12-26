
import { db } from "@/lib/db";

const validSkills = ["api", "ui", "data", "security"];

type RequestRow = {
  id: string;
  title: string;
  priority: number;
  createdAt: string;
  skill: string;
  effortPoints: number;
  unassignedReason: string | null;
  agentId: string | null;
  agentName: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateRequest(body: unknown) {
  if (!isRecord(body)) return null;

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const skill = typeof body.skill === "string" ? body.skill.trim().toLowerCase() : "";
  const priority = Number(body.priority);
  const effortPoints = Number(body.effortPoints);

  if (
    title.length < 3 ||
    title.length > 120 ||
    !validSkills.includes(skill) ||
    !Number.isInteger(priority) ||
    priority < 1 ||
    priority > 3 ||
    !Number.isInteger(effortPoints) ||
    effortPoints < 1 ||
    effortPoints > 5
  ) {
    return null;
  }

  return { title, skill, priority, effortPoints };
}

export async function GET() {
  const requests = db.prepare(`
    SELECT
      r.id,
      r.title,
      r.priority,
      r.created_at AS createdAt,
      r.skill,
      r.effort_points AS effortPoints,
      r.unassigned_reason AS unassignedReason,
      a.id AS agentId,
      a.name AS agentName
    FROM requests r
    LEFT JOIN assignments ass ON ass.request_id = r.id
    LEFT JOIN agents a ON a.id = ass.agent_id
    ORDER BY r.priority ASC, r.created_at ASC, r.id ASC
  `).all() as RequestRow[];

  return Response.json(
    requests.map(request => ({
      id: request.id,
      title: request.title,
      priority: request.priority,
      createdAt: request.createdAt,
      skill: request.skill,
      effortPoints: request.effortPoints,
      assignment: request.agentId
        ? {
            agentId: request.agentId,
            agentName: request.agentName
          }
        : null,
      unassignedReason: request.unassignedReason
    }))
  );
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const details = validateRequest(body);

    if (!details) {
      return Response.json(
        { error: "Invalid request details" },
        { status: 400 }
      );
    }

    const latest = db.prepare(`
      SELECT MAX(CAST(SUBSTR(id, 2) AS INTEGER)) AS lastId
      FROM requests
    `).get() as { lastId: number | null };

    const id = `R${(latest.lastId ?? 100) + 1}`;
    const createdAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO requests (
        id, title, priority, created_at, skill, effort_points
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      id,
      details.title,
      details.priority,
      createdAt,
      details.skill,
      details.effortPoints
    );

    return Response.json({
      message: "Request created successfully",
      request: {
        id,
        ...details,
        createdAt,
        assignment: null
      }
    }, { status: 201 });
  } catch {
    return Response.json(
      { error: "Unable to create request" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body: unknown = await request.json();
    const id = isRecord(body) && typeof body.id === "string" ? body.id.trim() : "";
    const details = validateRequest(body);

    if (!id || !details) {
      return Response.json(
        { error: "Invalid request details" },
        { status: 400 }
      );
    }

    const existing = db.prepare(
      "SELECT id FROM requests WHERE id = ?"
    ).get(id);

    if (!existing) {
      return Response.json(
        { error: "Request not found" },
        { status: 404 }
      );
    }

    db.prepare(`
      UPDATE requests
      SET
        title = ?,
        priority = ?,
        skill = ?,
        effort_points = ?,
        unassigned_reason = CASE
          WHEN EXISTS (
            SELECT 1 FROM assignments WHERE request_id = requests.id
          ) THEN unassigned_reason
          ELSE NULL
        END
      WHERE id = ?
    `).run(
      details.title,
      details.priority,
      details.skill,
      details.effortPoints,
      id
    );

    return Response.json({
      message: "Request updated successfully",
      request: { id, ...details }
    });
  } catch {
    return Response.json(
      { error: "Unable to update request" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");

    if (!id) {
      return Response.json(
        { error: "Request ID is required" },
        { status: 400 }
      );
    }

    const existing = db.prepare(
      "SELECT id FROM requests WHERE id = ?"
    ).get(id);

    if (!existing) {
      return Response.json(
        { error: "Request not found" },
        { status: 404 }
      );
    }

    const removeRequest = db.transaction(() => {
      db.prepare(
        "DELETE FROM assignments WHERE request_id = ?"
      ).run(id);

      db.prepare(
        "DELETE FROM requests WHERE id = ?"
      ).run(id);
    });

    removeRequest();

    return Response.json({
      message: "Request deleted successfully",
      id
    });
  } catch {
    return Response.json(
      { error: "Unable to delete request" },
      { status: 500 }
    );
  }
}
