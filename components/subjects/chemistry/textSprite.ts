import * as THREE from "three";

/** Flat text drawn on a canvas and shown as a camera-facing sprite (atom symbols, angle values). */
export function textSprite(text: string, { color = "#ffffff", stroke = "rgba(10,16,28,.85)", height = .42 } = {}) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const font = "700 96px Inter, Arial, sans-serif";
  if (!context) return null;
  context.font = font;
  const width = Math.ceil(context.measureText(text).width) + 40;
  canvas.width = width; canvas.height = 128;
  context.font = font; context.textAlign = "center"; context.textBaseline = "middle";
  context.lineJoin = "round"; context.lineWidth = 18; context.strokeStyle = stroke; context.strokeText(text, width / 2, 68);
  context.fillStyle = color; context.fillText(text, width / 2, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false, transparent: true }));
  sprite.scale.set(height * width / 128, height, 1);
  return sprite;
}
