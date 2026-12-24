import { Records } from "../../../components/common/Records";
import { reportUrl } from "../report.api";
export function ReportList({ repo }: { repo: string }) {
  return <Records key={repo} url={reportUrl(repo)} title="Gotham Chronicle" />;
}
