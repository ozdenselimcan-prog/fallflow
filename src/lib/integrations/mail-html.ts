/**
 * Schlichte, gestaltete HTML-Mail für Mails, die FallFlow selbst verschickt (Bestätigung, Zugang). Die Text-Fassung wird
 * immer mitgeschickt; das HTML ist nur die schönere Darstellung mit einem klickbaren Knopf statt eines langen Links.
 */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function simpleMailHtml(input: { greeting: string; paragraphs: string[]; steps?: string[]; button?: { label: string; url: string }; afterButton?: string[]; signature: string[]; quote?: { title: string; text: string } }): string {
  const p = (t: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#27272a">${esc(t)}</p>`;
  const steps = input.steps?.length
    ? `<ol style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.55;color:#27272a">${input.steps.map((s) => `<li style="margin-bottom:6px">${esc(s)}</li>`).join("")}</ol>`
    : "";
  const button = input.button
    ? `<p style="margin:22px 0"><a href="${esc(input.button.url)}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">${esc(input.button.label)}</a></p>`
    : "";
  // Zitierte Beispiel-Mail (z. B. „So antwortet FallFlow Ihren Kunden“) – grau abgesetzt, Zeilenumbrüche bleiben.
  const quote = input.quote
    ? `<p style="margin:8px 0 6px;font-size:13px;font-weight:600;color:#71717a">${esc(input.quote.title)}</p><div style="margin:0 0 16px;padding:14px 16px;border-left:3px solid #d4d4d8;background:#fafafa;border-radius:8px;font-size:14px;line-height:1.55;color:#3f3f46;white-space:pre-line">${esc(input.quote.text)}</div>`
    : "";
  return `<!doctype html><html lang="de"><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:14px;padding:28px">
<tr><td>
<p style="margin:0 0 20px;font-size:18px;font-weight:800;color:#18181b">FallFlow</p>
${p(input.greeting)}
${input.paragraphs.map(p).join("")}
${steps}
${button}
${(input.afterButton ?? []).map(p).join("")}
${quote}
<p style="margin:18px 0 0;font-size:15px;line-height:1.55;color:#27272a">${input.signature.map(esc).join("<br>")}</p>
</td></tr></table>
</td></tr></table>
</body></html>`;
}
