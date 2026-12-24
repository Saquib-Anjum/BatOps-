interface Finding {
  key: string;
  rule: string;
  component: string;
  line?: number;
}

export function compareIssues(
  before: Finding[],
  after: Finding[],
): { introduced: Finding[]; absent: Finding[] } {
  const matchedBefore = new Set<number>();
  const matchedAfter = new Set<number>();

  function matchBy(identity: (finding: Finding) => string | undefined): void {
    const buckets = new Map<string, number[]>();

    for (let i = before.length - 1; i >= 0; i--) {
      if (matchedBefore.has(i)) continue;

      const finding = before[i];
      if (finding === undefined) continue;

      const id = identity(finding);
      if (id === undefined) continue;

      const bucket = buckets.get(id);
      if (bucket === undefined) {
        buckets.set(id, [i]);
      } else {
        bucket.push(i);
      }
    }

    after.forEach((finding, index) => {
      if (matchedAfter.has(index)) return;

      const id = identity(finding);
      if (id === undefined) return;

      const previousIndex = buckets.get(id)?.pop();
      if (previousIndex === undefined) return;

      matchedBefore.add(previousIndex);
      matchedAfter.add(index);
    });
  }

  // Reserve exact key matches before considering changed keys.
  matchBy(({ key }) => (key.length > 0 ? key : undefined));

  // Prefer identical locations among duplicate occurrences.
  matchBy(({ rule, component, line }) =>
    line === undefined ? undefined : JSON.stringify([rule, component, line]),
  );

  // Allow line movement while preserving one-to-one occurrence counts.
  matchBy(({ rule, component }) => JSON.stringify([rule, component]));

  return {
    introduced: after.filter((_, index) => !matchedAfter.has(index)),
    absent: before.filter((_, index) => !matchedBefore.has(index)),
  };
}
