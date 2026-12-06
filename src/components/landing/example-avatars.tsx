/**
 * Bilder für das Beispiel-Postfach auf der Startseite: ein gezeichnetes Profilbild (bewusst keine echte Person)
 * und ein selbst gestaltetes Logo der Beispiel-Dachdeckerei.
 */

/** Gezeichnetes Profilbild des Beispiel-Kunden (Mann, Mitte 40, kurze Haare, Bart). */
export function CustomerAvatar({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} role="img" aria-label="Profilbild (Illustration)">
      <defs>
        <clipPath id="ff-avatar-clip">
          <circle cx="20" cy="20" r="20" />
        </clipPath>
      </defs>
      <g clipPath="url(#ff-avatar-clip)">
        <rect width="40" height="40" fill="#DCE7F3" />
        {/* Schultern / Pullover */}
        <path d="M4 42c1-8.5 7.5-12.5 16-12.5S35 33.5 36 42z" fill="#3F5B7A" />
        <path d="M16.2 29.8 20 34l3.8-4.2" fill="none" stroke="#2F465F" strokeWidth="1.2" strokeLinecap="round" />
        {/* Hals */}
        <path d="M16.6 25h6.8v5.2c-1 .9-2.2 1.3-3.4 1.3s-2.4-.4-3.4-1.3z" fill="#E0AC88" />
        {/* Kopf */}
        <ellipse cx="20" cy="17.6" rx="7.2" ry="8.4" fill="#EDBE9A" />
        {/* Ohren */}
        <ellipse cx="12.9" cy="18.2" rx="1.3" ry="2" fill="#E0AC88" />
        <ellipse cx="27.1" cy="18.2" rx="1.3" ry="2" fill="#E0AC88" />
        {/* Haare */}
        <path d="M12.6 16.4c-.4-5.6 3-9.2 7.6-9.2 4.4 0 7.6 3.2 7.2 8.8-.9-2.3-2.6-3.6-5.2-3.9-2.2-.3-4.6.7-6.3.3-1.4-.3-2.6.9-3.3 4z" fill="#5B4636" />
        {/* Bart */}
        <path d="M13.4 19.6c.4 4.9 3 7.4 6.6 7.4s6.2-2.5 6.6-7.4c-.8 1.6-1.6 2.3-2.6 2.4-1.1-1-2.5-1.4-4-1.4s-2.9.4-4 1.4c-1-.1-1.8-.8-2.6-2.4z" fill="#6B5444" />
        {/* Augen, Brauen, Mund */}
        <circle cx="17.2" cy="17.4" r=".8" fill="#2B2B2B" />
        <circle cx="22.8" cy="17.4" r=".8" fill="#2B2B2B" />
        <path d="M15.9 15.6c.8-.5 1.8-.6 2.6-.3M21.5 15.3c.8-.3 1.8-.2 2.6.3" stroke="#5B4636" strokeWidth=".9" strokeLinecap="round" fill="none" />
        <path d="M18.4 23.2c1 .6 2.2.6 3.2 0" stroke="#8A4B3A" strokeWidth=".9" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

/** Logo der Beispiel-Dachdeckerei „Ziegler“: Dachgiebel mit Ziegelreihen auf dunkelrotem Grund. */
export function RooferLogo({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} role="img" aria-label="Logo Dachdeckerei Ziegler (Beispiel)">
      <rect width="40" height="40" rx="10" fill="#9F2D20" />
      {/* Dach */}
      <path d="M7 21.5 20 10l13 11.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      {/* Ziegelreihen */}
      <path d="M11.5 21.2 20 13.8l8.5 7.4M15.4 21.6 20 17.6l4.6 4" fill="none" stroke="#F4B9A8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* Schornstein */}
      <path d="M26.2 12.2v-2.4h2.6v4.7" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      {/* Schriftzug */}
      <text x="20" y="31.5" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="7" letterSpacing=".6" fill="#fff">
        ZIEGLER
      </text>
    </svg>
  );
}
