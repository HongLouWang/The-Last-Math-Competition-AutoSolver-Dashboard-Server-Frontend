import { useId } from "react";

export interface BrandLogoProps {
  className?: string;
  title?: string;
}

const SIGMA_PATH_D =
  "M106.00 114.00 A10.00 10.00 0 0 1 116.00 104.00 L386.00 104.00 A10.00 10.00 0 0 1 396.00 114.00 " +
  "L396.00 148.00 A10.00 10.00 0 0 1 386.00 158.00 L203.24 158.00 A4.00 4.00 0 0 0 200.33 164.74 " +
  "L280.86 250.52 A8.00 8.00 0 0 1 280.86 261.48 L200.33 347.26 A4.00 4.00 0 0 0 203.24 354.00 " +
  "L386.00 354.00 A10.00 10.00 0 0 1 396.00 364.00 L396.00 398.00 A10.00 10.00 0 0 1 386.00 408.00 " +
  "L116.00 408.00 A10.00 10.00 0 0 1 106.00 398.00 L106.00 362.42 A6.00 6.00 0 0 1 107.68 358.26 " +
  "L202.67 259.47 A5.00 5.00 0 0 0 202.67 252.53 L107.68 153.74 A6.00 6.00 0 0 1 106.00 149.58 Z";

/**
 * Official TLMC AutoSolver brand emblem: geometric Sigma deduction spine (Sky Cyan)
 * converging onto a verified Q.E.D. Halmos stone (Emerald) on a dark carbon tile.
 */
export function BrandLogo({ className = "h-7 w-7 shrink-0", title }: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `tlmc-clip-${uid}`;
  const bgId = `tlmc-bg-${uid}`;
  const cyanAuraId = `tlmc-cyan-${uid}`;
  const emeraldAuraId = `tlmc-emerald-${uid}`;
  const rimId = `tlmc-rim-${uid}`;
  const sigmaId = `tlmc-sigma-${uid}`;
  const qedId = `tlmc-qed-${uid}`;
  const haloId = `tlmc-halo-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y="0" width="512" height="512" rx="114" />
        </clipPath>
        <linearGradient id={bgId} x1="256" y1="0" x2="256" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#171921" />
          <stop offset="100%" stopColor="#09090b" />
        </linearGradient>
        <radialGradient id={cyanAuraId} cx="136" cy="112" r="250" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={emeraldAuraId} cx="368" cy="272" r="220" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={rimId} x1="256" y1="0" x2="256" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#71717a" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#27272a" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={sigmaId} x1="251" y1="104" x2="251" y2="408" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="45%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id={qedId} x1="362" y1="212" x2="362" y2="300" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="50%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <radialGradient id={haloId} cx="362" cy="256" r="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="512" height="512" fill={`url(#${bgId})`} />
        <rect x="0" y="0" width="512" height="512" fill={`url(#${cyanAuraId})`} />
        <rect x="0" y="0" width="512" height="512" fill={`url(#${emeraldAuraId})`} />
        <circle cx="362" cy="256" r="78" fill={`url(#${haloId})`} />
        <path d={SIGMA_PATH_D} fill={`url(#${sigmaId})`} />
        <rect x="318" y="212" width="88" height="88" rx="18" fill={`url(#${qedId})`} />
        <rect
          x="319.5"
          y="213.5"
          width="85"
          height="85"
          rx="16.5"
          stroke="#d1fae5"
          strokeOpacity="0.6"
          strokeWidth="3"
        />
      </g>

      <rect x="6" y="6" width="500" height="500" rx="108" stroke={`url(#${rimId})`} strokeWidth="12" />
    </svg>
  );
}
