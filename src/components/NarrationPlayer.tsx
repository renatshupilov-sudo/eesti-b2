import type { Narration } from "../types/content";
import { useAppState } from "../hooks/useAppState";
import { fmt } from "../i18n";
import { Card } from "./ui";

/**
 * Plays the synthetic narration of a reading passage. Always labelled as a
 * machine voice (not exam audio), with who checked it by ear, if anyone.
 */
export function NarrationPlayer({ narration }: { narration: Narration }) {
  const { t } = useAppState();
  const src = `${import.meta.env.BASE_URL}${narration.file}`;
  return (
    <div data-testid="narration">
      <Card className="space-y-2">
        <h2 className="text-lg font-semibold">{t.narration.title}</h2>
        <audio controls preload="none" src={src} className="w-full" data-testid="narration-audio">
          <a href={src}>{t.narration.download}</a>
        </audio>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {fmt(t.narration.synthetic, { voice: narration.voice })}{" "}
          {narration.listenedBy
            ? fmt(t.narration.listened, { who: narration.listenedBy, date: narration.listenedAt ?? "" })
            : t.narration.notListened}
        </p>
      </Card>
    </div>
  );
}
