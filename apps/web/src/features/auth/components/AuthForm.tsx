import { type FormEvent, useEffect, useState } from "react";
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
  const [error, setError] = useState("");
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
      setBusy(false);
    }
  }
  async function social() {
    setBusy(true);
    try {
      const response = await auth.signIn.social({
        provider: "github",
        callbackURL: `${location.origin}/dashboard`,
        newUserCallbackURL: `${location.origin}/dashboard`,
        errorCallbackURL: `${location.origin}/login`,
      });
      if (response.error) setError(apiError(response.error));
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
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
      <Link to={signup ? "/login" : "/signup"}>
        {signup ? "Already registered? Sign in" : "Create an account"}
      </Link>
    </form>
  );
}
