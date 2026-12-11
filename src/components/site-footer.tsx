import Link from "next/link";
import { Mark } from "./site-header";

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-[var(--line)] bg-[var(--color-ink)]">
      <div className="mx-auto max-w-[1240px] px-5 pb-[calc(32px+var(--safe-b))] pt-16 sm:px-10 sm:pt-20">
        <div className="grid gap-12 md:grid-cols-[1.5fr_1fr_1fr_1.1fr] md:gap-8">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5">
              <Mark size={24} />
              <span className="display text-[30px] leading-none">Tacet</span>
            </div>
            <p className="mt-5 text-[15px] leading-relaxed text-[var(--dim)]">
              An atlas of rooms, arranged by the sound of their silence. Each one
              is an outline measured on someone&rsquo;s own device.
            </p>
          </div>

          <nav aria-label="Atlas">
            <h3 className="mono faint mb-5">Atlas</h3>
            <ul className="space-y-3">
              <li><Link href="/" className="flink">Explore</Link></li>
              <li><Link href="/#index" className="flink">Index</Link></li>
              <li><Link href="/listen" className="flink">Add a room</Link></li>
            </ul>
          </nav>

          <nav aria-label="About">
            <h3 className="mono faint mb-5">About</h3>
            <ul className="space-y-3">
              <li><Link href="/method" className="flink">Method</Link></li>
              <li><Link href="/privacy" className="flink">Privacy</Link></li>
              <li><Link href="/terms" className="flink">Terms</Link></li>
            </ul>
          </nav>

          <div>
            <h3 className="mono faint mb-5">Project</h3>
            <p className="text-[14px] leading-relaxed text-[var(--dim)]">
              Built for GenHacks Open Innovation&nbsp;2026.
            </p>
            <a
              href="/api/health"
              className="mt-4 inline-flex items-center gap-2.5 text-[13px] text-[var(--dim)] transition-colors hover:text-[var(--color-bone)]"
            >
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#7fd99a]"
                style={{ animation: "pulse-dot 2.4s ease-in-out infinite" }}
                aria-hidden="true"
              />
              All systems operational
            </a>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-4 border-t border-[var(--line)] pt-6 text-[13px] text-[var(--faint)] sm:mt-20 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Tacet. All rights reserved.</p>
          <p className="max-w-md">
            Audio is analysed on your device and never uploaded.
          </p>
          <a href="#top" className="flink w-fit text-[13px]">
            Back to top&nbsp;↑
          </a>
        </div>
      </div>
    </footer>
  );
}
