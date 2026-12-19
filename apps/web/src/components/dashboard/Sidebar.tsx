import { LogOut } from "lucide-react";
import { NavLink } from "react-router-dom";
import { pages } from "../../constants/navigation";
import { auth } from "../../lib/auth-client";
import { type Overview, service } from "../../store/baseApi";
import { store } from "../../store/store";
import { Brand } from "../common/Brand";
export function Sidebar({
  open,
  close,
  set,
  data,
}: {
  open: boolean;
  close: () => void;
  set: (message: string) => void;
  data: Overview;
}) {
  return (
    <aside className={open ? "open" : ""}>
      <Brand />
      {pages.map(([slug, label, Icon]) => (
        <NavLink
          end
          key={label}
          to={`/dashboard${slug ? `/${slug}` : ""}`}
          onClick={() => {
            close();
            set("");
          }}
        >
          <Icon />
          {label}
        </NavLink>
      ))}
      <details>
        <summary>{data.user.name}</summary>
        <p>{data.user.email}</p>
        <button
          type="button"
          onClick={async () => {
            const result = await auth.signOut();
            if (result.error) return set("Sign out failed.");
            store.dispatch(service.util.resetApiState());
            location.replace("/login");
          }}
        >
          <LogOut />
          Sign out
        </button>
      </details>
    </aside>
  );
}
