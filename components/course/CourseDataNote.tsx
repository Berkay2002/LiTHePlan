import type { CatalogueAbout } from "@/types/course";

const formatDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  });

/** Where the course data comes from, when it was read and that it can still change. */
export function CourseDataNote({
  about,
  className = "",
}: {
  about: CatalogueAbout;
  className?: string;
}) {
  return (
    <p className={`text-sm text-muted-foreground ${className}`}>
      Course data last updated {formatDate(about.builtAt)} from{" "}
      <a
        className="text-primary underline hover:text-primary/80"
        href={about.source}
        rel="noopener noreferrer"
        target="_blank"
      >
        studieinfo.liu.se
      </a>
      , for programmes that started {about.admission} (term 7 is{" "}
      {about.terms[7]}, term 8 is {about.terms[8]}, term 9 is {about.terms[9]}
      ). It is preliminary: the university can still change courses, periods and
      blocks, so check there before you apply.
    </p>
  );
}
