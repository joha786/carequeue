import { ImageResponse } from "next/og";
import { AUTHOR, SITE } from "@/lib/site";

export const alt = `${SITE.name}: ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, color: "white",
        background: "linear-gradient(135deg, #032827 0%, #0a8078 60%, #27bcaa 100%)", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 72, height: 72, borderRadius: 20, background: "white", display: "flex", alignItems: "center", justifyContent: "center", color: "#0a8078", fontSize: 48, fontWeight: 800 }}>+</div>
          <div style={{ fontSize: 44, fontWeight: 800 }}>{SITE.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.05 }}>Patients arrive right on time.</div>
          <div style={{ fontSize: 32, marginTop: 20, opacity: 0.85 }}>Live clinic queues, predicted waits and free Telegram alerts.</div>
        </div>
        <div style={{ fontSize: 26, opacity: 0.8 }}>{`Built by ${AUTHOR.name}`}</div>
      </div>
    ),
    size,
  );
}
