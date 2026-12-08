import type { WritingKind } from './writingTasks';

/**
 * Useful B2 phrases per writing task kind (original, AI-authored, draft).
 * `key` is the lowercase fragment the auto-check looks for in the learner's
 * text to mark a phrase as used; "…" marks the place for the learner's own words.
 */
export interface Phrase {
  et: string;
  ru: string;
  key: string;
}
export interface PhraseGroup {
  title: { et: string; ru: string };
  phrases: Phrase[];
}

const p = (et: string, ru: string, key: string): Phrase => ({ et, ru, key });

const FORMAL: PhraseGroup[] = [
  {
    title: { et: 'Kirja algus', ru: 'Начало письма' },
    phrases: [
      p('Pöördun teie poole seoses …', 'Обращаюсь к вам в связи с …', 'pöördun teie poole'),
      p('Kirjutan teile … asjus.', 'Пишу вам по поводу …', 'kirjutan teile'),
      p('Soovin juhtida teie tähelepanu sellele, et …', 'Хочу обратить ваше внимание на то, что …', 'juhtida teie tähelepanu'),
    ],
  },
  {
    title: { et: 'Probleem', ru: 'Проблема' },
    phrases: [
      p('Viimasel ajal on …', 'В последнее время …', 'viimasel ajal'),
      p('Eriti häirib mind see, et …', 'Особенно мне мешает то, что …', 'häiri'),
      p('Seetõttu ei ole mul võimalik …', 'Поэтому у меня нет возможности …', 'ei ole mul võimalik'),
    ],
  },
  {
    title: { et: 'Ettepanek', ru: 'Предложение' },
    phrases: [
      p('Minu ettepanek oleks …', 'Я бы предложил(а) …', 'minu ettepanek'),
      p('Võiksite kaaluda võimalust …', 'Вы могли бы рассмотреть возможность …', 'võiksite kaaluda'),
      p('Üks võimalik lahendus oleks …', 'Одним из возможных решений было бы …', 'võimalik lahendus'),
    ],
  },
  {
    title: { et: 'Palve ja lõpetus', ru: 'Просьба и завершение' },
    phrases: [
      p('Palun andke mulle teada hiljemalt …', 'Пожалуйста, сообщите мне не позднее …', 'andke mulle teada'),
      p('Ootan teie vastust.', 'Жду вашего ответа.', 'ootan teie vastust'),
      p('Tänan teid tähelepanu eest.', 'Благодарю вас за внимание.', 'tähelepanu eest'),
      p('Lugupidamisega', 'С уважением', 'lugupidamisega'),
    ],
  },
];

const INFORMAL: PhraseGroup[] = [
  {
    title: { et: 'Kirja algus', ru: 'Начало письма' },
    phrases: [
      p('Aitäh kirja eest!', 'Спасибо за письмо!', 'kirja eest'),
      p('Tore oli sinust kuulda!', 'Было приятно получить от тебя весточку!', 'sinust kuulda'),
      p('Vabandust, et ma pole nii kaua kirjutanud.', 'Извини, что так долго не писал(а).', 'kaua kirjuta'),
    ],
  },
  {
    title: { et: 'Jutustamine ja nõu', ru: 'Рассказ и совет' },
    phrases: [
      p('Kujuta ette, …', 'Представь себе, …', 'kujuta ette'),
      p('Mulle meeldib kõige rohkem …', 'Больше всего мне нравится …', 'meeldib kõige rohkem'),
      p('Minu meelest peaksid …', 'По-моему, тебе стоит …', 'minu meelest'),
      p('Kui ma oleksin sinu asemel, …', 'На твоём месте я бы …', 'sinu asemel'),
    ],
  },
  {
    title: { et: 'Lõpetus', ru: 'Завершение' },
    phrases: [
      p('Tule mulle külla!', 'Приезжай ко мне в гости!', 'mulle külla'),
      p('Anna teada, kas sulle sobib.', 'Дай знать, подходит ли тебе.', 'anna teada'),
      p('Kirjuta varsti!', 'Пиши скорее!', 'kirjuta varsti'),
      p('Parimate soovidega', 'С наилучшими пожеланиями', 'parimate soovidega'),
    ],
  },
];

const SUMMARY: PhraseGroup[] = [
  {
    title: { et: 'Andmete kirjeldus', ru: 'Описание данных' },
    phrases: [
      p('Tabel näitab, …', 'Таблица показывает …', 'tabel näitab'),
      p('Tabelist selgub, et …', 'Из таблицы видно, что …', 'tabelist selgub'),
      p('… osakaal kasvas … protsendilt … protsendile.', 'Доля … выросла с … до … процентов.', 'protsendilt'),
      p('… osakaal vähenes … protsendipunkti võrra.', 'Доля … снизилась на … процентных пунктов.', 'protsendipunkti võrra'),
    ],
  },
  {
    title: { et: 'Võrdlus', ru: 'Сравнение' },
    phrases: [
      p('Võrreldes … aastaga …', 'По сравнению с … годом …', 'võrreldes'),
      p('Samal ajal …', 'В то же время …', 'samal ajal'),
      p('Seevastu …', 'Зато / в отличие от этого …', 'seevastu'),
    ],
  },
  {
    title: { et: 'Põhjused ja arvamus', ru: 'Причины и мнение' },
    phrases: [
      p('Üheks võimalikuks põhjuseks võib olla …', 'Одной из возможных причин может быть …', 'võimalikuks põhjuseks'),
      p('Tabel ise põhjusi ei näita.', 'Сама таблица причин не показывает.', 'põhjusi ei näita'),
      p('Minu arvates …', 'По моему мнению, …', 'minu arvates'),
      p('Pean oluliseks, et …', 'Считаю важным, чтобы …', 'pean oluliseks'),
    ],
  },
];

const ARGUMENT: PhraseGroup[] = [
  {
    title: { et: 'Sissejuhatus', ru: 'Вступление' },
    phrases: [
      p('Viimasel ajal arutatakse üha sagedamini, kas …', 'В последнее время всё чаще обсуждают, стоит ли …', 'arutatakse'),
      p('Sellele küsimusele ei ole ühest vastust.', 'На этот вопрос нет однозначного ответа.', 'ühest vastust'),
    ],
  },
  {
    title: { et: 'Argumendid', ru: 'Аргументы' },
    phrases: [
      p('Pooldajate sõnul …', 'По словам сторонников, …', 'pooldaja'),
      p('Vastased leiavad, et …', 'Противники считают, что …', 'vastased'),
      p('Ühelt poolt …, teiselt poolt …', 'С одной стороны, …, с другой стороны, …', 'ühelt poolt'),
      p('Teine oluline argument on …', 'Второй важный аргумент — …', 'oluline argument'),
      p('Samas ei saa unustada, et …', 'Вместе с тем нельзя забывать, что …', 'ei saa unustada'),
    ],
  },
  {
    title: { et: 'Seisukoht ja kokkuvõte', ru: 'Позиция и вывод' },
    phrases: [
      p('Olen seisukohal, et …', 'Я придерживаюсь мнения, что …', 'seisukohal'),
      p('Kokkuvõttes arvan, et …', 'В итоге я считаю, что …', 'kokkuvõt'),
    ],
  },
];

export const PHRASES: Record<WritingKind, PhraseGroup[]> = {
  'poolametlik-kiri': FORMAL,
  'mitteametlik-kiri': INFORMAL,
  'kokkuvote-arvamus': SUMMARY,
  'arutlev-tekst': ARGUMENT,
};

export function usedPhraseKeys(kind: WritingKind, text: string): Set<string> {
  const hay = ' ' + text.toLowerCase().replace(/\s+/g, ' ') + ' ';
  const used = new Set<string>();
  for (const g of PHRASES[kind]) for (const ph of g.phrases) if (hay.includes(ph.key)) used.add(ph.key);
  return used;
}
