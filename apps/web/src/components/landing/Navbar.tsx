import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";
import { separateAccountHost } from "../../constants/config";
import { useSignedInQuery } from "../../store/hooks";
import { Brand } from "../common/Brand";
import { TACTICAL_EASE } from "./motion";

export function Navbar() {
  const { data: signedIn } = useSignedInQuery(undefined, {
    skip: separateAccountHost,
  });
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.header
      initial={shouldReduceMotion ? false : { opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: TACTICAL_EASE }}
    >
      <div className="wrap row flex min-h-20 items-center justify-between">
        <Brand />
        <nav className="hidden items-center gap-8 text-zinc-300 md:flex">
          <a href="/#features">Features</a>
          <a href="/#workflow">How it works</a>
          <Link to="/demo">Demo</Link>
          <Link to="/docs">Docs</Link>
          <a href="https://github.com/Saquib-Anjum/BatOps-">GitHub ↗</a>
        </nav>
        <div className="actions flex items-center gap-5">
          <Link className="compact-docs" to="/docs">
            Docs
          </Link>
          {signedIn ? (
            <Link className="btn" to="/dashboard">
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login">
                {separateAccountHost ? "Open dashboard" : "Log in"}
              </Link>
              <Link
                className="btn inline-flex min-h-11 items-center justify-center gap-3 rounded-lg bg-bat-gold px-5 font-semibold text-zinc-950 transition hover:bg-yellow-300"
                to="/signup"
              >
                Get started <ArrowRight />
              </Link>
            </>
          )}
        </div>
      </div>
    </motion.header>
  );
}
