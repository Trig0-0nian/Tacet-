import type { ReactNode } from "react";
import { SiteHeader } from "./site-header";
import { Reveal, Words } from "./motion";

export function ProseShell({
  kicker,
  title,
  lede,
  children,
}: {
  kicker: string;
  title: string;
  lede: string;
  children: ReactNode;
}) {
  return (
    <div id="top" className="page-in">
      <SiteHeader />
      <article className="mx-auto max-w-[720px] px-5 pb-28 pt-16 sm:px-8 sm:pb-40 sm:pt-28">
        <p className="mono faint rise">{kicker}</p>
        <h1 className="display mt-5 text-[clamp(52px,12vw,104px)]">
          <Words text={title} delay={120} />
        </h1>
        <p
          className="rise mt-8 text-[19px] leading-[1.6] text-[rgba(236,230,216,0.8)] sm:text-[21px]"
          style={{ ["--d" as string]: "600ms" }}
        >
          {lede}
        </p>
        <div className="prose-tacet mt-6">{children}</div>
      </article>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal as="section" className="">
      <h2>{title}</h2>
      {children}
    </Reveal>
  );
}
