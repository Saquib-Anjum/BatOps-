import { Records } from "../../../components/common/Records";
import { pullRequestUrl } from "../pullRequest.api";
export function PullRequestList({ repo }: { repo: string }) {
  return (
    <Records key={repo} url={pullRequestUrl(repo)} title="Pull Requests" />
  );
}
