'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WebPitchPlay } from './WebPitchRadar';
import { buildShotPointNodes, unitsPerPx, type ShotPointNode } from './WebPitchShotNodes';
import { ShotMarker, ShotTooltip, ShotTrajectory, SelectedShotPulse } from './WebPitchShotLayerParts';

interface WebPitchShotLayerProps {
  plays: WebPitchPlay[];
  selectedPlay: WebPitchPlay | null;
  onSelectPlay: (play: WebPitchPlay | null) => void;
  homeColor: string;
  awayColor: string;
  homeTeam: string;
}

/** Goals and higher-priority outcomes paint last (on top); the selection always tops the stack. */
function paintOrder(nodes: ShotPointNode[], selectedId: string | null): ShotPointNode[] {
  return [...nodes].sort((a, b) => {
    if (a.play.id === selectedId) return 1;
    if (b.play.id === selectedId) return -1;
    return a.outcome.priority - b.outcome.priority;
  });
}

/** Tracks an element's rendered width (defaults to a typical desktop pitch before layout). */
function useElementWidth(ref: React.RefObject<HTMLElement | null>, fallback = 700): number {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || fallback));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, fallback]);
  return width;
}

/**
 * Interactive shot map rendered as pure SVG in pitch units (viewBox 0 0 105 68),
 * aligned 1:1 with the parent pitch. xG-sized markers, outcome colours, team-colour
 * rims, animated trajectory + pulse for the selected shot, keyboard accessible.
 */
export default function WebPitchShotLayer({
  plays,
  selectedPlay,
  onSelectPlay,
  homeColor,
  awayColor,
  homeTeam,
}: WebPitchShotLayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const upp = unitsPerPx(useElementWidth(containerRef));
  const nodes = useMemo(() => buildShotPointNodes(plays, homeTeam), [plays, homeTeam]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const selectedId = selectedPlay?.id ?? null;
  const byId = (id: string | null) => nodes.find((n) => n.play.id === id) ?? null;
  const selected = byId(selectedId);
  const hovered = byId(hoveredId);
  const toggle = useCallback(
    (node: ShotPointNode) => onSelectPlay(selectedId === node.play.id ? null : node.play),
    [onSelectPlay, selectedId],
  );

  return (
    <div ref={containerRef} className="absolute inset-0 z-10">
      <svg viewBox="0 0 105 68" className="absolute inset-0 h-full w-full" role="group" aria-label={`Shot map, ${nodes.length} shots`}>
        <rect width={105} height={68} fill="transparent" onClick={() => onSelectPlay(null)} />
        {selected && <SelectedShotEffects node={selected} upp={upp} />}
        <ShotMarkerList
          nodes={nodes}
          selectedId={selected ? selectedId : null}
          upp={upp}
          colors={{ home: homeColor, away: awayColor }}
          onToggle={toggle}
          onHover={setHoveredId}
        />
      </svg>
      {hovered && <ShotTooltip node={hovered} />}
    </div>
  );
}

function SelectedShotEffects({ node, upp }: { node: ShotPointNode; upp: number }) {
  return (
    <>
      <ShotTrajectory node={node} />
      <SelectedShotPulse node={node} upp={upp} />
    </>
  );
}

interface ShotMarkerListProps {
  nodes: ShotPointNode[];
  selectedId: string | null;
  upp: number;
  colors: { home: string; away: string };
  onToggle: (node: ShotPointNode) => void;
  onHover: (id: string | null) => void;
}

function ShotMarkerList({ nodes, selectedId, upp, colors, onToggle, onHover }: ShotMarkerListProps) {
  return (
    <>
      {paintOrder(nodes, selectedId).map((node) => (
        <ShotMarker
          key={node.play.id}
          node={node}
          upp={upp}
          selected={node.play.id === selectedId}
          dimmed={selectedId !== null && node.play.id !== selectedId}
          teamColor={node.isHome ? colors.home : colors.away}
          onToggle={onToggle}
          onHover={onHover}
        />
      ))}
    </>
  );
}
