import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ProgrammeData } from "@/components/programme-page/programme-data";
import { ProgrammePage } from "@/components/programme-page/programme-page";
import { SitePage } from "@/components/site/site-page";
import { catalogue, getProgramme, listedCourses } from "@/lib/catalogue";
import { countCourses, listPlanned } from "@/lib/programme-page";
import { describeProgramme, titleProgramme } from "@/lib/search-words";

interface Props {
  params: Promise<{ code: string }>;
}

export const generateStaticParams = () =>
  catalogue.programmes.map(({ code }) => ({ code }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const programme = getProgramme((await params).code.toUpperCase());
  if (!programme) {
    return { title: "Programme not found" };
  }
  const terms = programme.kind === "master" ? "1 to 3" : "7 to 9";
  return {
    alternates: { canonical: `/programme/${programme.code}` },
    description: describeProgramme(programme, {
      courses: countCourses(listPlanned(listedCourses, programme.code)),
      specialisations: programme.specialisations.length,
      terms,
    }),
    title: { absolute: titleProgramme(programme, terms) },
  };
}

export default async function Page({ params }: Props) {
  const { code } = await params;
  const programme = getProgramme(code.toUpperCase());
  if (!programme) {
    notFound();
  }
  if (programme.code !== code) {
    permanentRedirect(`/programme/${programme.code}`);
  }
  return (
    <SitePage>
      <ProgrammeData programme={programme} />
      <ProgrammePage programme={programme} />
    </SitePage>
  );
}
