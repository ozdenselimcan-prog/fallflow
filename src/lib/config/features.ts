/**
 * Kanäle, die FallFlow anbietet. Seit Dezember 2026 konzentriert sich FallFlow auf E-Mail: WhatsApp und der
 * Website-Chat sind ausgeblendet (Einrichtung, Dashboard, Einstellungen). Der Code dafür bleibt erhalten –
 * auf `true` setzen, um einen Kanal wieder anzubieten.
 */
export const FEATURES = {
  whatsapp: false,
  websiteChat: false,
} as const;
