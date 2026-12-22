import {
  ArrowLeft,
  ArrowRight,
  Download,
  Film,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { PublicLayout } from "../layouts/PublicLayout";

const steps = [
  {
    title: "Failure detected",
    label: "HTTP 503",
    description:
      "The controlled demo returned HTTP 503 because its health check rejected a valid HTTP 204 response.",
    evidence:
      "Upstream response   204 No Content\nAccepted by check   200 only\nHealth endpoint     503 Unavailable",
  },
  {
    title: "Tirion fixed the check",
    label: "One-line change",
    description:
      "Tirion updated the health check to accept the entire successful HTTP status range.",
    evidence:
      "- return status === 200;\n+ return status >= 200 && status <= 299;",
  },
  {
    title: "Checkpoint recovery",
    label: "Recovered once",
    description:
      "The worker was deliberately killed. Omega recovered the same patrol from its checkpoint exactly once, without creating a duplicate commit.",
    evidence: "Worker: killed\nCheckpoint recoveries: 1\nDuplicate commits: 0",
  },
  {
    title: "Verification passed",
    label: "HTTP 200",
    description:
      "The repaired health check returned HTTP 200. Strict TypeScript validation and all 501 status tests passed.",
    evidence:
      "HTTP response: 200\nStrict TypeScript: passed\nStatus tests: 501 / 501 passed",
  },
  {
    title: "Human review required",
    label: "Needs review",
    description:
      "The patrol produced one report for human review. Sonar remained unverified, and no pull request was opened.",
    evidence:
      "Reports: 1\nReview: required\nSonar: unverified\nPull requests: 0",
  },
] as const;

const report = [
  "# BatOps — Controlled demo report",
  "Recorded test run · 22 December 2026\n\nCandidate commit 0daf4952f5c2e3986fc204a54e67620232cd4e95",
  ...steps.map(
    ({ title, description, evidence }, index) =>
      `## ${index + 1}. ${title}\n\n${description}\n\n\`\`\`text\n${evidence}\n\`\`\``,
  ),
].join("\n\n");

const reportUrl = `data:text/markdown;charset=utf-8,${encodeURIComponent(report)}`;

export function DemoPage() {
  const [status, setStatus] = useState(204);
  const [index, setIndex] = useState(0);
  const step = steps[index] ?? steps[0];
  const last = index === steps.length - 1;

  return (
    <PublicLayout>
      <div className="demo-page wrap">
        <section className="demo-hero" aria-labelledby="demo-title">
          <span className="demo-badge">
            <Film size={16} aria-hidden="true" /> Recorded demo · 22 Dec 2026
          </span>
          <h1 id="demo-title">
            From failure to <span className="demo-accent">review.</span>
          </h1>
          <p>
            Follow a test application through a failed health check, a one-line
            fix and a worker restart. No GitHub access required.
          </p>
        </section>
        <div className="demo-layout">
          <nav className="demo-rail" aria-label="Walkthrough steps">
            <label htmlFor="demo-progress">
              Step {index + 1} of {steps.length}
            </label>
            <progress id="demo-progress" value={index + 1} max={steps.length} />
            <ol className="demo-step-list">
              {steps.map((item, i) => (
                <li key={item.title}>
                  <button
                    type="button"
                    className="demo-step"
                    aria-current={i === index ? "step" : undefined}
                    onClick={() => setIndex(i)}
                    aria-controls="demo-record"
                  >
                    <span className="demo-step-number">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {item.title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <section className="demo-panel" aria-label="Recorded patrol details">
            <article id="demo-record" aria-live="polite" aria-atomic="true">
              <span className="demo-record-label">
                Recorded outcome · {step.label}
              </span>
              <h2>{step.title}</h2>
              <p>{step.description}</p>
              <pre className="demo-evidence">
                <code>{step.evidence}</code>
              </pre>
            </article>
            {index === 1 && (
              <div className="demo-probe">
                <label>
                  Try an HTTP status{" "}
                  <select
                    value={status}
                    onChange={(e) => setStatus(Number(e.target.value))}
                  >
                    {[200, 201, 204, 299, 300, 404, 503].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <output>
                  Original · {status === 200 ? "Pass" : "Fail"} → Patch ·{" "}
                  {status >= 200 && status <= 299 ? "Pass" : "Fail"}
                </output>
              </div>
            )}
            <div className="demo-controls">
              <button
                type="button"
                className="alt"
                disabled={index === 0}
                onClick={() => setIndex(index - 1)}
              >
                <ArrowLeft size={18} aria-hidden="true" /> Back
              </button>
              <button
                type="button"
                className="alt"
                onClick={() => {
                  setStatus(204);
                  setIndex(0);
                }}
              >
                <RotateCcw size={16} aria-hidden="true" /> Start over
              </button>
              {last ? (
                <Link className="btn" to="/signup">
                  Create account <ArrowRight />
                </Link>
              ) : (
                <button type="button" onClick={() => setIndex(index + 1)}>
                  Next <ArrowRight size={18} aria-hidden="true" />
                </button>
              )}
            </div>
          </section>
        </div>
        <div className="demo-footer row">
          <p>
            <ShieldCheck size={18} aria-hidden="true" /> Recorded results only ·
            No live execution
          </p>
          <a
            className="btn alt"
            href={reportUrl}
            download="batops-demo-report.md"
          >
            <Download size={18} aria-hidden="true" /> Download Markdown report
          </a>
        </div>
      </div>
    </PublicLayout>
  );
}
