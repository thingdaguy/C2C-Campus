'use client';

import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';

interface EChartBoxProps {
  option: echarts.EChartsOption;
  height?: number;
  onChartClick?: (params: unknown) => void;
  className?: string;
}

export function EChartBox({
  option,
  height = 280,
  onChartClick,
  className = '',
}: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el);
    chartRef.current = instance;

    const ro = new ResizeObserver(() => {
      instance.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance) return;
    instance.setOption(option, true);
  }, [option]);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance || !onChartClick) return;
    instance.off('click');
    instance.on('click', onChartClick);
    return () => {
      instance.off('click');
    };
  }, [onChartClick]);

  return (
    <div
      ref={containerRef}
      style={{ height: `${height}px` }}
      className={`w-full ${className}`}
    />
  );
}
