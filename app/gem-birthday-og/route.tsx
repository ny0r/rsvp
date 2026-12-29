import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getCelebrantName, getShareDate } from "@/lib/share-preview";

export const dynamic = "force-dynamic";
export const contentType = "image/png";

// [emoji, left, top, size, tilt]
const DECORATIONS: [string, number, number, number, number][] = [
  ["💎", 52, 46, 130, -14],
  ["✨", 128, 176, 56, 0],
  ["✨", 66, 250, 54, 0],
  ["💎", 78, 424, 100, 12],
  ["✨", 136, 546, 58, 0],
  ["✨", 1010, 196, 56, 0],
  ["💎", 1022, 62, 104, 14],
  ["✨", 1086, 270, 56, 0],
  ["💎", 992, 410, 130, -12],
  ["✨", 1000, 548, 58, 0]
];

export async function GET() {
  const shareDate = await getShareDate();
  const title = (await getCelebrantName()) + "’s Birthday";
  // Same fonts as the site. The image renderer needs the font files themselves.
  const [pacifico, quicksand] = await Promise.all(
    ["pacifico.ttf", "quicksand.ttf"].map((file) => readFile(join(process.cwd(), "app/gem-birthday-og", file)))
  );
  return new ImageResponse(
    <div style={{
      width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
      position: "relative", background: "linear-gradient(135deg, #c9e4fb 0%, #fdf1f6 50%, #ffcde0 100%)",
      color: "#2f4380", fontFamily: "Quicksand"
    }}>
      {DECORATIONS.map(([emoji, left, top, size, tilt]) => (
        <div key={left + "-" + top} style={{ position: "absolute", left, top, display: "flex", fontSize: size, transform: `rotate(${tilt}deg)` }}>{emoji}</div>
      ))}
      <div style={{
        width: 760, height: 530, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        borderRadius: 44, background: "#fffdf8", border: "6px solid #f7cadd",
        boxShadow: "0 24px 60px rgba(47,67,128,.18)", textAlign: "center"
      }}>
        <div style={{ display: "flex", fontSize: 68 }}>💎</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 8, fontSize: 30, letterSpacing: 6, color: "#5b6c9c" }}>YOU’RE INVITED TO</div>
        <div style={{ display: "flex", marginTop: 4, fontFamily: "Pacifico", fontSize: 82, lineHeight: 1.35 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 28, padding: "14px 40px", borderRadius: 999, background: "#ffee9c", fontSize: 40 }}>
          <span style={{ display: "flex", marginRight: 18 }}>✨</span>
          {shareDate || "Tap to RSVP"}
          <span style={{ display: "flex", marginLeft: 18 }}>✨</span>
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Quicksand", data: quicksand, weight: 700, style: "normal" },
        { name: "Pacifico", data: pacifico, weight: 400, style: "normal" }
      ]
    }
  );
}
