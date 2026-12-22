import { ArrowRight, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { NightSky } from "./NightSky";
export function Hero() {
  return (
    <section className="hero relative isolate overflow-hidden border-b border-bat-border py-[clamp(72px,7vw,114px)]">
      <NightSky />
      <div className="wrap relative">
        <small className="eyebrow flex items-center gap-3 font-mono uppercase tracking-[0.2em] text-bat-gold">
          Autonomous night patrol
        </small>
        <h1 className="max-w-3xl text-[clamp(3.25rem,5.7vw,5.375rem)] font-extrabold leading-none tracking-[-0.064em]">
          The Dark Knight
          <br />
          of Software
          <br />
          <em>Reliability.</em>
        </h1>
        <p className="max-w-xl text-[clamp(1.0625rem,1.35vw,1.25rem)] leading-relaxed text-zinc-300">
          Register your repository, schedule a night patrol, and track every
          request in one place.
        </p>
        <div className="actions mt-8 flex flex-wrap gap-3">
          <Link
            className="btn inline-flex min-h-12 items-center justify-center gap-3 rounded-lg bg-bat-gold px-5 font-semibold text-zinc-950 transition hover:-translate-y-0.5 hover:bg-yellow-300"
            to="/signup"
          >
            Get started <ArrowRight />
          </Link>
          <Link
            className="btn alt inline-flex min-h-12 items-center justify-center gap-3 rounded-lg border border-bat-border bg-bat-surface px-5 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-bat-elevated"
            to="/demo"
          >
            Try the demo <Play />
          </Link>
        </div>
        <div className="note">
          Explore a recorded patrol without an account. Live checks require an
          approved repository.
        </div>
      </div>
    </section>
  );
}
