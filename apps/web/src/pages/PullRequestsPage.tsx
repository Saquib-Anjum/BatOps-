import { PullRequestList } from "../features/pull-requests/components/PullRequestList";
export function PullRequestsPage({ repo }: { repo: string }) {
  return <PullRequestList repo={repo} />;
}
