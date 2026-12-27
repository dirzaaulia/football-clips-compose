'use client';

import React from 'react';
import { markerRadius, trajectoryPath, type ShotPointNode } from './WebPitchShotNodes';

const EASE = 'cubic-bezier(0.33, 1, 0.68, 1)';

interface ShotMarkerProps {
  node: ShotPointNode;
  /** Pitch units per CSS px, so markers keep a constant on-screen size. */
  upp: number;
  selected: boolean;
  dimmed: boolean;
  teamColor: string;
  onToggle: (node: ShotPointNode) => void;
  onHover: (id: string | null) => void;
}

function shotLabel(node: ShotPointNode): string {
  return `${node.play.clock} ${node.play.player || 'Player'}: ${node.outcome.label}, xG ${node.xg.toFixed(2)}`;
}

type ShotGlyphProps = Pick<ShotMarkerProps, 'node' | 'upp' | 'selected' | 'dimmed' | 'teamColor'>;

function ShotMarkerGlyph({ node, upp, selected, dimmed, teamColor }: ShotGlyphProps) {
  const r = markerRadius(node, selected, upp);
  const glow = node.outcome.label === 'Goal' || selected ? 6 : 2;
  return (
    <>
      {/* Transparent hit area: at least 32px across so small markers stay easy to tap. */}
      <circle cx={node.dx} cy={node.dy} r={Math.max(r, 16 * upp)} fill="transparent" />
      <circle
        cx={node.dx}
        cy={node.dy}
        r={r}
        fill={node.outcome.color}
        stroke={selected ? '#FFFFFF' : teamColor}
        strokeWidth={selected ? 2.5 : 1.5}
        vectorEffect="non-scaling-stroke"
        opacity={dimmed ? 0.55 : 0.95}
        style={{ filter: `drop-shadow(0 0 ${glow}px ${node.outcome.color})`, transition: `r 320ms ${EASE}, opacity 320ms ${EASE}` }}
      />
      <circle
        cx={node.dx}
        cy={node.dy}
        r={r + 3 * upp}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        className="opacity-0 group-focus-visible:opacity-100"
      />
    </>
  );
}

export function ShotMarker({ node, upp, selected, dimmed, teamColor, onToggle, onHover }: ShotMarkerProps) {
  const activate = () => onToggle(node);
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={shotLabel(node)}
      aria-pressed={selected}
      className="group cursor-pointer outline-none"
      onClick={(e) => {
        e.stopPropagation();
        activate();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        activate();
      }}
      onPointerEnter={() => onHover(node.play.id)}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(node.play.id)}
      onBlur={() => onHover(null)}
    >
      <ShotMarkerGlyph node={node} upp={upp} selected={selected} dimmed={dimmed} teamColor={teamColor} />
    </g>
  );
}

export function ShotTrajectory({ node }: { node: ShotPointNode }) {
  const d = trajectoryPath(node);
  return (
    <g pointerEvents="none" aria-hidden="true">
      <path d={d} fill="none" stroke={node.outcome.color} strokeWidth={0.35} strokeDasharray="1.2 0.9" strokeLinecap="round" opacity={0.85}>
        <animate attributeName="stroke-dashoffset" from="4.2" to="0" dur="0.9s" repeatCount="indefinite" className="motion-reduce:hidden" />
      </path>
      <circle cx={node.tx} cy={node.ty} r={0.6} fill="none" stroke={node.outcome.color} strokeWidth={0.25} />
      <circle r={0.45} fill="#FFFFFF" className="motion-reduce:hidden">
        <animateMotion dur="1.6s" repeatCount="indefinite" path={d} />
      </circle>
    </g>
  );
}

export function SelectedShotPulse({ node, upp }: { node: ShotPointNode; upp: number }) {
  const r = markerRadius(node, true, upp);
  return (
    <g pointerEvents="none" aria-hidden="true" className="motion-reduce:hidden">
      {[0, 1.1].map((begin) => (
        <circle key={begin} cx={node.dx} cy={node.dy} r={r} fill="none" stroke={node.outcome.color} strokeWidth={0.3}>
          <animate attributeName="r" from={r} to={r * 2.6} dur="2.2s" begin={`${begin}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" from="0.9" to="0" dur="2.2s" begin={`${begin}s`} repeatCount="indefinite" />
        </circle>
      ))}
    </g>
  );
}

/** Keeps the tooltip inside the pitch: flips below near the top edge, hugs side edges. */
function tooltipPlacement(node: ShotPointNode): React.CSSProperties {
  const tx = node.dx < 18 ? '0%' : node.dx > 87 ? '-100%' : '-50%';
  const ty = node.dy < 16 ? '14px' : 'calc(-100% - 14px)';
  return { left: `${(node.dx / 105) * 100}%`, top: `${(node.dy / 68) * 100}%`, transform: `translate(${tx}, ${ty})` };
}

export function ShotTooltip({ node }: { node: ShotPointNode }) {
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-20 whitespace-nowrap rounded-lg border border-white/15 bg-[rgba(10,10,14,0.94)] px-2.5 py-1.5 text-xs text-white shadow-lg"
      style={tooltipPlacement(node)}
    >
      <div className="font-bold">
        {node.play.clock} • {node.play.player || 'Player'}
      </div>
      <div className="text-white/80">
        <span style={{ color: node.outcome.color }}>{node.outcome.label}</span> • xG {node.xg.toFixed(2)}
      </div>
    </div>
  );
}
