import { ImageResponse } from "next/og";

/** The graduation badge artwork, rendered as a 1000×1000 PNG. */
export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#fbf8f1",
        }}
      >
        <div
          style={{
            width: 820,
            height: 820,
            borderRadius: 410,
            background: "#1b3a2b",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: 760,
              height: 760,
              borderRadius: 380,
              border: "3px solid #afbfa5",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              color: "#fbf8f1",
            }}
          >
            <svg width="150" height="150" viewBox="0 0 20 20">
              <path d="M10 2 L17.5 17 H2.5 Z" fill="none" stroke="#e3e9dd" strokeWidth="1.2" strokeLinejoin="round" />
              <path d="M6.6 12.2 H13.4" stroke="#e3e9dd" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
            <div style={{ marginTop: 40, fontSize: 112, letterSpacing: -3, fontWeight: 400 }}>Astute</div>
            <div style={{ marginTop: 18, fontSize: 34, letterSpacing: 12, color: "#cdd8c5" }}>GRADUATE</div>
            <div style={{ marginTop: 56, width: 320, height: 2, background: "#5e7656" }} />
            <div style={{ marginTop: 40, fontSize: 30, color: "#cdd8c5" }}>Be smarter before you sign</div>
          </div>
        </div>
      </div>
    ),
    { width: 1000, height: 1000, headers: { "cache-control": "public, max-age=86400, immutable" } },
  );
}
