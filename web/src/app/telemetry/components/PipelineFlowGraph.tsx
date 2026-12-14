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
    <div className="bg-[#121316] border border-white/10 hover:border-[#DFFF00]/50 transition-all rounded-xl p-3 shadow-lg min-w-[200px] cursor-pointer group">
      <Handle type="target" position={Position.Left} className="w-2 h-2 !bg-[#DFFF00]" />
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs font-tech text-white/60 font-bold uppercase tracking-wider">
          {data.title}
        </span>
        <span className={`text-xs font-bold px-2 py-0.5 rounded ${data.badgeColor}`}>
          {data.badge}
        </span>
      </div>
      <p className="text-xs font-tech font-semibold text-white group-hover:text-[#DFFF00] transition-colors">
        {data.subtitle}
      </p>
      <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-xs font-tech text-white/60">
        <span>Metric</span>
        <span className="text-emerald-400 font-bold">{data.metric}</span>
      </div>
      <Handle type="source" position={Position.Right} className="w-2 h-2 !bg-[#DFFF00]" />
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
    <div className="w-full h-64 sm:h-72 lg:h-80 bg-[#0A0A0C] border border-white/10 rounded-2xl overflow-hidden relative shadow-xl">
      <div className="absolute top-3 left-4 z-10 flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-[#DFFF00]" />
        <span className="text-xs font-tech font-bold text-white/80 uppercase tracking-wider">
          Pipeline Flow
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
        <Background color="#1A1C22" gap={16} size={1} />
        <Controls
          showInteractive={false}
          className="!bg-[#121316] !border-white/10 [&>button]:!bg-[#121316] [&>button]:!border-white/10 [&>button]:!fill-white/80 [&>button:hover]:!bg-[#1A1C22] [&>button>svg]:!fill-white/80 shadow-xl"
        />
      </ReactFlow>
    </div>
  );
}
