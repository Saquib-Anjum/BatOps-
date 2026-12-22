import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Brand } from "../common/Brand";
export function Navbar() {
  return (
    <header>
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
          <Link to="/login">Log in</Link>
          <Link
            className="btn inline-flex min-h-11 items-center justify-center gap-3 rounded-lg bg-bat-gold px-5 font-semibold text-zinc-950 transition hover:bg-yellow-300"
            to="/signup"
          >
            Get started <ArrowRight />
          </Link>
        </div>
      </div>
    </header>
  );
}
