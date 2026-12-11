import Link from "next/link";
import type { ReactNode } from "react";

export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" fill="none">
      <path
        d="M32 8c8 0 12.5 5 16 12s6 13 2.5 20-12 13-18.500 14-14-4.500-17.500-11.500-3.500-14 0-21S24 8 32 8z"
        stroke="currentColor"
        strokeWidth="2.6"
      />
      <circle cx="32" cy="33" r="3" fill="currentColor" />
    </svg>
  );
}

export function SiteHeader({
  overlay = false,
  right,
}: {
  overlay?: boolean;
  right?: ReactNode;
}) {
  return (
    <header
      className={`${overlay ? "absolute inset-x-0 top-0 z-20" : "relative z-20"} flex items-center justify-between px-5 sm:px-10`}
      style={{ paddingTop: "calc(18px + var(--safe-t))", paddingBottom: 18 }}
    >
      <Link href="/" className="group flex items-center gap-2.5" aria-label="Tacet, home">
        <span className="transition-transform duration-700 [transition-timing-function:var(--ease-spring)] group-hover:rotate-[24deg] group-hover:scale-110">
          <Mark />
        </span>
        <span className="display text-[27px] leading-none">Tacet</span>
      </Link>
      <nav className="flex items-center gap-5 sm:gap-7">
        {right}
        <Link href="/method" className="flink hidden sm:inline">
          Method
        </Link>
        <Link
          href="/listen"
          className="rounded-full border border-[var(--line)] px-4 py-2 text-[13px] transition hover:border-[rgba(236,230,216,0.45)] hover:bg-[rgba(236,230,216,0.05)] active:scale-95"
        >
          Add a room
        </Link>
      </nav>
    </header>
  );
}
