// Limpieza de la transcripción de Whisper: alucinaciones, eco del prompt y contexto de la pregunta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanSegments, echoesPrompt, promptWithContext } from '../../supabase/functions/_shared/llm.ts';
import { buildContext } from '../../supabase/functions/_shared/brain.ts';

const seg = (text, no_speech_prob = 0.01, avg_logprob = -0.2, start = 0, end = 2) => ({ text, no_speech_prob, avg_logprob, start, end });

test('quita las muletillas de YouTube que Whisper añade sobre el silencio final', () => {
  assert.equal(cleanSegments([seg(' Me gasté 30.000 en el almuerzo.'), seg(' Subtítulos realizados por la comunidad de Amara.org')]).text, 'Me gasté 30.000 en el almuerzo.');
  assert.equal(cleanSegments([seg(' Pagué el taxi.'), seg(' ¡Gracias por ver el video!', 0.4, -0.9)]).text, 'Pagué el taxi.');
  assert.equal(cleanSegments([seg(' Suscríbete al canal.')]).text, '');
});

test('descarta segmentos sin voz según el criterio de Whisper (no_speech > 0,6 y logprob < -1)', () => {
  const r = cleanSegments([seg(' Con Nequi.'), seg(' Y el resto en efectivo.', 0.8, -1.4)]);
  assert.equal(r.text, 'Con Nequi.');
  assert.equal(r.dropped, 1);
});

test('conserva lo que sí dijo: un "gracias" claro, voz con algo de ruido', () => {
  assert.equal(cleanSegments([seg(' Listo, gracias.')]).text, 'Listo, gracias.');
  assert.equal(cleanSegments([seg(' Gracias.', 0.05, -0.2)]).text, 'Gracias.');
  assert.equal(cleanSegments([seg(' Ocho lucas.', 0.5, -0.6)]).text, 'Ocho lucas.');
});

test('confianza media ponderada por duración', () => {
  const r = cleanSegments([seg('a', 0, -0.2, 0, 3), seg('b', 0, -0.8, 3, 4)]);
  assert.equal(r.logprob, -0.35);
  assert.equal(cleanSegments([{ text: 'hola' }]).logprob, null);
});

test('detecta cuando Whisper copia el vocabulario de ejemplo del prompt', () => {
  const b = buildContext({ name: 'Ana', def: null, cats: [], accs: [['a', 'Nequi', 'wallet']], cards: [], debts: [], goals: [], subs: [], hints: [] }, 'v1');
  assert.ok(echoesPrompt('Lukas, me gasté 30 lucas en el almuerzo, 5.000 de bus, medio palo de arriendo.', b.whisper));
  assert.ok(echoesPrompt('Uber, DiDi, D1, Ara, Éxito, Rappi, TransMilenio, tinto, empanada.', b.whisper));
  // Frases reales parecidas al ejemplo no cuentan como eco
  assert.ok(!echoesPrompt('Me gasté 30 lucas en el almuerzo con mi novia', b.whisper));
  assert.ok(!echoesPrompt('Pagué con la Visa 20 mil de Uber', b.whisper));
});

test('la pregunta de Lukas va al final del prompt sin pasar el límite', () => {
  const base = 'Gastos en pesos colombianos. ' + Array.from({ length: 60 }, (_, i) => `Cuenta ${i}`).join(', ') + '.';
  const p = promptWithContext(base, '¿Con qué pagaste?');
  assert.ok(p.endsWith(' ¿Con qué pagaste?'));
  assert.ok(p.length <= 560);
  assert.ok(p.startsWith('Gastos en pesos colombianos.'));
  assert.equal(promptWithContext(base, null), base);
  assert.equal(promptWithContext('Corto.', '¿Lo guardo?'), 'Corto. ¿Lo guardo?');
});
