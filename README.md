# Tacet

An atlas of rooms, arranged by the sound of their silence.

Listen to the room you're in for twelve seconds. Your phone analyses it on-device and keeps a
32-number outline (never the audio). The outline becomes a glyph on a shared physics field, and can
be played back as a synthesized likeness of the room.

Built for GenHacks Open Innovation 2026.

## Stack
Next.js (App Router) · React 19 · Tailwind CSS 4 · PostgreSQL via Drizzle ORM · Web Audio · Canvas 2D

## Run
```bash
npm install
# .env needs DATABASE_URL=postgresql://user:pass@host:5432/db
npx drizzle-kit push
npm run build && npm start
```
The atlas seeds itself with ~80 labelled reference rooms on first request.

## Layout
- `src/lib/capture.ts`  microphone capture and analysis (32 log bands, tone and interruption detection)
- `src/lib/voice.ts`    playback synthesis from an outline
- `src/lib/atlas-sim.ts` the spring/repulsion physics and canvas renderer for the field
- `src/lib/rooms.ts`, `src/app/api/rooms`  validation, rate limiting, storage, owner-removal
- `src/app/(site)/method`  the full explanation of how it works

Microphone access needs a secure context (https or localhost).
