import { useEffect, useState } from "react";

export function usePreviewStep(initial: number, max: number, autoplay: boolean, increment = 1, interval = 2000) {
  const [step, setStep] = useState(initial);
  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setInterval(() => {
      setStep(current => current >= max ? 0 : Math.min(max, current + increment));
    }, interval);
    return () => window.clearInterval(timer);
  }, [autoplay, max, increment, interval]);
  return [step, setStep] as const;
}
