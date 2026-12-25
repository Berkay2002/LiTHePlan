import { getProgrammeRules, programmesWithRules } from "@/lib/programme-rules";

export const dynamic = "force-static";
export const dynamicParams = false;

export const generateStaticParams = () =>
  programmesWithRules.map((code) => ({ code }));

/** One programme's rules, for the plan page once it knows the student's programme. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const rules = getProgrammeRules((await params).code);
  return rules
    ? Response.json(rules)
    : Response.json({ error: "No such programme" }, { status: 404 });
}
