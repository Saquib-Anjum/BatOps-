import { Features } from "../components/landing/Features";
import { Hero } from "../components/landing/Hero";
import { HowItWorks } from "../components/landing/HowItWorks";
import { PublicLayout } from "../layouts/PublicLayout";
export function LandingPage() {
  return (
    <PublicLayout>
      <Hero />
      <HowItWorks />
      <Features />
    </PublicLayout>
  );
}
