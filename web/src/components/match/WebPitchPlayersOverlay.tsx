'use client';

import React, { useMemo } from 'react';
import { FormationNode } from './WebPitchFormationHelper';
import { WebPitchPlay } from './WebPitchRadar';

interface WebPitchPlayersOverlayProps {
  homeNodes: FormationNode[];
  awayNodes: FormationNode[];
  homeColor: string;
  awayColor: string;
  selectedPlayerName?: string | null;
  onPlayerClick?: (node: FormationNode) => void;
  activePlayPlayer?: string | null;
  timelineMinute?: number;
  plays?: WebPitchPlay[];
}

export default function WebPitchPlayersOverlay({
  homeNodes,
  awayNodes,
  homeColor,
  awayColor,
  selectedPlayerName,
  onPlayerClick,
  activePlayPlayer,
  timelineMinute = 0,
  plays = [],
}: WebPitchPlayersOverlayProps) {
  const allNodes = useMemo(() => [...homeNodes, ...awayNodes], [homeNodes, awayNodes]);
  const activeEvent = useMemo(() => {
    if (timelineMinute <= 0) return undefined;
    return plays.find((p) => {
      const m = p.clock.match(/(\d+)/);
      const min = m ? parseInt(m[1], 10) : -1;
      return Math.abs(min - timelineMinute) <= 1;
    });
  }, [plays, timelineMinute]);

  return (
    <g className="formation-players-overlay">
      {/* Pitch Attacking Direction Header */}
      <g className="pointer-events-none" opacity="0.85">
        <text x="6" y="5.2" fontSize="2.1" fill={homeColor} fontWeight="800" fontFamily="monospace">
          HOME ATTACK →
        </text>
        <text x="99" y="5.2" fontSize="2.1" textAnchor="end" fill={awayColor} fontWeight="800" fontFamily="monospace">
          ← AWAY ATTACK
        </text>
      </g>

      {activeEvent && (
        <g transform="translate(52.5, 7.5)">
          <rect
            x="-26"
            y="-3.5"
            width="52"
            height="7"
            rx="2.0"
            fill="#090A0D"
            fillOpacity="0.95"
            stroke="#DFFF00"
            strokeWidth="0.5"
          />
          <text
            x="0"
            y="0.8"
            fontSize="1.9"
            textAnchor="middle"
            fill="#FFFFFF"
            fontWeight="bold"
            fontFamily="monospace"
          >
            {activeEvent.clock} • {activeEvent.text.slice(0, 38)}
          </text>
        </g>
      )}

      {allNodes.map((node) => (
        <PitchPlayerToken
          key={`${node.isHome ? 'h' : 'a'}-${node.player.name}-${node.player.jersey || '0'}`}
          node={node}
          teamColor={node.isHome ? homeColor : awayColor}
          isSelected={Boolean(
            selectedPlayerName &&
              node.player.name.toLowerCase().includes(selectedPlayerName.toLowerCase()),
          )}
          isActiveKicker={Boolean(
            activePlayPlayer &&
              node.player.name.toLowerCase().includes(activePlayPlayer.toLowerCase()),
          )}
          onClick={() => onPlayerClick?.(node)}
        />
      ))}
    </g>
  );
}

function PitchPlayerToken({
  node,
  teamColor,
  isSelected,
  isActiveKicker,
  onClick,
}: {
  node: FormationNode;
  teamColor: string;
  isSelected: boolean;
  isActiveKicker: boolean;
  onClick: () => void;
}) {
  const isGK = node.player.position === 'GK' || node.player.position === 'G';
  const jerseyColor = isGK ? '#F59E0B' : teamColor;
  const shortName = node.player.name.trim().split(' ').slice(-1)[0] || 'Player';
  const pillX = Math.max(10.5, Math.min(94.5, node.x));
  const pillY = node.y < 12 ? node.y + 4.4 : node.y - 3.8;
  const label = node.player.jersey || (node.player.position ? node.player.position.slice(0, 2) : '•');

  return (
    <g onClick={(e) => { e.stopPropagation(); onClick(); }} className="cursor-pointer group select-none">
      <PlayerJerseyCircle x={node.x} y={node.y} jerseyColor={jerseyColor} label={label} isSelected={isSelected} isActiveKicker={isActiveKicker} />
      <PlayerSurnamePill x={pillX} y={pillY} shortName={shortName} jerseyColor={jerseyColor} isSelected={isSelected} />
    </g>
  );
}

function PlayerJerseyCircle({
  x,
  y,
  jerseyColor,
  label,
  isSelected,
  isActiveKicker,
}: {
  x: number;
  y: number;
  jerseyColor: string;
  label: string;
  isSelected: boolean;
  isActiveKicker: boolean;
}) {
  return (
    <>
      {(isSelected || isActiveKicker) && (
        <circle cx={x} cy={y} r="4.6" fill={jerseyColor} opacity="0.35">
          <animate attributeName="r" values="3.6;5.6;3.6" dur="1.5s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.45;0.1;0.45" dur="1.5s" repeatCount="indefinite" />
        </circle>
      )}
      <circle cx={x} cy={y} r={isSelected ? '2.8' : '2.5'} fill={isSelected ? '#FFFFFF' : '#0B0D11'} stroke={isSelected ? '#FFFFFF' : jerseyColor} strokeWidth={isSelected ? '0.75' : '0.5'} />
      <text x={x} y={y + 0.9} fontSize="1.9" textAnchor="middle" fill={isSelected ? '#0B0D11' : '#FFFFFF'} fontWeight="900" fontFamily="monospace">
        {label}
      </text>
    </>
  );
}

function PlayerSurnamePill({
  x,
  y,
  shortName,
  jerseyColor,
  isSelected,
}: {
  x: number;
  y: number;
  shortName: string;
  jerseyColor: string;
  isSelected: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x="-8.5"
        y="-1.7"
        width="17"
        height="3.4"
        rx="1.2"
        fill="#0F172A"
        fillOpacity="0.92"
        stroke={isSelected ? jerseyColor : 'rgba(255,255,255,0.22)'}
        strokeWidth="0.3"
      />
      <text x="0" y="0.4" fontSize="1.4" textAnchor="middle" fill="#FFFFFF" fontWeight="800">
        {shortName}
      </text>
    </g>
  );
}
