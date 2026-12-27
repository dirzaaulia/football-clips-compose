'use client';

import React from 'react';
import { getContrastTextColor } from '@/lib/colors';
import { PassNetworkSideDto } from '@/lib/tactics-client';

interface WebPitchPassNetworkOverlayProps {
  network: PassNetworkSideDto;
  teamName: string;
  teamColor: string;
  selectedPlayerName?: string | null;
  onSelectPlayer?: (name: string | null) => void;
}

export default function WebPitchPassNetworkOverlay({
  network,
  teamName,
  teamColor,
  selectedPlayerName,
  onSelectPlayer,
}: WebPitchPassNetworkOverlayProps) {
  if (!network.available || network.nodes.length === 0) {
    return (
      <g>
        <rect x="20" y="24" width="65" height="20" rx="3" fill="rgba(10,12,16,0.88)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.4" />
        <text x="52.5" y="32.5" textAnchor="middle" fill="#E2E8F0" fontSize="3.1" fontWeight="700">
          Pass Network Unavailable for {teamName}
        </text>
        <text x="52.5" y="38.2" textAnchor="middle" fill="#94A3B8" fontSize="2.2">
          Not enough pass position events recorded for this side yet.
        </text>
      </g>
    );
  }

  const nodeMap = new Map(network.nodes.map((n) => [n.id, n]));
  const maxLink = Math.max(1, ...network.links.map((l) => l.count));
  const maxTouches = Math.max(1, ...network.nodes.map((n) => n.touches));

  return (
    <g>
      {network.links.map((link) => {
        const from = nodeMap.get(link.from_id);
        const to = nodeMap.get(link.to_id);
        if (!from || !to) return null;
        const x1 = 2 + (from.x / 100) * 101;
        const y1 = 2 + (from.y / 100) * 64;
        const x2 = 2 + (to.x / 100) * 101;
        const y2 = 2 + (to.y / 100) * 64;
        const weight = link.count / maxLink;
        const isHighlighted =
          selectedPlayerName &&
          (link.from_name.toLowerCase().includes(selectedPlayerName.toLowerCase()) ||
            link.to_name.toLowerCase().includes(selectedPlayerName.toLowerCase()));

        return (
          <line
            key={`${link.from_id}-${link.to_id}`}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={teamColor}
            strokeWidth={0.4 + weight * 1.45}
            strokeOpacity={selectedPlayerName ? (isHighlighted ? 0.9 : 0.14) : 0.25 + weight * 0.55}
            strokeLinecap="round"
          >
            <title>{`${link.from_name} → ${link.to_name}: ${link.count} passes`}</title>
          </line>
        );
      })}

      {network.nodes.map((node) => {
        const cx = 2 + (node.x / 100) * 101;
        const cy = 2 + (node.y / 100) * 64;
        const radius = 1.9 + (node.touches / maxTouches) * 1.65;
        const isSelected = Boolean(
          selectedPlayerName && node.name.toLowerCase().includes(selectedPlayerName.toLowerCase()),
        );
        const lastName = node.name.split(' ').slice(-1)[0];

        const nodeFill = isSelected ? '#FFFFFF' : teamColor;
        const labelFg = getContrastTextColor(nodeFill);
        return (
          <g
            key={node.id}
            role="button"
            tabIndex={0}
            aria-label={`${node.name}, ${node.touches} touches`}
            aria-pressed={isSelected}
            className="cursor-pointer outline-none"
            onClick={() => onSelectPlayer?.(isSelected ? null : node.name)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectPlayer?.(isSelected ? null : node.name);
              }
            }}
          >
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill={nodeFill}
              fillOpacity={0.92}
              stroke="#0B0C10"
              strokeWidth="0.45"
            />
            <text
              x={cx}
              y={cy + 0.85}
              textAnchor="middle"
              fill={labelFg}
              fontSize="2.2"
              fontWeight="900"
            >
              {node.jersey || node.touches}
            </text>
            <text
              x={cx}
              y={cy + radius + 2.5}
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="2.1"
              fontWeight="700"
            >
              {lastName}
            </text>
          </g>
        );
      })}
    </g>
  );
}
