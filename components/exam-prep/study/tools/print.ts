"use client";

/**
 * Prints one element of the page and nothing else: everything around it is hidden for the printer only (the page itself does not change),
 * then put back when printing ends. `done` runs after printing or cancelling.
 */
export function printOnly(element: HTMLElement, done: () => void) {
  const hidden: Element[] = [];
  for (let node: HTMLElement | null = element; node && node !== document.body; node = node.parentElement) {
    for (const sibling of Array.from(node.parentElement?.children ?? [])) {
      if (sibling === node || sibling instanceof HTMLStyleElement || sibling instanceof HTMLScriptElement || sibling instanceof HTMLLinkElement) continue;
      sibling.setAttribute("data-lk-print-hide", "");
      hidden.push(sibling);
    }
  }
  const style = document.createElement("style");
  style.textContent = "@media print{[data-lk-print-hide]{display:none!important}}";
  document.head.appendChild(style);
  const finish = () => {
    window.removeEventListener("afterprint", finish);
    for (const item of hidden) item.removeAttribute("data-lk-print-hide");
    style.remove();
    done();
  };
  window.addEventListener("afterprint", finish);
  window.print();
}

/** Saves text as a file in the student's downloads. Nothing is sent anywhere. */
export function downloadText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
