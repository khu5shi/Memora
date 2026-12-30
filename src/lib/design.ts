export const year = 2027;
export const themes = {
  midnight: { name: "Midnight Magic", hue: 0, tint: "#968be6" },
  rose: { name: "Pink Dreams", hue: 48, tint: "#eca4c4" },
  winter: { name: "Winter Glow", hue: -27, tint: "#89cffa" },
};
export const colors = {
  gold: ["Warm gold", "#ffcb6e", 0],
  rose: ["Soft rose", "#ff99aa", -43],
  lavender: ["Lavender", "#c1a7ff", -124],
  blue: ["Sky blue", "#8ed4ff", 175],
  mint: ["Mint green", "#8de2bf", 108],
} as const;
export type Color = keyof typeof colors;
export const timing = { open: 2550, flight: 4350 };
export const photoURL = (id: string) => "/api/media/" + id;
