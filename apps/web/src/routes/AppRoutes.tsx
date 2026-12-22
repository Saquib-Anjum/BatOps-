import { useEffect } from "react";
import { Outlet, Route, Routes, useLocation } from "react-router-dom";
import { api, separateAccountHost } from "../constants/config";
import { AuthLayout } from "../layouts/AuthLayout";
import { DemoPage } from "../pages/DemoPage";
import { DocsPage } from "../pages/DocsPage";
import { LandingPage } from "../pages/LandingPage";
import { LoginPage } from "../pages/LoginPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { SignupPage } from "../pages/SignupPage";
import { ProtectedRoute } from "./ProtectedRoute";
import { PublicRoute } from "./PublicRoute";
// The release package serves the same SPA alongside /api on the Nginx host.
export function accountTarget(
  current: string,
  backend: string,
  enabled: boolean,
) {
  const url = new URL(current);
  if (!enabled || url.origin === backend) return null;
  return backend + url.pathname + url.search + url.hash;
}
function AccountHost() {
  const { pathname, search, hash } = useLocation();
  const target = accountTarget(
    (typeof window === "undefined" ? api : window.location.origin) +
      pathname +
      search +
      hash,
    api,
    separateAccountHost,
  );
  useEffect(() => {
    if (target) window.location.replace(target);
  }, [target]);
  return target ? null : <Outlet />;
}
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/docs/:topic?" element={<DocsPage />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/" element={<LandingPage />} />
      </Route>
      <Route element={<AccountHost />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
        </Route>
        <Route path="/dashboard/*" element={<ProtectedRoute />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
