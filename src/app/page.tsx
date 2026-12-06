import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { LandingSections } from "@/components/landing/LandingSections";
import { LandingShowcaseAndFaq } from "@/components/landing/LandingShowcaseAndFaq";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0d1c2e] dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <LandingNavbar />
      <main className="flex-1">
        <HeroSection />
        <LandingSections />
        <LandingShowcaseAndFaq />
      </main>
    </div>
  );
}
