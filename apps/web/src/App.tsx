import { useEffect } from "react";
import { Provider } from "react-redux";
import { BrowserRouter, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { AppRoutes } from "./routes/AppRoutes";
import { store } from "./store/store";

function PageEffects() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
    document.title = pathname.startsWith("/docs")
      ? "Documentation | BatOps"
      : "BatOps | Night Shift";
  }, [pathname, hash]);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function illuminate(event: PointerEvent) {
      if (
        motion.matches ||
        event.pointerType === "touch" ||
        !(event.target instanceof Element)
      )
        return;
      const card = event.target.closest<HTMLElement>(".grid article");
      if (!card) return;
      const bounds = card.getBoundingClientRect();
      card.style.setProperty("--light-x", `${event.clientX - bounds.left}px`);
      card.style.setProperty("--light-y", `${event.clientY - bounds.top}px`);
    }
    document.addEventListener("pointermove", illuminate);
    return () => document.removeEventListener("pointermove", illuminate);
  }, []);
  return null;
}
export function App() {
  return (
    <ErrorBoundary>
      <Provider store={store}>
        <BrowserRouter>
          <PageEffects />
          <AppRoutes />
        </BrowserRouter>
      </Provider>
    </ErrorBoundary>
  );
}
