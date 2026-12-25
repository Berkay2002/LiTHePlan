import { listedCourses } from "@/lib/catalogue";

export const dynamic = "force-static";

/** The course list for the browser. One small static file instead of a query per filter. */
export function GET() {
  return Response.json(listedCourses);
}
