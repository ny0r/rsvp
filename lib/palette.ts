// The palette shown until the host saves their own colors and names.
export const springPalette = {
  title: "Spring",
  swatches: [
    { color: "#F9B7C3", name: "Blush" },
    { color: "#FBC8A6", name: "Peach" },
    { color: "#FBE293", name: "Buttercup" },
    { color: "#BCD8A8", name: "Mint" },
    { color: "#DCBCE2", name: "Lilac" },
    { color: "#B5DCEC", name: "Sky" },
    { color: "#F792B4", name: "Peony" },
    { color: "#B4C986", name: "Meadow" }
  ]
};

type Saved = { palette_title?: string | null; palette_colors?: string | null; palette_names?: string | null } | null | undefined;

// palette_names stays null until the host saves a palette with names.
export function readPalette(saved: Saved) {
  if (saved?.palette_names == null) return springPalette;
  const names = saved.palette_names.split(",");
  const colors = saved.palette_colors?.split(",").filter(Boolean) ?? [];
  return {
    title: saved.palette_title?.trim() ?? "",
    swatches: colors.map((color, index) => ({ color, name: names[index]?.trim() ?? "" }))
  };
}
