"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/states";
import { SERVICES } from "@/lib/cases/fields";
import { apiFetch, useMutation } from "@/lib/use-api";

const FOERDER_SERVICE = "Fördermittelberatung";

function FormCard({ children, onSubmit, pending, error, saved, canEdit = true }: { children: ReactNode; onSubmit: () => void; pending: boolean; error: string | null; saved: boolean; canEdit?: boolean }) {
  return (
    <Card className="p-5">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <fieldset disabled={!canEdit || pending} className="space-y-4">
          {children}
        </fieldset>
        {error && <Notice tone="error">{error}</Notice>}
        {saved && <Notice tone="success">Gespeichert.</Notice>}
        {canEdit ? <Button type="submit" loading={pending}>Speichern</Button> : <Notice>Nur Inhaber und Admins können diese Angaben ändern.</Notice>}
      </form>
    </Card>
  );
}

export function ProfileForm({ firstName, lastName, email }: { firstName: string; lastName: string; email: string }) {
  const [v, setV] = useState({ firstName, lastName });
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useMutation();
  return (
    <FormCard pending={pending} error={error} saved={saved} onSubmit={async () => setSaved(Boolean(await run(() => apiFetch("PUT", "/api/profile", v))))}>
      <Field label="Vorname">
        <Input value={v.firstName} onChange={(e) => setV({ ...v, firstName: e.target.value })} required maxLength={60} />
      </Field>
      <Field label="Nachname">
        <Input value={v.lastName} onChange={(e) => setV({ ...v, lastName: e.target.value })} required maxLength={60} />
      </Field>
      <Field label="E-Mail (zum Anmelden)" hint="Ändern? Schreiben Sie uns an support@fallflow.eu – wir stellen es für Sie um.">
        <Input value={email} disabled readOnly />
      </Field>
    </FormCard>
  );
}

/** Eigenes Passwort ändern – ohne Umweg über „Passwort vergessen“. */
export function PasswordForm() {
  const [pw, setPw] = useState({ password: "", repeat: "" });
  const [saved, setSaved] = useState(false);
  const { pending, error, setError, run } = useMutation();
  return (
    <FormCard
      pending={pending}
      error={error}
      saved={saved}
      onSubmit={async () => {
        setSaved(false);
        if (pw.password !== pw.repeat) return setError("Die beiden Passwörter stimmen nicht überein.");
        const ok = await run(() => apiFetch("PUT", "/api/profile/password", { password: pw.password }), { refresh: false });
        if (ok) {
          setSaved(true);
          setPw({ password: "", repeat: "" });
        }
      }}
    >
      <p className="font-semibold">Passwort ändern</p>
      <Field label="Neues Passwort" hint="Mindestens 8 Zeichen.">
        <Input type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} required minLength={8} maxLength={72} />
      </Field>
      <Field label="Neues Passwort wiederholen">
        <Input type="password" autoComplete="new-password" value={pw.repeat} onChange={(e) => setPw({ ...pw, repeat: e.target.value })} required minLength={8} maxLength={72} />
      </Field>
    </FormCard>
  );
}

/** Wann und an wen FallFlow dem Büro eine E-Mail schickt (vorher versteckt im KI-Assistenten). */
export function NotificationsForm({ initial, canEdit }: { initial: { notifyAttention: boolean; notifyReady: boolean; notifyEmail: string }; canEdit: boolean }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useMutation();
  const toggle = (k: "notifyAttention" | "notifyReady", label: string, hint: string) => (
    <label className="flex items-start gap-3">
      <input
        type="checkbox"
        className="mt-1 size-4 accent-[var(--accent)]"
        checked={v[k]}
        onChange={(e) => {
          setV({ ...v, [k]: e.target.checked });
          setSaved(false);
        }}
      />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
  return (
    <FormCard pending={pending} error={error} saved={saved} canEdit={canEdit} onSubmit={async () => setSaved(Boolean(await run(() => apiFetch("PUT", "/api/notifications", v), { refresh: false })))}>
      <div>
        <p className="font-semibold">Benachrichtigungen per E-Mail</p>
        <p className="mt-1 text-sm text-muted-foreground">Damit nichts liegen bleibt. Notfälle melden wir Ihnen immer – auch wenn hier alles aus ist.</p>
      </div>
      {toggle("notifyAttention", "Ihre Antwort nötig", "Ein Kunde hat eine Frage, die nur Sie beantworten können – mit seiner Nachricht in der E-Mail.")}
      {toggle("notifyReady", "Alle Angaben da", "Eine Anfrage ist komplett – mit Kontakt, Adresse, Angaben und ggf. Terminvorschlag.")}
      <Field label="An diese Adresse (optional)" hint="Leer lassen = an alle Inhaber und Admins Ihres Teams.">
        <Input
          type="email"
          value={v.notifyEmail}
          onChange={(e) => {
            setV({ ...v, notifyEmail: e.target.value });
            setSaved(false);
          }}
          placeholder="z. B. chef@ihre-firma.de"
          maxLength={200}
        />
      </Field>
    </FormCard>
  );
}

interface CompanyInitial {
  name: string;
  website: string;
  phone: string;
  address: string;
  services: string[];
  foerderEnergyCertificate: boolean;
  foerderFloorplan: boolean;
  /** Branche aus dem Betriebsprofil – gesetzt = Leistungen kommen aus dem Profil, nicht aus der Energieberatungs-Liste. */
  industry?: string;
  /** Gruß und Unterschrift unter den E-Mails an Kunden ({firma} = Firmenname). */
  signoff?: string;
}

/** So endet eine E-Mail an Kunden – wie in frameEmail (Telefonnummer darunter, falls nicht schon enthalten). */
function signoffPreview(signoff: string, name: string, phone: string): string {
  const base = (signoff.trim() || "Viele Grüße\n{firma}").split("{firma}").join(name || "Ihr Betrieb");
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 6 && !base.replace(/\D/g, "").includes(digits) ? `${base}\nTel. ${phone}` : base;
}

export function CompanyForm({ initial, canEdit }: { initial: CompanyInitial; canEdit: boolean }) {
  const [v, setV] = useState(initial);
  const profiled = Boolean(initial.industry);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useMutation();
  const set = (k: "name" | "website" | "phone" | "address" | "signoff") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setV({ ...v, [k]: e.target.value });
    setSaved(false);
  };
  const toggleService = (service: string, on: boolean) => {
    setV({ ...v, services: on ? [...v.services, service] : v.services.filter((s) => s !== service) });
    setSaved(false);
  };
  const offersFoerderung = v.services.includes(FOERDER_SERVICE);

  return (
    <FormCard pending={pending} error={error} saved={saved} canEdit={canEdit} onSubmit={async () => setSaved(Boolean(await run(() => apiFetch("PUT", "/api/company", { name: v.name, website: v.website, phone: v.phone, address: v.address, signoff: v.signoff ?? "", ...(profiled ? {} : { services: v.services, foerderEnergyCertificate: v.foerderEnergyCertificate, foerderFloorplan: v.foerderFloorplan }) }))))}>
      <Field label="Firmenname">
        <Input value={v.name} onChange={set("name")} required maxLength={120} />
      </Field>
      <Field label="Website">
        <Input type="url" value={v.website} onChange={set("website")} placeholder="https://" maxLength={200} />
      </Field>
      <Field label="Telefon" hint="Steht unter Ihren E-Mails an Kunden und im Hinweis bei Notfällen – bitte die Nummer, unter der Sie erreichbar sind.">
        <Input type="tel" value={v.phone} onChange={set("phone")} maxLength={40} />
      </Field>
      <Field label="Adresse">
        <Input value={v.address} onChange={set("address")} maxLength={300} />
      </Field>
      <Field label="Gruß und Unterschrift unter Ihren E-Mails" hint="{firma} wird durch Ihren Firmennamen ersetzt. Z. B. „Viele Grüße“, darunter Ihr Name und {firma}.">
        <Textarea value={v.signoff ?? ""} onChange={set("signoff")} rows={3} maxLength={300} placeholder={"Viele Grüße\n{firma}"} />
      </Field>
      <div className="rounded-xl bg-muted/50 p-3 text-sm">
        <p className="mb-1 text-xs font-medium text-muted-foreground">So endet jede E-Mail an Ihre Kunden:</p>
        <p className="whitespace-pre-line">{signoffPreview(v.signoff ?? "", v.name, v.phone)}</p>
      </div>
      {profiled ? (
        <Field label="Leistungen">
          <p className="text-sm">
            {v.services.filter((s) => s !== "Sonstiges").join(", ")}{" "}
            <Link href="/dashboard/assistant/profile" className="whitespace-nowrap font-medium text-accent hover:underline">
              Leistungen ändern →
            </Link>
          </p>
        </Field>
      ) : (
        <Field label="Leistungen" hint="Nur ausgewählte Leistungen kann der Assistent Kunden anbieten.">
          <div className="grid gap-2 sm:grid-cols-2">
            {SERVICES.map((s) => (
              <Checkbox key={s} label={s} checked={v.services.includes(s)} onChange={(on) => toggleService(s, on)} />
            ))}
          </div>
        </Field>
      )}
      {offersFoerderung && !profiled && (
        <Field label="Bei Fördermittelberatung zusätzlich verlangen" hint="Standardmäßig verlangt der Assistent bei reiner Fördermittelberatung weder Energieausweis noch Grundriss.">
          <div className="grid gap-2 sm:grid-cols-2">
            <Checkbox
              label="Energieausweis"
              checked={v.foerderEnergyCertificate}
              onChange={(on) => {
                setV({ ...v, foerderEnergyCertificate: on });
                setSaved(false);
              }}
            />
            <Checkbox
              label="Grundriss"
              checked={v.foerderFloorplan}
              onChange={(on) => {
                setV({ ...v, foerderFloorplan: on });
                setSaved(false);
              }}
            />
          </div>
        </Field>
      )}
    </FormCard>
  );
}
