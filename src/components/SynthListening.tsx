import type { Source, SynthAudio } from "../types/content";
import { useAppState } from "../hooks/useAppState";
import { fmt } from "../i18n";
import { Card } from "./ui";

/**
 * Listening practice with machine voices. The player is always labelled as
 * practice (not exam audio); the transcript is revealed only after checking.
 */
export function SynthListening({ audio, checked, source }: { audio: SynthAudio; checked: boolean; source: Source }) {
  const { t } = useAppState();
  const src = `${import.meta.env.BASE_URL}${audio.file}`;
  const voices = [...new Set(Object.values(audio.voices))].join(", ");
  const name = (id: string) => audio.speakerNames?.[id] ?? id;
  return (
    <div data-testid="synth-audio">
      <Card className="space-y-3 border-l-4 border-l-brand-600">
        <h2 className="text-lg font-semibold">{t.synthListening.title}</h2>
        <audio controls preload="none" src={src} className="w-full" data-testid="synth-audio-player">
          <a href={src}>{t.narration.download}</a>
        </audio>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {fmt(t.synthListening.practice, { voices })}{" "}
          {source.kind === "adapted" ? fmt(t.synthListening.originAdapted, { source: source.name }) : t.synthListening.originOriginal}{" "}
          {audio.listenedBy
            ? fmt(t.narration.listened, { who: audio.listenedBy, date: audio.listenedAt ?? "" })
            : t.narration.notListened}
        </p>
        {checked ? (
          <details data-testid="transcript">
            <summary className="cursor-pointer font-medium">{t.synthListening.transcript}</summary>
            <div className="mt-2 space-y-1" lang="et">
              {audio.script.map((line, i) => (
                <p key={i}>
                  <strong>{name(line.speaker)}:</strong> {line.text}
                </p>
              ))}
            </div>
          </details>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-400" data-testid="transcript-hidden">{t.synthListening.transcriptAfter}</p>
        )}
      </Card>
    </div>
  );
}
