"use client";

import { ArrowLeft, ArrowRight, Check, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Chips, cityOf, CUSTOMERS, GREETINGS, STRENGTHS, TONES, type Greeting } from "@/components/onboarding/interview";
import { Button, buttonStyles } from "@/components/ui/button";
import { siteConfig } from "@/lib/config/site";
import { Input, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/states";
import { INDUSTRY_PRESETS } from "@/lib/config/industry-presets";
import type { Tone } from "@/lib/data/types";
import { apiFetch } from "@/lib/use-api";
import { cn } from "@/lib/utils";

/**
 * Fragebogen „Wir richten alles für Sie ein“ (/einrichtung): eine Frage pro Bildschirm, ohne Anmeldung. Am Ende legt FallFlow
 * das Konto an und richtet es ein; wir prüfen es und schicken dann den Zugang (siehe lib/setup/managed.ts).
 */
const TOTAL = 7;
/** Handwerke stehen oben; die übrigen Branchen erst nach „Andere Branche …“. */
const HANDWERK = ["dachdecker", "elektriker", "maler", "shk", "tischler", "fliesen", "garten", "photovoltaik"];
/** Entwurf im Browser, damit bei einem Anruf, Neuladen oder „Zurück“ nichts verloren geht (wird nach dem Absenden gelöscht). */
const DRAFT_KEY = "ff-einrichtung-entwurf";

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function ManagedSetupForm({ pilot = false, referral = "" }: { pilot?: boolean; referral?: string } = {}) {
  const top = useRef<HTMLDivElement>(null);
  // Auf dem Handy steht der Fragebogen unter dem Einleitungstext: nach jedem Schritt zum Fragebogen scrollen, nicht zum Seitenanfang.
  const toTop = () => top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const [company, setCompany] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [industry, setIndustry] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [services, setServices] = useState<string[]>([]);
  const [customers, setCustomers] = useState<string[]>([]);
  const [area, setArea] = useState("");
  const [strengths, setStrengths] = useState<string[]>([]);
  const [prices, setPrices] = useState<{ item: string; price: string; note: string }[]>([]);
  const [newPrice, setNewPrice] = useState("");
  const [tone, setTone] = useState<Tone>("friendly");
  const [greeting, setGreeting] = useState<Greeting>("guten-tag");
  const [signature, setSignature] = useState("");
  const [note, setNote] = useState("");
  const [terms, setTerms] = useState(false);
  const [hp, setHp] = useState("");
  const [otherIndustries, setOtherIndustries] = useState(false);
  const [noteOpen, setNoteOpen] = useState<number[]>([]);
  const [restored, setRestored] = useState(false);

  // Entwurf laden (einmal nach dem ersten Anzeigen) …
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        /* eslint-disable react-hooks/set-state-in-effect -- einmaliges Wiederherstellen eines gespeicherten Entwurfs */
        setCompany(d.company ?? "");
        setFirstName(d.firstName ?? "");
        setLastName(d.lastName ?? "");
        setEmail(d.email ?? "");
        setPhone(d.phone ?? "");
        setIndustry(d.industry ?? "");
        setDescription(d.description ?? "");
        setAddress(d.address ?? "");
        setWebsite(d.website ?? "");
        setServices(Array.isArray(d.services) ? d.services : []);
        setCustomers(Array.isArray(d.customers) ? d.customers : []);
        setArea(d.area ?? "");
        setStrengths(Array.isArray(d.strengths) ? d.strengths : []);
        setPrices(Array.isArray(d.prices) ? d.prices : []);
        if (d.tone) setTone(d.tone);
        if (d.greeting) setGreeting(d.greeting);
        setSignature(d.signature ?? "");
        setNote(d.note ?? "");
        if (typeof d.index === "number" && d.index >= 0 && d.index < TOTAL) setIndex(d.index);
        if (d.industry && !HANDWERK.includes(d.industry)) setOtherIndustries(true);
      }
    } catch {
      // Kein Speicher verfügbar (z. B. privates Fenster) – dann eben ohne Entwurf.
    }
    setRestored(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // … und bei jeder Änderung speichern.
  useEffect(() => {
    if (!restored || done) return;
    try {
      window.localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ index, company, firstName, lastName, email, phone, industry, description, address, website, services, customers, area, strengths, prices, tone, greeting, signature, note }),
      );
    } catch {
      // ignorieren
    }
  }, [restored, done, index, company, firstName, lastName, email, phone, industry, description, address, website, services, customers, area, strengths, prices, tone, greeting, signature, note]);

  const preset = INDUSTRY_PRESETS.find((p) => p.id === industry);
  const serviceOptions = [...new Set([...(preset?.services ?? []), ...services])];
  const city = cityOf(address);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const canNext =
    index === 0
      ? company.trim().length >= 2 && firstName.trim() && lastName.trim() && validEmail && phone.trim().length >= 5
      : index === 1
        ? Boolean(industry || description.trim().length >= 10 || website.trim())
        : index === 2
          ? services.length > 0
          : index === 6
            ? terms
            : true;
  const optional = [3, 4].includes(index);
  const empty = (index === 3 && !customers.length && !area.trim() && !strengths.length) || (index === 4 && prices.every((p) => !p.price.trim()));

  function goNext() {
    setError(null);
    // Beim ersten Mal die Leistungen der gewählten Branche vorschlagen bzw. je Leistung eine Preiszeile anbieten.
    if (index === 1 && !services.length && preset) setServices([...preset.services]);
    if (index === 3 && !prices.length) setPrices(services.slice(0, 10).map((item) => ({ item, price: "", note: "" })));
    setIndex(index + 1);
    toTop();
  }

  async function submit() {
    setPending(true);
    setError(null);
    try {
      await apiFetch("POST", "/api/managed-setup", {
        company,
        firstName,
        lastName,
        email,
        phone,
        address,
        website,
        industry,
        description,
        services,
        customers,
        area,
        strengths,
        prices: prices.filter((p) => p.item.trim() && p.price.trim()),
        tone,
        greeting,
        signature,
        note,
        terms,
        pilot,
        ref: referral,
        hp,
      });
      setDone(true);
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignorieren
      }
      toTop();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Das hat gerade nicht geklappt. Bitte versuchen Sie es noch einmal.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div ref={top} className="scroll-mt-24 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-accent text-white">
          <Check className="size-6" />
        </div>
        <h2 className="mt-4 text-2xl font-semibold tracking-tight">Vielen Dank, {firstName}!</h2>
        <p className="mt-3 text-muted-foreground">
          Wir richten FallFlow jetzt für {company} ein und prüfen alles persönlich. Sie bekommen innerhalb eines Werktags eine E-Mail an <strong className="break-all text-foreground">{email}</strong> mit Ihrem Zugang.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">Eine Bestätigung ist schon unterwegs. Falls Sie nichts finden: bitte auch im Spam-Ordner nachsehen.</p>
        <p className="mt-3 text-sm text-muted-foreground">Danach legen Sie nur noch ein Passwort fest und verbinden Ihr E-Mail-Postfach – am einfachsten gemeinsam mit uns am Telefon.</p>
        <a href={`tel:${siteConfig.phone.replace(/ /g, "")}`} className={buttonStyles({ variant: "ghost", className: "mt-5 border border-border bg-card" })}>
          Fragen? {siteConfig.phone}
        </a>
      </div>
    );
  }

  let title = "";
  let hint = "";
  let body: ReactNode = null;
  switch (index) {
    case 0:
      title = "Wie heißt Ihr Betrieb – und wie erreichen wir Sie?";
      hint = "An diese E-Mail-Adresse schicken wir Ihren Zugang, sobald alles eingerichtet ist.";
      body = (
        <div className="space-y-4">
          <Field label="Name Ihres Betriebs">
            <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="z. B. Dachdeckerei Müller" maxLength={120} autoComplete="organization" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vorname">
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={60} autoComplete="given-name" />
            </Field>
            <Field label="Nachname">
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={60} autoComplete="family-name" />
            </Field>
          </div>
          <Field label="E-Mail-Adresse">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} autoComplete="email" />
          </Field>
          <Field label="Telefon" hint="Nur für Rückfragen zur Einrichtung – keine Werbeanrufe.">
            <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} autoComplete="tel" />
          </Field>
          {/* Unsichtbar – nur Spam-Bots füllen dieses Feld aus. */}
          <input type="text" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} className="hidden" aria-hidden="true" />
        </div>
      );
      break;
    case 1:
      title = "Was macht Ihr Betrieb?";
      hint = "Tippen Sie Ihre Branche an. Eine kurze Beschreibung ist freiwillig.";
      body = (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {INDUSTRY_PRESETS.filter((p) => otherIndustries || HANDWERK.includes(p.id)).map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={industry === p.id}
                onClick={() => setIndustry(industry === p.id ? "" : p.id)}
                className={cn("rounded-full border px-4 py-2 text-sm font-medium transition-colors", industry === p.id ? "border-accent bg-accent text-white" : "border-border bg-card hover:border-accent/50")}
              >
                {p.title}
              </button>
            ))}
            {!otherIndustries && (
              <button type="button" onClick={() => setOtherIndustries(true)} className="rounded-full border border-dashed border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:border-accent/50">
                Andere Branche …
              </button>
            )}
          </div>
          <Field label="Kurz beschreiben, was Sie machen (freiwillig)">
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="z. B. Wir sind ein Malerbetrieb aus Gräfelfing und streichen Wohnungen, Treppenhäuser und Fassaden." maxLength={1500} />
          </Field>
          <Field label="Adresse Ihres Betriebs (optional)">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Straße Nr., PLZ Ort" maxLength={200} autoComplete="street-address" />
          </Field>
          <Field label="Website (optional)" hint="Wenn vorhanden, lesen wir sie für die Einrichtung mit.">
            <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="www.ihr-betrieb.de" maxLength={200} />
          </Field>
        </div>
      );
      break;
    case 2:
      title = "Welche Leistungen bieten Sie an?";
      hint = "Antippen zum An- oder Abwählen, fehlende einfach ergänzen. Danach erkennt FallFlow, was der Kunde möchte.";
      body = <Chips options={serviceOptions} selected={services} onChange={setServices} addPlaceholder="Leistung ergänzen, z. B. Fassadenanstrich" />;
      break;
    case 3:
      title = "Für wen und wo arbeiten Sie?";
      hint = "Freiwillig – hilft FallFlow, Fragen zum Einsatzgebiet zu beantworten und Ihre Stärken passend zu erwähnen.";
      body = (
        <div className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-medium">Wer sind Ihre Kunden?</p>
            <Chips options={CUSTOMERS} selected={customers} onChange={setCustomers} addPlaceholder="Andere Kunden, z. B. Gastronomie" />
          </div>
          <div className="space-y-3">
            <p className="text-sm font-medium">Wo sind Sie unterwegs?</p>
            {city && (
              <div className="flex flex-wrap gap-2">
                {[city, `${city} und 20 km Umkreis`, `${city} und 50 km Umkreis`].map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={area === o}
                    onClick={() => setArea(o)}
                    className={cn("rounded-full border px-4 py-2 text-sm font-medium transition-colors", area === o ? "border-accent bg-accent text-white" : "border-border bg-card hover:border-accent/50")}
                  >
                    {o}
                  </button>
                ))}
              </div>
            )}
            <Input value={area} onChange={(e) => setArea(e.target.value)} placeholder="z. B. München und Landkreis" maxLength={200} />
          </div>
          <div className="space-y-3">
            <p className="text-sm font-medium">Was macht Ihren Betrieb besonders?</p>
            <Chips options={STRENGTHS} selected={strengths} onChange={setStrengths} addPlaceholder="z. B. Seit 1998 in Gräfelfing" />
          </div>
        </div>
      );
      break;
    case 4:
      title = "Gibt es Preise, die FallFlow Kunden nennen darf?";
      hint = "Nur feste Preise, die Sie so auch am Telefon sagen würden (z. B. „ab 120 €“). FallFlow nennt sie wörtlich. Leer lassen = Preisfragen beantworten Sie selbst.";
      body = (
        <div className="space-y-3">
          {prices.map((x, i) => (
            <div key={i} className="space-y-1.5">
              <div className="grid grid-cols-[1fr_8.5rem] items-center gap-2">
                <span className="truncate text-sm font-medium" title={x.item}>
                  {x.item}
                </span>
                <Input value={x.price} onChange={(e) => setPrices(prices.map((y, k) => (k === i ? { ...y, price: e.target.value } : y)))} placeholder="z. B. ab 120 €" maxLength={40} aria-label={`Preis für ${x.item || "Leistung"}`} />
              </div>
              {noteOpen.includes(i) || x.note ? (
                <Input value={x.note} onChange={(e) => setPrices(prices.map((y, k) => (k === i ? { ...y, note: e.target.value } : y)))} placeholder="Hinweis, z. B. pro m², zzgl. Material" maxLength={160} aria-label={`Hinweis zu ${x.item}`} />
              ) : (
                x.price.trim() && (
                  <button type="button" onClick={() => setNoteOpen([...noteOpen, i])} className="text-xs font-medium text-muted-foreground underline underline-offset-2">
                    + Hinweis
                  </button>
                )
              )}
            </div>
          ))}
          <div className="flex gap-2">
            <Input value={newPrice} onChange={(e) => setNewPrice(e.target.value)} placeholder="Weitere Position, z. B. Anfahrt" maxLength={80} />
            <Button
              type="button"
              variant="secondary"
              disabled={!newPrice.trim()}
              onClick={() => {
                setPrices([...prices, { item: newPrice.trim(), price: "", note: "" }]);
                setNewPrice("");
              }}
              aria-label="Hinzufügen"
            >
              <Plus className="size-4" />
            </Button>
          </div>
        </div>
      );
      break;
    case 5:
      title = "Wie sprechen Sie mit Ihren Kunden?";
      hint = "So klingen Ihre automatischen Antworten.";
      body = (
        <div className="space-y-6">
          <div className="grid gap-2 sm:grid-cols-3">
            {TONES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={tone === t.id}
                onClick={() => setTone(t.id)}
                className={cn("rounded-xl border p-4 text-left transition-colors", tone === t.id ? "border-accent bg-accent-soft ring-1 ring-accent" : "border-border bg-card hover:border-accent/50")}
              >
                <span className="block font-semibold">{t.title}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{t.example}</span>
              </button>
            ))}
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Anrede</p>
            <div className="flex flex-wrap gap-2">
              {GREETINGS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={greeting === g.id}
                  onClick={() => setGreeting(g.id)}
                  className={cn("rounded-full border px-4 py-2 text-sm font-medium transition-colors", greeting === g.id ? "border-accent bg-accent text-white" : "border-border bg-card hover:border-accent/50")}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
          <Field label="Mit welchem Namen unterschreiben Sie?" hint={`Leer lassen = Ihr Firmenname${company ? ` „${company}“` : ""}.`}>
            <Input value={signature} onChange={(e) => setSignature(e.target.value)} placeholder={firstName && lastName ? `z. B. ${firstName} ${lastName}` : "z. B. Max Müller"} maxLength={120} />
          </Field>
        </div>
      );
      break;
    case 6:
      title = "Fast geschafft";
      hint = "So geht es weiter:";
      body = (
        <div className="space-y-5">
          <ol className="space-y-2 text-sm">
            {[
              "FallFlow richtet Ihr Konto mit Ihren Angaben ein – Leistungen, Rückfragen an Kunden, Texte für jede Leistung.",
              "Wir prüfen alles persönlich und melden uns bei Rückfragen.",
              "Sie bekommen innerhalb eines Werktags Ihren Zugang per E-Mail, legen ein Passwort fest und verbinden Ihr Postfach – gern gemeinsam am Telefon.",
              `Danach testen Sie FallFlow ${referral ? 14 : 7} Tage kostenlos. Ohne Zahlungsdaten, endet automatisch.`,
            ].map((t, i) => (
              <li key={t} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold">{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
          <div className="rounded-xl border border-border bg-muted/50 p-4 text-sm">
            <p className="font-semibold">Ihre Angaben</p>
            <dl className="mt-2 space-y-1 text-muted-foreground">
              <div>
                <dt className="inline font-medium text-foreground">Betrieb: </dt>
                <dd className="inline">
                  {company}
                  {preset ? ` (${preset.title})` : ""}
                </dd>
              </div>
              <div>
                <dt className="inline font-medium text-foreground">Kontakt: </dt>
                <dd className="inline">
                  {firstName} {lastName} · {email} · {phone}
                </dd>
              </div>
              <div>
                <dt className="inline font-medium text-foreground">Leistungen: </dt>
                <dd className="inline">{services.join(", ") || "–"}</dd>
              </div>
              {prices.some((p) => p.price.trim()) && (
                <div>
                  <dt className="inline font-medium text-foreground">Preise: </dt>
                  <dd className="inline">{prices.filter((p) => p.price.trim()).length} eingetragen</dd>
                </div>
              )}
              <div>
                <dt className="inline font-medium text-foreground">Ton: </dt>
                <dd className="inline">{TONES.find((t) => t.id === tone)?.title}</dd>
              </div>
            </dl>
            <button type="button" onClick={() => (setIndex(0), toTop())} className="mt-2 text-xs font-medium text-foreground underline underline-offset-2">
              Angaben ändern
            </button>
          </div>
          <Field label="Noch etwas, das wir wissen sollten? (optional)">
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="z. B. Bitte rufen Sie mich nachmittags an." maxLength={1000} />
          </Field>
          <p className="text-sm text-muted-foreground">Zum Schluss das Übliche: Damit wir Ihre Kunden-E-Mails für Sie bearbeiten dürfen, brauchen wir Ihr Einverständnis.</p>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]" />
            <span>
              Ich akzeptiere die{" "}
              <Link href="/agb" target="_blank" className="font-medium underline">
                AGB
              </Link>{" "}
              und den{" "}
              <Link href="/avv" target="_blank" className="font-medium underline">
                Auftragsverarbeitungsvertrag (AVV)
              </Link>{" "}
              und habe die{" "}
              <Link href="/datenschutz" target="_blank" className="font-medium underline">
                Datenschutzerklärung
              </Link>{" "}
              gelesen.
            </span>
          </label>
        </div>
      );
      break;
  }

  return (
    <div ref={top} className="scroll-mt-24">
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>
            Schritt {index + 1} von {TOTAL}
          </span>
          {optional && <span>optional</span>}
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-border">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((index + 1) / TOTAL) * 100}%` }} />
        </div>
      </div>
      <h2 className="text-2xl font-semibold tracking-tight text-balance">{title}</h2>
      <p className="mt-2 mb-6 text-sm text-muted-foreground">{hint}</p>
      {body}
      {error && (
        <Notice tone="error" className="mt-4">
          {error}
        </Notice>
      )}
      <div className="mt-8 flex items-center justify-between">
        {index > 0 ? (
          <Button variant="ghost" onClick={() => (setIndex(index - 1), toTop())} disabled={pending}>
            <ArrowLeft className="size-4" /> Zurück
          </Button>
        ) : (
          <span />
        )}
        {index < TOTAL - 1 ? (
          <Button onClick={goNext} disabled={!canNext}>
            {optional && empty ? "Überspringen" : "Weiter"} <ArrowRight className="size-4" />
          </Button>
        ) : (
          <Button onClick={submit} loading={pending} disabled={!canNext}>
            Einrichten lassen <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
