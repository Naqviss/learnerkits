import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.learnerkits.app",
  appName: "LearnerKits",
  webDir: "out",
  backgroundColor: "#f5f6fc",
  plugins: {
    SystemBars: { style: "LIGHT", initialViewportFitValueHint: "cover" },
  },
};

export default config;
