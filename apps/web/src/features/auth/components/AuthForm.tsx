import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiBase } from "../../../constants/config";
import { apiError, fetchJsonResponse } from "../../../lib/api-error";
import { auth } from "../../../lib/auth-client";
import { authSchema } from "../auth.schema";
import type { AuthFormProps } from "../auth.types";
export function AuthForm({ signup = false }: AuthFormProps) {
  const navigate = useNavigate();
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState(() =>
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("error")
      ? "GitHub sign-in did not finish. Please try again."
      : "",
  );
  const unlock = useCallback(() => {
    pending.current = false;
    setBusy(false);
  }, []);
  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (event.persisted) unlock();
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [unlock]);
  const [github, setGithub] = useState(false);
  useEffect(() => {
    fetchJsonResponse(`${apiBase}providers`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw r;
        return r.json();
      })
      .then((data) => setGithub(data.github === true))
      .catch((e) => setError(apiError(e)));
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = new FormData(event.currentTarget);
    const result = authSchema.safeParse({
      email: form.get("email"),
      password: form.get("password"),
      name: signup ? form.get("name") : "Guest",
    });
    if (!result.success) {
      setError("Check your name, email and password length.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const { email, password } = result.data;
      const response = signup
        ? await auth.signUp.email(result.data)
        : await auth.signIn.email({ email, password, rememberMe: true });
      if (response.error && response.error.status >= 500)
        setError(apiError(response.error));
      else if (response.error)
        setError(
          signup
            ? "Could not create your account. Check your details or sign in."
            : "Sign-in failed. Check your email and password.",
        );
      else navigate("/dashboard", { replace: true });
    } catch (e) {
      setError(apiError(e));
    } finally {
      unlock();
    }
  }
  async function social() {
    if (pending.current) return;
    setError("");
    pending.current = true;
    setBusy(true);
    try {
      const response = await auth.signIn.social({
        provider: "github",
        disableRedirect: true,
        callbackURL: `${location.origin}/dashboard`,
        newUserCallbackURL: `${location.origin}/dashboard`,
        errorCallbackURL: `${location.origin}/login`,
      });
      if (response.error) throw response.error;
      if (!response.data.url)
        throw new Error("Missing GitHub authorization URL");
      const target = new URL(response.data.url);
      if (
        target.origin !== "https://github.com" ||
        target.pathname !== "/login/oauth/authorize"
      )
        throw new Error("Unexpected GitHub authorization URL");
      window.location.assign(
        `https://github.com/login/oauth/authorize${target.search}`,
      );
    } catch (e) {
      unlock();
      setError(apiError(e));
    }
  }
  return (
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
        <button type="button" className="alt" disabled={busy} onClick={social}>
          Continue with GitHub
        </button>
      )}
      {!busy && (
        <Link to={signup ? "/login" : "/signup"}>
          {signup ? "Already registered? Sign in" : "Create an account"}
        </Link>
      )}
    </form>
  );
}
