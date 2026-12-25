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
import { usePlan } from "@/components/plan/plan-provider";
import { showList } from "@/components/plan/plan-strip";
import {
  type CourseQuery,
  type CourseSort,
  countFilters,
  EMPTY_QUERY,
  findCourses,
  readQuery,
  readSort,
  sortCourses,
  writeQuery,
} from "@/lib/course-query";
import type { ListedCourse, Programme } from "@/types/course";
import type { StudentProfile } from "@/types/profile";

const ADDRESS_WAITS_MS = 300;

/** Whether a click opens another of the site's pages in this window. */
const opensAnotherPage = (event: MouseEvent) => {
  const link = event.target instanceof Element && event.target.closest("a");
  return (
    link &&
    link.target === "" &&
    link.origin === window.location.origin &&
    link.pathname !== window.location.pathname &&
    !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
  );
};

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/** What the student is looking for, what that finds, and the address that says it. */
export function useCatalogue(programmes: Pick<Programme, "code">[]) {
  const { courses, plan, programme: chosen, setProgramme } = usePlan();
  // An old link, or a programme that is no longer in the data.
  const isKnown = programmes.some(({ code }) => code === chosen);
  const programme = isKnown ? chosen : null;
  const [filters, setFilters] = useState<CourseQuery>(EMPTY_QUERY);
  /** The plan as it was when "fits my plan" was turned on, so that adding a course doesn't empty the list. */
  const [fitsWith, setFitsWith] = useState<StudentProfile | "latest" | null>(
    null
  );
  /** The student has said that they want to see everything, whatever programme. */
  const [wantsAll, setWantsAll] = useState(false);
  const [sort, setSort] = useState<CourseSort | null>(null);
  const [isAddressRead, setIsAddressRead] = useState(false);
  const isLeaving = useRef(false);

  const query = useMemo(
    () => ({ ...filters, programme }),
    [filters, programme]
  );
  const sought = useDeferredValue(query);
  const fits = fitsWith !== null;
  const isNarrowed =
    fits || filters.text.trim() !== "" || countFilters(filters) > 0;

  useBrowserLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = readQuery(params);
    // On a slow phone somebody can have typed before this script was here.
    const typed =
      document.querySelector<HTMLInputElement>("#search")?.value ?? "";
    setFilters({ ...wanted, text: wanted.text || typed });
    setFitsWith(params.has("fits") ? "latest" : null);
    setWantsAll(params.has("all"));
    setSort(readSort(params.get("sort")));
    if (wanted.programme) {
      setProgramme(wanted.programme);
    }
    setIsAddressRead(true);
  }, [setProgramme]);

  useEffect(() => {
    if (chosen && !isKnown) {
      setProgramme(null);
    }
  }, [chosen, isKnown, setProgramme]);

  // The last letters typed can reach `query` after a link was pressed. Next drops the way to a page for any later
  // change of the address, so from that press on there is none.
  useEffect(() => {
    const notice = (event: MouseEvent) => {
      isLeaving.current = Boolean(opensAnotherPage(event));
    };
    window.addEventListener("click", notice, true);
    return () => window.removeEventListener("click", notice, true);
  }, []);

  useEffect(() => {
    if (!isAddressRead || isLeaving.current) {
      return;
    }
    const write = () => {
      // For an address that turned out to ask for nothing.
      delete document.documentElement.dataset.list;
      clearTimeout(timer);
      window.removeEventListener("click", write, true);
      const params = writeQuery(query);
      const demo = new URLSearchParams(window.location.search).get("demo");
      if (fits) {
        params.set("fits", "1");
      }
      if (wantsAll && !query.programme) {
        params.set("all", "1");
      }
      if (sort) {
        params.set("sort", sort);
      }
      if (demo) {
        params.set("demo", demo);
      }
      const search = params.toString();
      window.history.replaceState(null, "", search ? `/?${search}` : "/");
    };
    // Safari takes a hundred of these in half a minute, so it waits. But never into the middle of a pressed link's
    // way to its page: Next would drop that for this.
    const timer = setTimeout(write, ADDRESS_WAITS_MS);
    window.addEventListener("click", write, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("click", write, true);
    };
  }, [query, fits, sort, wantsAll, isAddressRead]);

  // "latest" becomes the plan itself as soon as there is one.
  if (fitsWith === "latest" && plan && courses) {
    setFitsWith(plan);
  }

  /** Every search on the page goes through here, so that the numbers and the list always agree. */
  const search = useMemo(() => {
    if (!courses) {
      return null;
    }
    const all = [...courses.values()];
    const free =
      fitsWith && fitsWith !== "latest" ? findFreeTerms(fitsWith, all) : null;
    // What is already in the plan isn't counted in its open places either.
    if (free && fitsWith && fitsWith !== "latest") {
      for (const { id } of Object.values(fitsWith.terms).flat()) {
        free.delete(id);
      }
    }
    return (wanted: CourseQuery): ListedCourse[] =>
      findCourses(all, wanted).filter(({ id }) => {
        const freeIn = free?.get(id);
        return (
          !free ||
          (wanted.term ? freeIn?.includes(wanted.term) : freeIn?.length)
        );
      });
  }, [courses, fitsWith]);

  const found = useMemo(
    () => search && sortCourses(search(sought), sort, sought.term),
    [search, sort, sought]
  );
  /** What the words find outside the student's programme: often what somebody looks for by its code. */
  const elsewhere = useMemo(() => {
    if (!(search && found && sought.programme && sought.text.trim())) {
      return [];
    }
    const own = new Set(found.map(({ id }) => id));
    const all = search({ ...sought, programme: null, specialisation: null });
    return sortCourses(
      all.filter(({ id }) => !own.has(id)),
      sort,
      sought.term
    );
  }, [search, found, sort, sought]);

  const change = useCallback((next: Partial<CourseQuery>) => {
    setFilters((before) => ({ ...before, ...next }));
    setFitsWith((before) => before && "latest");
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

  // A new search starts from its first hit, also when it is made far down in the list.
  const lastText = useRef(filters.text);
  useEffect(() => {
    if (lastText.current !== filters.text) {
      lastText.current = filters.text;
      if (document.querySelector(".strip[data-shut]")) {
        showList(true);
      }
    }
  }, [filters.text]);

  return {
    change,
    choosePlace: useCallback((place: Place) => {
      setFilters({ ...EMPTY_QUERY, ...place });
      setFitsWith("latest");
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
    countWith: useCallback(
      (next: Partial<CourseQuery>) =>
        search?.({ ...sought, ...next }).length ?? null,
      [search, sought]
    ),
    elsewhere,
    fits,
    /** Null until the course list is here. */
    found,
    isDecided,
    isNarrowed,
    query,
    reset: useCallback(() => {
      setFilters(EMPTY_QUERY);
      setFitsWith(null);
    }, []),
    setFits: useCallback(
      (on: boolean) => setFitsWith(on ? "latest" : null),
      []
    ),
    setSort,
    sort,
  };
}
