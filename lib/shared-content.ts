import { catalogue } from "@/lib/catalogue";
import { courseDetails } from "@/lib/course-details";
import {
  type CourseText,
  countTerms,
  sharedTerms,
  termsOf,
} from "@/lib/course-terms";
import type { CatalogueCourse } from "@/types/course";

const textOf = ({ content, id, name }: CatalogueCourse): CourseText => ({
  content,
  id,
  name,
  outcomes: courseDetails(id).outcomes,
});

/** Learnt from all courses once per server, when somebody first compares. */
let counts: ReturnType<typeof countTerms> | undefined;

/** Enough to tell two courses apart, and still read at a glance. */
const MOST = { own: 6, shared: 12 };

/**
 * Rare enough to tell courses apart, but no subject when they stand alone: "worlds", "option", "neighbors". Only for
 * what this page shows. How alike two courses are (`scripts/catalogue/alike.ts`) still counts them.
 */
const NO_SUBJECT = new Set(
  `
abs absorption academia accidents acts adapt adaptation adapts adds adjacency advance advantage affecting agreements
alla allocation analys analytics analyzing andra angles animals använda aperture apertures applicability
approximations arising arm array art atoms attributes authority auto automation availability averaging avoid axis
balances balancing barriers batch bearing becoming beginning begrepp behandlas behaviors bending bias bisection
boards bodies bond book books boolean bound boundaries bounds branch brand brands break buses businesses buying
by-product by-products både capture carrier carriers cartesian cascade casting categories cause causes cd character
chart charts chemicals citizen client clock clocks cloud clouds co-production coefficient coefficients coherence
collision column combine combines coming communities competing compliance compute computing conjugate conjugates
connecting connectivity connects consistency constitute constitutes constraint constructors consumer contact
continuation continue continues continuum contours contracts contrasts controller controllers coordinate-free correct
corresponding counting country coupling credit criticism critique customers cutting cycles cylinders damages
data-driven decision-making deepening defining del delay delays demands dependence dependency derivation descriptors
designers designing dessa detect detection detector detectors diagram dimensioning disadvantages discourse discovery
distance distances disturbance disturbances documentation documents domes drag drawing drives driving duality editing
editor education effekt elimination emphasizing enabling encompasses energi energy-efficient engagement enhancement
enhancements enkla ensemble ensembles ensure ensuring equivalence er essay estimate estimators eu european evaluating
event everyday evidence examination examining excitation excitations exciting exclusion exempelvis exemplify experts
exploration explores expression expressions extending extensions facilitation facilities facility failure failures
families family faser feedback figures filtering flat fokus footprint format formats forming formulas formulating
formulations fragmentation frame front fulfill följande företag företaget företagets förståelse game games gender
generating generators genom government greedy ground grow growing grundläggande guiding habitat handles hands-on head
heap held heterogeneity hierarchies high-resolution home hp hub hubs hur hypotheses hypothesis ice identifieras
identity implants improving impulse incentives incl influencing inheritance initiation injection inkluderas
inspection integrate integrity intensity interconnect intermediate interplay interpret intersection intersections
interval intervals intervention interventions introduktion invariant involve involves io iteration iterators itself
job jurisdiction jurisdictions just-in-time kommer kommunikationssituationer krav kulturella ladder lambda larger
latent leader leaders leading leakage lemma length lens lifetime linearity liquid loads localisation location
long-term loops majority manager managers managing manipulation manufacture manufacturer manufacturers mappings
matters mellan micro migration mitigation mixtures modeller mot motif motifs motion motivation multi-channel
multi-user multiplication muscle människors mångfald möjligheter navigation neighbors neighbour niche notation
notions novel numbers observer observers offer offering offerings offers operate operates optimizing option
organisationer organisationers orientation origin origins outcomes outside packaging packet paper papers paradigm
paradigms paradoxes partitioning partner partners party passing patient payment penalty perfect perspektiv phenomena
philosophies picture pictures pieces pipeline plants plate plates player players plot plots policies politics
populations pose poses positions post potentials powder pre-study prerequisites presence preserving prevention price
prices printing priority problem-solving producing productivity professionalism professions profile profiles projekt
promotes proof proofs proper prospects prototyping providing publications puts quantities queries query quotient
ranging rationale raw ray realisation realizations record reduce reflektion region regioner regions remote repetition
reporting residue residues resolution responses responsibilities retention return returns reuse revenue revenues
ridge road roadmap roadmaps room rooms rotation route routes rule savings scalability scaling scenarios scene scheme
schemes screen screens searches second-order secrets seen sense senses sequencing servers serves serving setup setups
shaping shares sharing shells shift shifting shifts significance similarity simulators sizing skapa sketching
small-scale smaller sociala societies solids sound span spans species spectra spectrum speech sphere splitting stack
stacks stage stakeholder stakeholders standardization state-of-the-art step stock struktur studenterna
sub-optimization subheadings substances substitution subsystem subsystems superposition supervision supplier
suppliers supporting svenska swedish switch switching synchron så såsom table tables tangent tangents taught taxes
teman teorier thesis threat threats threshold timers timetable timetables tolerance touch touches track tradeoff
trading traffic transaction transactions transform transient translation translators transparency transportation
transports tuning typer uncertainties underpinnings ur urban usefulness utgörs utilities utility utveckling validity
variety varying vectors velocities velocity vilka warehouse warehouses waste wave weak weaknesses website window
windows wing wings wood word workflow workflows workshop workshops worlds yield zero zeros över
`
    .trim()
    .split(/\s+/)
);

const isSubject = (word: string) => !NO_SUBJECT.has(word.toLowerCase());

const plain = (word: string) => word.toLowerCase().replace(/s\b/g, "");

export interface SharedContent {
  /** What only one of them speaks of, in the order of the courses. */
  own: { id: string; words: string[] }[];
  /** Words more than one of them uses, by the courses that do: the most courses first. */
  shared: { ids: string[]; words: string[] }[];
}

/** What the courses' own texts have in common, and what only one of them speaks of. */
export function findSharedContent(courses: CatalogueCourse[]): SharedContent {
  counts ??= countTerms(catalogue.courses.map(textOf));
  const known = counts;
  const found = new Map<string, { ids: Set<string>; word: string }>();
  for (const [index, one] of courses.entries()) {
    for (const other of courses.slice(index + 1)) {
      for (const word of sharedTerms(textOf(one), textOf(other), known).filter(
        isSubject
      )) {
        const here = found.get(plain(word)) ?? { ids: new Set(), word };
        here.ids.add(one.id).add(other.id);
        found.set(plain(word), here);
      }
    }
  }
  const groups = new Map<string, { ids: string[]; words: string[] }>();
  for (const { ids: all, word } of found.values()) {
    const ids = courses.map(({ id }) => id).filter((id) => all.has(id));
    const group = groups.get(ids.join()) ?? { ids, words: [] };
    group.words.push(word);
    groups.set(ids.join(), group);
  }
  const isShared = (word: string) =>
    [...found.keys()].some(
      (key) =>
        ` ${plain(word)} `.includes(` ${key} `) ||
        ` ${key} `.includes(` ${plain(word)} `)
    );
  return {
    own: courses.map((course) => ({
      id: course.id,
      words: termsOf(textOf(course), known)
        .filter((word) => isSubject(word) && !isShared(word))
        .slice(0, MOST.own),
    })),
    shared: [...groups.values()]
      .map(({ ids, words }) => ({ ids, words: words.slice(0, MOST.shared) }))
      .sort((a, b) => b.ids.length - a.ids.length),
  };
}
