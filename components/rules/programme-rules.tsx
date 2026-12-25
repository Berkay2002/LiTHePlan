import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import type { RuleGroup, RulesView, RuleText } from "@/lib/programme-rules";
import { CourseCode, RuleWords } from "./rule-text";
import "./rules.css";

const TITLES: Record<RuleGroup["key"], string> = {
  choose: "Choose from a list",
  common: "The same in every programme",
  degree: "The degree",
  language: "Language",
  limits: "What counts",
  other: "Other rules",
  profile: "A profile",
  start: "Before you start",
};

const AMOUNT = /^(\d+) (.+)$/;

/** "90" large and "hp avancerad nivå" after it; a subject without an amount stays as it is. */
function RuleLabel({ label }: { label: string }) {
  const [, amount, rest] = AMOUNT.exec(label) ?? [];
  return (
    <h4 className="rule-label" data-amount={amount ? "" : undefined}>
      {amount ? <b>{amount}</b> : null} {amount ? <span>{rest}</span> : label}
    </h4>
  );
}

const OMISSION = " … ";

/** The university hangs a list of demands on one opening sentence. It is quoted with the first of them only. */
const withoutLead = (sv: string, before = ""): string => {
  const [lead, ...rest] = sv.split(OMISSION);
  return rest.length > 0 && before.split(OMISSION)[0] === lead
    ? `… ${rest.join(OMISSION)}`
    : sv;
};

function Rules({
  courses,
  planned,
  rules,
}: {
  courses: RulesView["courses"];
  planned: ReadonlySet<string>;
  rules: RuleText[];
}) {
  return rules.map(({ en, label, sv, url }, index) => (
    <div className="rule" key={`${en}${sv}`}>
      {label && label !== rules[index - 1]?.label ? (
        <RuleLabel label={label} />
      ) : null}
      <p>
        <RuleWords courses={courses} planned={planned} text={en} />
      </p>
      <p className="rule-source" lang="sv">
        {withoutLead(sv, rules[index - 1]?.sv)}
        {url ? (
          <>
            {" "}
            <a href={url}>{new URL(url).pathname.split("/").at(-1)}</a>
          </>
        ) : null}
      </p>
    </div>
  ));
}

function Fold({
  children,
  hint,
  isOpen,
  name,
  title,
}: {
  children: ReactNode;
  hint?: string;
  isOpen?: boolean;
  /** Folds with the same name close each other. */
  name?: string;
  title: string;
}) {
  return (
    <details
      className={name ? "rule-profile" : undefined}
      name={name}
      open={isOpen}
    >
      <summary>
        <h3>{title}</h3>
        {hint ? <span>{hint}</span> : null}
        <CaretDownIcon aria-hidden="true" size={20} weight="bold" />
      </summary>
      <div className="rule-fold">{children}</div>
    </details>
  );
}

const CAPITAL = /^[A-Z](?=[a-z])/;

/** "30 hp at most, overlapping courses, other courses" */
const describeLabels = (rules: RuleText[]) => {
  const [first = "", ...rest] = [
    ...new Set(rules.flatMap(({ label }) => label ?? [])),
  ].slice(0, 3);
  return [
    first,
    ...rest.map((label) => label.replace(CAPITAL, (one) => one.toLowerCase())),
  ].join(", ");
};

function Profiles({
  planned,
  view: { courses, profiles, terms },
}: {
  planned: ReadonlySet<string>;
  view: RulesView;
}) {
  return profiles.map(({ code, compulsory, name, oneOf, rules }) => {
    const have = compulsory.filter((id) => planned.has(id)).length;
    const lists = [
      { codes: compulsory, title: `Compulsory in terms ${terms}` },
      { codes: oneOf, title: "Compulsory or elective" },
    ].filter(({ codes }) => codes.length > 0);
    return (
      <Fold
        hint={
          have > 0
            ? `${have} of ${compulsory.length} compulsory courses in your plan`
            : describeLabels(rules)
        }
        key={code}
        name="rule-profile"
        title={name}
      >
        <div className="rule-lists">
          {lists.map(({ codes, title }) => (
            <div key={title}>
              <h4>{title}</h4>
              <ul>
                {codes.map((id) => (
                  <li key={id}>
                    <CourseCode code={id} courses={courses} planned={planned} />{" "}
                    {courses[id]}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <Rules courses={courses} planned={planned} rules={rules} />
      </Fold>
    );
  });
}

/** Two programmes have both kinds, by the university's own first word, and a student takes one of each. */
const countProfiles = (profiles: RulesView["profiles"]) => {
  const technical = profiles.filter(({ name }) =>
    name.startsWith("Specialization ")
  ).length;
  const others = profiles.length - technical;
  return technical > 0 && others > 0
    ? `${technical} specialisations and ${others} master profiles, one of each`
    : `${profiles.length} to choose from`;
};

/**
 * Everything the university asks for, folded by subject: our translation beside its own words. It never says whether a
 * rule is met, since the site can't know that.
 */
export function ProgrammeRules({
  planned,
  view,
}: {
  /** The codes in the student's plan. */
  planned: ReadonlySet<string>;
  view: RulesView;
}) {
  const { admission, courses, groups, name, notGiven, profiles, silent, url } =
    view;
  return (
    <div className="rules">
      <div className="rules-head">
        <h2>
          What your programme asks for
          <span>{name}</span>
        </h2>
        <p>
          Our translation of the university’s own words, for students admitted
          in {admission}. LiTHePlan counts avancerad nivå and huvudområde for
          you, but doesn’t check the rest.
        </p>
        <a className="text-link" href={url}>
          The programme’s page on Studieinfo
        </a>
        <label className="switch rules-switch">
          <input type="checkbox" />
          Show the Swedish words
        </label>
      </div>
      {groups.map(({ key, rules }) => (
        <Fold
          hint={
            key === "profile" && profiles.length > 0
              ? countProfiles(profiles)
              : describeLabels(rules)
          }
          isOpen={key === "degree"}
          key={key}
          title={TITLES[key]}
        >
          <Rules courses={courses} planned={planned} rules={rules} />
          {key === "profile" ? (
            <Profiles planned={planned} view={view} />
          ) : null}
        </Fold>
      ))}
      <div className="rules-foot">
        {notGiven.map((course) => (
          <p key={`${course.code}-${course.term}`}>
            {course.code} {course.name} is compulsory, or one to choose from, in
            term {course.term}, but the plan strikes it through: it isn’t given
            then.
          </p>
        ))}
        {silent.length > 0 ? (
          <p>
            We found nothing on the programme’s page about {joinOr(silent)}.
          </p>
        ) : null}
      </div>
    </div>
  );
}

const joinOr = (words: string[]) =>
  words.length > 1
    ? `${words.slice(0, -1).join(", ")} or ${words.at(-1)}`
    : words[0];
