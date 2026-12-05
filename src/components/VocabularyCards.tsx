import { useState } from 'react';
import { useAppState } from '../hooks/useAppState';
import { Button, Card, ExternalLink } from './ui';
import { vocabularyCards } from '../services/content/vocabularyCards';
import { topics } from '../services/content';
import { loc } from '../i18n';
import { sonaveebUrl } from '../services/links';
import { loadDictionary, saveDictionary, clearDictionary } from '../services/storage/dictionary';

const labels = {
  et: { title: 'Sõnavarakaardid', note: 'Esialgne õppematerjal. Tõlked ja näited vajavad keeletoimetaja kontrolli.', all: 'Kõik sõnad', mine: 'Minu sõnastik', topic: 'Teema', allTopics: 'Kõik teemad', reveal: 'Näita tõlget', hide: 'Peida tõlge', add: 'Lisa sõnastikku', remove: 'Eemalda sõnastikust', next: 'Järgmine', prev: 'Eelmine', empty: 'Selles valikus pole kaarte.', clear: 'Tühjenda isiklik sõnastik', confirm: 'Kinnita sõnastiku kustutamine', cancel: 'Loobu', warning: 'Kõik salvestatud sõnad kustutatakse jäädavalt.', failed: 'Sõnastikku ei õnnestunud salvestada. Muudatused kehtivad ainult selle külastuse ajal.' },
  ru: { title: 'Карточки слов', note: 'Предварительные материалы. Переводы и примеры ещё не проверены редактором.', all: 'Все слова', mine: 'Мой словарь', topic: 'Тема', allTopics: 'Все темы', reveal: 'Показать перевод', hide: 'Скрыть перевод', add: 'Добавить в словарь', remove: 'Удалить из словаря', next: 'Следующая', prev: 'Предыдущая', empty: 'В этой подборке нет карточек.', clear: 'Очистить личный словарь', confirm: 'Подтвердить очистку словаря', cancel: 'Отмена', warning: 'Все сохранённые слова будут удалены безвозвратно.', failed: 'Не удалось сохранить словарь. Изменения действуют только во время текущего посещения.' },
};
export function VocabularyCards() {
  const { lang } = useAppState();
  const t = labels[lang];
  const [initial] = useState(loadDictionary);
  const [saved, setSaved] = useState(initial.ids);
  const [storageOk, setStorageOk] = useState(initial.status === 'ok');
  const [confirming, setConfirming] = useState(false);
  const [mine, setMine] = useState(false);
  const [topic, setTopic] = useState('all');
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const list = vocabularyCards.filter(c => (topic === 'all' || c.topic === topic) && (!mine || saved.includes(c.id)));
  const current = list[Math.min(index, Math.max(0, list.length - 1))];
  const reset = () => { setIndex(0); setRevealed(false); };
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id];
    setSaved(next);
    setStorageOk(saveDictionary(next));
    if (mine) reset();
  }
  function clear() {
    const ok = clearDictionary();
    setStorageOk(ok);
    if (ok) { setSaved([]); reset(); }
    setConfirming(false);
  }
  return (
    <section aria-labelledby="vocab-heading" className="space-y-3">
      <h2 id="vocab-heading" className="text-xl font-semibold">{t.title}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300">{t.note}</p>
      {!storageOk && <p role="status">{t.failed}</p>}
      {!confirming ? <Button variant="secondary" onClick={() => setConfirming(true)}>{t.clear}</Button> : (
        <div className="space-y-2">
          <p role="alert">{t.warning}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={clear}>{t.confirm}</Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>{t.cancel}</Button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" aria-pressed={!mine} onClick={() => { setMine(false); reset(); }}>{t.all}</Button>
        <Button variant="secondary" aria-pressed={mine} onClick={() => { setMine(true); reset(); }}>{t.mine} ({vocabularyCards.filter(c => saved.includes(c.id)).length})</Button>
        <label className="flex flex-col gap-1">{t.topic}
          <select className="min-h-11 rounded border p-2 dark:bg-slate-900" value={topic} onChange={e => { setTopic(e.target.value); reset(); }}>
            <option value="all">{t.allTopics}</option>
            {topics.filter(tp => vocabularyCards.some(c => c.topic === tp.id)).map(tp => <option key={tp.id} value={tp.id}>{loc(tp.name, lang)}</option>)}
          </select>
        </label>
      </div>
      {current ? <Card className="space-y-4">
        <p className="text-sm" aria-live="polite">{Math.min(index, list.length - 1) + 1} / {list.length}</p>
        <h3 lang="et" className="text-2xl font-bold">{current.lemma}</h3>
        <p lang="et">{current.example.et}</p>
        <Button variant="secondary" aria-expanded={revealed} onClick={() => setRevealed(!revealed)}>{revealed ? t.hide : t.reveal}</Button>
        {revealed && <div lang="ru" className="space-y-1"><p className="font-semibold">{current.translation}</p><p>{current.example.ru}</p></div>}
        <div><ExternalLink href={sonaveebUrl(current.lemma)}>Sõnaveeb</ExternalLink></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => toggle(current.id)}>{saved.includes(current.id) ? t.remove : t.add}</Button>
          <Button variant="secondary" disabled={index === 0} onClick={() => { setIndex(i => i - 1); setRevealed(false); }}>{t.prev}</Button>
          <Button disabled={index >= list.length - 1} onClick={() => { setIndex(i => i + 1); setRevealed(false); }}>{t.next}</Button>
        </div>
      </Card> : <Card>{t.empty}</Card>}
    </section>
  );
}
