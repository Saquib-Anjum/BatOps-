import type { FormProps } from "../../components/ui/FormProps";
import type { Item } from "../../store/baseApi";
export type Patrol = Item;
export type PatrolFormProps = FormProps & { repo: string; duration?: number };
