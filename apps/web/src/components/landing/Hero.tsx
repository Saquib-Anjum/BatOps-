import { ArrowDown, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { NightSky } from "./NightSky";
export function Hero() {
  return (
    <section className="hero">
      <NightSky />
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
          Register your repository, schedule a night patrol, and track every
          request in one place.
        </p>
        <div className="actions">
          <Link className="btn" to="/signup">
            Get started <ArrowRight />
          </Link>
          <a className="btn alt" href="#workflow">
            See the workflow <ArrowDown />
          </a>
        </div>
        <div className="note">
          Monitoring and automated repairs are still in development.
        </div>
      </div>
    </section>
  );
}
