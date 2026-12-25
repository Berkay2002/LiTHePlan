import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";

/** The page's own search. `Finder` and the strip know it by its id. */
export function SearchField({
  onChange,
  text,
}: {
  onChange: (text: string) => void;
  text: string;
}) {
  return (
    <label className="search-field">
      <MagnifyingGlassIcon aria-hidden="true" size={20} weight="bold" />
      <input
        aria-label="Search courses"
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        enterKeyHint="search"
        id="search"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            // Puts the phone's keyboard away, so that the whole list can be seen.
            event.currentTarget.blur();
          }
        }}
        // Blank: the hint is drawn beside it, since only CSS knows which one has room.
        placeholder=" "
        spellCheck={false}
        type="search"
        value={text}
      />
      <span aria-hidden="true" className="search-hint" />
      {text ? (
        <button
          aria-label="Clear the search"
          className="icon-button"
          onClick={() => {
            onChange("");
            document.getElementById("search")?.focus();
          }}
          type="button"
        >
          <XIcon size={18} weight="bold" />
        </button>
      ) : (
        <span aria-hidden="true" className="search-key">
          Ctrl K
        </span>
      )}
    </label>
  );
}
