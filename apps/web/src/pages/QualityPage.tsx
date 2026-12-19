import { QualityList } from "../features/quality/components/QualityList";
export function QualityPage({ repo }: { repo: string }) {
  return <QualityList repo={repo} />;
}
