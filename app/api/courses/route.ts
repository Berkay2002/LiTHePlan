import { type NextRequest, NextResponse } from "next/server";
import { errorResponse, successResponse } from "@/lib/api-response";
import { catalogue, listedCourses } from "@/lib/catalogue";
import {
  CourseFiltersSchema,
  filterCourses,
  getRawCourseFilters,
} from "@/lib/course-discovery";
import { logger } from "@/lib/logger";
import { coursesLimiter, getClientIP } from "@/lib/rate-limit";
import type { CatalogueAbout } from "@/types/course";

/** Answers from the course file in the repo: no database is asked. */
export function GET(request: NextRequest) {
  const requestId = logger.generateRequestId();
  const clientIP = getClientIP(request.headers);

  const rateLimitResult = coursesLimiter.limit(clientIP);
  if (!rateLimitResult.success) {
    logger.warn("Rate limit exceeded for courses", {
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

  const parsed = CourseFiltersSchema.safeParse(
    getRawCourseFilters(request.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      errorResponse("Invalid filter parameters", requestId),
      { status: 400 }
    );
  }

  const { limit, loadAll, page, ...filters } = parsed.data;
  const matching = filterCourses(listedCourses, filters);
  const offset = (page - 1) * limit;

  return NextResponse.json(
    successResponse(
      {
        about: {
          admission: catalogue.admission,
          builtAt: catalogue.builtAt,
          source: catalogue.source,
          terms: catalogue.terms,
        } satisfies CatalogueAbout,
        courses: loadAll ? matching : matching.slice(offset, offset + limit),
        pagination: {
          page,
          limit,
          total: matching.length,
          totalPages: Math.ceil(matching.length / limit),
          hasMore: loadAll ? false : offset + limit < matching.length,
        },
      },
      requestId
    ),
    { headers: { "Cache-Control": "public, max-age=300, s-maxage=600" } }
  );
}
