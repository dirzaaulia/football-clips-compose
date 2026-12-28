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
  network, teamName, teamColor, selectedPlayerName, onSelectPlayer,
}: WebPitchPassNetworkOverlayProps) {
  if (!network.available || network.nodes.length === 0) return <EmptyPassNetworkOverlay teamName={teamName} />;
  const nodeMap = new Map(network.nodes.map((n) => [n.id, n]));
  const maxLink = Math.max(1, ...network.links.map((l) => l.count));
  const maxTouches = Math.max(1, ...network.nodes.map((n) => n.touches));
  return (
    <g>
      {network.links.map((link) => (
        <PassNetworkEdge key={`${link.from_id}-${link.to_id}`} link={link} from={nodeMap.get(link.from_id)} to={nodeMap.get(link.to_id)} maxLink={maxLink} teamColor={teamColor} selectedPlayerName={selectedPlayerName} />
      ))}
      {network.nodes.map((node) => (
        <PassNetworkNode key={node.id} node={node} maxTouches={maxTouches} teamColor={teamColor} selectedPlayerName={selectedPlayerName} onSelectPlayer={onSelectPlayer} />
      ))}
    </g>
  );
}

function EmptyPassNetworkOverlay({ teamName }: { teamName: string }) {
  return (
    <g>
      <rect x="20" y="24" width="65" height="20" rx="3" fill="rgba(10,12,16,0.88)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.4" />
      <text x="52.5" y="32.5" textAnchor="middle" fill="#E2E8F0" fontSize="3.1" fontWeight="700">Pass Network Unavailable for {teamName}</text>
      <text x="52.5" y="38.2" textAnchor="middle" fill="#94A3B8" fontSize="2.2">Not enough pass position events recorded for this side yet.</text>
    </g>
  );
}

function PassNetworkEdge({ link, from, to, maxLink, teamColor, selectedPlayerName }: {
  link: PassNetworkSideDto['links'][number]; from?: PassNetworkSideDto['nodes'][number]; to?: PassNetworkSideDto['nodes'][number];
  maxLink: number; teamColor: string; selectedPlayerName?: string | null;
}) {
  if (!from || !to) return null;
  const weight = link.count / maxLink;
  const isHighlighted = selectedPlayerName && (link.from_name.toLowerCase().includes(selectedPlayerName.toLowerCase()) || link.to_name.toLowerCase().includes(selectedPlayerName.toLowerCase()));
  return (
    <line
      x1={2 + (from.x / 100) * 101} y1={2 + (from.y / 100) * 64}
      x2={2 + (to.x / 100) * 101} y2={2 + (to.y / 100) * 64}
      stroke={teamColor} strokeWidth={0.4 + weight * 1.45}
      strokeOpacity={selectedPlayerName ? (isHighlighted ? 0.9 : 0.14) : 0.25 + weight * 0.55} strokeLinecap="round"
    >
      <title>{`${link.from_name} → ${link.to_name}: ${link.count} passes`}</title>
    </line>
  );
}

function PassNetworkNode({ node, maxTouches, teamColor, selectedPlayerName, onSelectPlayer }: {
  node: PassNetworkSideDto['nodes'][number]; maxTouches: number; teamColor: string;
  selectedPlayerName?: string | null; onSelectPlayer?: (name: string | null) => void;
}) {
  const cx = 2 + (node.x / 100) * 101;
  const cy = 2 + (node.y / 100) * 64;
  const radius = 1.9 + (node.touches / maxTouches) * 1.65;
  const isSelected = Boolean(selectedPlayerName && node.name.toLowerCase().includes(selectedPlayerName.toLowerCase()));
  const nodeFill = isSelected ? '#FFFFFF' : teamColor;
  const toggle = () => onSelectPlayer?.(isSelected ? null : node.name);
  return (
    <g
      role="button" tabIndex={0} aria-label={`${node.name}, ${node.touches} touches`} aria-pressed={isSelected}
      className="cursor-pointer outline-none" onClick={toggle}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }}
    >
      <circle cx={cx} cy={cy} r={radius} fill={nodeFill} fillOpacity={0.92} stroke="#0B0C10" strokeWidth="0.45" />
      <text x={cx} y={cy + 0.85} textAnchor="middle" fill={getContrastTextColor(nodeFill)} fontSize="2.2" fontWeight="900">{node.jersey || node.touches}</text>
      <text x={cx} y={cy + radius + 2.5} textAnchor="middle" fill="#F8FAFC" fontSize="2.1" fontWeight="700">{node.name.split(' ').slice(-1)[0]}</text>
    </g>
  );
}
