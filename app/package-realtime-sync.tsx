"use client";

import { useLiveQuery } from "@neon/realtime-react";
import type { SealedLiveQuery } from "@neon/realtime/client";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { RealtimeReadyContext } from "./realtime-root";

type PackageSignal = { id: string };
type PackageReference = { id: string };
type Connection = "connecting" | "live" | "stale" | "error" | "unavailable";

export default function PackageRealtimeSync({
  userId,
  packages,
  loading,
  onPackagesChanged,
}: {
  userId: string;
  packages: PackageReference[];
  loading: boolean;
  onPackagesChanged: () => void;
}) {
  const realtimeReady = useContext(RealtimeReadyContext);
  const [sealed, setSealed] = useState<{ userId: string; query: SealedLiveQuery<PackageSignal> } | null>(null);
  const [connection, setConnection] = useState<Connection>(process.env.NEXT_PUBLIC_NEON_REALTIME_URL ? "connecting" : "unavailable");
  const redirected = useRef(false);
  const sealedQuery = sealed?.userId === userId ? sealed.query : null;

  const fetchSealedQuery = useCallback(async () => {
    const response = await fetch("/api/packages/live-query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
      cache: "no-store",
    });
    if (response.status === 401) {
      if (!redirected.current) {
        redirected.current = true;
        window.location.assign(new URL("/sign-in", window.location.origin));
      }
      throw new Error("La sesión ha cambiado.");
    }
    if (!response.ok) throw new Error("No se pudo iniciar la suscripción.");
    return (await response.json()) as SealedLiveQuery<PackageSignal>;
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    if (!process.env.NEXT_PUBLIC_NEON_REALTIME_URL) return () => { cancelled = true; };
    if (!realtimeReady) return () => { cancelled = true; };
    void fetchSealedQuery().then(
      (query) => {
        if (!cancelled) setSealed({ userId, query });
      },
      () => {
        if (!cancelled) setConnection("unavailable");
      },
    );
    return () => { cancelled = true; };
  }, [fetchSealedQuery, realtimeReady, userId]);

  const onChanged = useCallback(() => {
    onPackagesChanged();
  }, [onPackagesChanged]);

  if (!process.env.NEXT_PUBLIC_NEON_REALTIME_URL || !realtimeReady || !sealedQuery) {
    return null;
  }

  return (
    <LivePackageSubscription
      key={sealedQuery.queryFingerprint}
      sealedQuery={sealedQuery}
      fetchSealedQuery={fetchSealedQuery}
      packages={packages}
      loading={loading}
      onPackagesChanged={onChanged}
      onConnectionChange={setConnection}
      connection={connection}
    />
  );
}

function LivePackageSubscription({
  sealedQuery,
  fetchSealedQuery,
  packages,
  loading,
  onPackagesChanged,
  onConnectionChange,
  connection,
}: {
  sealedQuery: SealedLiveQuery<PackageSignal>;
  fetchSealedQuery: () => Promise<SealedLiveQuery<PackageSignal>>;
  packages: PackageReference[];
  loading: boolean;
  onPackagesChanged: () => void;
  onConnectionChange: (connection: Connection) => void;
  connection: Connection;
}) {
  // Keep the first capability stable; renewals must use the exact same query.
  const [query] = useState(sealedQuery);
  const initialSnapshotCompared = useRef(false);
  const refreshQuery = useCallback(() => fetchSealedQuery(), [fetchSealedQuery]);
  const { data, status, utils } = useLiveQuery(query, { refreshQuery });

  useEffect(() => utils.onUpdate((update) => {
    if (update.type === "changes") onPackagesChanged();
  }), [utils, onPackagesChanged]);

  useEffect(() => {
    if (data === undefined || loading || initialSnapshotCompared.current) return;
    initialSnapshotCompared.current = true;
    const liveIds = data.map((item) => item.id).join("\u0000");
    const loadedIds = packages.map((item) => item.id).join("\u0000");
    if (liveIds !== loadedIds) onPackagesChanged();
  }, [data, loading, onPackagesChanged, packages]);

  useEffect(() => {
    if (status === "live") onConnectionChange("live");
    else if (status === "stale") onConnectionChange("stale");
    else if (status === "error" || status === "closed") onConnectionChange("error");
    else onConnectionChange("connecting");
  }, [status, onConnectionChange]);

  return null;
}
