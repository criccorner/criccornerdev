import { useEffect, useState } from "react";
import { recordAndCountViews, readViews } from "./store";

// count: true = this visit counts as a view (scorecard); false = only show the total (scoring screen).
// While `live`, the total refreshes every 20 seconds so the scorer and viewers see it grow.
export function useViews(matchId, { count = false, live = false } = {}) {
  const [views, setViews] = useState(null);
  useEffect(() => {
    let alive = true;
    (count ? recordAndCountViews(matchId) : readViews(matchId)).then((n) => { if (alive && n != null) setViews(n); });
    return () => { alive = false; };
  }, [matchId, count]);
  useEffect(() => {
    if (!live || !matchId) return undefined;
    const t = setInterval(() => { readViews(matchId).then((n) => { if (n != null) setViews(n); }); }, 20000);
    return () => clearInterval(t);
  }, [matchId, live]);
  return views;
}
