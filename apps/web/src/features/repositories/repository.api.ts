import { filteredUrl } from "../../lib/utils";
export function repositoryUrl(repo = "") {
  return filteredUrl("repositories", repo);
}
