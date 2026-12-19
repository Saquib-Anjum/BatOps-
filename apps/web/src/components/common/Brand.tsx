import { Link } from "react-router-dom";
export function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/logo.svg" alt="" width="42" />
      BatOps
    </Link>
  );
}
