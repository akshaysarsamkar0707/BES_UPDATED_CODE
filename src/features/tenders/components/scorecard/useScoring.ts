import { useCallback, useEffect } from "react";

import { useTokenStore } from '@/store/tokenStore';
import { type ScoringAction, useBidScoringStore } from "../../services/bidders/bidScoringStore";
import { isScoringFrozen } from './scorecard.utils';

/** A tender's evaluation, kept current while the server is working on it. */
export const useScoring = (tenderDocumentId: string | null | undefined) => {
  const token = useTokenStore((state) => state.accessToken);
  const stored = useBidScoringStore((state) => state.data);
  const busy = useBidScoringStore((state) => state.busy);
  const error = useBidScoringStore((state) => state.error);
  const fetchScoring = useBidScoringStore((state) => state.fetchScoring);
  const change = useBidScoringStore((state) => state.change);

  const id = tenderDocumentId ? String(tenderDocumentId) : "";
  const data = stored && String(stored.tenderDocumentId) === id ? stored : null;
  const running = data?.job.status === "RUNNING";

  const load = useCallback(() => {
    if (id) fetchScoring(id, token);
  }, [fetchScoring, id, token]);

  useEffect(load, [load]);

  // The server does the work; the screen only asks how far it has got.
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(load, 4000);
    return () => window.clearInterval(timer);
  }, [load, running]);

  const act = useCallback(
    (action: ScoringAction, method: "POST" | "PUT" = "POST", body?: unknown) =>
      change(action, method, id, token, body),
    [change, id, token]
  );

  return {
    data,
    token,
    error,
    busy,
    running,
    // Nothing can be changed while this is true.
    frozen: isScoringFrozen(data, busy),
    load,
    act,
  };
};
