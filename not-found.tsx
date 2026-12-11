import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function NotFound() {
  return (
    <>
      <div id="top" className="flex min-h-[78svh] flex-col">
        <SiteHeader />
        <div className="mx-auto flex w-full max-w-[720px] flex-1 flex-col justify-center px-5 pb-24 sm:px-8">
          <p className="mono faint">404</p>
          <h1 className="display mt-5 text-[clamp(52px,12vw,104px)]">No such room.</h1>
          <p className="mt-6 max-w-md text-[18px] leading-relaxed text-[var(--dim)]">
            That link doesn&rsquo;t lead anywhere. The room may have been removed by the person who added it.
          </p>
          <div className="mt-10">
            <Link href="/" className="btn btn-solid">
              Back to the atlas
            </Link>
          </div>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
