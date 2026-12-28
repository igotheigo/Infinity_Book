// Próxima data de um cuidado: a marcada na agenda vale primeiro; senão, a última vez mais a frequência.
import { today, addDays } from './dates.js';
// Sem última vez nem data marcada, o cuidado fica só na tela dele, para não encher a agenda de hoje.
export const careDated = (c) => Boolean(c.last || c.next);
export const careNext = (c, now = today()) => c.next || (c.last ? addDays(c.last, c.every || 30) : now);
