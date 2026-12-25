import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { compareHref } from "@/lib/compare";

/** Adds courses by code. A plain form, so that it works without JavaScript too. */
export function CompareForm({ ids = [] }: { ids?: string[] }) {
  return (
    <form action="/compare" className="compare-form">
      {ids.length > 0 ? (
        <input
          name="with"
          type="hidden"
          value={compareHref(ids).split("/").at(-1)}
        />
      ) : null}
      <TextField
        autoCapitalize="characters"
        autoComplete="off"
        label={ids.length > 0 ? "Add by course code" : "Course codes"}
        name="add"
        placeholder={ids.length > 0 ? undefined : "TDDE01 TBMI26"}
        required
        spellCheck={false}
      />
      <Button type="submit">Compare</Button>
    </form>
  );
}
