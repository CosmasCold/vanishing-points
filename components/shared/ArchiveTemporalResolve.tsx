"use client";
import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { TemporalEdgeResolvePass } from './TemporalEdgeResolve';

/**
 * ArchiveTemporalResolve component injects the TemporalEdgeResolvePass into the post-processing chain.
 * It supports an optional global flag `__disableArchiveTemporalResolve` to bypass the pass for debugging.
 */
export default function ArchiveTemporalResolve() {
  // Optional debug flag to completely disable the temporal resolve pass.
  if (typeof window !== 'undefined' && (window as any).__disableArchiveTemporalResolve) {
    return null;
  }

  const camera = useThree(state => state.camera);
  const pass = useMemo(() => new TemporalEdgeResolvePass(camera), [camera]);

  // Clean up the pass when the component unmounts.
  useEffect(() => () => pass.dispose(), [pass]);

  return <primitive object={pass} dispose={null} />;
}
