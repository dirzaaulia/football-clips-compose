import { MarkerType, type Edge, type Node } from '@xyflow/react';

export interface PipelineNodeData extends Record<string, unknown> {
  title: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
  metric: string;
  filterKey: string;
}

export function buildPipelineNodes(todayQuotaUsage: number): Node<PipelineNodeData>[] {
  return [
    {
      id: '1',
      type: 'pipelineNode',
      position: { x: 20, y: 70 },
      data: { title: 'Stage 1', subtitle: 'ESPN Sports Engine', badge: '0 QUOTA', badgeColor: 'bg-emerald-500/20 text-emerald-400', metric: '60s sync cadence', filterKey: 'ESPN' },
    },
    {
      id: '2',
      type: 'pipelineNode',
      position: { x: 270, y: 70 },
      data: { title: 'Stage 2', subtitle: 'fc-daemon (ARM64)', badge: '7.5MB RAM', badgeColor: 'bg-emerald-500/20 text-emerald-400', metric: 'Sub-second · $0 cost', filterKey: 'GO_DAEMON' },
    },
    {
      id: '3',
      type: 'pipelineNode',
      position: { x: 520, y: -20 },
      data: { title: 'Stage 3A', subtitle: 'Highlights Discovery', badge: '4-TIER GUARD', badgeColor: 'bg-purple-500/20 text-purple-400', metric: `${todayQuotaUsage.toLocaleString()} quota units`, filterKey: 'YOUTUBE' },
    },
    {
      id: '4',
      type: 'pipelineNode',
      position: { x: 520, y: 70 },
      data: { title: 'Stage 3B', subtitle: 'WebSub Push Receiver', badge: '<100ms', badgeColor: 'bg-amber-500/20 text-amber-400', metric: 'Port 8094 · 0 quota', filterKey: 'WEBSUB' },
    },
    {
      id: '5',
      type: 'pipelineNode',
      position: { x: 520, y: 160 },
      data: { title: 'Stage 3C', subtitle: 'Shorts RSS Ingestion', badge: '0 QUOTA', badgeColor: 'bg-pink-500/20 text-pink-400', metric: '30m cadence · RSS', filterKey: 'SHORTS' },
    },
    {
      id: '6',
      type: 'pipelineNode',
      position: { x: 770, y: 25 },
      data: { title: 'Stage 4', subtitle: 'Oracle AI Gateway', badge: 'ARM64 AI-GW', badgeColor: 'bg-emerald-500/20 text-emerald-400', metric: 'DeepSeek / Gemini Lite', filterKey: 'AI' },
    },
    {
      id: '7',
      type: 'pipelineNode',
      position: { x: 1020, y: 70 },
      data: { title: 'Stage 5', subtitle: 'PostgreSQL 16 & Caddy', badge: 'SUB-15ms', badgeColor: 'bg-cyan-500/20 text-cyan-400', metric: 'Anycast CDN Purge', filterKey: 'POSTGRESQL' },
    },
    {
      id: '8',
      type: 'pipelineNode',
      position: { x: 1270, y: 70 },
      data: { title: 'Stage 6', subtitle: 'Firebase FCM Alerts', badge: 'TOPIC PUSH', badgeColor: 'bg-indigo-500/20 text-indigo-400', metric: 'club_{id} · $0 Cost', filterKey: 'FCM' },
    },
  ];
}

export const PIPELINE_EDGES: Edge[] = [
  { id: 'e1-2', source: '1', target: '2', animated: true, style: { stroke: '#3B82F6', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#3B82F6' } },
  { id: 'e2-3', source: '2', target: '3', animated: true, style: { stroke: '#8B5CF6', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#8B5CF6' } },
  { id: 'e2-4', source: '2', target: '4', animated: true, style: { stroke: '#F59E0B', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#F59E0B' } },
  { id: 'e2-5', source: '2', target: '5', animated: true, style: { stroke: '#EC4899', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#EC4899' } },
  { id: 'e3-6', source: '3', target: '6', animated: true, style: { stroke: '#10B981', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#10B981' } },
  { id: 'e4-6', source: '4', target: '6', animated: true, style: { stroke: '#10B981', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#10B981' } },
  { id: 'e6-7', source: '6', target: '7', animated: true, style: { stroke: '#06B6D4', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#06B6D4' } },
  { id: 'e5-7', source: '5', target: '7', animated: true, style: { stroke: '#06B6D4', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#06B6D4' } },
  { id: 'e7-8', source: '7', target: '8', animated: true, style: { stroke: '#6366F1', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#6366F1' } },
];
