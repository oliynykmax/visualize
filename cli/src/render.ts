import satori, { type Font } from "satori";
import { Resvg } from "@resvg/resvg-js";
import { readFileSync } from "node:fs";
import { FONTS } from "./fonts";
import { HEIGHT, WIDTH } from "./theme";
import type { Node } from "./ui";

let fonts: Font[] | undefined;

export function toSvg(node: Node): Promise<string> {
  fonts ??= FONTS.map(({ name, weight, src }) => {
    const data = readFileSync(src);
    return { name, weight, style: "normal", data: new Uint8Array(data).buffer };
  });
  return satori(node as never, { width: WIDTH, height: HEIGHT, fonts });
}

export async function toPng(node: Node, scale = 2): Promise<Buffer> {
  const svg = await toSvg(node);
  return new Resvg(svg, { fitTo: { mode: "width", value: WIDTH * scale }, font: { loadSystemFonts: false } }).render().asPng();
}
