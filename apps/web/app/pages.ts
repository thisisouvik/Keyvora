export const pages = {
  "how-it-works": "How it works",
  "recovery-drill": "Recovery drill",
  developers: "Developers",
  faq: "FAQ",
} as const;
export type Section = keyof typeof pages;
