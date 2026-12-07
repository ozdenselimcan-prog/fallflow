import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/landing/footer";
import { MobileCta } from "@/components/landing/mobile-cta";
import { Navbar } from "@/components/landing/navbar";
import { buttonStyles } from "@/components/ui/button";
import { SetupVideoPlayer } from "@/components/ui/setup-video";

export const metadata: Metadata = {
  title: "Anleitung: FallFlow einrichten",
  description: "Am einfachsten richten wir FallFlow für Sie ein. Lieber selbst? Im Video sehen Sie jeden Schritt – Konto, Leistungen, Texte, Termine und E-Mail-Postfach.",
  alternates: { canonical: "/anleitung" },
};

const steps = [
  ["Konto erstellen", "7 Tage kostenlos testen, ohne Kreditkarte."],
  ["Firmendaten und Ihr Betrieb", "Beschreiben Sie Ihren Betrieb in 2–3 Sätzen – die KI schlägt Leistungen, Angaben und Unterlagen vor, Sie passen sie an."],
  ["Antworten je Leistung", "Pro Leistung Ihr eigener Text und Ihre PDF-Formulare, die automatisch an den Kunden gehen."],
  ["Termine", "An welchen Tagen und zu welchen Zeiten Sie Termine anbieten."],
  ["E-Mail-Postfach verbinden", "Outlook / Microsoft 365 mit einem Klick, Gmail, GMX, IONOS & Co. mit (App-)Passwort."],
  ["Testmail ausprobieren", "Unter „Antworten je Leistung“ sehen Sie genau, was Ihre Kunden bekommen – ohne dass etwas verschickt wird."],
];

export default function AnleitungPage() {
  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">So richten Sie FallFlow ein</h1>
        <div className="mt-6 rounded-2xl bg-zinc-900 p-6 text-white sm:p-8">
          <p className="text-xl font-bold">Am einfachsten: Wir machen das für Sie.</p>
          <p className="mt-2 text-zinc-300">Sie beantworten ein paar Fragen zu Ihrem Betrieb (etwa 5 Minuten) – wir richten alles ein, prüfen es persönlich und schicken Ihnen den fertigen Zugang.</p>
          <Link href="/einrichtung" className={buttonStyles({ size: "lg", className: "mt-5 bg-white text-black hover:bg-white" })}>
            Kostenlos einrichten lassen
          </Link>
        </div>
        <h2 className="mt-12 text-2xl font-bold tracking-tight">Lieber selbst? So geht’s.</h2>
        <p className="mt-2 text-muted-foreground">In etwa 10 Minuten startklar – im Video sehen Sie jeden Schritt in unter 2 Minuten.</p>
        <SetupVideoPlayer className="mt-6" />
        <ol className="mt-10 grid gap-4 sm:grid-cols-2">
          {steps.map(([title, text], i) => (
            <li key={title} className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm font-semibold text-muted-foreground">Schritt {i + 1}</p>
              <p className="mt-1 font-semibold">{title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link href="/signup" className={buttonStyles({ variant: "ghost", size: "lg", className: "border border-border bg-card" })}>
            Selbst einrichten – 7 Tage kostenlos
          </Link>
          <span className="text-sm text-muted-foreground">Fragen? support@fallflow.eu</span>
        </div>
      </main>
      <Footer />
      <MobileCta />
    </>
  );
}
