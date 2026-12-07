/**
 * Protokoll-Einträge eines Falls in Alltagssprache für den Betrieb („Zuletzt passiert“, Verlauf). Gespeichert bleibt der
 * ursprüngliche Text; übersetzt wird nur bei der Anzeige. Unbekannte Einträge bleiben, wie sie sind.
 */
const RULES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Aufmerksamkeit benötigt \((?:Frage des Kunden(?: per WhatsApp)?: )?Notfall: ([^)]*)\)/, (m) => `Notfall gemeldet: ${m[1]} – bitte sofort melden`],
  [/^Aufmerksamkeit benötigt \(Frage des Kunden(?: per WhatsApp)?: ([^)]*)\)/, (m) => `Fragt: „${m[1].replace(/[.?!]*$/, "")}?“ – wartet auf Ihre Antwort`],
  [/^Aufmerksamkeit benötigt \(Kunde wünscht persönlichen Kontakt\)/, () => "Möchte persönlich von Ihnen hören – wartet auf Ihre Antwort"],
  [/^Aufmerksamkeit benötigt \(Leistung nicht erkannt\)/, () => "Anliegen unklar – bitte selbst antworten"],
  [/^Aufmerksamkeit benötigt \(([^)]*)\)/, (m) => `${m[1]} – wartet auf Ihre Antwort`],
  [/^Kunde hat erneut geschrieben – der Fall wartet/, () => "Hat noch einmal geschrieben – wartet weiter auf Ihre Antwort"],
  [/^Anfrage per E-Mail eingegangen( \(Simulation\))?/, (m) => `Neue Anfrage per E-Mail${m[1] ? " (Test)" : ""}`],
  [/^Nachricht automatisch an Kunden gesendet/, () => "FallFlow hat geantwortet"],
  [/^Vorlage automatisch an Kunden gesendet: (.+)/, (m) => `FallFlow hat das Formular „${m[1]}“ geschickt`],
  [/^Dokument erhalten: (.+)/, (m) => `Hat ${m[1]} geschickt`],
  [/^Dokumente? angefordert: (.+)/, (m) => `FallFlow hat um ${m[1]} gebeten`],
  [/^(Erste|Zweite) Erinnerung an den Kunden gesendet/, () => "FallFlow hat an die fehlenden Angaben erinnert"],
  [/^Keine Rückmeldung des Kunden nach zwei Erinnerungen/, () => "Meldet sich nicht – auch nach zwei Erinnerungen"],
  [/^Termin vorgeschlagen, wartet auf Freigabe: (.+)/, (m) => `Terminvorschlag ${m[1]} – bitte bestätigen`],
  [/^Termin vom Team bestätigt: (.+)/, (m) => `Termin steht: ${m[1]}`],
  [/^Kunde hat nach dem Stand gefragt/, () => "Hat nach dem Stand gefragt – FallFlow hat geantwortet"],
  [/^Nachricht an den Kunden gesendet/, () => "Sie haben geantwortet"],
];

export function friendlyEvent(text: string): string {
  for (const [re, fn] of RULES) {
    const m = text.match(re);
    if (m) return fn(m);
  }
  return text;
}
