import { ArrowDown, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
export function Hero() {
  return (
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
          Preview · Configure patrols now. Automated repairs are in development.
        </div>
      </div>
    </section>
  );
}
