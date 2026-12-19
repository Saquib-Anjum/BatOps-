import type { FormProps } from "../components/ui/FormProps";
import { ConnectRepository } from "../features/repositories/components/ConnectRepository";
import { RepositoryList } from "../features/repositories/components/RepositoryList";
export function RepositoriesPage(props: FormProps) {
  return (
    <>
      <ConnectRepository {...props} />
      <RepositoryList />
    </>
  );
}
