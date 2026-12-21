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
    <aside
      className={`${open ? "open" : ""} bg-[#0b0d10] p-3 lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-auto lg:border-r lg:border-bat-border ${open ? "fixed inset-x-0 top-16 z-30 block h-[calc(100vh-4rem)]" : "hidden"}`}
    >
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
