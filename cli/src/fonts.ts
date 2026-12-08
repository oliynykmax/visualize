import inter400 from "@fontsource/inter/files/inter-latin-400-normal.woff";
import inter500 from "@fontsource/inter/files/inter-latin-500-normal.woff";
import inter600 from "@fontsource/inter/files/inter-latin-600-normal.woff";
import inter700 from "@fontsource/inter/files/inter-latin-700-normal.woff";
import inter800 from "@fontsource/inter/files/inter-latin-800-normal.woff";
import interGreek400 from "@fontsource/inter/files/inter-greek-400-normal.woff";
import interGreek700 from "@fontsource/inter/files/inter-greek-700-normal.woff";
import mono400 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff";
import mono500 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff";
import mono700 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff";

export const FONTS: { name: string; weight: 400 | 500 | 600 | 700 | 800; src: string }[] = [
  { name: "Inter", weight: 400, src: inter400 },
  { name: "Inter", weight: 500, src: inter500 },
  { name: "Inter", weight: 600, src: inter600 },
  { name: "Inter", weight: 700, src: inter700 },
  { name: "Inter", weight: 800, src: inter800 },
  { name: "Inter Greek", weight: 400, src: interGreek400 },
  { name: "Inter Greek", weight: 700, src: interGreek700 },
  { name: "JetBrains Mono", weight: 400, src: mono400 },
  { name: "JetBrains Mono", weight: 500, src: mono500 },
  { name: "JetBrains Mono", weight: 700, src: mono700 },
];
