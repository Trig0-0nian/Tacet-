import type { Metadata } from "next";
import Link from "next/link";
import { ProseShell, Section } from "@/components/prose-shell";

export const metadata: Metadata = {
  title: "Terms",
  description: "The ground rules for using Tacet.",
};

export default function TermsPage() {
  return (
    <ProseShell
      kicker="Terms"
      title="Ground rules."
      lede="Tacet is a small, free project. These terms keep it usable and fair."
    >
      <Section title="Using Tacet">
        <p>
          You may browse the atlas, listen to rooms, and add rooms you have measured yourself. Please
          don&rsquo;t submit measurements that aren&rsquo;t real, script the service, or send traffic
          meant to overload it. Rate limits exist and may be adjusted without notice.
        </p>
      </Section>

      <Section title="What you contribute">
        <p>
          A room is a set of numbers describing the sound of a place. By adding one you allow Tacet to
          store it, display it, and play a synthesized likeness of it to other visitors. You can
          remove it at any time, as described in the <Link href="/privacy">privacy notice</Link>.
        </p>
      </Section>

      <Section title="Accuracy">
        <p>
          Measurements come from consumer microphones and are not calibrated. Nothing on Tacet is
          suitable for compliance, health or safety decisions about noise. Reference rooms are
          generated and are labelled as such.
        </p>
      </Section>

      <Section title="Hearing safety">
        <p>
          Playback is level-limited, but you control your device&rsquo;s volume. Raise it gradually,
          especially with headphones.
        </p>
      </Section>

      <Section title="No warranty">
        <p>
          The service is provided as is, without guarantees of availability or fitness for a
          particular purpose, and may change or be withdrawn. To the extent the law allows, the makers
          aren&rsquo;t liable for losses arising from its use.
        </p>
      </Section>

      <Section title="Changes">
        <p>These terms may be updated as the project evolves. Version 1.0, 2026.</p>
      </Section>
    </ProseShell>
  );
}
