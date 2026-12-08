import satori, { type Font } from "satori";
import { Resvg } from "@resvg/resvg-js";
import { readFileSync } from "node:fs";
import { FONTS } from "./fonts.js";
import { HEIGHT, WIDTH } from "./theme.js";
import type { Node } from "./ui.js";

let fonts: Font[] | undefined;

export function toSvg(node: Node): Promise<string> {
  fonts ??= FONTS.map(({ name, weight, src }) => {
    const data = readFileSync(src);
    return { name, weight, style: "normal", data: new Uint8Array(data).buffer };
  });
  return satori(node as never, { width: WIDTH, height: HEIGHT, fonts });
}

export async function toPng(node: Node, scale = 2): Promise<Buffer<ArrayBuffer>> {
  const svg = await toSvg(node);
  const png = new Resvg(svg, { fitTo: { mode: "width", value: WIDTH * scale }, font: { loadSystemFonts: false } }).render().asPng();
  return Buffer.from(png);
}
