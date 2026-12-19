import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { AppRoutes } from "./routes/AppRoutes";
import { store } from "./store/store";
export function App() {
  return (
    <ErrorBoundary>
      {" "}
      <Provider store={store}>
        <BrowserRouter>
          <AppRoutes />{" "}
        </BrowserRouter>
      </Provider>
    </ErrorBoundary>
  );
}
