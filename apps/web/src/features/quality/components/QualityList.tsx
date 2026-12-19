import { Records } from "../../../components/common/Records";
import { qualityUrl } from "../quality.api";
export function QualityList({ repo }: { repo: string }) {
  return <Records key={repo} url={qualityUrl(repo)} title="Quality Reports" />;
}
