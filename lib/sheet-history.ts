/**
 * Back closes an open sheet instead of leaving the page.
 *
 * An open sheet has an entry of its own in the browser's history, on top of its page's and with the same address.
 * Next never hears of these entries: it would take the way back from one for a change of page, and drop the page it is
 * just about to open. So this has to be loaded before Next (instrumentation-client.ts).
 */
interface Mark {
  /** How many sheets are open on top of each other; 0 is the page itself. */
  depth: number;
  /** The same for a page and its sheets. */
  page?: number;
}

/** `history.go()` answers with a popstate, unless something else got in its way. */
const LOST_AFTER = 1000;

const markOf = (state: { sheet?: Mark } | null): Mark =>
  state?.sheet ?? { depth: 0 };

function followHistory() {
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  /** How to close each open sheet, the topmost last. */
  const sheets: (() => void)[] = [];
  /** What the visitor sees, whichever entry the browser stands on. */
  let shown = { href: location.href, state: history.state };
  let isReturning = false;
  let isOvertaken = false;
  let lost: ReturnType<typeof setTimeout>;

  /** As many entries as there are sheets. */
  const settle = () => {
    if (isReturning) {
      return;
    }
    const { depth, page = Math.random() } = markOf(history.state);
    if (depth > sheets.length) {
      isReturning = true;
      lost = setTimeout(() => {
        isReturning = false;
        isOvertaken = false;
        settle();
      }, LOST_AFTER);
      history.go(sheets.length - depth);
    } else if (depth < sheets.length) {
      replace({ ...history.state, sheet: { depth, page } }, "");
      for (let next = depth + 1; next <= sheets.length; next++) {
        push({ ...history.state, sheet: { depth: next, page } }, "");
      }
      shown.state = history.state;
    }
  };

  history.pushState = (state, unused, url) => {
    // A page opened from a sheet takes the place of the sheet's entry.
    if (markOf(history.state).depth > 0) {
      isOvertaken = isReturning;
      replace(state, unused, url);
    } else {
      push(state, unused, url);
    }
    shown = { href: location.href, state: history.state };
  };
  history.replaceState = (state, unused, url) => {
    replace({ ...state, sheet: history.state?.sheet }, unused, url);
    shown = { href: location.href, state: history.state };
  };

  addEventListener("popstate", (event) => {
    clearTimeout(lost);
    const isOwn = isReturning;
    isReturning = false;
    const mark = markOf(event.state);
    if (isOvertaken) {
      // The next page came before the way back from the sheet was done.
      isOvertaken = false;
      push(shown.state, "", shown.href);
      // The browser gives the old page's place back after the next page is there.
      requestAnimationFrame(() => scrollTo(0, 0));
      event.stopImmediatePropagation();
      return;
    }
    if (mark.page !== undefined && mark.page === markOf(shown.state).page) {
      // The same page: what changed while the sheet was open (a filter in the address) goes with it.
      replace({ ...shown.state, sheet: mark }, "", shown.href);
      event.stopImmediatePropagation();
    }
    shown = { href: location.href, state: history.state };
    // After the code's own way back every sheet that is still open has just been opened.
    if (!isOwn) {
      for (const close of sheets.splice(mark.depth)) {
        close();
      }
    }
    settle();
  });
  // Loaded again while a sheet was open
  settle();

  /** Call it when a sheet opens, and what it returns when the sheet closes. */
  return (close: () => void) => {
    sheets.push(close);
    // One sheet often opens as another closes.
    queueMicrotask(settle);
    return () => {
      const index = sheets.indexOf(close);
      if (index >= 0) {
        sheets.splice(index, 1);
        queueMicrotask(settle);
      }
    };
  };
}

export const openSheet =
  typeof window === "undefined" ? () => () => undefined : followHistory();
