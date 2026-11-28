import { ImageResponse } from "next/og";

export const alt = "ExpertDesk — Turn any sharp operator into an expert";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f3f0ea",
          color: "#1c1917",
          padding: 72,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, letterSpacing: 4 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: "#1c1917",
              color: "#f3f0ea",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 28,
            }}
          >
            E
          </div>
          EXPERTDESK
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, fontSize: 68, lineHeight: 1.05, maxWidth: 900 }}>
          Turn any sharp operator into an expert.
        </div>
      </div>
    ),
    size,
  );
}
