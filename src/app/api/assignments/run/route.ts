
import { runAssignment } from "@/lib/assignment";

export async function POST() {
  try {
    const result = runAssignment();

    return Response.json({
      message: "Assignment completed successfully",
      ...result
    });
  } catch {
    return Response.json(
      { error: "Unable to complete assignment" },
      { status: 500 }
    );
  }
}
