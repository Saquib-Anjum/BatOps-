import { Outlet } from "react-router-dom";
import { Brand } from "../components/common/Brand";
export function AuthLayout() {
  return (
    <main className="access">
      <aside>
        <Brand />
        <span>01 / ACCESS</span>
        <h1>
          You sleep.
          <br />
          <em>BatOps protects.</em>
        </h1>
        <p>Detect. Investigate. Fix. Protect.</p>
      </aside>
      <Outlet />
    </main>
  );
}
