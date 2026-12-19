import type { PropsWithChildren } from "react";
export function Loader({ children }: PropsWithChildren) {
  return (
    <p className="loading" role="status">
      {children}
    </p>
  );
}
