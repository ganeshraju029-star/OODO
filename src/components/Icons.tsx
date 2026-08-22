import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 18, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconDashboard = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 13a8 8 0 0 1 16 0" />
    <path d="M12 13l4-3.5" />
    <path d="M4 17h16" />
  </Icon>
);

export const IconUser = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="8" r="3.4" />
    <path d="M5 19a7 7 0 0 1 14 0" />
  </Icon>
);

export const IconClock = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.2" />
    <path d="M12 7.4V12l3 1.8" />
  </Icon>
);

export const IconCalendar = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.6" y="5" width="16.8" height="15" rx="2" />
    <path d="M3.6 9.6h16.8M8 3.4v3.2M16 3.4v3.2" />
  </Icon>
);

export const IconWallet = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.8 8.2A2.2 2.2 0 0 1 6 6h11.2A2.8 2.8 0 0 1 20 8.8v7.4a2.8 2.8 0 0 1-2.8 2.8H6a2.2 2.2 0 0 1-2.2-2.2z" />
    <path d="M3.8 10.4h5.4a2 2 0 0 1 0 4H3.8" />
  </Icon>
);

export const IconReport = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14 3.5H7.2A1.7 1.7 0 0 0 5.5 5.2v13.6a1.7 1.7 0 0 0 1.7 1.7h9.6a1.7 1.7 0 0 0 1.7-1.7V8z" />
    <path d="M14 3.5V8h4.5M9 13h6M9 16.4h4" />
  </Icon>
);

export const IconUsers = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="9.4" cy="8.4" r="3.1" />
    <path d="M3.6 19a5.8 5.8 0 0 1 11.6 0" />
    <path d="M16 5.6a3.1 3.1 0 0 1 0 5.8M17.4 14.2A5.8 5.8 0 0 1 20.4 19" />
  </Icon>
);

export const IconBell = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.4 10.4a5.6 5.6 0 0 1 11.2 0c0 4.2 1.4 5.6 1.4 5.6H5s1.4-1.4 1.4-5.6Z" />
    <path d="M10.2 19a2 2 0 0 0 3.6 0" />
  </Icon>
);

export const IconSearch = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="10.8" cy="10.8" r="6.2" />
    <path d="m15.4 15.4 4 4" />
  </Icon>
);

export const IconChevronDown = (p: IconProps) => (
  <Icon {...p}>
    <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
  </Icon>
);

export const IconChevronLeft = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14.5 6.5 9 12l5.5 5.5" />
  </Icon>
);

export const IconChevronRight = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9.5 6.5 15 12l-5.5 5.5" />
  </Icon>
);

export const IconCheck = (p: IconProps) => (
  <Icon {...p}>
    <path d="m5.5 12.5 4 4 9-9" />
  </Icon>
);

export const IconX = (p: IconProps) => (
  <Icon {...p}>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
  </Icon>
);

export const IconLogout = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14.5 5.5H18a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-3.5" />
    <path d="M10 8.5 13.5 12 10 15.5M13.5 12h-9" />
  </Icon>
);

export const IconSort = (p: IconProps) => (
  <Icon {...p} strokeWidth={1.8}>
    <path d="M8.5 9.5 11 6.8l2.5 2.7M8.5 14.5l2.5 2.7 2.5-2.7" />
  </Icon>
);

export const IconArrowUp = (p: IconProps) => (
  <Icon {...p} strokeWidth={1.9}>
    <path d="m7.5 12 4.5-4.8 4.5 4.8" />
  </Icon>
);

export const IconArrowDown = (p: IconProps) => (
  <Icon {...p} strokeWidth={1.9}>
    <path d="m7.5 12 4.5 4.8 4.5-4.8" />
  </Icon>
);

export const IconPlus = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 5.5v13M5.5 12h13" />
  </Icon>
);

export const IconDownload = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 4.5v10M8.2 11l3.8 3.8L15.8 11" />
    <path d="M4.8 17.5v1.2a1.8 1.8 0 0 0 1.8 1.8h10.8a1.8 1.8 0 0 0 1.8-1.8v-1.2" />
  </Icon>
);

export const IconAlert = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 4.8 3.6 19.2h16.8z" />
    <path d="M12 10v4M12 16.6v.1" />
  </Icon>
);

export const IconInfo = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.2" />
    <path d="M12 11v5.2M12 8.2v.1" />
  </Icon>
);

export const IconLock = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5.4" y="10.4" width="13.2" height="9.2" rx="1.8" />
    <path d="M8.6 10.4V8a3.4 3.4 0 0 1 6.8 0v2.4" />
  </Icon>
);

export const IconPencil = (p: IconProps) => (
  <Icon {...p}>
    <path d="M16.2 4.6a1.9 1.9 0 0 1 2.7 2.7L8.6 17.6l-3.6.9.9-3.6z" />
  </Icon>
);

export const IconArrowRight = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.8 12h14.4M14 6.8 19.2 12 14 17.2" />
  </Icon>
);

export const IconSunrise = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 18.5h16M7.5 14.5a4.5 4.5 0 0 1 9 0" />
    <path d="M12 4.2v3M5.6 7.2l1.6 1.6M18.4 7.2l-1.6 1.6" />
  </Icon>
);

export const IconSunset = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 18.5h16M7.5 14.5a4.5 4.5 0 0 1 9 0" />
    <path d="M12 8.4v-3M9 5.6l3 3 3-3" />
  </Icon>
);

export const IconSidebar = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.6" y="5" width="16.8" height="14" rx="2" />
    <path d="M9.6 5v14" />
  </Icon>
);

export const IconDoc = (p: IconProps) => (
  <Icon {...p}>
    <path d="M13.6 3.6H7.4A1.8 1.8 0 0 0 5.6 5.4v13.2a1.8 1.8 0 0 0 1.8 1.8h9.2a1.8 1.8 0 0 0 1.8-1.8V8.2z" />
    <path d="M13.6 3.6v4.6h4.8" />
  </Icon>
);

export const IconFilter = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.6 6.2h14.8L13.8 13v5l-3.6 1.8V13z" />
  </Icon>
);

export const IconRefresh = (p: IconProps) => (
  <Icon {...p}>
    <path d="M19 12a7 7 0 1 1-2.1-5" />
    <path d="M19.4 4.6v4h-4" />
  </Icon>
);

export const IconMail = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.4" y="5.6" width="17.2" height="12.8" rx="2" />
    <path d="m3.8 7.4 8.2 5.6 8.2-5.6" />
  </Icon>
);

export const IconPlane = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12.8 3.6c.7 0 1.2.6 1.2 1.3v5l5.4 3.4v1.8l-5.4-1.7v3.7l1.8 1.4v1.4l-3-1-3 1v-1.4l1.8-1.4v-3.7L6.2 15V13.2l5.4-3.4v-5c0-.7.5-1.3 1.2-1.3Z" />
  </Icon>
);

export const IconUpload = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 15.5V5.5M8.2 9l3.8-3.8L15.8 9" />
    <path d="M4.8 15.5v2.2a1.8 1.8 0 0 0 1.8 1.8h10.8a1.8 1.8 0 0 0 1.8-1.8v-2.2" />
  </Icon>
);

export const IconBuilding = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="3.6" width="10.5" height="16.8" rx="1.2" />
    <path d="M15.5 9.6h3v10.8h-6.5M8 7.2h1.2M11.3 7.2h1.2M8 10.6h1.2M11.3 10.6h1.2M8 14h1.2M11.3 14h1.2" />
  </Icon>
);

export const IconKey = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="8" cy="15.5" r="3.4" />
    <path d="m10.3 13.2 7.4-7.4M15.4 7.7l2 2M17.7 5.4l2 2" />
  </Icon>
);

export const IconPaperclip = (p: IconProps) => (
  <Icon {...p}>
    <path d="M17.4 10.2 10 17.6a3 3 0 0 1-4.2-4.2l7.7-7.7a2 2 0 0 1 2.8 2.8L9 15.8a1 1 0 0 1-1.4-1.4l6.4-6.4" />
  </Icon>
);

export const IconGrid = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.8" y="3.8" width="6.8" height="6.8" rx="1.2" />
    <rect x="13.4" y="3.8" width="6.8" height="6.8" rx="1.2" />
    <rect x="3.8" y="13.4" width="6.8" height="6.8" rx="1.2" />
    <rect x="13.4" y="13.4" width="6.8" height="6.8" rx="1.2" />
  </Icon>
);

export const IconList = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11" />
    <path d="M4.5 6.5h.1M4.5 12h.1M4.5 17.5h.1" strokeWidth={2.4} />
  </Icon>
);

export const IconSettings = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="2.8" />
    <path d="M12 4.6v2M12 17.4v2M19.4 12h-2M6.6 12h-2M17.2 6.8l-1.4 1.4M8.2 15.8l-1.4 1.4M17.2 17.2l-1.4-1.4M8.2 8.2 6.8 6.8" />
  </Icon>
);
