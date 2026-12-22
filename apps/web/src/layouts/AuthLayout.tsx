import { Navigate, Outlet } from "react-router-dom";
import { Brand } from "../components/common/Brand";
import { Loader } from "../components/common/Loader";
import { apiError } from "../lib/api-error";
import { useSignedInQuery } from "../store/hooks";
export function AuthLayout() {
  const { data, isFetching, error, refetch } = useSignedInQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  if (isFetching) return <Loader>Checking session…</Loader>;
  if (error && !("status" in error && error.status === 401))
    return (
      <main className="block wrap">
        <p>{apiError(error)}</p>
        <button type="button" onClick={refetch}>
          Retry
        </button>
      </main>
    );
  if (!error && data) return <Navigate to="/dashboard" replace />;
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
