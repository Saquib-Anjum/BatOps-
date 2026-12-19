export function PatrolConfig({ duration }: { duration?: number }) {
  return (
    <>
      {" "}
      <label>
        Duration (minutes)
        <input
          key={duration}
          name="duration"
          type="number"
          required
          min="1"
          max="1440"
          defaultValue={duration ?? 360}
        />
      </label>
      <label>
        Check interval (seconds)
        <input
          name="interval"
          required
          type="number"
          min="10"
          max="3600"
          defaultValue="60"
        />
      </label>
      <label>
        Repair attempts
        <input
          required
          name="attempts"
          type="number"
          min="1"
          max="3"
          defaultValue="3"
        />
      </label>
      <label>
        Schedule (local time, optional)
        <input name="schedule" type="datetime-local" />
      </label>
    </>
  );
}
