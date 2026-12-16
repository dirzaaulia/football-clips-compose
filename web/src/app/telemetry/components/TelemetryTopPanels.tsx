'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { QuotaGaugeCard } from './QuotaGaugeCard';
import type { QuotaStatus } from '../types';

const PipelineFlowGraph = dynamic(() => import('./PipelineFlowGraph'), { ssr: false });

interface TelemetryTopPanelsProps {
  quota?: QuotaStatus;
  showFlow: boolean;
  onNodeClick: (key: string) => void;
}

/** Quota card with the pipeline flow graph directly beneath it. */
export function TelemetryTopPanels({ quota, showFlow, onNodeClick }: TelemetryTopPanelsProps) {
  return (
    <>
      {quota && <QuotaGaugeCard quota={quota} />}
      {showFlow && <PipelineFlowGraph todayQuotaUsage={quota?.hits_today ?? 0} onNodeClick={onNodeClick} />}
    </>
  );
}
