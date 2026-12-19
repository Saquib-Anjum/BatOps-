import { Records } from "../../../components/common/Records";
import { repositoryUrl } from "../repository.api";
export function RepositoryList() {
  return <Records url={repositoryUrl()} title="Repositories" />;
}
