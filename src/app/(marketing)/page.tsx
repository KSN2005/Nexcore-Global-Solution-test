import {
  ServicePillarsSection,
  CalculatorsSection,
  ConsultationSection,
  FinalCtaSection,
  HeroSection,
  HowItWorksSection,
  TrustSection,
} from "@/features/home";
import { listDivisions, searchServices } from "@/server/repositories/service-repository";
import { DevSourceNote } from "@/components/layout/DevSourceNote";
import { IntroAnimation } from "@/components/layout/IntroAnimation";

export const revalidate = 300;

export default async function HomePage() {
  const [{ divisions, source }, popular] = await Promise.all([
    listDivisions(),
    searchServices("", { popular: true, limit: 12 }),
  ]);
  return (
    <>
      <DevSourceNote source={source} />
      <HeroSection />
      <ServicePillarsSection divisions={divisions} popular={popular} />
      <CalculatorsSection />
      <HowItWorksSection />
      <TrustSection />
      <FinalCtaSection />
      <ConsultationSection />
      <IntroAnimation />
    </>
  );
}
