import { Link } from "react-router-dom";
import { Brand } from "../common/Brand";
import { TacticalReveal } from "./motion";

export function Footer() {
  return (
    <TacticalReveal y={12}>
      <footer className="wrap row flex min-h-20 flex-wrap items-center justify-between gap-4 border-b border-bat-border text-bat-secondary">
        <Brand />
        <Link to="/docs">Documentation</Link>
        You sleep. BatOps protects.
      </footer>
    </TacticalReveal>
  );
}
