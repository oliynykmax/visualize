import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const FONTS: { name: string; weight: 400 | 500 | 600 | 700 | 800; src: string }[] = [
  { name: "Inter", weight: 400, src: require.resolve("@fontsource/inter/files/inter-latin-400-normal.woff") },
  { name: "Inter", weight: 500, src: require.resolve("@fontsource/inter/files/inter-latin-500-normal.woff") },
  { name: "Inter", weight: 600, src: require.resolve("@fontsource/inter/files/inter-latin-600-normal.woff") },
  { name: "Inter", weight: 700, src: require.resolve("@fontsource/inter/files/inter-latin-700-normal.woff") },
  { name: "Inter", weight: 800, src: require.resolve("@fontsource/inter/files/inter-latin-800-normal.woff") },
  { name: "Inter Greek", weight: 400, src: require.resolve("@fontsource/inter/files/inter-greek-400-normal.woff") },
  { name: "Inter Greek", weight: 700, src: require.resolve("@fontsource/inter/files/inter-greek-700-normal.woff") },
  { name: "JetBrains Mono", weight: 400, src: require.resolve("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff") },
  { name: "JetBrains Mono", weight: 500, src: require.resolve("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff") },
  { name: "JetBrains Mono", weight: 700, src: require.resolve("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff") },
];
