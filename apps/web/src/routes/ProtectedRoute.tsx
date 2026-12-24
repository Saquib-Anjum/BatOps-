import { Navigate } from "react-router-dom";
import { Loader } from "../components/common/Loader";
import { DashboardLayout } from "../layouts/DashboardLayout";
import { apiError } from "../lib/api-error";
import { useOverviewQuery } from "../store/hooks";
export function ProtectedRoute() {
  const { data, isFetching, isError, error, refetch } = useOverviewQuery(
    undefined,
    {
      refetchOnMountOrArgChange: true,
      pollingInterval: 30000,
    },
  );
  if (isFetching && (!data || error)) return <Loader>Checking session…</Loader>;
  if (error && "status" in error && error.status === 401)
    return <Navigate to="/login" replace />;
  if (isError)
    return (
      <main className="block wrap">
        <p>{apiError(error)}</p>
        <button type="button" onClick={refetch}>
          Retry
        </button>
      </main>
    );
  if (!data) return <Loader>Checking session…</Loader>;
  return <DashboardLayout data={data} />;
}
