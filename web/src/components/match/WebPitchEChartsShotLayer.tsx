'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { init, use as registerEChartsModules, type ECharts, type EChartsCoreOption as EChartsOption } from 'echarts/core';
import { EffectScatterChart, LinesChart, ScatterChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { WebPitchPlay } from './WebPitchRadar';
import { mapPitchCoordinates, resolveShotOutcome } from './WebPitchShotMapOverlay';
import { calculateShotXg } from './WebPitchXgHelper';

// Tree-shaken ECharts: register only what the shot map renders (keeps the chunk under budget).
registerEChartsModules([EffectScatterChart, LinesChart, ScatterChart, GridComponent, TooltipComponent, CanvasRenderer]);

interface WebPitchEChartsShotLayerProps {
  plays: WebPitchPlay[];
  selectedPlay: WebPitchPlay | null;
  onSelectPlay: (play: WebPitchPlay | null) => void;
  homeColor: string;
  awayColor: string;
  homeTeam: string;
}

interface ShotPointNode {
  play: WebPitchPlay;
  isHome: boolean;
  dx: number;
  dy: number;
  tx: number;
  ty: number;
  outcome: { label: string; color: string; priority: number };
  xg: number;
  size: number;
}

function buildShotPointNodes(plays: WebPitchPlay[], homeTeam: string): ShotPointNode[] {
  const raw = plays.filter((p): p is WebPitchPlay & { x_percent: number; y_percent: number } => {
    const t = (p.type_text || p.type || '').toLowerCase();
    const txt = (p.text || '').toLowerCase();
    const isShotLike = t.includes('shot') || t.includes('goal') || t.includes('attempt') || t.includes('save') || txt.includes('saved');
    return isShotLike && p.x_percent != null && p.y_percent != null;
  });

  const nodes: ShotPointNode[] = raw.map((p) => {
    const isHome = p.side === 'home' ? true : p.side === 'away' ? false : Boolean(p.team_name?.toLowerCase().includes(homeTeam.toLowerCase()));
    const { ox, oy } = mapPitchCoordinates(p.x_percent, p.y_percent, false);
    const tx = p.target_x != null ? 2 + (p.target_x / 100) * 101 : isHome ? 102.5 : 2.5;
    const ty = p.target_y != null ? 2 + (p.target_y / 100) * 64 : 34.0;
    const outcome = resolveShotOutcome(p);
    const xg = p.xg ?? calculateShotXg(p, isHome);
    const size = Math.max(11, Math.min(22, 9 + xg * 18));
    return { play: p, isHome, dx: ox, dy: oy, tx, ty, outcome, xg, size };
  });

  for (let i = 0; i < nodes.length; i++) {
    const cluster = [nodes[i]];
    for (let j = i + 1; j < nodes.length; j++) {
      if (Math.hypot(nodes[i].dx - nodes[j].dx, nodes[i].dy - nodes[j].dy) < 2.2) cluster.push(nodes[j]);
    }
    if (cluster.length > 1) {
      cluster.forEach((item, cIdx) => {
        const angle = (2 * Math.PI * cIdx) / cluster.length - Math.PI / 2;
        item.dx = Math.max(3, Math.min(102, item.dx + 1.8 * Math.cos(angle)));
        item.dy = Math.max(4, Math.min(64, item.dy + 1.8 * Math.sin(angle)));
      });
    }
  }
  return nodes;
}

export default function WebPitchEChartsShotLayer({
  plays,
  selectedPlay,
  onSelectPlay,
  homeColor,
  awayColor,
  homeTeam,
}: WebPitchEChartsShotLayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);
  const onSelectRef = useRef(onSelectPlay);
  const nodes = useMemo(() => buildShotPointNodes(plays, homeTeam), [plays, homeTeam]);
  const nodesRef = useRef<ShotPointNode[]>(nodes);
  const selectedIdRef = useRef<string | null>(selectedPlay?.id ?? null);

  useEffect(() => {
    onSelectRef.current = onSelectPlay;
    selectedIdRef.current = selectedPlay?.id ?? null;
    nodesRef.current = nodes;
  }, [onSelectPlay, selectedPlay?.id, nodes]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = init(el, undefined, { renderer: 'canvas' });
    chartRef.current = chart;

    chart.on('click', (params: { name?: string }) => {
      if (!params.name) return;
      const hit = nodesRef.current.find((n) => n.play.id === params.name)?.play;
      if (!hit) return;
      if (selectedIdRef.current === hit.id) {
        onSelectRef.current(null);
      } else {
        onSelectRef.current(hit);
      }
    });

    chart.getZr().on('click', (ev) => {
      if (!ev.target) {
        onSelectRef.current(null);
      }
    });

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const selectedNode = nodes.find((n) => n.play.id === selectedPlay?.id) || null;
    const scatterData = nodes.map((n) => {
      const isSelected = n.play.id === selectedPlay?.id;
      const border = n.isHome ? homeColor : awayColor;
      return {
        name: n.play.id,
        value: [n.dx, n.dy],
        symbolSize: isSelected ? n.size + 4 : n.size,
        itemStyle: {
          color: n.outcome.color,
          borderColor: isSelected ? '#FFFFFF' : border,
          borderWidth: isSelected ? 2.5 : 1.5,
          opacity: selectedPlay && !isSelected ? 0.55 : 0.95,
          shadowBlur: n.outcome.label === 'Goal' || isSelected ? 12 : 4,
          shadowColor: n.outcome.color,
        },
      };
    });

    const option: EChartsOption = {
      animationDurationUpdate: 320,
      animationEasingUpdate: 'cubicOut',
      grid: { left: 0, right: 0, top: 0, bottom: 0, containLabel: false },
      xAxis: { type: 'value', min: 0, max: 105, show: false },
      yAxis: { type: 'value', min: 0, max: 68, inverse: true, show: false },
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: 'rgba(10, 10, 14, 0.94)',
        borderColor: 'rgba(255, 255, 255, 0.16)',
        textStyle: { color: '#FFFFFF', fontSize: 12 },
        formatter: (params: unknown) => {
          const name = (params as { name?: string })?.name;
          const item = nodes.find((n) => n.play.id === name)?.play;
          if (!item) return '';
          const outcome = resolveShotOutcome(item).label;
          return `<div style="font-weight:700">${item.clock} • ${item.player || 'Player'}</div><div>${outcome} • Tap dot for details</div>`;
        },
      },
      series: [
        {
          type: 'lines',
          coordinateSystem: 'cartesian2d',
          zlevel: 2,
          effect: {
            show: true,
            period: 1.6,
            trailLength: 0.35,
            symbol: 'circle',
            symbolSize: 5,
            color: '#FFFFFF',
          },
          lineStyle: {
            color: selectedNode ? selectedNode.outcome.color : '#DFFF00',
            width: 2.2,
            opacity: 0.85,
            curveness: 0.06,
            type: 'dashed',
          },
          data: selectedNode ? [{ coords: [[selectedNode.dx, selectedNode.dy], [selectedNode.tx, selectedNode.ty]] }] : [],
        },
        {
          type: 'effectScatter',
          coordinateSystem: 'cartesian2d',
          zlevel: 3,
          rippleEffect: { brushType: 'stroke', scale: 2.6, period: 2.2 },
          symbolSize: selectedNode ? selectedNode.size + 4 : 14,
          itemStyle: { color: selectedNode?.outcome.color || '#DFFF00' },
          data: selectedNode ? [{ name: selectedNode.play.id, value: [selectedNode.dx, selectedNode.dy] }] : [],
        },
        {
          type: 'scatter',
          coordinateSystem: 'cartesian2d',
          zlevel: 4,
          cursor: 'pointer',
          data: scatterData,
        },
      ],
    };
    chart.setOption(option, true);
  }, [nodes, selectedPlay, homeColor, awayColor]);

  return <div ref={containerRef} className="absolute inset-0 w-full h-full z-10" />;
}
