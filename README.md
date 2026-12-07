# Space Viz

A local disk space visualization tool built with Next.js, D3, and Recharts. Scan any directory and explore where your storage is going through interactive sunburst and treemap charts.

![Sunburst chart showing disk usage](docs/screenshots/sunburst.png)

![Treemap chart showing disk usage](docs/screenshots/treemap.png)

![Contents table with size breakdown](docs/screenshots/contents.png)

## Features

- **Sunburst chart** - D3-powered radial visualization with drill-down navigation
- **Treemap chart** - Recharts box layout showing proportional folder sizes
- **Folder browser** - Browse and select directories to scan
- **Reveal in Finder** - Open any folder directly in Finder
- **Hidden file detection** - Scans dot-prefixed and macOS-hidden directories, with badges to indicate visibility
- **Sparse file handling** - Reports actual disk usage, not logical file size (e.g., Docker VM images)
- **APFS firmlink deduplication** - Avoids double-counting on macOS volumes

## Getting started

```bash
pnpm install
pnpm dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000), enter a directory path (or use the folder browser), and hit Scan. Use `~` to scan your home directory. The development and production servers both listen only on this Mac.

When scanning `/`, choose **Internal disk only** to skip volumes mounted under `/Volumes`. You can scan one of those volumes by selecting it in the folder browser. Every scan counts files at all depths. The chart shows four levels by default, with a control for how much detail to display.

## Tech stack

- Next.js 16 + React 19 + TypeScript
- React Hook Form for the scan form
- D3 (hierarchy, shape, scale, interpolate) for sunburst chart
- Recharts for treemap chart
- Tailwind CSS 4
- Lucide React icons

## Local checks

Run these with a maintained Node.js release supported by ESLint 10.

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

The tests start the production build on a temporary loopback port and scan disposable fixture folders.
