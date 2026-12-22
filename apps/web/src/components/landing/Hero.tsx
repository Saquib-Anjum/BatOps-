import { ArrowRight, Play } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";
import { TACTICAL_EASE, TacticalBeacon } from "./motion";
import { NightSky } from "./NightSky";

export function Hero() {
  const shouldReduceMotion = useReducedMotion();

  const fadeUp = (delay: number) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.55, delay, ease: TACTICAL_EASE },
        };

  return (
    <section className="hero relative isolate overflow-hidden border-b border-bat-border py-[clamp(72px,7vw,114px)]">
      <NightSky />
      <div className="wrap relative">
        <motion.small
          className="eyebrow flex items-center gap-3 font-mono uppercase tracking-[0.2em] text-bat-gold"
          {...fadeUp(0.05)}
        >
          <TacticalBeacon />
          Autonomous night patrol
        </motion.small>
        <motion.h1
          className="max-w-3xl text-[clamp(3.25rem,5.7vw,5.375rem)] font-extrabold leading-none tracking-[-0.064em]"
          {...fadeUp(0.14)}
        >
          The Dark Knight
          <br />
          of Software
          <br />
          <em>Reliability.</em>
        </motion.h1>
        <motion.p
          className="max-w-xl text-[clamp(1.0625rem,1.35vw,1.25rem)] leading-relaxed text-zinc-300"
          {...fadeUp(0.24)}
        >
          Register your repository, schedule a night patrol, and track every
          request in one place.
        </motion.p>
        <motion.div
          className="actions mt-8 flex flex-wrap gap-3"
          {...fadeUp(0.32)}
        >
          <motion.div
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
          >
            <Link
              className="btn inline-flex min-h-12 items-center justify-center gap-3 rounded-lg bg-bat-gold px-5 font-semibold text-zinc-950 transition hover:bg-yellow-300"
              to="/signup"
            >
              Get started <ArrowRight />
            </Link>
          </motion.div>
          <motion.div
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
          >
            <Link
              className="btn alt inline-flex min-h-12 items-center justify-center gap-3 rounded-lg border border-bat-border bg-bat-surface px-5 font-semibold text-white transition hover:bg-bat-elevated"
              to="/demo"
            >
              Try the demo <Play />
            </Link>
          </motion.div>
        </motion.div>
        <motion.div className="note" {...fadeUp(0.4)}>
          Explore a recorded patrol without an account. Live checks require an
          approved repository.
        </motion.div>
      </div>
    </section>
  );
}
