"use client";

import { createRealtimeClient } from "@neon/realtime/client";
import { RealtimeProvider } from "@neon/realtime-react";
import { createContext, startTransition, useEffect, useState, type ReactNode } from "react";

export const RealtimeReadyContext = createContext(false);

export default function RealtimeRoot({ children }: { children: ReactNode }) {
  const url = process.env.NEXT_PUBLIC_NEON_REALTIME_URL;
  if (!url) return children;
  return <ConnectedRealtimeRoot url={url}>{children}</ConnectedRealtimeRoot>;
}

function ConnectedRealtimeRoot({ url, children }: { url: string; children: ReactNode }) {
  const [client, setClient] = useState<ReturnType<typeof createRealtimeClient> | null>(null);
  useEffect(() => {
    const realtimeClient = createRealtimeClient({ url });
    startTransition(() => setClient(realtimeClient));
  }, [url]);
  return client
    ? <RealtimeReadyContext.Provider value={true}><RealtimeProvider client={client}>{children}</RealtimeProvider></RealtimeReadyContext.Provider>
    : <RealtimeReadyContext.Provider value={false}>{children}</RealtimeReadyContext.Provider>;
}
