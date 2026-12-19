import { Link } from "react-router-dom";
import { Brand } from "../common/Brand";
export function Footer() {
  return (
    <footer className="wrap row">
      <Brand />
      <Link to="/docs">Documentation</Link>
      You sleep. BatOps protects.
    </footer>
  );
}
