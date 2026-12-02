import type { Metadata } from "next";
import { Footer } from "@/components/landing/footer";
import { BeforeAfterSection, EveningSection, HeroChat, QuickPoints } from "@/components/landing/hero-chat";
import { MobileCta } from "@/components/landing/mobile-cta";
import { Navbar } from "@/components/landing/navbar";
import { AnswersSection, ComparisonSection, ControlSection, FaqSection, FinalCta, MailFlowSection, PersonalSection, PricingSection, SimpleStepsSection } from "@/components/landing/sections";

/** Entwurf der neuen Startseite – bleibt aus dem Index, bis sie die alte ersetzt. */
export const metadata: Metadata = {
  title: { absolute: "FallFlow – Ihr Assistent, der Kundenanfragen beantwortet" },
  robots: { index: false, follow: false },
};

const HOME_FAQS = [
  "Wie aufwendig ist die Einrichtung?",
  "Schreibt die KI meinen Kunden eigene Texte?",
  "Erfindet die KI Preise?",
  "Funktioniert das auch mit WhatsApp und Telefon?",
  "Für welche Betriebe ist FallFlow geeignet?",
  "Wo werden Kundendaten gespeichert?",
];

export default function NewHomePage() {
  return (
    <>
      <Navbar />
      <main>
        <HeroChat />
        <QuickPoints />
        <MailFlowSection />
        <BeforeAfterSection />
        <AnswersSection />
        <EveningSection />
        <ComparisonSection />
        <SimpleStepsSection />
        <ControlSection />
        <PersonalSection />
        <PricingSection />
        <FaqSection only={HOME_FAQS} />
        <FinalCta />
      </main>
      <Footer />
      <MobileCta />
    </>
  );
}
