/**
 * Automatisch erzeugte Testkonten (claude-…, ff…/fd… + Zeitstempel, ff-support-test-…, dachtest… @mailinator.com / @maildrop.cc
 * sowie die erfundenen Kauftest-Adressen claude(.)trial<Zeitstempel>@gmail.com) – echte Kundenkonten fasst das nie an.
 * Das Konto für die Demo-Videos (ffvideo…) bleibt bestehen.
 */
export const isTestAccount = (email: string) =>
  /^(claude-[^@]+|f[fd](?!video)[a-z0-9]*\d{10,}|fdvideo\d{10,}|ff-support-test-\d{6,}|dachtest\d{4,}|ffqa\d{4,})@(mailinator\.com|maildrop\.cc)$/i.test(email) ||
  /^claude\.?trial\d{10,}(\+[a-z0-9]+)?@gmail\.com$/i.test(email);
