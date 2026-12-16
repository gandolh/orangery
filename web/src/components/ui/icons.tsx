import type { ReactNode } from "react";

function Icon({ size = 20, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="flex-none"
    >
      {children}
    </svg>
  );
}

export function AlertIcon({ size = 18 }: { size?: number }) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.8v4.9" />
      <path d="M12 16.2h.01" strokeWidth={2.6} />
    </Icon>
  );
}

export function EyeIcon() {
  return (
    <Icon>
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </Icon>
  );
}

export function EyeOffIcon() {
  return (
    <Icon>
      <path d="M4 4l16 16" />
      <path d="M9.9 5.8A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.7 3.5" />
      <path d="M6.4 7.4C3.9 9.1 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.5 0 2.9-.4 4.1-1" />
      <path d="M10 10a2.8 2.8 0 0 0 4 4" />
    </Icon>
  );
}

export function DropIcon({ size = 28 }: { size?: number }) {
  return (
    <Icon size={size}>
      <path d="M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11Z" />
      <path d="M9.2 15.2a2.9 2.9 0 0 0 2.4 2.6" />
    </Icon>
  );
}

export function PlusIcon({ size = 22 }: { size?: number }) {
  return (
    <Icon size={size}>
      <path d="M12 6v12" />
      <path d="M6 12h12" />
    </Icon>
  );
}

export function CloudOffIcon({ size = 18 }: { size?: number }) {
  return (
    <Icon size={size}>
      <path d="M4 4l16 16" />
      <path d="M8.5 8.6A5.5 5.5 0 0 0 6.6 18h9.9" />
      <path d="M11 6.6a5.5 5.5 0 0 1 6.9 4.4 3.6 3.6 0 0 1 2.6 5.3" />
    </Icon>
  );
}
