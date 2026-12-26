// The topic a student opened last in each package, kept per user (lib/study/store.ts), so the package home can say "continue where you left off".
export const lastTopicStore = { name: "package-last", initial: {} as Record<string, string> };
