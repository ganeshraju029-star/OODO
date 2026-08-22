import { avatarGradient, initials } from "../lib/format";

const SIZES = {
  xs: { box: 22, font: 9 },
  sm: { box: 28, font: 11 },
  md: { box: 34, font: 12.5 },
  lg: { box: 44, font: 16 },
  xl: { box: 84, font: 30 },
} as const;

/**
 * No stock people. Without an uploaded photo an avatar is the person's
 * initials on a dawn-to-dusk gradient, rotated per employee ID so a room
 * full of them still reads as one family.
 */
export default function Avatar({
  name,
  seed,
  size = "md",
  photo,
  title,
}: {
  name: string;
  seed?: string;
  size?: keyof typeof SIZES;
  photo?: string | null;
  title?: string;
}) {
  const { box, font } = SIZES[size];

  if (photo) {
    return (
      <img
        className="avatar"
        src={photo}
        alt={title ?? ""}
        width={box}
        height={box}
        style={{ width: box, height: box, objectFit: "cover" }}
        title={title}
      />
    );
  }

  return (
    <span
      className="avatar"
      style={{
        width: box,
        height: box,
        fontSize: font,
        background: avatarGradient(seed ?? name),
      }}
      title={title}
      aria-hidden={title ? undefined : true}
    >
      {initials(name)}
    </span>
  );
}
