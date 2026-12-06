import type { Audio } from "../types/content";
import { useAppState } from "../hooks/useAppState";
import { fmt } from "../i18n";
import { Card } from "./ui";

/**
 * Where to listen: a link to the ERR page (opens in a new tab) and the segment.
 * No embedded player until ERR's embedding terms are verified.
 */
export function AudioSource({ audio }: { audio: Audio }) {
  const { t } = useAppState();
  const times = { start: audio.start, end: audio.end };
  return (
    <div data-testid="audio-source">
      <Card className="space-y-2 border-l-4 border-l-brand-600">
        <h2 className="text-lg font-semibold">{t.kuulamine.listenTitle}</h2>
        <p lang="et" className="font-medium">
          {audio.programme} · {t.kuulamine.aired} {audio.aired} ·{" "}
          {fmt(t.kuulamine.segment, times)}
        </p>
        <p>{fmt(t.kuulamine.howTo, times)}</p>
        <a
          href={audio.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 font-semibold text-white hover:bg-brand-700"
        >
          {t.kuulamine.open} ↗
        </a>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {audio.listenedBy
            ? fmt(t.kuulamine.listened, {
                who: audio.listenedBy,
                date: audio.listenedAt ?? "",
              })
            : t.kuulamine.notListened}
        </p>
      </Card>
    </div>
  );
}
