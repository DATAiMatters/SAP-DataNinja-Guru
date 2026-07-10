import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import {
  diffScorecards,
  listScorecards,
  readScorecard,
  type Scorecard,
} from "@/lib/evals";

export const dynamic = "force-dynamic";

// Side-by-side comparison of two scorecards. URL: /evals/compare?a=X&b=Y.
// Anchors the workflow "should I switch routing config?" — pick the
// two runs, see the axis deltas, decide. Refuses cross-domain
// comparisons because the numbers wouldn't be commensurable.
export default async function EvalsComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    return (
      <div>
        <PageHeader />
        <div className="card card-padded" style={{ maxWidth: 480 }}>
          <p style={{ margin: 0 }}>
            <Link href="/sign-in?callbackUrl=/evals">Sign in</Link> to compare
            eval scorecards.
          </p>
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const aId = params.a;
  const bId = params.b;

  if (!aId || !bId) {
    return <CompareChooser initialA={aId} initialB={bId} />;
  }

  const a = readScorecard(aId);
  const b = readScorecard(bId);
  if (!a || !b) notFound();

  if (a.domain_id !== b.domain_id) {
    return (
      <div>
        <PageHeader />
        <div className="card card-padded">
          <p className="evals-fail">
            <strong>Domain mismatch.</strong> These two scorecards are for
            different domains (<code>{a.domain_id}</code> and{" "}
            <code>{b.domain_id}</code>) — the numbers aren&apos;t
            commensurable. Pick two runs on the same domain.
          </p>
          <p>
            <Link href="/evals">← back to the index</Link>
          </p>
        </div>
      </div>
    );
  }

  // Convention: `a` is the baseline, `b` is the candidate. Deltas
  // are (b - a): positive = b improved on a, negative = b regressed.
  const diff = diffScorecards(a, b);

  return (
    <div>
      <PageHeader domainId={a.domain_id} />

      <section className="entity-section">
        <table className="evals-compare-table">
          <thead>
            <tr>
              <th>Axis</th>
              <th>
                Baseline (A)
                <div className="evals-compare-subheader">
                  <Link href={`/evals/${a.id}`}>
                    <code>{a.id}</code>
                  </Link>
                </div>
              </th>
              <th>
                Candidate (B)
                <div className="evals-compare-subheader">
                  <Link href={`/evals/${b.id}`}>
                    <code>{b.id}</code>
                  </Link>
                </div>
              </th>
              <th>Δ (B − A)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="evals-compare-overall">
              <td>
                <strong>Overall</strong>
              </td>
              <td>
                <ScoreCell value={a.overall_score} />
              </td>
              <td>
                <ScoreCell value={b.overall_score} />
              </td>
              <td>
                <Delta value={diff ? diff.overall : 0} />
              </td>
            </tr>
            <AxisRow
              label="Schema"
              aValue={a.schema_validity.valid ? 100 : 0}
              bValue={b.schema_validity.valid ? 100 : 0}
              aScore={a.schema_validity.score}
              bScore={b.schema_validity.score}
            />
            <AxisRow
              label="Entities"
              aScore={a.entities.score}
              bScore={b.entities.score}
              detail={
                <>
                  <span className="muted">
                    {a.entities.matched_count}/{a.entities.truth_count}
                  </span>
                  {" → "}
                  <span className="muted">
                    {b.entities.matched_count}/{b.entities.truth_count}
                  </span>
                </>
              }
            />
            <AxisRow
              label="Relationships"
              aScore={a.relationships.score}
              bScore={b.relationships.score}
              detail={
                <>
                  <span className="muted">
                    {a.relationships.matched_count}/
                    {a.relationships.truth_count}
                  </span>
                  {" → "}
                  <span className="muted">
                    {b.relationships.matched_count}/
                    {b.relationships.truth_count}
                  </span>
                </>
              }
            />
            <AxisRow
              label="Polymorphism detected"
              aScore={a.polymorphism.polymorphism_present_score}
              bScore={b.polymorphism.polymorphism_present_score}
              detail={
                <>
                  <span className="muted">
                    {a.polymorphism.candidate_polymorphic_count}/
                    {a.polymorphism.truth_polymorphic_count}
                  </span>
                  {" → "}
                  <span className="muted">
                    {b.polymorphism.candidate_polymorphic_count}/
                    {b.polymorphism.truth_polymorphic_count}
                  </span>
                </>
              }
            />
            <AxisRow
              label="Polymorphism targets"
              aScore={a.polymorphism.target_coverage_score}
              bScore={b.polymorphism.target_coverage_score}
            />
            <AxisRow
              label="Field names"
              aScore={a.field_names.score}
              bScore={b.field_names.score}
              detail={
                <>
                  <span className="muted">
                    {a.field_names.total_matched_fields}/
                    {a.field_names.total_truth_fields}
                  </span>
                  {" → "}
                  <span className="muted">
                    {b.field_names.total_matched_fields}/
                    {b.field_names.total_truth_fields}
                  </span>
                </>
              }
            />
            <AxisRow
              label="Clusters"
              aScore={a.clusters.score}
              bScore={b.clusters.score}
            />
          </tbody>
        </table>
      </section>

      <ConfigStrip a={a} b={b} />
      <MissedDiff a={a} b={b} />
    </div>
  );
}

// -------------------------------------------------------------------
// Subcomponents

function PageHeader({ domainId }: { domainId?: string }) {
  return (
    <div className="page-header">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <span>Curate</span>
        <span className="breadcrumb-sep">›</span>
        <Link href="/evals">Evals</Link>
        {domainId && (
          <>
            <span className="breadcrumb-sep">›</span>
            <span>{domainId}</span>
          </>
        )}
        <span className="breadcrumb-sep">›</span>
        <span>Compare</span>
      </nav>
      <h1>Compare scorecards</h1>
      <p className="muted" style={{ maxWidth: 720, margin: 0 }}>
        Side-by-side of two runs on the same domain. Positive Δ means B improved
        on A on that axis; negative means B regressed. Use this to decide
        whether a routing change (e.g. local reviewer) is worth its cost delta.
      </p>
    </div>
  );
}

function CompareChooser({
  initialA,
  initialB,
}: {
  initialA?: string;
  initialB?: string;
}) {
  // Present the two most recent scorecards per domain as suggested pairs.
  // No client-side JS — this is a pure server-rendered chooser that
  // handles the "user landed on /evals/compare with no query string" case.
  const cards = listScorecards();
  const byDomain = new Map<string, Scorecard[]>();
  for (const c of cards) {
    const list = byDomain.get(c.domain_id) ?? [];
    list.push(c);
    byDomain.set(c.domain_id, list);
  }
  const suggestions = Array.from(byDomain.entries())
    .filter(([, list]) => list.length >= 2)
    .map(([domain, list]) => ({ domain, a: list[1], b: list[0] }));

  return (
    <div>
      <PageHeader />
      {initialA || initialB ? (
        <div className="card card-padded evals-compare-missing">
          <p>
            Need both <code>?a=</code> and <code>?b=</code> query params. Got:{" "}
            <code>a={initialA || "—"}</code>, <code>b={initialB || "—"}</code>.
          </p>
        </div>
      ) : null}

      {suggestions.length === 0 ? (
        <div className="card card-padded">
          <p>
            No comparable pairs yet — you need at least two scorecards on the
            same domain. Head back to{" "}
            <Link href="/evals">/evals</Link> and run more evals.
          </p>
        </div>
      ) : (
        <section className="entity-section">
          <h2>Suggested comparisons</h2>
          <p className="muted">
            Latest run vs. the previous run, per domain.
          </p>
          <ul className="evals-suggestions">
            {suggestions.map((s) => (
              <li key={s.domain}>
                <code>{s.domain}</code>:{" "}
                <Link
                  href={`/evals/compare?a=${encodeURIComponent(s.a.id)}&b=${encodeURIComponent(s.b.id)}`}
                >
                  compare {s.b.overall_score.toFixed(1)} vs{" "}
                  {s.a.overall_score.toFixed(1)}
                  {" →"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function AxisRow({
  label,
  aScore,
  bScore,
  aValue,
  bValue,
  detail,
}: {
  label: string;
  aScore: number;
  bScore: number;
  aValue?: number;
  bValue?: number;
  detail?: React.ReactNode;
}) {
  const shownA = aValue ?? aScore * 100;
  const shownB = bValue ?? bScore * 100;
  const delta = shownB - shownA;
  return (
    <tr>
      <td>
        {label}
        {detail && <div className="evals-compare-detail">{detail}</div>}
      </td>
      <td>
        <ScoreCell value={shownA} />
      </td>
      <td>
        <ScoreCell value={shownB} />
      </td>
      <td>
        <Delta value={delta} />
      </td>
    </tr>
  );
}

function ScoreCell({ value }: { value: number }) {
  const tier =
    value >= 90 ? "good" : value >= 70 ? "ok" : value >= 40 ? "weak" : "bad";
  return (
    <span className={`evals-score evals-score-${tier}`}>
      {value.toFixed(1)}
    </span>
  );
}

function Delta({ value }: { value: number }) {
  // Values coming in here are already on the 0-100 scale (from
  // score * 100 or from overall_score). Round to 1 decimal like
  // elsewhere.
  const cls = value > 0.05 ? "up" : value < -0.05 ? "down" : "zero";
  const arrow = value > 0.05 ? "▲" : value < -0.05 ? "▼" : "•";
  return (
    <span className={`evals-diff evals-diff-${cls}`}>
      {arrow} {Math.abs(value).toFixed(1)}
    </span>
  );
}

function ConfigStrip({ a, b }: { a: Scorecard; b: Scorecard }) {
  return (
    <section className="entity-section">
      <h2>Run metadata</h2>
      <div className="evals-compare-configs">
        <div>
          <div className="settings-label">Baseline (A)</div>
          <dl className="evals-meta">
            <dt>ID</dt>
            <dd>
              <Link href={`/evals/${a.id}`}>
                <code>{a.id}</code>
              </Link>
            </dd>
            <dt>When</dt>
            <dd>{new Date(a.timestamp).toLocaleString()}</dd>
            <dt>Config</dt>
            <dd>{a.config || <span className="muted">—</span>}</dd>
            <dt>Candidate YAML</dt>
            <dd>
              <code>{a.candidate_path}</code>
            </dd>
          </dl>
        </div>
        <div>
          <div className="settings-label">Candidate (B)</div>
          <dl className="evals-meta">
            <dt>ID</dt>
            <dd>
              <Link href={`/evals/${b.id}`}>
                <code>{b.id}</code>
              </Link>
            </dd>
            <dt>When</dt>
            <dd>{new Date(b.timestamp).toLocaleString()}</dd>
            <dt>Config</dt>
            <dd>{b.config || <span className="muted">—</span>}</dd>
            <dt>Candidate YAML</dt>
            <dd>
              <code>{b.candidate_path}</code>
            </dd>
          </dl>
        </div>
      </div>
    </section>
  );
}

function MissedDiff({ a, b }: { a: Scorecard; b: Scorecard }) {
  // "What did B miss that A got?" and vice versa. Great for spotting
  // exactly which entities / relationships flipped between runs.
  const aMissed = new Set(a.entities.missed);
  const bMissed = new Set(b.entities.missed);
  const newlyMissed = b.entities.missed.filter((id) => !aMissed.has(id));
  const newlyFound = a.entities.missed.filter((id) => !bMissed.has(id));

  const relKey = ([f, t]: [string, string]) => `${f}->${t}`;
  const aRelMissed = new Set(a.relationships.missed.map(relKey));
  const bRelMissed = new Set(b.relationships.missed.map(relKey));
  const newlyMissedRels = b.relationships.missed.filter(
    (p) => !aRelMissed.has(relKey(p)),
  );
  const newlyFoundRels = a.relationships.missed.filter(
    (p) => !bRelMissed.has(relKey(p)),
  );

  if (
    newlyMissed.length === 0 &&
    newlyFound.length === 0 &&
    newlyMissedRels.length === 0 &&
    newlyFoundRels.length === 0
  ) {
    return (
      <section className="entity-section">
        <h2>What changed</h2>
        <p className="muted">
          Same entities and relationships missed in both runs.
        </p>
      </section>
    );
  }

  return (
    <section className="entity-section">
      <h2>What changed</h2>
      <div className="evals-changed">
        <div>
          <h3 className="evals-changed-title evals-changed-regressed">
            B regressed (missed things A got)
          </h3>
          {newlyMissed.length === 0 && newlyMissedRels.length === 0 ? (
            <p className="muted">— nothing new missed —</p>
          ) : (
            <>
              {newlyMissed.length > 0 && (
                <p>
                  <strong>Entities:</strong>{" "}
                  {newlyMissed.map((id) => (
                    <code key={id} style={{ marginRight: "0.5em" }}>
                      {id}
                    </code>
                  ))}
                </p>
              )}
              {newlyMissedRels.length > 0 && (
                <p>
                  <strong>Relationships:</strong>{" "}
                  {newlyMissedRels.map(([from, to]) => (
                    <code key={`${from}->${to}`} style={{ marginRight: "0.5em" }}>
                      {from} → {to}
                    </code>
                  ))}
                </p>
              )}
            </>
          )}
        </div>
        <div>
          <h3 className="evals-changed-title evals-changed-improved">
            B improved (found things A missed)
          </h3>
          {newlyFound.length === 0 && newlyFoundRels.length === 0 ? (
            <p className="muted">— nothing newly found —</p>
          ) : (
            <>
              {newlyFound.length > 0 && (
                <p>
                  <strong>Entities:</strong>{" "}
                  {newlyFound.map((id) => (
                    <code key={id} style={{ marginRight: "0.5em" }}>
                      {id}
                    </code>
                  ))}
                </p>
              )}
              {newlyFoundRels.length > 0 && (
                <p>
                  <strong>Relationships:</strong>{" "}
                  {newlyFoundRels.map(([from, to]) => (
                    <code key={`${from}->${to}`} style={{ marginRight: "0.5em" }}>
                      {from} → {to}
                    </code>
                  ))}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
