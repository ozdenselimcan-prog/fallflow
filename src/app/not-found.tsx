import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = { title: "Seite nicht gefunden", robots: { index: false } };

/** Eigene 404-Seite auf Deutsch (statt „This page could not be found.“) mit den wichtigsten Wegen weiter. */
export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-start px-4 py-16 sm:px-6 sm:py-24">
        <p className="text-sm font-semibold text-muted-foreground">Fehler 404</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Diese Seite gibt es nicht (mehr).</h1>
        <p className="mt-4 text-lg text-muted-foreground">Vielleicht hat sich die Adresse geändert. Hier geht es weiter:</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className={buttonStyles({ size: "lg" })}>
            Zur Startseite
          </Link>
          <Link href="/einrichtung" className={buttonStyles({ variant: "secondary", size: "lg" })}>
            Kostenlos einrichten lassen
          </Link>
          <Link href="/preise" className={buttonStyles({ variant: "ghost", size: "lg" })}>
            Preise
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
