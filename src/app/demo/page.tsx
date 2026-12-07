import type { Metadata } from "next";
import Link from "next/link";
import { MailDemo } from "@/components/landing/mail-demo";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = { title: "Demo", description: "Sehen Sie, wie FallFlow eine Kunden-E-Mail beantwortet, fehlende Angaben nachfragt und den Auftrag vorbereitet – ohne Anmeldung.", alternates: { canonical: "/demo" } };

export default function DemoPage() {
  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">So beantwortet FallFlow eine Anfrage.</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Links sehen Sie die E-Mails zwischen Kunde und FallFlow – genau mit den Texten, die FallFlow verschickt. Rechts sehen Sie, was dabei in FallFlow für Sie entsteht. Die Demo läuft von selbst; oben wählen Sie andere Beispiele.
        </p>
        <div className="mt-8">
          <MailDemo />
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/einrichtung" className={buttonStyles({ size: "lg" })}>
            Kostenlos einrichten lassen
          </Link>
          <Link href="/#preise" className={buttonStyles({ variant: "ghost", size: "lg", className: "border border-border bg-card" })}>
            Preise ansehen
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
