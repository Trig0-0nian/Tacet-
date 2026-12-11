import { ImageResponse } from "next/og";
import { glyphD } from "./glyph";
import { colorOfCentroid } from "./color";
import { shapeOf } from "./spectrum";

export const OG_SIZE = { width: 1200, height: 630 };

export function ogCard(opts: {
  eyebrow: string;
  title: string;
  sub: string;
  bands: number[];
  centroid: number;
}) {
  const [r, g, b] = colorOfCentroid(opts.centroid);
  const stroke = `rgb(${r},${g},${b})`;
  const d = glyphD(0, 0, 138, shapeOf(opts.bands), 0.52);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "72px 84px",
          background: "#0a0a09",
          color: "#ece6d8",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", maxWidth: 640 }}>
          <div style={{ display: "flex", fontSize: 30, letterSpacing: 6, opacity: 0.6 }}>TACET</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 24, letterSpacing: 4, opacity: 0.5, marginBottom: 22 }}>
              {opts.eyebrow}
            </div>
            <div style={{ display: "flex", fontSize: opts.title.length > 22 ? 72 : 104, lineHeight: 1.02, letterSpacing: -2 }}>{opts.title}</div>
            <div style={{ display: "flex", fontSize: 30, marginTop: 28, opacity: 0.6, lineHeight: 1.35 }}>{opts.sub}</div>
          </div>
        </div>
        <svg width="440" height="440" viewBox="-220 -220 440 440">
          <circle r="196" fill="none" stroke="rgba(236,230,216,0.12)" strokeWidth="2" />
          <circle r="140" fill="none" stroke="rgba(236,230,216,0.12)" strokeWidth="2" />
          <path d={d} fill="none" stroke={stroke} strokeWidth="9" strokeOpacity="0.14" />
          <path d={d} fill="none" stroke={stroke} strokeWidth="3.4" />
          <circle r="5" fill={stroke} />
        </svg>
      </div>
    ),
    OG_SIZE,
  );
}
