import { filteredUrl } from "../../lib/utils";
export function qualityUrl(repo = "") {
  return filteredUrl("quality/reports", repo);
}
