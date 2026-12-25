import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { findFreeTerms, type Place } from "@/components/plan/places";
import { useCourses } from "@/components/plan/plan-provider";
import { showList } from "@/components/plan/plan-strip";
import {
  type CourseQuery,
  type CourseSort,
  countFilters,
  EMPTY_QUERY,
  findCourses,
  forgive,
  isTooShort,
  readQuery,
  readSort,
  sortCourses,
  writeQuery,
} from "@/lib/course-query";
import { useMaybe } from "@/lib/maybe-list";
import { findProgrammes, type LeftOutProgramme } from "@/lib/programme-search";
import type { ListedCourse, Programme } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

const ADDRESS_WAITS_MS = 300;
/** Three results, or why there are none and the ways on. */
const ANSWER_PX = 200;

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/** All that the address says of the list. */
const readAddress = () => {
  const params = new URLSearchParams(window.location.search);
  return {
    filters: readQuery(params),
    fits: params.has("fits") ? ("latest" as const) : null,
    maybe: params.has("maybe") ? ("latest" as const) : null,
    sort: readSort(params.get("sort")),
    wantsAll: params.has("all"),
  };
};

/** Which of these courses fit in a plan, in one term or in any. */
const findFitting = (plan: StudentProfile, courses: ListedCourse[]) => {
  const free = findFreeTerms(plan, courses);
  // What is already in the plan isn't counted in its open places either.
  for (const { id } of Object.values(plan.terms).flat()) {
    free.delete(id);
  }
  return (id: string, term: CourseQuery["term"]) => {
    const terms = free.get(id) ?? [];
    return term ? terms.includes(term) : terms.length > 0;
  };
};

/** What the student is looking for, what that finds, and the address that says it. */
export function useCatalogue(
  programmes: Pick<Programme, "code" | "name" | "nameSv">[],
  leftOut: LeftOutProgramme[]
) {
  const { courses, plan, programme: chosen, setProgramme } = useCourses();
  // An old link, or a programme that is no longer in the data.
  const isKnown = programmes.some(({ code }) => code === chosen);
  const programme = isKnown ? chosen : null;
  /**
   * Coming back from a course, the list has to be the same from its first moment, or the browser can't find the place in
   * it. Only when the page itself is loaded does the address have to wait: the server's page knows nothing of it.
   */
  const [left] = useState(() =>
    courses && window.location.pathname === "/courses" ? readAddress() : null
  );
  const [filters, setFilters] = useState<CourseQuery>(
    left?.filters ?? EMPTY_QUERY
  );
  /** The plan as it was when "fits my plan" was turned on, so that adding a course doesn't empty the list. */
  const [fitsWith, setFitsWith] = useState<StudentProfile | "latest" | null>(
    left?.fits ?? null
  );
  /** The courses marked "Maybe" when they were asked for, so that taking a mark away doesn't move the rows. */
  const [maybeWith, setMaybeWith] = useState<string[] | "latest" | null>(
    left?.maybe ?? null
  );
  const { ids: marked, ready: isMaybeRead } = useMaybe();
  /** The student has said that they want to see everything, whatever programme. */
  const [wantsAll, setWantsAll] = useState(left?.wantsAll ?? false);
  const [sort, setSort] = useState<CourseSort | null>(left?.sort ?? null);
  const [isAddressRead, setIsAddressRead] = useState(left !== null);

  const query = useMemo(
    // A link to all courses shows them all, and the programme stays the student’s own
    () => ({ ...filters, programme: wantsAll ? null : programme }),
    [filters, programme, wantsAll]
  );
  const asked = useDeferredValue(query);
  const corrected = useMemo(
    () =>
      courses &&
      findProgrammes([...programmes, ...leftOut], asked.text).length === 0
        ? forgive(courses, asked.text)
        : null,
    [asked.text, courses, leftOut, programmes]
  );
  const sought = useMemo(
    () => (corrected ? { ...asked, text: corrected } : asked),
    [asked, corrected]
  );
  // Together with `sought`: before it there would be a glimpse of all courses.
  const isAsked = useDeferredValue(isAddressRead);
  const fits = fitsWith !== null;
  const isMaybe = maybeWith !== null;
  const isNarrowed =
    fits || isMaybe || filters.text.trim() !== "" || countFilters(filters) > 0;

  useBrowserLayoutEffect(() => {
    const { filters: wanted, ...rest } = left ?? readAddress();
    if (wanted.programme) {
      setProgramme(wanted.programme);
    }
    if (left) {
      return;
    }
    // On a slow phone somebody can have typed before this script was here.
    const typed =
      document.querySelector<HTMLInputElement>("#search")?.value ?? "";
    setFilters({ ...wanted, text: wanted.text || typed });
    setFitsWith(rest.fits);
    setMaybeWith(rest.maybe);
    setWantsAll(rest.wantsAll && !wanted.programme);
    setSort(rest.sort);
    setIsAddressRead(true);
  }, [left, setProgramme]);

  useEffect(() => {
    if (chosen && !isKnown) {
      setProgramme(null);
    }
  }, [chosen, isKnown, setProgramme]);

  useEffect(() => {
    if (!isAddressRead) {
      return;
    }
    const write = (text = query.text) => {
      // For an address that turned out to ask for nothing.
      delete document.documentElement.dataset.list;
      clearTimeout(timer);
      const params = writeQuery({ ...query, text });
      const demo = new URLSearchParams(window.location.search).get("demo");
      const switches = {
        all: wantsAll && !query.programme,
        fits,
        maybe: isMaybe,
      };
      for (const [name, isOn] of Object.entries(switches)) {
        if (isOn) {
          params.set(name, "1");
        }
      }
      if (sort) {
        params.set("sort", sort);
      }
      if (demo) {
        params.set("demo", demo);
      }
      const search = params.toString();
      const address = search ? `/courses?${search}` : "/courses";
      if (address !== window.location.pathname + window.location.search) {
        window.history.replaceState(null, "", address);
      }
    };
    // Safari takes a hundred of these in half a minute, so it waits. But never into the middle of a pressed link's
    // way to its page: Next would drop that for this. The field can be a letter ahead of `query` then.
    const writeNow = () =>
      write(document.querySelector<HTMLInputElement>("#search")?.value);
    const timer = setTimeout(write, ADDRESS_WAITS_MS);
    window.addEventListener("click", writeNow, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("click", writeNow, true);
    };
  }, [query, fits, isMaybe, sort, wantsAll, isAddressRead]);

  // "latest" becomes the plan itself as soon as there is one.
  if (fitsWith === "latest" && plan && courses) {
    setFitsWith(plan);
  }

  /** Not those in the plan: they are decided. Their mark stays, for when they are taken out again. */
  const maybe = useMemo(() => {
    const planned = new Set(
      Object.values(plan?.terms ?? {}).flatMap((term) =>
        term.map(({ id }) => id)
      )
    );
    return marked.filter((id) => courses?.has(id) && !planned.has(id));
  }, [courses, marked, plan]);
  if (maybeWith === "latest" && plan && courses && isMaybeRead) {
    setMaybeWith(maybe);
  }

  /** Every search on the page goes through here, so that the numbers and the list always agree. */
  const search = useMemo(() => {
    if (!(courses && isAsked)) {
      return null;
    }
    const all =
      maybeWith && maybeWith !== "latest"
        ? maybeWith.flatMap((id) => courses.get(id) ?? [])
        : [...courses.values()];
    const fitsIn =
      fitsWith && fitsWith !== "latest" ? findFitting(fitsWith, all) : null;
    return (wanted: CourseQuery): ListedCourse[] =>
      findCourses(
        all,
        // A course can be a maybe whatever programme it belongs to
        maybeWith && !wanted.specialisation
          ? { ...wanted, programme: null }
          : wanted
      ).filter(({ id }) => fitsIn?.(id, wanted.term) ?? true);
  }, [courses, fitsWith, isAsked, maybeWith]);

  const found = useMemo(
    () => search && sortCourses(search(sought), sort, sought.term),
    [search, sort, sought]
  );
  /** The list keeps its rows when the plan changes: as many of them fit in the plan as it is now. */
  const stillFit = useMemo(() => {
    if (!(found && plan && fitsWith) || fitsWith === "latest") {
      return null;
    }
    const fitsIn = findFitting(plan, found);
    return found.filter(({ id }) => fitsIn(id, sought.term)).length;
  }, [found, plan, fitsWith, sought.term]);
  /** What the words find outside the student's programme: often what somebody looks for by its code. */
  const elsewhere = useMemo(() => {
    const isWider =
      sought.programme &&
      sought.text.trim() &&
      !(isTooShort(sought.text) || isMaybe);
    if (!(search && found && isWider)) {
      return [];
    }
    const own = new Set(found.map(({ id }) => id));
    const all = search({ ...sought, programme: null, specialisation: null });
    return sortCourses(
      all.filter(({ id }) => !own.has(id)),
      sort,
      sought.term
    );
  }, [search, found, isMaybe, sort, sought]);

  const change = useCallback((next: Partial<CourseQuery>) => {
    setFilters((before) => ({ ...before, ...next }));
    setFitsWith((before) => before && "latest");
    setMaybeWith((before) => before && "latest");
    // The lists beside the search field can be used from far down in the page: the answer starts from its first row.
    const head = document.querySelector(".list-head")?.getBoundingClientRect();
    if (head && head.bottom < 0) {
      requestAnimationFrame(() => showList(true));
    }
  }, []);

  const isDecided = programme !== null || wantsAll || isNarrowed;

  // The list is there: from here on the page itself knows what to show; see `EarlyChoice`.
  useBrowserLayoutEffect(() => {
    if (isAddressRead && isDecided) {
      delete document.documentElement.dataset.list;
    }
  }, [isAddressRead, isDecided]);

  // A new search starts from its first hit, also when it is made far down in the list. In a low window that is below
  // the edge: then the plan draws together, once, as when a place in it is pressed.
  const lastText = useRef(filters.text);
  useEffect(() => {
    if (lastText.current !== filters.text) {
      lastText.current = filters.text;
      const bottom =
        document.querySelector(".list-head")?.getBoundingClientRect().bottom ??
        0;
      if (document.querySelector(".strip[data-shut]")) {
        showList(true);
      } else if (
        filters.text.trim() &&
        document.activeElement?.id === "search" &&
        bottom + ANSWER_PX > window.innerHeight
      ) {
        showList();
      }
    }
  }, [filters.text]);

  return {
    change,
    choosePlace: useCallback((place: Place) => {
      setFilters({ ...EMPTY_QUERY, ...place });
      setFitsWith("latest");
      setMaybeWith(null);
      showList();
    }, []),
    chooseProgramme: useCallback(
      (code: string | null) => {
        setProgramme(code);
        setWantsAll(code === null);
        setFilters((before) => ({ ...before, specialisation: null }));
      },
      [setProgramme]
    ),
    corrected,
    countWith: useCallback(
      (next: Partial<CourseQuery>) =>
        search?.({ ...sought, ...next }).length ?? null,
      [search, sought]
    ),
    elsewhere,
    fits,
    /** The student was here a moment ago, and expects the same place in the list. */
    isBack: left !== null,
    /** Null until the course list is here. */
    found,
    isDecided,
    isMaybe,
    isNarrowed,
    /** How many are marked now. */
    maybeCount: maybe.length,
    query,
    reset: useCallback(() => {
      setFilters(EMPTY_QUERY);
      setFitsWith(null);
      setMaybeWith(null);
    }, []),
    setFits: useCallback(
      (on: boolean) => setFitsWith(on ? "latest" : null),
      []
    ),
    setMaybe: useCallback(
      (on: boolean) => setMaybeWith(on ? "latest" : null),
      []
    ),
    setSort,
    sort,
    stillFit,
  };
}
