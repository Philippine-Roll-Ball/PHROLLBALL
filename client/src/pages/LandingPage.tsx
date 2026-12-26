import { AboutSection } from "@/components/landing/AboutSection";
import { HeaderSection } from "@/components/landing/HeaderSection";
import { HeroSection } from "@/components/landing/HeroSection";
import { Footer } from "@/components/landing/Footer";
import { NewsSection } from "@/components/landing/NewSection";
import { GallerySection } from "@/components/landing/GallerySection";
import { OfficerSection } from "@/components/landing/OfficerSection";
import { EventSection } from "@/components/landing/EventSection";
import { ContactSection } from "@/components/landing/ContactSection";
import { StatsSection } from "@/components/landing/StatsSection";
import { OrganizationsSection } from "@/components/landing/OrganizationsSection";

const index = () => {
  return (
    <div className="min-h-screen bg-background">
      <HeaderSection />
      <HeroSection />
      <AboutSection />
      <StatsSection />
      <OfficerSection />
      <OrganizationsSection />
      <EventSection />
      <GallerySection />
      <NewsSection />
      <ContactSection />
      <Footer />
    </div>
  );
};

export default index;
