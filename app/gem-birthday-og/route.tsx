import { ImageResponse } from "next/og";
import { getShareSummary } from "@/lib/share-preview";

export const dynamic = "force-dynamic";
export const contentType = "image/png";

function Gem({ color, size = 116, points = "50,3 88,25 97,67 50,97 3,67 12,25" }: {
  color: string; size?: number; points?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <polygon points={points} fill={color} fillOpacity="0.82" stroke="#fff" strokeWidth="2" />
      <polygon points="12,25 50,3 50,97 3,67" fill="#fff" fillOpacity="0.23" />
      <polygon points="12,25 88,25 50,51" fill="#fff" fillOpacity="0.32" />
      <polygon points="50,51 88,25 97,67 50,97" fill="#806caa" fillOpacity="0.12" />
      <path d="M12 25 L88 25 L97 67 L50 97 L3 67 Z" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.5" />
    </svg>
  );
}
function Sparkle({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40">
      <path d="M20 1 C23 14 26 17 39 20 C26 23 23 26 20 39 C17 26 14 23 1 20 C14 17 17 14 20 1Z" fill="#fff" fillOpacity="0.86" stroke="#cba8e9" strokeWidth="1.3" />
    </svg>
  );
}
export async function GET() {
  const share = await getShareSummary();
  return new ImageResponse(
    <div style={{
      width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
      position: "relative", overflow: "hidden",
      background: "linear-gradient(120deg, #f3e6fb 0%, #fff4ef 48%, #e5edff 100%)",
      color: "#39264f", fontFamily: "Arial, sans-serif"
    }}>
      <div style={{ position: "absolute", inset: 22, border: "2px solid rgba(255,255,255,.74)", borderRadius: 32, display: "flex" }} />
      <div style={{ position: "absolute", top: 34, left: 42, display: "flex", opacity: .9 }}><Gem color="#ac8fe0" size={154} /></div>
      <div style={{ position: "absolute", top: 50, right: 54, display: "flex", opacity: .9 }}><Gem color="#8db7ed" size={140} points="50,2 96,50 50,98 4,50" /></div>
      <div style={{ position: "absolute", bottom: 32, left: 64, display: "flex", opacity: .9 }}><Gem color="#e9a9c5" size={112} points="50,2 91,23 78,78 50,98 22,78 9,23" /></div>
      <div style={{ position: "absolute", bottom: 27, right: 60, display: "flex", opacity: .9 }}><Gem color="#eeb999" size={135} /></div>
      <div style={{ position: "absolute", top: 105, left: 260, display: "flex" }}><Sparkle size={48} /></div>
      <div style={{ position: "absolute", top: 120, right: 260, display: "flex" }}><Sparkle size={42} /></div>
      <div style={{ position: "absolute", bottom: 104, left: 300, display: "flex" }}><Sparkle size={30} /></div>
      <div style={{ position: "absolute", bottom: 102, right: 300, display: "flex" }}><Sparkle size={38} /></div>
      <div style={{
        width: 900, maxWidth: "78%", display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "center", padding: "45px 35px", borderRadius: 30,
        background: "rgba(255,252,250,.76)", border: "1px solid rgba(255,255,255,.95)",
        boxShadow: "0 22px 55px rgba(103,79,126,.12)", textAlign: "center"
      }}>
        <div style={{ fontSize: 42, fontWeight: 600, letterSpacing: 1, color: "#6c577c", display: "flex" }}>You're invited to</div>
        <div style={{ fontSize: 90, fontWeight: 800, letterSpacing: -3, marginTop: 4, display: "flex", alignItems: "center" }}>
          Gem's Birthday <span style={{ fontSize: 64, marginLeft: 15 }}>💎</span>
        </div>
        <div style={{ width: 570, height: 3, marginTop: 20, marginBottom: 19, background: "linear-gradient(90deg, transparent, #b99bd7, transparent)", display: "flex" }} />
        <div style={{ fontSize: 32, fontWeight: 500, letterSpacing: .2, color: "#5c4b6c", display: "flex" }}>{share.line || "Tap to see the details and RSVP"}</div>
      </div>
    </div>,
    { width: 1200, height: 630 }
  );
}
