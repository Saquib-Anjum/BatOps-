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
    <div className="row top flex min-h-16 items-center gap-4 border-b border-bat-border px-[4%] text-sm text-bat-secondary">
      <button
        className="mobile alt rounded-lg border border-bat-border bg-bat-surface p-2 text-white lg:hidden"
        type="button"
        aria-label="Toggle menu"
        onClick={() => onToggle()}
      >
        <Menu />
      </button>
      BatCave / {title} <Link to="/docs">Docs ↗</Link>
      <Link
        className="btn ml-auto inline-flex min-h-10 items-center justify-center rounded-lg bg-bat-gold px-4 font-semibold text-zinc-950"
        to="/dashboard/patrol"
      >
        Night Patrol
      </Link>
    </div>
  );
}
