const paths = {
  share: "M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8",
  space: "M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM6 11c-6 4-5 7 1 6s15-7 15-10c0-2-3-2-6-1",
  physics: "M13 2 4 14h7l-1 8 10-13h-8Z",
  geography: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18Z",
  chemistry: "M9 3h6m-5 0v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M7 15h10",
  mathematics: "M3 20 20 3v17Zm11-5v5m3-8v3",
  "environmental-science": "M4 20c1-6 6-10 12-13M6 16C2 6 12 3 21 3c0 10-4 17-15 13Z",
  biology: "M7 2c0 10 10 10 10 20M17 2c0 10-10 10-10 20M8 5h8M8 19h8",
  home: "M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z",
  library: "M4 5h7v7H4ZM13 5h7v7h-7ZM4 14h7v6H4ZM13 14h7v6h-7Z",
  heart: "M12 20s-7-4.4-9-9.2C1.8 7.6 3.7 5 6.5 5c2 0 3.5 1.2 5.5 3.4C14 6.2 15.5 5 17.5 5c2.8 0 4.7 2.6 3.5 5.8C19 15.6 12 20 12 20Z",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v6M12 7.5h.01",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 5 6 6",
  back: "M15 5l-7 7 7 7",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
  spark: "m12 3 2.2 6.2L20 11l-5.8 1.8L12 19l-2.2-6.2L4 11l5.8-1.8Z",
  flame: "M12 22a7 7 0 0 1-7-7c0-5 5-7 5-13 4 2 6 5 6 8 1-1 2-2 2-3 1 2 1 5 1 8a7 7 0 0 1-7 7Z",
  more: "M4 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M10.5 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M17 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0",
  noads: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM6 6l12 12",
  close: "M6 6l12 12M18 6 6 18",
} as const;

export type AppIconName = keyof typeof paths;

/** Small outline icons for the app chrome (navigation, buttons). Colour follows the text colour. */
export function AppIcon({ name, filled = false, size = 22 }: { name: AppIconName; filled?: boolean; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
