import {
  ArrowDown,
  ArrowRight,
  CodeXml,
  GitPullRequest,
  History,
  Radar,
  ShieldCheck,
  Sunrise,
} from "lucide-react";
import { Link } from "react-router-dom";
export function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/mark.svg" alt="" width="42" />
      BatOps
    </Link>
  );
}
const stages = [
  [
    Radar,
    "Detect",
    "BatSignal checks your health endpoint and flags incidents.",
  ],
  [
    CodeXml,
    "Investigate",
    "Trace a failure to affected files and prepare a repair plan.",
  ],
  [
    ShieldCheck,
    "Verify",
    "DarkKnight tests the fix and checks the candidate with SonarQube.",
  ],
  [
    GitPullRequest,
    "Review",
    "Receive a pull request for human review. No automatic merges.",
  ],
] as const;
export function Workflow() {
  return (
    <div className="workflow">
      {stages.map(([Icon, name, description], i) => (
        <article key={name}>
          <div className="row">
            <Icon />
            <small>0{i + 1}</small>
          </div>
          <h3>{name}</h3>
          <p>{description}</p>
        </article>
      ))}
    </div>
  );
}
export function Home() {
  return (
    <div className="site">
      <header>
        <div className="wrap row">
          <Brand />
          <nav>
            <a href="#features">Features</a>
            <a href="#workflow">How it works</a>
            <a href="https://github.com/Saquib-Anjum/BatOps-">GitHub ↗</a>
          </nav>
          <div className="actions">
            <Link to="/login">Log in</Link>
            <Link className="btn" to="/signup">
              Get started <ArrowRight />
            </Link>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap">
            <small className="eyebrow">Autonomous night patrol</small>
            <h1>
              The Dark Knight
              <br />
              of Software
              <br />
              <em>Reliability.</em>
            </h1>
            <p>
              An autonomous AI engineer that patrols your codebase overnight and
              delivers verified fixes before you wake up.
            </p>
            <div className="actions">
              <Link className="btn" to="/signup">
                Start Your Night Patrol <ArrowRight />
              </Link>
              <a className="btn alt" href="#workflow">
                Explore BatOps <ArrowDown />
              </a>
            </div>
            <div className="note">
              Preview · Configure patrols now. Automated repairs are in
              development.
            </div>
          </div>
        </section>
        <section className="wrap block" id="workflow">
          <small className="eyebrow">How it works</small>
          <h2>From incident to pull request.</h2>
          <Workflow />
        </section>
        <section className="wrap block" id="features">
          <small className="eyebrow">Planned features</small>
          <h2>Built for the night shift.</h2>
          <div className="grid">
            {(
              [
                [
                  History,
                  "Crash recovery",
                  "Resume from Omega checkpoints without repeating completed work.",
                ],
                [
                  CodeXml,
                  "Verified repairs",
                  "Tirion proposes a patch. Tests and SonarQube checks guard the GitHub review.",
                ],
                [
                  Sunrise,
                  "Morning reports",
                  "Review incidents, open pull requests and unresolved issues in a Markdown report.",
                ],
              ] as const
            ).map(([Icon, name, description]) => (
              <article key={name}>
                <Icon />
                <h3>{name}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="wrap row">
        <Brand />
        You sleep. BatOps protects.
      </footer>
    </div>
  );
}
