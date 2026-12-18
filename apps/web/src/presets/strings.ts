/** UI text of the preset gallery and the preset items of the File menu. */

export const ps = {
  presets: "Presets",
  browse: "Presets…",
  browseTitle: "Ready-made patches, with a picture and a hint each",
  welcome: "Welcome…",
  galleryTitle: "Presets",
  galleryLead:
    "Ready-made patches. Choose one to load it, or press Play to hear it at once. Every one is a starting point: change anything.",
  filter: "Show",
  all: "All",
  load: (title: string) => `Load ${title}`,
  play: "Play",
  playLabel: (title: string) => `Load and play ${title}`,
  tryThis: "Try this",
  close: "Close",
  count: (n: number) => (n === 1 ? "1 preset" : `${n} presets`),
  loaded: (title: string, hint: string) =>
    hint ? `${title} loaded. Try this: ${hint}` : `${title} loaded.`,
  voices: (n: number) => (n === 1 ? "1 voice" : `${n} voices`),
  miniature: (system: string) => `The ${system} attractor`,
};
