
import { db } from "@/lib/db";

export async function GET() {
  const agents = db.prepare(
    "SELECT COUNT(*) as count FROM agents"
  ).get() as { count: number };

  const requests = db.prepare(
    "SELECT COUNT(*) as count FROM requests"
  ).get() as { count: number };

  return Response.json({
    status: "ok",
    agents: agents.count,
    requests: requests.count
  });
}
