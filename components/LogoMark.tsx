import React from 'react';

interface LogoMarkProps {
  className?: string;
}

/**
 * Crisp geometric ambulance-arrow mark for NoBounce branding.
 */
export const LogoMark: React.FC<LogoMarkProps> = ({ className = 'w-7 h-7' }) => {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#131E33" stroke="#293C5E" strokeWidth="1.25" />
      <path
        d="M7 18.5H12.5C14.2 18.5 15.2 17.7 16.4 15.8L18.2 13C19.1 11.6 20.1 11 21.8 11H24"
        stroke="#2FBF71"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21.2 8.2L24.5 11L21.2 13.8"
        stroke="#2FBF71"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9.5 11.5V15.5M7.5 13.5H11.5" stroke="#E5484D" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M7 22.5H24"
        stroke="#334155"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2 3"
      />
    </svg>
  );
};
