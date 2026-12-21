import { Link } from "react-router-dom";
export function Brand() {
  return (
    <Link
      className="brand flex items-center gap-2 text-[23px] font-extrabold tracking-[-0.06em]"
      to="/"
    >
      <img className="h-[42px] w-[42px]" src="/logo.svg" alt="" width="42" />
      BatOps
    </Link>
  );
}
