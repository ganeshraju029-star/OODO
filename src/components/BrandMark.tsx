/** The company's own mark — its uploaded logo, or a monogram from the
    Login-ID prefix when none has been set. */
export default function BrandMark({
  size = 26,
  label = "DF",
  logo,
}: {
  size?: number;
  label?: string;
  logo?: string | null;
}) {
  if (logo) {
    return (
      <img
        src={logo}
        alt=""
        width={size}
        height={size}
        style={{ borderRadius: size * 0.22, objectFit: "cover" }}
      />
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#5D3FA3" />
      <text
        x="16"
        y="21.5"
        textAnchor="middle"
        fontFamily="Source Serif 4, Georgia, serif"
        fontWeight="600"
        fontSize="14"
        fill="#fff"
      >
        {label.slice(0, 2)}
      </text>
    </svg>
  );
}
