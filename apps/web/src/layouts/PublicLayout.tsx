import type { PropsWithChildren } from "react";
import { Footer } from "../components/landing/Footer";
import { Navbar } from "../components/landing/Navbar";
export function PublicLayout({ children }: PropsWithChildren) {
  return (
    <div className="site">
      <Navbar />
      <main>{children}</main>
      <Footer />
    </div>
  );
}
