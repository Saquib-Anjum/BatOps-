import { Outlet } from "react-router-dom";
import { Brand } from "../components/common/Brand";
export function AuthLayout() {
  return (
    <main className="access grid min-h-screen grid-cols-1 md:grid-cols-2">
      <aside className="flex flex-col items-start justify-center bg-bat-bg px-[6vw] py-12 md:px-[4vw]">
        <Brand />
        <span>01 / ACCESS</span>
        <h1 className="my-6 text-[clamp(2.5rem,5vw,5rem)] font-extrabold leading-none tracking-[-0.06em]">
          You sleep.
          <br />
          <em>BatOps protects.</em>
        </h1>
        <p className="max-w-md text-bat-secondary">
          Detect. Investigate. Fix. Protect.
        </p>
      </aside>
      <Outlet />
    </main>
  );
}
