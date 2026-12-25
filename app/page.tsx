import { Catalogue } from "@/components/courses/catalogue";
import { SitePage } from "@/components/site/site-page";
import { catalogue, listedCourses } from "@/lib/catalogue";

const FIRST_ROWS = 24;

const unique = (values: string[]) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b, "sv"));

const byCode = [...listedCourses].sort((a, b) => a.id.localeCompare(b.id));

const options = {
  areas: unique(listedCourses.flatMap((course) => course.huvudomraden)),
  campuses: unique(
    listedCourses.flatMap((course) =>
      course.offerings.map(({ campus }) => campus)
    )
  ),
  exams: unique(listedCourses.flatMap((course) => course.examination)),
  programmes: [...catalogue.programmes].sort((a, b) =>
    a.name.localeCompare(b.name)
  ),
};

export default function Home() {
  return (
    <SitePage>
      <Catalogue
        firstCourses={byCode.slice(0, FIRST_ROWS)}
        options={options}
        terms={catalogue.terms}
        total={listedCourses.length}
      />
    </SitePage>
  );
}
