import { Records } from "../components/common/Records";
import type { FormProps } from "../components/ui/FormProps";
import { Sessions } from "../features/settings/components/Sessions";
import type { Overview } from "../store/baseApi";
import type { useSettingsQuery } from "../store/hooks";
export function SettingsPage({
  data,
  submit,
  isLoading,
  settings,
}: FormProps & {
  data: Overview;
  settings: ReturnType<typeof useSettingsQuery>;
}) {
  return (
    <>
      <article>
        {data.user.name} · {data.user.email}
        <p>Current browser session · Sign out from your user menu.</p>
      </article>
      <Sessions />
      {settings.isError && (
        <button type="button" onClick={settings.refetch}>
          Retry preferences
        </button>
      )}
      {settings.data && (
        <form onSubmit={submit}>
          <label>
            Timezone
            <input
              required
              name="timezone"
              defaultValue={settings.data.timezone}
            />
          </label>
          <label>
            Default duration (minutes)
            <input
              name="duration"
              type="number"
              required
              min="1"
              max="1440"
              defaultValue={settings.data.defaultPatrolDuration}
            />
          </label>
          <label>
            <input
              name="reports"
              type="checkbox"
              defaultChecked={settings.data.notificationPreferences.reports}
            />{" "}
            Report notifications (preference only)
          </label>
          <button disabled={isLoading} type="submit">
            Save preferences
          </button>
        </form>
      )}
      <Records url="integrations" title="Integrations" />
    </>
  );
}
