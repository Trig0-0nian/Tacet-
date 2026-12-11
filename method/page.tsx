import type { Metadata } from "next";
import Link from "next/link";
import { ProseShell, Section } from "@/components/prose-shell";

export const metadata: Metadata = {
  title: "Method",
  description: "What Tacet measures, what it keeps, and where it falls short.",
};

export default function MethodPage() {
  return (
    <ProseShell
      kicker="Method"
      title="How a room becomes a shape."
      lede="Tacet listens to a room for twelve seconds and keeps a small outline of what it heard. This page describes that outline, how it's made, and where it falls short."
    >
      <Section title="Listening">
        <p>
          The microphone is opened with echo cancellation, noise suppression and automatic gain
          switched off, wherever the browser allows it. A three-second countdown lets the tap of your
          finger fade before anything counts.
        </p>
        <p>
          Then, ten times a second, a slice of 8,192 samples is taken and two things are measured: its
          overall level, and its spectrum.
        </p>
      </Section>

      <Section title="The outline">
        <p>
          The spectrum is folded into 32 bands, spaced evenly on a logarithmic scale between 40&nbsp;Hz
          and 12&nbsp;kHz. For each band we take the median across the recording, ignoring moments that
          jump well above the room&rsquo;s floor, so a cough or a passing car doesn&rsquo;t colour it.
        </p>
        <p>
          The bands are then scaled so they add up to the room&rsquo;s measured floor level. Thirty-two
          numbers, nothing else. Mirrored left to right, they become the glyph you see on the atlas:
          low frequencies at the top, high frequencies at the base.
        </p>
        <p>
          Two extras are read from the same recording. If a narrow tone stands at least nine decibels
          above its surroundings, between 40&nbsp;Hz and 1.5&nbsp;kHz, it is kept as the
          room&rsquo;s underlying tone: a refrigerator, a transformer, mains hum at 50 or 60&nbsp;Hz.
          And every stretch that climbs ten decibels above the floor counts as one interruption, with
          at least 0.3 seconds of calm needed before the next one.
        </p>
      </Section>

      <Section title="What leaves your phone">
        <ul>
          <li>The 32 band levels, the floor level and the loudest moment.</li>
          <li>The number of interruptions, and the underlying tone if there was one.</li>
          <li>The place you chose and the hour of the day, in your own time.</li>
        </ul>
        <p>
          No audio, no location, no name, no account. The recording is analysed in the page and then
          discarded; the microphone is released the moment the twelve seconds end. See the{" "}
          <Link href="/privacy">privacy notice</Link> for the rest.
        </p>
      </Section>

      <Section title="Where a room sits">
        <p>
          Left to right is the room&rsquo;s brightness: the centre of its spectrum, averaged on a log
          scale and softened so that one loud rumble can&rsquo;t hide everything above it. Dark rooms
          lean left, bright ones right.
        </p>
        <p>
          Top to bottom is stillness, a score from 0 to 100. It starts from how far the floor level sits
          below a loud room, and loses six points for each interruption, up to thirty-six. Quiet rooms
          rise.
        </p>
        <p>
          Positions blend each raw value with the room&rsquo;s rank among all rooms, so the field stays
          spread out rather than bunching where most phones happen to land. When someone adds a room,
          the others shift a little to make space.
        </p>
      </Section>

      <Section title="Hearing a room">
        <p>
          Playback is a likeness, built from the outline alone. Noise runs through 32 filters tuned to
          the room&rsquo;s bands. Each band drifts slowly and independently. The underlying tone returns
          as a sine wave. Interruptions return as soft bursts, at the rate the room produced them.
        </p>
        <p>
          Nothing in the outline can be turned back into speech, or into anything you could identify.
          Quiet rooms are lifted so they can be heard, and loud ones are held back, so differences in
          loudness are compressed. Phone speakers can&rsquo;t reproduce much below 150&nbsp;Hz;
          headphones show a room more truthfully.
        </p>
      </Section>

      <Section title="Reference rooms">
        <p>
          The atlas opened with about eighty rooms we generated from typical profiles: a bedroom after
          midnight, a train carriage, a basement with a boiler. They are not field recordings, and the
          room card marks them as <code>reference</code>. They are there so the atlas has a shape on
          its first day, and will be retired as real rooms outnumber them.
        </p>
      </Section>

      <Section title="Limits">
        <p>
          Levels are in dBFS, relative to the full scale of the device&rsquo;s own microphone. They are
          not calibrated sound pressure. Two phones in the same room will disagree, a case can colour
          the high end, and some browsers apply processing that can&rsquo;t be turned off. Compare
          rooms loosely, not precisely.
        </p>
        <p>
          The name is a musical direction. <em>Tacet</em> means that an instrument is silent for a
          stretch of the score.
        </p>
      </Section>
    </ProseShell>
  );
}
