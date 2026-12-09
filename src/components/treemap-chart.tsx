"use client";

import { useMemo } from "react";
import { ResponsiveContainer, Treemap } from "recharts";
import { formatBytes, formatPercent } from "@/lib/format";
import type { FileNode } from "@/lib/types";

interface Props {
  data: FileNode;
  onNavigate: (node: FileNode) => void;
}

const LIGHT_LABEL = "var(--color-white)";
const DARK_LABEL = "#000";
const TILE_COLORS = [
  ["#0d3b3e", LIGHT_LABEL],
  ["#115555", LIGHT_LABEL],
  ["#146b6d", LIGHT_LABEL],
  ["#178585", DARK_LABEL],
  ["#1a9e9e", DARK_LABEL],
  ["#22b8b8", DARK_LABEL],
  ["#2dd4bf", DARK_LABEL],
  ["#1e6e5e", LIGHT_LABEL],
  ["#0f4a4a", LIGHT_LABEL],
  ["#1b7a6e", LIGHT_LABEL],
  ["#138888", DARK_LABEL],
  ["#169c8a", DARK_LABEL],
  ["#20b0a0", DARK_LABEL],
  ["#28c4b0", DARK_LABEL],
  ["#35d8c4", DARK_LABEL],
  ["#4ae4d0", DARK_LABEL],
] as const;

interface TileProps {
  folderSize: number;
  onNavigate: Props["onNavigate"];
  entry?: FileNode;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  index?: number;
}

function TreemapTile({ folderSize, onNavigate, entry, x = 0, y = 0, width = 0, height = 0, index = 0 }: TileProps) {
  if (!entry || width < 4 || height < 4) return null;

  const [fill, labelColor] = TILE_COLORS[index % TILE_COLORS.length];
  const canNavigate = Boolean(entry.children?.length);
  const size = formatBytes(entry.size);
  const share = formatPercent(entry.size, folderSize);
  const details = `${size} (${share})`;
  const description = `${entry.name}, ${size}, ${share} of this folder`;
  const labelLength = Math.floor((width - 16) / 7.5);
  const showLabel = width > 60 && height > 36;
  const showSize = width >= details.length * 6.5 + 16 && height > 52;

  return (
    <g className="font-display" fill="currentColor" style={{ color: labelColor }}>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={fill}
        stroke="var(--color-void)"
        strokeWidth={2}
        rx={3}
        role={canNavigate ? "button" : undefined}
        tabIndex={canNavigate ? 0 : undefined}
        aria-label={canNavigate ? `Open ${description}` : undefined}
        className={
          canNavigate
            ? "cursor-pointer hover:stroke-current focus-visible:stroke-current focus-visible:outline-none"
            : undefined
        }
        onClick={canNavigate ? () => onNavigate(entry) : undefined}
        onKeyDown={
          canNavigate
            ? event => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onNavigate(entry);
                }
              }
            : undefined
        }
      >
        <title>{description}</title>
      </rect>
      {showLabel && (
        <text x={x + 8} y={y + 18} fontSize={12} className="pointer-events-none font-medium">
          {entry.name.length > labelLength ? entry.name.slice(0, labelLength - 1) + "…" : entry.name}
        </text>
      )}
      {showSize && (
        <text x={x + 8} y={y + 34} fontSize={10} className="pointer-events-none">
          {details}
        </text>
      )}
    </g>
  );
}

export function TreemapChart({ data, onNavigate }: Props) {
  // Keep the layout flat so descendants cannot cover their parent folder's tile.
  const tiles = useMemo(
    () => data.children?.map(entry => ({ name: entry.name, size: entry.size, entry })) ?? [],
    [data.children]
  );

  if (data.size === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No disk usage to chart.</p>;
  }

  return (
    <>
      <p className="mb-3 font-display text-xs text-muted-foreground">Percent of this folder</p>
      <div className="h-[520px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <Treemap
            data={tiles}
            dataKey="size"
            nameKey="name"
            content={<TreemapTile folderSize={data.size} onNavigate={onNavigate} />}
            isAnimationActive={false}
          />
        </ResponsiveContainer>
      </div>
    </>
  );
}
