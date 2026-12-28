export const pages = {
  "how-it-works": "How it works",
  "recovery-drill": "Recovery drill",
  developers: "Developer docs",
  "check-account": "Check account",
  faq: "FAQ",
} as const;
export type Section = keyof typeof pages;
