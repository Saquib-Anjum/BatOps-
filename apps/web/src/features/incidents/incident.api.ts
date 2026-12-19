import { filteredUrl } from "../../lib/utils";
export function incidentUrl(repo = "") {
  return filteredUrl("incidents", repo);
}
