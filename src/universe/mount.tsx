import { createRoot } from "react-dom/client";
import { UniverseBackground } from "./UniverseBackground";

export function mountUniverse(node: Element | null) {
  if (!node) return;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
  if (!gl) return;
  createRoot(node).render(<UniverseBackground />);
}
