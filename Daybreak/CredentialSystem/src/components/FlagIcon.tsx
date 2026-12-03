"use client";

import React from "react";

export function FlagIcon({ code, className = "w-5 h-3.5" }: { code: string; className?: string }) {
  const c = className + " shadow-sm rounded-[3px] border border-black/10 inline-block object-cover flex-shrink-0";

  switch (code.toLowerCase()) {
    case "id":
      return (
        <svg viewBox="0 0 3 2" className={c}>
          <rect width="3" height="1" fill="#E21C26" />
          <rect y="1" width="3" height="1" fill="#FFFFFF" />
        </svg>
      );

    case "en":
      return (
        <svg viewBox="0 0 60 30" className={c}>
          <clipPath id="s">
            <rect width="60" height="30" />
          </clipPath>
          <rect width="60" height="30" fill="#012169" />
          <path d="M0 0 L60 30 M60 0 L0 30" stroke="#FFFFFF" strokeWidth="6" />
          <path d="M0 0 L60 30 M60 0 L0 30" stroke="#C8102E" strokeWidth="4" />
          <path d="M30 0 V30 M0 15 H60" stroke="#FFFFFF" strokeWidth="10" />
          <path d="M30 0 V30 M0 15 H60" stroke="#C8102E" strokeWidth="6" />
        </svg>
      );

    case "ms":
      return (
        <svg viewBox="0 0 28 14" className={c}>
          <rect width="28" height="14" fill="#FFFFFF" />
          <path d="M0,0 H28 M0,2 H28 M0,4 H28 M0,6 H28 M0,8 H28 M0,10 H28 M0,12 H28" stroke="#CC0000" strokeWidth="1" />
          <rect width="14" height="8" fill="#000066" />
          <path d="M 5 4 A 2.2 2.2 0 1 0 7.5 5.8 A 1.8 1.8 0 1 1 5.4 2.2" fill="#FFCC00" />
          <polygon points="7.8,3.2 8.1,3.8 8.7,3.8 8.2,4.2 8.4,4.8 7.8,4.4 7.2,4.8 7.4,4.2 6.9,3.8 7.5,3.8" fill="#FFCC00" />
        </svg>
      );

    case "ko":
      return (
        <svg viewBox="0 0 3 2" className={c} style={{ backgroundColor: "#FFFFFF" }}>
          <rect width="3" height="2" fill="#FFFFFF" />
          <path d="M 1.5 0.5 A 0.5 0.5 0 0 0 1.5 1.5 A 0.5 0.5 0 0 0 1.5 0.5 Z" fill="#0047A0" />
          <path d="M 1.5 0.5 A 0.25 0.25 0 0 0 1.5 1 A 0.25 0.25 0 0 1 1.5 1.5 A 0.5 0.5 0 0 1 1.5 0.5 Z" fill="#CD2E3A" />
          <circle cx="1.25" cy="0.75" r="0.25" fill="#CD2E3A" />
          <circle cx="1.75" cy="1.25" r="0.25" fill="#0047A0" />
          <path d="M 0.5 0.3 L 0.7 0.5 M 0.53 0.27 L 0.73 0.47 M 0.47 0.33 L 0.67 0.53" stroke="#000" strokeWidth="0.06" strokeLinecap="round" />
          <path d="M 2.5 0.3 L 2.3 0.5 M 2.53 0.27 L 2.33 0.47 M 2.47 0.33 L 2.27 0.53" stroke="#000" strokeWidth="0.06" strokeLinecap="round" />
          <path d="M 0.5 1.7 L 0.7 1.5 M 0.53 1.67 L 0.73 1.47 M 0.47 1.73 L 0.67 1.53" stroke="#000" strokeWidth="0.06" strokeLinecap="round" />
          <path d="M 2.5 1.7 L 2.3 1.5 M 2.53 1.67 L 2.33 1.47 M 2.47 1.73 L 2.27 1.53" stroke="#000" strokeWidth="0.06" strokeLinecap="round" />
        </svg>
      );

    case "zh":
      return (
        <svg viewBox="0 0 30 20" className={c}>
          <rect width="30" height="20" fill="#EE1C25" />
          <polygon points="5,3 6.18,6.62 3.09,4.38 6.91,4.38 3.82,6.62" fill="#FFFF00" transform="translate(1, 1) scale(1.4)" />
          <polygon points="10,2 10.3,3 11,3 10.5,3.4 10.7,4.1 10,3.7 9.3,4.1 9.5,3.4 9,3 9.7,3" fill="#FFFF00" transform="scale(0.8) translate(2, 0)" />
          <polygon points="12,4 12.3,5 13,5 12.5,5.4 12.7,6.1 12,5.7 11.3,6.1 11.5,5.4 11,5 11.7,5" fill="#FFFF00" transform="scale(0.8) translate(3, 1)" />
          <polygon points="12,7 12.3,8 13,8 12.5,8.4 12.7,9.1 12,8.7 11.3,9.1 11.5,8.4 11,8 11.7,8" fill="#FFFF00" transform="scale(0.8) translate(3, 3)" />
          <polygon points="10,9 10.3,10 11,10 10.5,10.4 10.7,11.1 10,10.7 9.3,11.1 9.5,10.4 9,10 9.7,10" fill="#FFFF00" transform="scale(0.8) translate(2, 4)" />
        </svg>
      );

    case "ja":
      return (
        <svg viewBox="0 0 3 2" className={c} style={{ backgroundColor: "#FFFFFF" }}>
          <rect width="3" height="2" fill="#FFFFFF" />
          <circle cx="1.5" cy="1" r="0.6" fill="#BC002D" />
        </svg>
      );

    case "ar":
      return (
        <svg viewBox="0 0 3 2" className={c}>
          <rect width="3" height="2" fill="#006C35" />
          <rect x="0.7" y="1.2" width="1.6" height="0.08" fill="#FFFFFF" rx="0.02" />
          <rect x="2.1" y="1.1" width="0.08" height="0.28" fill="#FFFFFF" rx="0.02" />
          <path d="M 0.7 0.8 Q 1.0 0.5 1.3 0.8 T 1.9 0.8 T 2.3 0.8" stroke="#FFFFFF" strokeWidth="0.08" fill="none" strokeLinecap="round" />
          <path d="M 0.9 0.6 Q 1.2 0.4 1.5 0.6 T 2.1 0.6" stroke="#FFFFFF" strokeWidth="0.06" fill="none" strokeLinecap="round" />
        </svg>
      );

    default:
      return null;
  }
}
