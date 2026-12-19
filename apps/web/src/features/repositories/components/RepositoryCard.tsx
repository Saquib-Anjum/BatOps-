import { Fields } from "../../../components/common/Fields";
import type { Repository } from "../repository.types";
export function RepositoryCard({ item }: { item: Repository }) {
  return <Fields item={item} />;
}
