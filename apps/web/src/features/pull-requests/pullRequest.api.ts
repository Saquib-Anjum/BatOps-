import { filteredUrl } from "../../lib/utils";
export function pullRequestUrl(repo = "") {
  return filteredUrl("pull-requests", repo);
}
