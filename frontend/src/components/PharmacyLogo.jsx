/** Croix verte minimaliste (charte pharmacie) */
export default function PharmacyLogo({ size = 40 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden
      className="pharmacy-logo"
    >
      <circle cx="24" cy="24" r="22" fill="var(--color-primary)" />
      <rect x="21" y="12" width="6" height="24" rx="1" fill="#fff" />
      <rect x="12" y="21" width="24" height="6" rx="1" fill="#fff" />
    </svg>
  );
}
