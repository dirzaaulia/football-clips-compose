'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import MatchDetailClient from '@/components/match/MatchDetailClient';
import MatchCentreSkeleton from '@/components/match/MatchCentreSkeleton';

function MatchRouteResolver() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryId = searchParams.get('id');
  const [pathId, setPathId] = useState<string | null>(null);
  const resolvedId = queryId || pathId;

  useEffect(() => {
    if (queryId) return;
    const timer = setTimeout(() => {
      const match = window.location.pathname.match(/\/match\/([^/?#]+)/);
      if (match && match[1] && match[1] !== 'index' && match[1] !== 'index.html') {
        setPathId(match[1]);
      } else {
        router.replace('/fixtures');
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [queryId, router]);

  if (!resolvedId) {
    return <MatchCentreSkeleton />;
  }

  return <MatchDetailClient initialMatch={null} expectedId={resolvedId} />;
}

export default function GenericMatchFallbackPage() {
  return (
    <Suspense fallback={<MatchCentreSkeleton />}>
      <MatchRouteResolver />
    </Suspense>
  );
}
