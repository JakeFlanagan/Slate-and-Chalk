export const THEMES = [
  {
    id: "chalkboard",
    name: "Chalkboard",
    blurb: "A slate board in a wooden frame, chalk lettering, work on cream paper cards.",
    swatches: ["#26332f", "#fbf6e9", "#e57b9a", "#5b9bd8", "#f7d774"],
  },
  {
    id: "paper_crayon",
    name: "Paper & Crayon",
    blurb: "Warm paper, thick crayon outlines, chunky buttons and bright colour.",
    swatches: ["#fff8ec", "#2b2620", "#e4572e", "#2e86de", "#f6b93b"],
  },
  {
    id: "garden_path",
    name: "Garden Path",
    blurb: "Daylight colours, soft shapes, the day as stops along a path.",
    swatches: ["#e6f2f7", "#2f5d46", "#d9764a", "#8fc093", "#f2c14e"],
  },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const THEME_IDS = THEMES.map((t) => t.id) as [ThemeId, ...ThemeId[]];

export const COLOR_MODES = [
  { id: "system", name: "Match this device" },
  { id: "light", name: "Light" },
  { id: "dark", name: "Dark" },
] as const;
export type ColorMode = (typeof COLOR_MODES)[number]["id"];
