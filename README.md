# visualize

`visualize` turns a JSON specification into a 3200×1800 PNG card for benchmark results, release notes, PRs, reports, and slides. It derives deltas, ratios, percentages, and direction-aware wording from raw values so the text and graphic agree.

<p align="center">
  <img src="assets/catalog-refresh.png" alt="An illustrative catalog refresh comparison card" width="49%">
  <img src="assets/queue-throughput.png" alt="An illustrative queue throughput chart" width="49%">
</p>

_The cards above use illustrative data generated for this README._

## Install

Requires [Bun 1.5](https://bun.com/blog/bun-v1.5) (the CLI pins 1.5.0). The built-in checker, linter and formatter need no separate TypeScript toolchain.

```sh
git clone https://github.com/oliynykmax/visualize.git
cd visualize/cli
bun install
bun link
cd ..
```

## Use

```sh
visualize examples/compare-pills.json -o /tmp/compare.png
visualize --check '{"template":"compare","unit":"s","before":{"label":"old","value":42},"after":{"label":"new","value":20}}'
visualize --examples /tmp/visualize-examples
```

`visualize --help` explains the JSON input and command line options. The complete specification is in [`references/spec.md`](references/spec.md), with ready-to-copy input files in [`examples/`](examples/).

## Build a standalone CLI

Build the standard local distribution with Bun's compiler. The executable uses Bun 1.5's `bun compile` ahead-of-time compiler with runtime trimming. It embeds the agent skill and example specs, so it can run from a directory without the checkout or installed packages.

```sh
cd cli
bun run build
./dist/visualize --help
```

## HTTP API

The hosted API accepts the CLI's JSON specs and returns PNG or SVG. Start at [`/llms.txt`](https://vis.oliinyk.dev/llms.txt). No API key is required.

```sh
curl -fsS https://vis.oliinyk.dev/v1/check -H 'Content-Type: application/json' --data-binary @examples/compare-pills.json
curl -fsS https://vis.oliinyk.dev/v1/render -H 'Content-Type: application/json' --data-binary @examples/compare-pills.json -o card.png
```

The Vercel function uses the same fonts, templates, and native renderer as the CLI. Deploy from the repository root with `bunx vercel deploy --prod`. Run the hosted checks with `cd cli && bun run smoke:api https://vis.oliinyk.dev`. [Vercel configuration](vercel.json)

## Built-in agent skill

The checked-in instructions for agents are [`SKILL.md`](SKILL.md). The installed CLI prints the same file with:

```sh
visualize --skill
```

## Development

```sh
cd cli
bun test
bun check
bun run lint
bun run format # optional formatting
bun run test:standalone # build and exercise the binary
```
