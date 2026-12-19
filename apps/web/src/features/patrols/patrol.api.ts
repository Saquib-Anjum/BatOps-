import { filteredUrl } from "../../lib/utils";
export function patrolUrl(repo = "") {
  return filteredUrl("patrols", repo);
}
