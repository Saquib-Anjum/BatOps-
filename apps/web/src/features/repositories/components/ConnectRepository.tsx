import type { FormProps } from "../../../components/ui/FormProps";
export function ConnectRepository({ submit, isLoading }: FormProps) {
  return (
    <form onSubmit={submit}>
      <small className="eyebrow">01 / Repository</small>
      <h3>Register a GitHub repository</h3>
      <p>
        Use a repository you manage. Saving its details does not grant GitHub
        access. Your operator must enable the GitHub App and configure a worker
        for this project.
      </p>
      <label>
        GitHub URL or owner/repository
        <input
          name="repository"
          placeholder="https://github.com/acme/storefront"
          autoComplete="off"
          required
        />
      </label>
      <label>
        Default branch
        <input name="branch" required defaultValue="main" />
      </label>
      <label>
        Sonar project key (optional)
        <input name="sonar" autoComplete="off" placeholder="acme_storefront" />
      </label>
      <label>
        HTTPS health endpoint (optional)
        <input
          name="health"
          type="url"
          pattern="https://.*"
          placeholder="https://example.org/health"
        />
      </label>
      <small>
        Never enter tokens or passwords. Live review currently checks only an
        approved src/health.ts module. The URL is saved for future monitoring.
      </small>
      <button type="submit" disabled={isLoading}>
        {isLoading ? "Saving…" : "Save repository"}
      </button>
    </form>
  );
}
