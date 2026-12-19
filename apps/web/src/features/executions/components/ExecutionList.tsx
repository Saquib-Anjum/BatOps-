import { Records } from "../../../components/common/Records";
import { executionUrl } from "../execution.api";
export function ExecutionList({ repo }: { repo: string }) {
  return (
    <Records key={repo} url={executionUrl(repo)} title="Execution History" />
  );
}
