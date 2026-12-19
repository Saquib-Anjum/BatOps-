import { filteredUrl } from "../../lib/utils";
export function reportUrl(repo = "") {
  return filteredUrl("reports", repo);
}
