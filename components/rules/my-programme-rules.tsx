"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { MASTER_PROGRAM_TERMS } from "@/lib/profile-constants";
import type { RulesView } from "@/lib/programme-rules";
import { ProgrammeRules } from "./programme-rules";
import "./rules.css";

/** The rules of the programme the student has chosen, fetched on their own since most pages never need them. */
export function MyProgrammeRules() {
  const { plan, programme } = usePlan();
  const [view, setView] = useState<{ code: string; rules: RulesView } | null>(
    null
  );
  const [isFailed, setIsFailed] = useState(false);
  /** A code this browser saved, for a programme the university has dropped. */
  const [dropped, setDropped] = useState<string | null>(null);

  /** The latest choice, since the answer for an earlier one can arrive after it. */
  const wanted = useRef(programme);

  const load = useCallback(async () => {
    wanted.current = programme;
    if (!programme) {
      return;
    }
    setIsFailed(false);
    try {
      const response = await fetch(`/programme-rules/${programme}`);
      if (response.status === 404) {
        setDropped(programme);
        return;
      }
      if (!response.ok) {
        throw new Error(`The rules answered ${response.status}`);
      }
      const rules: RulesView = await response.json();
      if (wanted.current === programme) {
        setView({ code: programme, rules });
      }
    } catch {
      setIsFailed(wanted.current === programme);
    }
  }, [programme]);

  useEffect(() => {
    load();
  }, [load]);

  const planned = useMemo(
    () =>
      new Set(
        MASTER_PROGRAM_TERMS.flatMap(
          (term) => plan?.terms[term].map(({ id }) => id) ?? []
        )
      ),
    [plan]
  );

  if (!plan) {
    return null;
  }
  if (programme && view?.code === programme) {
    return <ProgrammeRules planned={planned} view={view.rules} />;
  }
  return (
    <div className="rules">
      <div className="rules-head">
        <h2>What your programme asks for</h2>
        {programme && programme !== dropped ? (
          <p role="status">
            {isFailed ? "The rules couldn’t be loaded." : "Opening the rules"}
          </p>
        ) : (
          <p>
            Choose your programme above, and its own rules for the degree stand
            here.
          </p>
        )}
        {isFailed ? (
          <Button onClick={load} quiet>
            Try again
          </Button>
        ) : null}
      </div>
    </div>
  );
}
