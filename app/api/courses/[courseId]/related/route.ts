import { NextResponse } from "next/server";
import { errorResponse, successResponse } from "@/lib/api-response";
import { getCourse, listedCourses } from "@/lib/catalogue";
import { getRelatedCourses } from "@/lib/course-utils";
import { logger } from "@/lib/logger";
import { coursesLimiter, getClientIP } from "@/lib/rate-limit";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> }
) {
  const requestId = logger.generateRequestId();
  const clientIP = getClientIP(request.headers);

  const rateLimitResult = coursesLimiter.limit(clientIP);
  if (!rateLimitResult.success) {
    logger.warn("Rate limit exceeded for related courses", {
      requestId,
      clientIP,
    });

    return NextResponse.json(errorResponse("Too many requests", requestId), {
      status: 429,
      headers: {
        "X-RateLimit-Limit": String(rateLimitResult.limit),
        "X-RateLimit-Remaining": String(rateLimitResult.remaining),
        "X-RateLimit-Reset": String(rateLimitResult.reset),
      },
    });
  }

  const course = getCourse((await params).courseId);
  if (!course) {
    return NextResponse.json(errorResponse("Unknown course", requestId), {
      status: 404,
    });
  }

  return NextResponse.json(
    successResponse(
      { courses: getRelatedCourses(course, listedCourses) },
      requestId
    ),
    {
      headers: {
        "Cache-Control":
          "public, max-age=3600, s-maxage=7200, stale-while-revalidate=86400",
      },
    }
  );
}
