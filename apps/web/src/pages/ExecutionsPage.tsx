import { ExecutionList } from "../features/executions/components/ExecutionList";
export function ExecutionsPage({ repo }: { repo: string }) {
  return <ExecutionList repo={repo} />;
}
