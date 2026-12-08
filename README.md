# visualize

`visualize` turns a JSON specification into a 3200×1800 PNG card for benchmark results, release notes, PRs, reports, and slides. It derives deltas, ratios, percentages, and direction-aware wording from raw values so the text and graphic agree.

<p align="center">
  <img src="assets/catalog-refresh.png" alt="An illustrative catalog refresh comparison card" width="49%">
  <img src="assets/queue-throughput.png" alt="An illustrative queue throughput chart" width="49%">
</p>

_The cards above use illustrative data generated for this README._

## Install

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

Build the standard local distribution with Bun's compiler. The resulting executable uses Bun Canary's ahead-of-time compiler with stripping and embeds the agent skill.

```sh
cd cli
bun run build
./dist/visualize --help
```

## HTTP API

The same templates run as a Cloudflare Worker at <https://vis.oliinyk.dev>, with no key. Start at [`/llms.txt`](https://vis.oliinyk.dev/llms.txt).

```sh
curl -fsS https://vis.oliinyk.dev/v1/check -H 'Content-Type: application/json' --data-binary @examples/compare-pills.json
curl -fsS https://vis.oliinyk.dev/v1/render -H 'Content-Type: application/json' --data-binary @examples/compare-pills.json -o card.png
```

The Worker serves the docs and handles validation and rate limits. A Bun service runs the same renderer as the CLI.

From `cli/`, run `bun install --frozen-lockfile`, then start each service in its own terminal.

```sh
bun run dev:origin
bun run dev:worker
```

Compare every example against the CLI with `bun run smoke:worker http://localhost:8787`. [Deployment guide](cli/deploy/README.md)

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
```
