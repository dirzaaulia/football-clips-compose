'use client';

import React, { useState } from 'react';
import Image, { ImageProps } from 'next/image';

interface ShimmerImageProps extends Omit<ImageProps, 'onLoad' | 'onError'> {
  containerClassName?: string;
  fallbackIcon?: React.ReactNode;
  fallbackSrc?: string | null;
}

function useShimmerImageState(src: ImageProps['src'], fallbackSrc?: string | null) {
  const [state, setState] = useState({ key: src, loaded: false, useFallback: false, failed: false });
  const same = state.key === src;
  const loaded = same ? state.loaded : false;
  const useFallback = same ? state.useFallback : false;
  const failed = same ? state.failed : false;
  const canFallback = Boolean(fallbackSrc && fallbackSrc !== src && !useFallback);
  const activeSrc = useFallback && fallbackSrc ? fallbackSrc : src;
  const onLoad = () => setState({ key: src, loaded: true, useFallback, failed: false });
  const onError = () =>
    setState(canFallback ? { key: src, loaded: false, useFallback: true, failed: false } : { key: src, loaded: false, useFallback, failed: true });
  return { loaded, failed, activeSrc, onLoad, onError };
}

export default function ShimmerImage({
  src, alt, className = '', containerClassName = '', fallbackIcon, fallbackSrc, fill, width, height, ...rest
}: ShimmerImageProps) {
  const { loaded, failed, activeSrc, onLoad, onError } = useShimmerImageState(src, fallbackSrc);
  const boxStyle = !fill && width && height ? { width, height } : undefined;
  const sizeClass = `${fill ? 'w-full h-full' : ''} ${containerClassName}`;
  if (failed || !activeSrc) {
    return (
      <div className={`relative flex items-center justify-center bg-[#181C20] text-[#64748B] ${sizeClass}`} style={boxStyle}>
        {fallbackIcon || <span className="text-xs font-bold">FC</span>}
      </div>
    );
  }
  return (
    <div className={`relative overflow-hidden ${sizeClass}`} style={boxStyle}>
      {!loaded && <div className="absolute inset-0 z-0 bg-[#141A23] shimmer-effect rounded-[inherit]" />}
      <Image src={activeSrc} alt={alt} fill={fill} width={width} height={height} className={`transition-opacity duration-300 relative z-[1] ${loaded ? 'opacity-100' : 'opacity-0'} ${className}`} onLoad={onLoad} onError={onError} {...rest} />
    </div>
  );
}
