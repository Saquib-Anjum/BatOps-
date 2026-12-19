import { filteredUrl } from "../../lib/utils";
export function executionUrl(repo = "") {
  return filteredUrl("executions", repo);
}
