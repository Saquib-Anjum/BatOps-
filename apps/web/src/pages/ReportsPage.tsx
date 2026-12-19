import { ReportList } from "../features/reports/components/ReportList";
export function ReportsPage({ repo }: { repo: string }) {
  return <ReportList repo={repo} />;
}
