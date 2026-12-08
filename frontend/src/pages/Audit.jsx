import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { EmptyState, ErrorMessage, Loading, PageHeader } from "../components/UI.jsx";

const dateText = (date) => new Date(date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const humanize = (value) => value.replaceAll(".", " ").replaceAll("_", " ");

export default function Audit() {
  const [result, setResult] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    setLoading(true);
    api.request(`/audit-logs?page=${page}&page_size=20`).then(setResult).catch((issue) => setError(issue.message)).finally(() => setLoading(false));
  }, [page]);

  return <div>
    <PageHeader eyebrow="ACCOUNTABILITY" title="Audit logs" description="A transparent record of important changes in your workspace." />
    <ErrorMessage>{error}</ErrorMessage>
    <section className="panel table-panel"><div className="table-toolbar"><div><h2>Activity history <span className="count-pill">{result?.total ?? "—"}</span></h2><p>Sign-ins and access changes, newest first.</p></div><span className="secure-label"><span>●</span> Recorded automatically</span></div>
      {loading ? <Loading label="Loading activity…" /> : result?.items.length ? <>
        <div className="table-scroll"><table><thead><tr><th>ACTIVITY</th><th>ACTOR</th><th>TARGET</th><th>DATE & TIME</th></tr></thead><tbody>{result.items.map((row) => <tr key={row.id}><td><div className="audit-action"><span className="audit-mark">◷</span><span><strong>{humanize(row.action)}</strong>{Object.keys(row.details || {}).length > 0 && <small>{Object.entries(row.details).map(([key, value]) => `${humanize(key)}: ${String(value)}`).join(" · ")}</small>}</span></div></td><td><div className="person-cell"><span className="table-avatar">{row.actor_name.slice(0, 1).toUpperCase()}</span><span><strong>{row.actor_name}</strong><small>{row.actor_email || "System"}</small></span></div></td><td><span className="role-pill">{humanize(row.target)}</span></td><td className="muted-cell">{dateText(row.created_at)}</td></tr>)}</tbody></table></div>
        <div className="pagination"><span>Showing {result.total ? ((page - 1) * result.page_size) + 1 : 0}–{Math.min(page * result.page_size, result.total)} of {result.total}</span><div><button disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>← Previous</button><button disabled={page >= result.pages} onClick={() => setPage((value) => value + 1)}>Next →</button></div></div>
      </> : <EmptyState title="Nothing to see just yet" description="When something important changes, it will be recorded here." />}
    </section>
  </div>;
}
