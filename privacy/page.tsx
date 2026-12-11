import type { Metadata } from "next";
import Link from "next/link";
import { ProseShell, Section } from "@/components/prose-shell";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Tacet collects, what it doesn't, and how to remove a room you added.",
};

export default function PrivacyPage() {
  return (
    <ProseShell
      kicker="Privacy"
      title="Your audio stays yours."
      lede="Tacet needs your microphone for twelve seconds and keeps almost nothing. Here is exactly what, in plain terms."
    >
      <Section title="The short version">
        <ul>
          <li>Audio is analysed on your device and is never uploaded or stored.</li>
          <li>There are no accounts, no tracking scripts and no advertising.</li>
          <li>Rooms are anonymous, and you can remove the ones you added.</li>
        </ul>
      </Section>

      <Section title="What we keep">
        <p>When you add a room, we store:</p>
        <ul>
          <li>32 band levels, the floor level, the loudest moment and the interruption count.</li>
          <li>The underlying tone, if there was one.</li>
          <li>The place you picked, and the hour of day on your device&rsquo;s clock.</li>
          <li>
            A salted, one-way hash of your network address, used only to limit how many rooms one
            connection can add per hour. It can&rsquo;t be turned back into an address.
          </li>
          <li>
            A one-way hash of a random secret held in your browser, which lets you remove the room
            later.
          </li>
        </ul>
        <p>
          We don&rsquo;t store recordings, voices, locations, device identifiers or anything that names
          you.
        </p>
      </Section>

      <Section title="The microphone">
        <p>
          The microphone opens when you press Begin and closes when the twelve seconds are over, or
          sooner if you leave the page. Raw audio exists only in memory, for those seconds, inside the
          page. It is not sent anywhere. What is sent is the outline described in the{" "}
          <Link href="/method">method</Link>.
        </p>
      </Section>

      <Section title="Cookies and storage">
        <p>
          No cookies. The browser&rsquo;s local storage holds two small things: the secrets for rooms
          you added, so you can remove them, and a note of which rooms you&rsquo;ve listened to today,
          so a room&rsquo;s listen count isn&rsquo;t inflated by repeats.
        </p>
      </Section>

      <Section title="Removing a room">
        <p>
          Open a room you added, from the browser you added it in, and choose <em>Remove my room</em>.
          It is deleted immediately. Because rooms are anonymous, a room can&rsquo;t be matched to a
          person from another browser; clearing your browser&rsquo;s storage forfeits the ability to
          remove it yourself.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          If this notice changes in a way that matters, this page will say so. Version 1.0, 2026.
        </p>
      </Section>
    </ProseShell>
  );
}
