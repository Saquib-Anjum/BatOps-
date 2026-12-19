import { Navigate } from "react-router-dom";
import { Loader } from "../components/common/Loader";
import { DashboardLayout } from "../layouts/DashboardLayout";
import { useOverviewQuery } from "../store/hooks";
export function ProtectedRoute() {
  const { data, isError, error, refetch } = useOverviewQuery(undefined, {
    refetchOnMountOrArgChange: true,
    pollingInterval: 30000,
  });
  if (error && "status" in error && error.status === 401)
    return <Navigate to="/login" replace />;
  if (isError)
    return (
      <main className="block wrap">
        <p>Unable to reach the API.</p>
        <button type="button" onClick={refetch}>
          Retry
        </button>
      </main>
    );
  if (!data) return <Loader>Checking session…</Loader>;
  return <DashboardLayout data={data} />;
}
