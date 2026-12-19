import { ActivityFeed } from "../components/dashboard/ActivityFeed";
export function LiveActivityPage({ repo }: { repo: string }) {
  return <ActivityFeed repo={repo} key={repo} />;
}
