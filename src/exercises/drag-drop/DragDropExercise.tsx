import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { parseGapText } from '../../engine/gapText';
import { slotKey } from '../../engine/evaluate';
import { shuffle } from '../../utils/shuffle';
import { useAppState } from '../../hooks/useAppState';
import { fmt } from '../../i18n';
import { cx } from '../../components/ui';
import { bankChips, emptyPlacement, place, removeFromGap, returnChip, type Chip, type Placement } from './placement';

const DRAG_THRESHOLD = 6;

interface DragState {
  chip: Chip;
  pointerId: number;
  startX: number;
  startY: number;
  active: boolean;
}

/**
 * Drag and drop with three equivalent input methods:
 * 1. pointer drag (mouse, touch, pen) — implemented with Pointer Events,
 *    because native HTML5 drag-and-drop does not work reliably on phones;
 * 2. tap/click a word, then tap/click a gap;
 * 3. keyboard: Tab to a word, Enter/Space to pick it, Tab to a gap, Enter/Space to place.
 */
export function DragDropExercise({ exercise, responses, onChange, checked, results, seed }: ExerciseViewProps<'drag-drop'>) {
  const { t } = useAppState();
  const chips = useMemo<Chip[]>(() => {
    const words = [...exercise.items.flatMap((i) => i.gaps.map((g) => g.answers[0] as string)), ...exercise.distractors];
    return shuffle(words.map((word, i) => ({ id: `c${i}`, word })), seed);
  }, [exercise, seed]);

  const [placement, setPlacement] = useState<Placement>(() => {
    let restored = emptyPlacement();
    for (const item of exercise.items) for (const gap of item.gaps) {
      const key = slotKey(item.id, gap.id);
      const chip = chips.find(c => c.word === responses[key] && !Object.values(restored.gaps).includes(c.id));
      if (chip) restored = place(restored, chip.id, key);
    }
    return restored;
  });
  const [selected, setSelected] = useState<string | null>(null);
  /** Ghost shown while dragging. The live drag state is kept in a ref so window listeners see it immediately. */
  const [ghost, setGhost] = useState<{ chip: Chip; x: number; y: number } | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const placementRef = useRef(placement);
  placementRef.current = placement;
  const suppressClick = useRef(false);

  const chipById = useCallback((id: string | undefined) => chips.find((c) => c.id === id), [chips]);

  const commit = (next: Placement) => {
    // Report every gap whose content changed, then store the new placement.
    const prev = placementRef.current;
    const keys = new Set([...Object.keys(prev.gaps), ...Object.keys(next.gaps)]);
    for (const k of keys) {
      if (prev.gaps[k] !== next.gaps[k]) onChange(k, chipById(next.gaps[k])?.word ?? null);
    }
    placementRef.current = next;
    setPlacement(next);
  };
  const commitRef = useRef(commit);
  commitRef.current = commit;

  const onGapActivate = (gapKey: string) => {
    if (checked) return;
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (selected) {
      commit(place(placement, selected, gapKey));
      setSelected(null);
    } else if (placement.gaps[gapKey]) {
      commit(removeFromGap(placement, gapKey));
    }
  };

  const onChipClick = (chipId: string) => {
    if (checked) return;
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    setSelected((s) => (s === chipId ? null : chipId));
  };

  // ---- pointer drag ------------------------------------------------------
  // Listeners live on window so the drag keeps working when the pointer
  // leaves the word, on mouse and touch alike.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      if (!d.active && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > DRAG_THRESHOLD) {
        d.active = true;
        setSelected(null);
      }
      if (d.active) {
        e.preventDefault();
        setGhost({ chip: d.chip, x: e.clientX, y: e.clientY });
      }
    };
    const onUp = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      dragRef.current = null;
      setGhost(null);
      if (!d.active) return; // a plain tap: handled by onClick
      suppressClick.current = true;
      // The click that may follow a drag is swallowed; clear the flag afterwards in case none comes.
      window.setTimeout(() => (suppressClick.current = false), 0);
      const target = document.elementFromPoint(e.clientX, e.clientY);
      const gapEl = target?.closest<HTMLElement>('[data-gap-key]');
      const bankEl = target?.closest<HTMLElement>('[data-word-bank]');
      const current = placementRef.current;
      if (gapEl?.dataset.gapKey) commitRef.current(place(current, d.chip.id, gapEl.dataset.gapKey));
      else if (bankEl) commitRef.current(returnChip(current, d.chip.id));
      // Dropped elsewhere: nothing changes, the word stays where it was.
    };
    const onCancel = () => {
      dragRef.current = null;
      setGhost(null);
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, []);

  const dragHandlers = (chip: Chip) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (checked || (e.pointerType === 'mouse' && e.button !== 0)) return;
      dragRef.current = { chip, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, active: false };
    },
  });

  let gapNumber = 0;
  const bank = bankChips(chips, placement);
  const selectedChip = chipById(selected ?? undefined);

  return (
    <div className="space-y-6">
      <div className="space-y-3 text-lg leading-[2.6]">
        {exercise.items.map((item) => (
          <p key={item.id}>
            {parseGapText(item.text).map((seg, i) => {
              if (seg.kind === 'text') return <span key={i}>{seg.value}</span>;
              gapNumber++;
              const key = slotKey(item.id, seg.id);
              const chip = chipById(placement.gaps[key]);
              const status = results?.get(key)?.status;
              const label = chip ? fmt(t.dnd.gapFilled, { n: gapNumber, word: chip.word }) : fmt(t.dnd.gapEmpty, { n: gapNumber });
              return (
                <button
                  key={i}
                  type="button"
                  data-gap-key={key}
                  data-testid={`gap-${key}`}
                  aria-label={status ? `${label} — ${t.exercise[status]}` : label}
                  disabled={checked}
                  onClick={() => onGapActivate(key)}
                  {...(chip && !checked ? dragHandlers(chip) : {})}
                  className={cx(
                    'mx-1 inline-flex min-h-10 min-w-24 touch-none select-none items-center justify-center rounded-lg border-2 px-2 align-middle text-base font-semibold leading-tight',
                    status
                      ? statusClasses(status)
                      : chip
                        ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-slate-800 dark:text-sky-200'
                        : selected
                          ? 'border-dashed border-brand-500 bg-white dark:bg-slate-900'
                          : 'border-dashed border-slate-400 bg-white dark:border-slate-500 dark:bg-slate-900',
                  )}
                >
                  {status && <span aria-hidden="true" className="mr-1">{statusMark(status)}</span>}
                  {chip?.word ?? <span aria-hidden="true" className="text-slate-400">{gapNumber}</span>}
                </button>
              );
            })}
          </p>
        ))}
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-300">{t.dnd.bank}</h3>
        <p className="mb-2 text-sm text-slate-600 dark:text-slate-400">{t.dnd.bankHelp}</p>
        <div
          data-word-bank
          data-testid="word-bank"
          className="flex min-h-16 flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-700 dark:bg-slate-800/60"
        >
          {bank.length === 0 && <span className="text-sm text-slate-500">{t.dnd.empty}</span>}
          {bank.map((chip) => (
            <button
              key={chip.id}
              type="button"
              data-chip={chip.word}
              aria-pressed={selected === chip.id}
              disabled={checked}
              onClick={() => onChipClick(chip.id)}
              onKeyDown={(e) => e.key === 'Escape' && setSelected(null)}
              {...dragHandlers(chip)}
              className={cx(
                'min-h-11 touch-none select-none rounded-lg border-2 px-3 text-base font-medium shadow-sm',
                selected === chip.id
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-slate-300 bg-white hover:border-brand-500 dark:border-slate-600 dark:bg-slate-900',
                ghost?.chip.id === chip.id && 'opacity-40',
                checked ? 'cursor-default opacity-60' : 'cursor-grab',
              )}
            >
              {chip.word}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="mt-2 min-h-5 text-sm text-brand-700 dark:text-sky-300">
          {selectedChip && !checked ? fmt(t.dnd.selected, { word: selectedChip.word }) : ''}
        </p>
      </div>

      {ghost && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 border-brand-600 bg-white px-3 py-2 text-base font-semibold shadow-lg dark:bg-slate-900"
          style={{ left: ghost.x, top: ghost.y }}
        >
          {ghost.chip.word}
        </div>
      )}
    </div>
  );
}
