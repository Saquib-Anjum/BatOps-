import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Brand } from "../common/Brand";
export function Navbar() {
  return (
    <header>
      <div className="wrap row">
        <Brand />
        <nav>
          <a href="/#features">Features</a>
          <a href="/#workflow">How it works</a>
          <Link to="/docs">Docs</Link>
          <a href="https://github.com/Saquib-Anjum/BatOps-">GitHub ↗</a>
        </nav>
        <div className="actions">
          <Link className="compact-docs" to="/docs">
            Docs
          </Link>
          <Link to="/login">Log in</Link>
          <Link className="btn" to="/signup">
            Get started <ArrowRight />
          </Link>
        </div>
      </div>
    </header>
  );
}
