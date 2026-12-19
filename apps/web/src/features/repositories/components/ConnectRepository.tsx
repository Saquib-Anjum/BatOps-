import type { FormProps } from "../../../components/ui/FormProps";
export function ConnectRepository({ submit, isLoading }: FormProps) {
  return (
    <form onSubmit={submit}>
      <h3>Register repository</h3>
      <p>
        Configuration only. GitHub authorization and monitoring are not active.
      </p>
      <label>
        Owner
        <input required name="owner" />
      </label>
      <label>
        Repository name
        <input required name="name" />
      </label>
      <label>
        Default branch
        <input required name="branch" defaultValue="main" />
      </label>
      <label>
        HTTPS health endpoint
        <input type="url" name="health" pattern="https://.*" />
      </label>
      <label>
        Sonar project key
        <input name="sonar" />
      </label>
      <small>Checks: pnpm test · pnpm build</small>
      <button disabled={isLoading} type="submit">
        Save repository
      </button>
    </form>
  );
}
