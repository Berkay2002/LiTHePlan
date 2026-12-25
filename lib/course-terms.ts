/** The texts a course is described with. Outcomes only add weight to words that some course has as content. */
export interface CourseText {
  content?: string;
  id: string;
  name: string;
  outcomes?: { intro: string | null; points: string[] };
}

/** What `countTerms` learns from all courses (about 0.1 s, so once per server): which words are rare, and how each is spelled. */
export interface TermCounts {
  courses: number;
  /** How many courses have the term in their name or content. */
  inCourses: Map<string, number>;
  /** "kalman" is always "Kalman", "regression" only when it starts a sentence. */
  spelling: Map<string, string>;
}

const words = (text: string) => new Set(text.trim().split(/\s+/));

/** Between two topics, never in one: grammar, and the words every syllabus uses. */
const BETWEEN = words(`
a about above according account achieve achieved across act actively ad add addition additional address addressed addresses adjacent affect affected affects after again against aim aimed aims all allow along already also although always am among amount amounts an analyse analysed analyses-of analyze analyzed and another any appear applied-to apply applying approach approaches appropriate are area areas arise around article articles as ask aspect aspects assess assessed at attend available aware
be become based been before begin being below besides best better between beyond both bring brings brief broad build building-on builds built but by
calculate can carried carry case-by-case cases certain change changing choose choosing chosen clear clearly close closely comes common commonly compare completed completing completion comprehensive concept concepts concern concerning concerns conduct conducted conducting connect connected connection connections consequence consequences consider considerations considered considering considers consist consists construct contain containing contains content contents context contexts contribute could course courses cover covered covering covers create created creating current currently
deal dealing deals deep deepen deepened deeper define defined definition definitions demonstrate depending derive describe described describes describing description descriptions detail detailed determine develop developed develops differ difference differences different difficulties directly discuss discussed discusses discussion discussions divided do document does done down draw due during
each e.g eg easily either emphasis emphasize employ enable end enough especially essential establish etc evaluate even every examine examined example examples except exercise exercises exist existing expected experience explain explore extended extent extensive
far few field-of fields final finally find first focus focused focuses focusing follow following follows for form formal forms formulate found foundation foundations four from full fundamental fundamentals furthermore further future
gain general generally get give given gives giving go goal goals good great group groups guest
had has have having he help her here high higher highly his hold holds home how however
i idea ideas identify ie i.e if ii iii illustrate illustrated implement implemented important importance improve in in-depth include included includes including increase increased independent independently individual influence inner insight insights instance instead intended interest into introduce introduced introduces introducing introduction introductory investigate involved involving is issue issues it its iv
judge justify just
keep key kind kinds know knowledge known
lab laboration laborations labs laboratory largely last later latter lead learn lecture lecturer lecturers lectures less let level levels like limitations limited link list literature long look low
made main mainly major make makes making manage manner many master may mean means meet mention method methodologies methodology methods might mixed mode-of modern more most motivate much multiple must my
name namely natural-to necessary need needed needs new next no non nor normal not note number
objective objectives obtain obtained occur of often on once one ones only open or oral orally order ordinary-to other others our out outline over overall overview own
part participants particular parts per perform performed perspective perspectives phase phases place places plan possibilities possible practical practice practices practise prepare present presentation presentations presented presents previous principle principles prior problem problems produce project-based projects properties property propose provide provided provides purpose purposes put
question questions quite
raise range rather read reading real reason recent refer reflect regard regarding relate related relates relation relations relationship relevance relevant report reports require required requirement requirements requires respect respective result results review role run
same scope second section see select selected selection seminar seminars series several shall she short should show shown significant similar simple simpler since single site skill skills small so solution solutions solve solved solving some something sometimes special specific specifically stage stages start state-of started steps still student students studied studies study studying subject subjects such suitable supported
take taken takes taking task tasks teach teaching team technique techniques term terms than that the their them then theoretical there thereby therefore these they thing things third this those three through throughout thus to today together too tool tools top topic topics total toward towards treat treated treats trends two type types typical
under understand understanding up upon us use used useful user-of uses using usually utilize
various vary very via view viewpoint views visit visits
was way ways we well were what when where whether which while who whole whose why wide will with within without work working works world would write writing written
year years yet you your
advanced basic starting concludes entails ongoing active latest assessing critical critically one's
opposition engage combination combinations experiences theme themes relationships opportunities opportunity possibility
conclusions center efforts organize organise organised organized proposing supervisor finding findings benefits highlights
facing implementing broader underlying comprises varies vs intends handle emerging directions shows programme programmes
teaches examines dealt surrounding determination generate five six-of facts hand hands carrying train roles managed ending turn
investigation investigations contribution outlook involvement individuals contemporary beginner examine terminology collect
abilities illustration illustrations comparisons conventions facilitating intend analyzes analyses-to upg1 university
och att av för i med på samt som till en ett den det de är om vid från eller kursen inom olika
`);

/** Fine inside a topic ("linear algebra", "supply chain management"), but not a topic alone. */
const NOT_ALONE = words(`
ability abstract acceptance accuracy action actions active activities activity actual adaptive advanced advantages algorithm algorithms alternative alternatives analog analyses analysis analytic analytical application applications applied artificial assembly assessment assumptions automatic automated average
background balance base basic basics basis behavior behaviour binary block body boundary building business
calculation calculations capacity case central chain chains challenge challenges change changes characteristic characteristics characterization choice choices circular class classes classic classical classification closed code collection combined commercial companies company comparison complete complex complexity component components computational computer concrete condition conditions conservation constraints construction continuous control conversion core corporate cost costs creation critical customer cycle
data day decision decisions degree demand density dependent design designs developing development developments device devices diagrams differential digital dimension dimensions direct discrete distributed distribution distributions domain dynamic dynamical dynamics
early economic economical economically effect effective effects efficiency efficient electric electrical electronic element elementary elements embedded empirical engineer engineering engineers enterprise environment environments equation equations error errors estimation evaluation exact experiment experimental experiments external
factor factors feature features field finite firm firms fixed flow flows force forces formation formula formulation framework frameworks free frequency function functional functionality functions
generalized generated generation global goods graphical growth
handling hard hardware healthcare-related historical history holistic human hybrid
image implementation implementations implications improvement independence industrial industries industry information initial innovative input instruments integral integrated integration interaction interactions interactive internal international interpretation investment
joint
language languages law laws layer layers layout legal life light limit limits line linear lines load local logical loss lower
machine machines maintenance management manual map market markets mass material materials mathematical mathematics matter measure measurement measurements measures measuring mechanical mechanism mechanisms media medium medical message mobile mode model modeling modelling models modes modern multi multivariate
national natural nature negative network networks non-linear nonlinear numerical
object objects observations operation operational operations operator operators optimal options order-of ordinary organisation organization organizational organizations oriented output
parallel parameter parameters partial path pattern patterns people performance period periodic personal physical planning plane point points policy position positive potential power practical-work preparation pressure primary private procedure procedures process processes processing product production products professional program programs project prototype public pure
qualitative quality quantitative quantity quantum
random rate rates ratio reaction reactions realization reduced reduction reference regulation regulations regulatory relative reliability representation representations research resource resources response responsibility responsible risk risks rules
safety sample scale scheduling-of science sciences scientific search secondary security sensitivity sequence sequences sequential service services set sets settings shape signal signals simulation simulations situation situations size smart social societal society software solid source sources space spaces spatial specification specifications speed stability standard standards state states static statistical stochastic storage strategic strategies strategy strength strong structural structure structured structures success supply support surface surfaces sustainability sustainable symmetric synthesis system systematic systems
target technical technological technologies technology test tests theorem theorems theories theory time times tracking-of trade-offs traditional transfer transformation transformations transition transport treatment
access actors administration agent agreement angle argument assignment assignments association authorities band blocks
capabilities capability color colour community company's compact compulsory confidence configuration configurations
continuity convention coordinate coordinates coordination couplings creep criteria criterion cross delivery directives
display displays division divisions entry establishment evolution exchange exchanges existence expectation expectations
experimentation explicit fast flexibility foreign frames green grouping health humans impact impacts implicit incomplete
instruction instructions intelligent inverse judgment libraries library links lists matching maximum minimum module modules
moment moments moving multi-level occupied participation placement positioning profession pulse rank ranking reducing
reference references right rights rigid robust separation sectors sector sessions soft specificity statements summary
text texts thinking timing top-down tradeoffs training transition transitions vision visions web white winding workplace
continuous-time discrete-time high-level large-scale low-level real-time real-world time-dependent hidden hierarchy
attention care integer learning least net secure squares
unit units upper usage user users
validation value values variable variables variation variations vector verification version virtual visual visualization-of volume
water-related
large host portfolio reflecting reflection incident incidents entire degree revolution competition norm norms memory
reproduction culture cultures direction directions details file files deliver expansion weight charge circle civil
identification movement movements stream indexing trade extraction complement acquisition controlling integrating
enhance monitoring execution operating excellence teams consumption applicable searching reasoning studio internship
honours survey surveys map maps mapping communication communications recognition addressing approximation interface
interfaces template templates exception exceptions replication buildings air city cities first-order convergence
economy sweden agents protection gate grid capital acceleration collaboration cooperation institutions improvements
uniqueness completeness decomposition decompositions projection projections driver drivers damage prediction
predictions abstraction abstractions artifacts correspondence thread threads images filters channel channels
architecture architectures programming testing conditioning platform platforms activation commons conventions domains
aggregate bases reality events exploring pass portrait portraits coli
`);

/** "supervised", "clinical", "robustly": words that wait for the next one. */
const ADJECTIVE =
  /(?:^computer|^monte|^cross|al|ic|ive|ous|ed|ly|able|ible|ar|ary|less|ful|based)$/i;
const NOUN =
  /(?:signal|material|metal|capital|polynomial|crystal|traffic|logic|ceramic|plastic|fabric|derivative|radar|scalar|grammar|mineral|interval|potential|integral|retrieval|renewal|speed|seed|arithmetic|^metric|statistic|heuristic|characteristic|assembly|anomaly|supply|family|variable|table|cable|library|boundary)$/i;

/** The end of "Markov chain Monte Carlo" and "life cycle assessment", not the start of a topic. */
const NOT_FIRST = /^(?:chain|cycle)$/i;
/** Names that the syllabuses only write where every word has a capital, or without one. */
const PEOPLE = words("gauss hilbert lorentz maxwell poincaré");

/** A topic is at most this many words. */
const LONGEST = 3;
/** A word in more than one course of eight tells no two courses from the rest. */
const COMMON = 1 / 8;

const WORD =
  /\p{L}[\p{L}\d]*(?:['’.-][\p{L}\d]+)*(?:\+\+|#)?|\d[\p{L}\d]*(?:-\p{L}+)?/gu;

const OWNER = /['’]s$/;

/** One key for "models" and "model", "modelling" and "modeling", "optimisation" and "optimization". */
const toKey = (word: string) =>
  word
    .toLowerCase()
    .replace(OWNER, "")
    .replace(/isation(s?)$/, "ization$1")
    .replace(/(mode|labe|signa)ll(?=ing|ed)/, "$1l")
    .replace(/our$/, "or")
    .replace(/ies$/, "y")
    .replace(/(ss|sh|ch|x)es$/, "$1")
    .replace(/(?<![suia])s$/, "")
    .replace(/(?<=[bcdfglmnprtvyz]i)a$/, "um");

/** The words between two marks or grammar words: where a topic can stand. */
function runsOf(text: string): string[][] {
  const runs: string[][] = [];
  for (const piece of text.split(/[^\p{L}\d\s'’+#.-]|[.](?=\s|$)|\s[-–]\s/u)) {
    let run: string[] = [];
    for (const [word] of piece.matchAll(WORD)) {
      if (BETWEEN.has(word.toLowerCase().replace(OWNER, ""))) {
        runs.push(run);
        run = [];
      } else {
        run.push(word);
      }
    }
    runs.push(run);
  }
  return runs.filter((run) => run.length > 0);
}

const isAdjective = (word: string) => ADJECTIVE.test(word) && !NOUN.test(word);

const standsAlone = (word: string) =>
  word.length > 1 &&
  !NOT_ALONE.has(word.toLowerCase().replace(OWNER, "")) &&
  !isAdjective(word);

/** "Regression", unlike "MATLAB", "pH" and "Cramer-Rao". */
const STARTS_BIG = /^\p{Lu}[\p{Ll}\d]*(?:-\p{Ll}+)*$/u;
const AFTER_SMALL = /(?:^|\s)\p{Ll}[\p{L}-]*\s$/u;

/** Every topic in a text by its key, with its words as written there. */
function findTerms(text: string): { key: string; spelled: string[] }[] {
  return runsOf(text).flatMap((run) =>
    run.flatMap((_, start) =>
      Array.from({ length: LONGEST }, (_unused, more) =>
        run.slice(start, start + more + 1)
      )
        .filter(
          (spelled, more) =>
            spelled.length === more + 1 &&
            (more > 0 || standsAlone(spelled[0])) &&
            !isAdjective(spelled[more]) &&
            !/^\d+$/.test(spelled[0]) &&
            !NOT_FIRST.test(spelled[0])
        )
        .map((spelled) => ({ key: spelled.map(toKey).join(" "), spelled }))
    )
  );
}

const topicsText = ({ content, name }: CourseText) =>
  `${name}.\n${content ?? ""}`;
const outcomesText = ({ outcomes }: CourseText) =>
  [outcomes?.intro, ...(outcomes?.points ?? [])].filter(Boolean).join("\n");

export function countTerms(courses: CourseText[]): TermCounts {
  const inCourses = new Map<string, number>();
  const spellings = new Map<string, Map<string, number>>();
  for (const course of courses) {
    const text = topicsText(course);
    const all = `${text}\n${outcomesText(course)}`;
    for (const key of new Set(findTerms(text).map((term) => term.key))) {
      inCourses.set(key, (inCourses.get(key) ?? 0) + 1);
    }
    for (const { 0: word, index } of all.matchAll(WORD)) {
      const own = spellings.get(word.toLowerCase()) ?? new Map();
      spellings.set(word.toLowerCase(), own);
      // A capital proves nothing at the start of a sentence, in a heading or in a list
      if (!STARTS_BIG.test(word) || AFTER_SMALL.test(all.slice(0, index))) {
        own.set(word, (own.get(word) ?? 0) + 1);
      }
    }
  }
  const spelling = new Map(
    [...spellings]
      .filter(([, own]) => own.size > 0)
      .map(([lower, own]) => {
        const [[most, times]] = [...own].sort((a, b) => b[1] - a[1]);
        return [lower, own.get(lower) === times ? lower : most];
      })
  );
  for (const name of PEOPLE) {
    spelling.set(name, name[0].toUpperCase() + name.slice(1));
  }
  return { courses: courses.length, inCourses, spelling };
}

/** How much each topic says about the course: often in it, rare in the others. */
export function weighTerms(
  course: CourseText,
  { courses, inCourses }: TermCounts
): Map<string, number> {
  const often = new Map<string, number>();
  const add = (text: string, times: number) => {
    for (const { key } of findTerms(text)) {
      const found = inCourses.get(key) ?? 0;
      if (found > 1 && found <= courses * COMMON) {
        often.set(key, (often.get(key) ?? 0) + times);
      }
    }
  };
  add(course.name, 3);
  add(course.content ?? "", 1);
  add(outcomesText(course), 0.5);
  return new Map(
    [...often].map(([key, times]) => [
      key,
      (1 + Math.log(times + 0.5)) *
        Math.log(courses / (inCourses.get(key) ?? 1)),
    ])
  );
}

const holds = (longer: string, shorter: string) =>
  ` ${longer} `.includes(` ${shorter} `);

/** The best first; "support vector machine" makes "vector machine" and "support" superfluous. */
function rank(weights: Map<string, number>, spelled: Map<string, string>) {
  const best = [...weights]
    .filter(([key]) => spelled.has(key))
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return best
    .filter(
      ([key]) => !best.some(([other]) => other !== key && holds(other, key))
    )
    .map(([key]) => spelled.get(key) as string);
}

/** Only what stands in the name or the content is shown, in the course's own words. */
function spell(course: CourseText, { spelling }: TermCounts) {
  const own = new Map<string, string>();
  for (const { key, spelled } of findTerms(topicsText(course))) {
    if (!own.has(key)) {
      own.set(
        key,
        spelled
          .reduce((term, word) => {
            // "Carlo" only ever stands after "Monte", so the name before it decides
            const alone = /(?:^|\s)\p{Lu}\S*$/u.test(term)
              ? word
              : word.toLowerCase();
            const known = STARTS_BIG.test(word) ? alone : word;
            const next = spelling.get(word.toLowerCase()) ?? known;
            return term ? `${term} ${next}` : next;
          }, "")
          .replace(/^(\S+)['’]s$/, "$1")
      );
    }
  }
  return own;
}

/** The course's topics that at least one other course has too, the most telling first. */
export const termsOf = (course: CourseText, counts: TermCounts): string[] =>
  rank(weighTerms(course, counts), spell(course, counts));

/** The topics two courses share, as the first one spells them. */
export function sharedTerms(
  a: CourseText,
  b: CourseText,
  counts: TermCounts
): string[] {
  const other = weighTerms(b, counts);
  const shared = [...weighTerms(a, counts)].flatMap(([key, weight]) => {
    const theirs = other.get(key);
    return theirs ? [[key, weight * theirs] as const] : [];
  });
  const theirs = spell(b, counts);
  return rank(
    new Map(shared.filter(([key]) => theirs.has(key))),
    spell(a, counts)
  );
}
