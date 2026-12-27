"use client";

import { useEffect, useRef } from "react";
import { phaseFraction } from "@/lib/simulations/spaceLabs/model";
import { usePreviewStep } from "./usePreviewStep";
import styles from "./home.module.css";

const phases = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];

function phaseName(angle: number) {
  if (angle % 90 === 0) return phases[(angle / 45) % 8];
  return phases[2 * Math.floor(angle / 90) + 1];
}

export function LunarPreview({ autoplay }: { autoplay: boolean }) {
  const [angle, setAngle] = usePreviewStep(135, 360, autoplay, 5, 90);
  const canvas = useRef<HTMLCanvasElement>(null);
  const phase = phaseName(angle);
  const percent = Math.round(phaseFraction(angle) * 100);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const size = ctx.canvas.width;
    const pixels = ctx.createImageData(size, size);
    const sunX = Math.sin(angle * Math.PI / 180);
    const sunZ = -Math.cos(angle * Math.PI / 180);
    // Project the sunlight direction onto each point of the visible hemisphere.
    for (let row = 0; row < size; row++) {
      const y = (2 * row + 1) / size - 1;
      for (let col = 0; col < size; col++) {
        const x = (2 * col + 1) / size - 1;
        const zSquared = 1 - x * x - y * y;
        if (zSquared < 0) continue;
        const light = Math.max(0, x * sunX + Math.sqrt(zSquared) * sunZ);
        pixels.data[(row * size + col) * 4 + 3] = 244 * (1 - Math.sqrt(light));
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }, [angle]);

  return <div className={styles.instrument}>
    <div className={`${styles.sky} ${styles.lunarSky}`} aria-hidden="true">
      <div className={styles.moon}><canvas ref={canvas} width="256" height="256" /></div>
    </div>
    <div className={styles.console}>
      <div className={styles.readout}><strong>{phase}</strong><span>{percent}% illuminated</span></div>
      <label htmlFor="moon-orbit">Orbital angle <b>{angle}°</b></label>
      <input id="moon-orbit" type="range" min="0" max="360" step="5" value={angle}
        aria-valuetext={`${angle} degrees, ${phase}, ${percent}% illuminated`}
        onChange={event => setAngle(Number(event.target.value))} />
    </div>
  </div>;
}
