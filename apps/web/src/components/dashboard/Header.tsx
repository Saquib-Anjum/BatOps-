import { Menu } from "lucide-react";
import { Link } from "react-router-dom";
export function Header({
  title,
  onToggle,
}: {
  title: string;
  onToggle: () => void;
}) {
  return (
    <div className="row top">
      <button
        className="mobile alt"
        type="button"
        aria-label="Toggle menu"
        onClick={() => onToggle()}
      >
        <Menu />
      </button>
      BatCave / {title} <Link to="/docs">Docs ↗</Link>
      <Link className="btn" to="/dashboard/patrol">
        Night Patrol
      </Link>
    </div>
  );
}
