"use client";

import dynamic from 'next/dynamic';

const RepositoryPrototype = dynamic(() => import('@/components/archive/prototype/RepositoryPrototype'), { ssr: false });

export default function RepositoryPrototypePage() {
  return <RepositoryPrototype />;
}
