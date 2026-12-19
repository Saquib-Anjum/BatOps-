import type { FormEvent } from "react";
export type FormProps = {
  submit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  isLoading: boolean;
};
