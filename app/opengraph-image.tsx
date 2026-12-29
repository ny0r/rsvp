import { ImageResponse } from "next/og";
import { getCelebrantName } from "@/lib/share-preview";

export const dynamic = "force-dynamic";

export const alt = "Birthday invitation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const title = (await getCelebrantName()) + "’s Birthday";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #e6d8f8 0%, #fbdce8 35%, #fde8d7 65%, #d9ecfb 100%)", color: "#342e38" }}>
        <svg width="160" height="160" viewBox="0 0 40 40">
          <path d="M4 16 11 8h18l7 8-16 16Z" fill="#2F8CE8" />
          <path d="M11 8h9l-6 8H4Z" fill="#35A8F0" />
          <path d="M20 8h9l7 8H26Z" fill="#22C3F3" />
          <path d="M20 8l6 8H14Z" fill="#7DDCFA" />
          <path d="M4 16h10l6 16Z" fill="#2670CF" />
          <path d="M14 16h12l-6 16Z" fill="#63B4F6" />
        </svg>
        <div style={{ display: "flex", marginTop: 24, fontSize: 34, letterSpacing: 10, color: "#6f5a7e" }}>YOU’RE INVITED TO</div>
        <div style={{ display: "flex", marginTop: 16, fontSize: 96 }}>{title}</div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 32, color: "#6b6370" }}>Tap to see the details and RSVP</div>
      </div>
    ),
    size
  );
}
