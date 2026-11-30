'use client';

import React, { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Node,
  NodeProps,
  Handle,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  buildPipelineNodes,
  PIPELINE_EDGES,
  type PipelineNodeData,
} from './pipelineTopologyData';

function CustomPipelineNode({ data }: NodeProps<Node<PipelineNodeData>>) {
  return (
    <div className="bg-[#161B22] border border-white/10 hover:border-blue-500/50 transition-all rounded-xl p-3 shadow-lg min-w-[200px] cursor-pointer group">
      <Handle type="target" position={Position.Left} className="w-2 h-2 !bg-blue-500" />
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[10px] font-mono text-gray-400 font-bold uppercase tracking-wider">
          {data.title}
        </span>
        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${data.badgeColor}`}>
          {data.badge}
        </span>
      </div>
      <p className="text-xs font-semibold text-white group-hover:text-blue-400 transition-colors">
        {data.subtitle}
      </p>
      <div className="mt-2 pt-2 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-gray-400">
        <span>Metric</span>
        <span className="text-emerald-400 font-bold">{data.metric}</span>
      </div>
      <Handle type="source" position={Position.Right} className="w-2 h-2 !bg-blue-500" />
    </div>
  );
}

const nodeTypes = { pipelineNode: CustomPipelineNode };

interface PipelineFlowGraphProps {
  onNodeClick?: (filterKey: string) => void;
  activeFilter?: string;
  todayQuotaUsage?: number;
}

export default function PipelineFlowGraph({
  onNodeClick,
  activeFilter,
  todayQuotaUsage = 0,
}: PipelineFlowGraphProps) {
  void activeFilter;
  const nodes = useMemo(() => buildPipelineNodes(todayQuotaUsage), [todayQuotaUsage]);

  return (
    <div className="w-full h-64 sm:h-72 lg:h-80 bg-[#0B0F13] border border-white/10 rounded-2xl overflow-hidden relative shadow-xl">
      <div className="absolute top-3 left-4 z-10 flex items-center gap-2">
        <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
        <span className="text-[11px] font-mono font-bold text-gray-300">
          Live Topological Dataflow Engine (Interactive)
        </span>
      </div>
      <ReactFlow
        nodes={nodes}
        edges={PIPELINE_EDGES}
        nodeTypes={nodeTypes}
        fitView
        colorMode="dark"
        nodesDraggable={false}
        nodesConnectable={false}
        onNodeClick={(_, node) => onNodeClick && onNodeClick(String(node.data?.filterKey ?? ''))}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#161B22" gap={16} size={1} />
        <Controls
          showInteractive={false}
          className="!bg-[#161B22] !border-white/10 [&>button]:!bg-[#161B22] [&>button]:!border-white/10 [&>button]:!fill-slate-200 [&>button:hover]:!bg-[#21262d] [&>button>svg]:!fill-slate-200 shadow-xl"
        />
      </ReactFlow>
    </div>
  );
}
