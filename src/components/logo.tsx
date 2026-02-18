'use client';

import { useId } from 'react';

export function LogoIcon({ className = 'h-8 w-8' }: { className?: string }) {
  const gradId = useId();

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Rounded square background with gradient */}
      <rect width="32" height="32" rx="8" fill={`url(#${gradId})`} />

      {/* Left document */}
      <rect x="6" y="7" width="10" height="13" rx="2" fill="white" opacity="0.9" />
      <rect x="8.5" y="10" width="5" height="1.2" rx="0.6" fill={`url(#${gradId})`} opacity="0.5" />
      <rect x="8.5" y="12.5" width="3.5" height="1.2" rx="0.6" fill={`url(#${gradId})`} opacity="0.35" />
      <rect x="8.5" y="15" width="4.5" height="1.2" rx="0.6" fill={`url(#${gradId})`} opacity="0.25" />

      {/* Right document (overlapping, slightly offset) */}
      <rect x="16" y="10" width="10" height="13" rx="2" fill="white" />
      <rect x="18.5" y="13" width="5" height="1.2" rx="0.6" fill={`url(#${gradId})`} opacity="0.5" />
      <rect x="18.5" y="15.5" width="3.5" height="1.2" rx="0.6" fill={`url(#${gradId})`} opacity="0.35" />
      <rect x="18.5" y="18" width="4.5" height="1.2" rx="0.6" fill={`url(#${gradId})`} opacity="0.25" />

      {/* Checkmark circle badge */}
      <circle cx="23" cy="9" r="4.5" fill="white" />
      <circle cx="23" cy="9" r="3.5" fill="#10b981" />
      <path
        d="M21.2 9L22.3 10.1L24.8 7.6"
        stroke="white"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2563eb" />
          <stop offset="1" stopColor="#0891b2" />
        </linearGradient>
      </defs>
    </svg>
  );
}
