import type { Overview } from "@batops/shared";
import { type FormEvent, StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import { z } from "zod";
import { api, auth } from "./lib/auth-client";
import "./style.css";

function Access({ signup = false }: { signup?: boolean }) {
  const navigate = useNavigate();
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [github, setGithub] = useState(false);
  useEffect(() => {
    fetch(`${api}/api/providers`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setGithub(data.github === true))
      .catch(() => setError("Cannot reach the API. Check your connection."));
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = z
      .object({
        email: z.email(),
        password: z.string().min(8).max(128),
        name: z.string().trim().min(1).max(80),
      })
      .safeParse({
        email: form.get("email"),
        password: form.get("password"),
        name: signup ? form.get("name") : "Guest",
      });
    if (!result.success) {
      setError("Check your name, email and password length.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { email, password } = result.data;
      const response = signup
        ? await auth.signUp.email(result.data)
        : await auth.signIn.email({ email, password });
      if (response.error)
        setError(
          signup
            ? "Could not create your account. Check your details or sign in."
            : "Sign-in failed. Check your email and password.",
        );
      else navigate("/dashboard", { replace: true });
    } catch {
      setError("The API is unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function social() {
    setBusy(true);
    try {
      const response = await auth.signIn.social({
        provider: "github",
        callbackURL: `${location.origin}/dashboard`,
      });
      if (response.error) setError("GitHub sign-in failed.");
    } catch {
      setError("GitHub sign-in is unavailable.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <aside>
        <span>01 / ACCESS</span>
        <h1>
          You sleep.
          <br />
          <em>BatOps protects.</em>
        </h1>
        <p>Detect. Investigate. Fix. Protect.</p>
      </aside>
      <form onSubmit={submit}>
        <h2>{signup ? "Create account" : "Sign in"}</h2>
        {signup && (
          <label>
            Name
            <input name="name" autoComplete="name" maxLength={80} required />
          </label>
        )}
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Password <small>8–128 characters</small>
          <input
            name="password"
            type={visible ? "text" : "password"}
            minLength={8}
            maxLength={128}
            autoComplete={signup ? "new-password" : "current-password"}
            required
          />
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={visible}
            onChange={(e) => show(e.target.checked)}
          />
          Show password
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} type="submit">
          {busy ? "Working…" : signup ? "Create account" : "Sign in"}
        </button>
        {github && (
          <button
            type="button"
            className="alt"
            disabled={busy}
            onClick={social}
          >
            Continue with GitHub
          </button>
        )}
        <Link to={signup ? "/login" : "/signup"}>
          {signup ? "Already registered? Sign in" : "Create an account"}
        </Link>
      </form>
    </main>
  );
}

function Dashboard() {
  const [data, setData] = useState<Overview>();
  const [error, setError] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`${api}/api/dashboard/overview`, {
          credentials: "include",
          signal: controller.signal,
        });
        if (response.status === 401) {
          navigate("/login", { replace: true });
          return;
        }
        if (!response.ok) throw Error();
        setData(await response.json());
      } catch {
        if (!controller.signal.aborted)
          setError("Unable to load your dashboard.");
      }
    }
    void load();
    return () => controller.abort();
  }, [navigate]);
  async function logout() {
    try {
      const response = await auth.signOut();
      if (response.error) throw Error();
      navigate("/login", { replace: true });
    } catch {
      setError("Sign-out failed. Please retry.");
    }
  }
  return (
    <section>
      <span>BATCAVE / OVERVIEW</span>
      {error && <p role="alert">{error}</p>}
      {data ? (
        <>
          <h1>Welcome, {data.user.name}</h1>
          <p>{data.user.email}</p>
          <article>
            <h2>Night Patrol</h2>
            <p>Monitoring is unavailable in this foundation build.</p>
          </article>
          <button type="button" onClick={logout}>
            Sign out
          </button>
        </>
      ) : error ? (
        <button type="button" onClick={() => location.reload()}>
          Retry
        </button>
      ) : (
        <p role="status">Checking session…</p>
      )}
    </section>
  );
}
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <StrictMode>
      <BrowserRouter>
        <header>
          <strong>BatOps</strong>
          <span>FOUNDATION</span>
        </header>
        <Routes>
          <Route path="/login" element={<Access key="login" />} />
          <Route path="/signup" element={<Access key="signup" signup />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="*" element={<Navigate replace to="/dashboard" />} />
        </Routes>
      </BrowserRouter>
    </StrictMode>,
  );
