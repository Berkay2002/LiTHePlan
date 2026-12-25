import type { CatalogueCourse, Offering, StudyTerm } from "@/types/course";
import type { PlanRow } from "./parse-programme";

export type PlannedRow = PlanRow & { programme: string; term: StudyTerm };
export type Row = PlannedRow & { campus: string };

export const unique = <T>(values: T[]) => [...new Set(values)];
export const sorted = <T>(values: Iterable<T>) => [...values].sort();

export function group<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  }
  return groups;
}

/** One offering per occasion: rows with "*" are one course over both periods, rows without are one occasion each. */
export function toOfferings(rows: Row[]): Offering[] {
  const occasions = new Map<
    string,
    { offering: Offering; programmes: Set<string> }
  >();
  const plans = group(rows, (row) =>
    [row.programme, row.specialisation, row.term].join()
  );
  const inPeriods = (part: Row[]) =>
    Object.fromEntries(part.map((row) => [row.period, row.blocks]));
  for (const plan of plans.values()) {
    for (const occasion of plan[0].split ? [plan] : plan.map((row) => [row])) {
      const [{ campus, code, programme, specialisation, split, term }] =
        occasion;
      const periods = inPeriods(occasion);
      let continues: Offering["continues"];
      if (split && !(periods[1] && periods[2] && occasion.length === 2)) {
        // NBID72: from the second period of one term into the first of the next
        const neighbour = (step: number) =>
          plans.get([programme, specialisation, term + step].join()) ?? [];
        const alone = (part: Row[], period: number) =>
          part.length === 1 && part[0].period === period;
        if (alone(occasion, 1) && alone(neighbour(-1), 2)) {
          continue;
        }
        if (!(alone(occasion, 2) && alone(neighbour(1), 1))) {
          throw new Error(`${code}: "*" in term ${term}, but not both periods`);
        }
        continues = {
          periods: inPeriods(neighbour(1)),
          term: (term + 1) as StudyTerm,
        };
      }
      const key = JSON.stringify([term, campus, periods, continues]);
      const known = occasions.get(key) ?? {
        offering: { campus, periods, term, ...(continues && { continues }) },
        programmes: new Set(),
      };
      known.programmes.add(programme);
      occasions.set(key, known);
    }
  }
  const all = [...occasions.values()];
  return all
    .sort(
      (a, b) =>
        a.offering.term - b.offering.term ||
        b.programmes.size - a.programmes.size ||
        JSON.stringify(a.offering).localeCompare(JSON.stringify(b.offering))
    )
    .map(({ offering, programmes }) =>
      all.filter((other) => other.offering.term === offering.term).length > 1
        ? { ...offering, programmes: sorted(programmes) }
        : offering
    );
}

/** The old, flat fields. Enough for lists and filters; a plan must read `offerings`. */
export function flatten(offerings: Offering[], split: boolean) {
  const period = sorted(
    unique(offerings.flatMap((offering) => Object.keys(offering.periods)))
  );
  const [first] = offerings;
  // Through both periods: one module per period, by position, "-" for not timetabled (as in saved plans).
  const perPeriod = [first.periods[1], first.periods[2]].map((blocks) =>
    String(blocks?.[0] ?? "-")
  );
  const block = split
    ? perPeriod.filter(() => perPeriod.some((value) => value !== "-"))
    : sorted(
        unique(
          offerings.flatMap((offering) =>
            Object.values(offering.periods).flat().map(String)
          )
        )
      );
  return {
    block,
    campus: first.campus as CatalogueCourse["campus"],
    pace: split ? ("50%" as const) : ("100%" as const),
    period,
    term: unique(offerings.map((offering) => String(offering.term))),
  };
}
