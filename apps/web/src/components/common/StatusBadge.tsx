export function StatusBadge({ value }: { value: string }) {
  return (
    <span
      className="inline-flex !shrink-0 !items-center !whitespace-nowrap rounded-full border border-zinc-700 bg-zinc-900 !px-2.5 !py-1 font-mono text-[0.7rem] font-medium uppercase leading-none tracking-wide text-zinc-300"
      role="status"
    >
      <span
        className={`mr-1.5 h-1.5 w-1.5 rounded-full ${value.startsWith("Online") ? "bg-emerald-400" : "bg-zinc-500"}`}
        aria-hidden="true"
      />
      {value}
    </span>
  );
}
