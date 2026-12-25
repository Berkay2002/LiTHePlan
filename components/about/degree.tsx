const PIECES = [0, 1, 2, 3, 4];

/** Which of a planned term's five courses may be at grundnivå: five of fifteen, 30 hp. */
const OPEN_FROM: Record<number, number> = { 7: 3, 8: 3, 9: 4 };

/** The five years in pieces of 6 hp: five a term. What is filled adds up to the 90 hp avancerad nivå. */
export function Degree() {
  return (
    <div
      aria-label="Ten terms of 30 hp. Terms 1 to 6, years 1 to 3: 180 hp. Terms 7 to 9, planned here: 90 hp, of which 60 avancerad nivå. Term 10, the thesis: 30 hp avancerad nivå."
      className="degree"
      role="img"
    >
      <span className="degree-sum" style={{ gridColumn: "span 6" }}>
        180
      </span>
      <span
        className="degree-sum"
        data-planned=""
        style={{ gridColumn: "span 3" }}
      >
        90
      </span>
      <span className="degree-sum">30</span>
      {Array.from({ length: 10 }, (_, index) => index + 1).map((term) => (
        <span className="degree-term" key={term}>
          {term === 10 ? (
            <i className="key-piece degree-thesis" />
          ) : (
            PIECES.map((piece) => (
              <i
                className={term > 6 ? "key-piece" : undefined}
                data-open={piece >= OPEN_FROM[term] ? "" : undefined}
                key={piece}
              />
            ))
          )}
        </span>
      ))}
      <span className="degree-label" style={{ gridColumn: "span 6" }}>
        terms 1 to 6
      </span>
      <span className="degree-label" style={{ gridColumn: "span 3" }}>
        terms 7 to 9
      </span>
      <span className="degree-label">thesis</span>
    </div>
  );
}
