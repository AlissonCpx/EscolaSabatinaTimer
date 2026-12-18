const test = require('node:test');
const assert = require('node:assert/strict');
const Timer = require('../timer');
const M = Timer.MINUTE;
const phases = (...values) => values.map(minutes => ({ minutes }));

test('a divisão mínima não cria minutos negativos ou nulos', () => {
  const list = phases(10, 30, 15);
  assert.ok(Timer.redistribute(list, 3 * M));
  assert.deepEqual(list, phases(1, 1, 1));
});

test('orçamentos variados conservam o total e os limites', () => {
  for (let n = 1; n <= 10; n++) {
    for (let minutes = n; minutes < 180; minutes++) {
      const list = Array.from({length:n}, (_, i) => ({ minutes: 1 + (minutes * i) % 43 }));
      assert.ok(Timer.redistribute(list, minutes * M));
      assert.equal(Timer.total(list), minutes);
      assert.ok(list.every(p => Number.isInteger(p.minutes) && p.minutes >= 1));
    }
  }
});

test('mantém a etapa concluída e o tempo já usado da atual', () => {
  const list = phases(10, 30, 15);
  assert.ok(Timer.redistribute(list, 32 * M, 30.5 * M));
  assert.deepEqual(list, phases(10, 21, 1));
  assert.equal(Timer.position(list, 30.5 * M, 32 * M).index, 1);
});

test('rejeita alterações inválidas sem modificar as etapas', () => {
  const list = phases(10, 30, 15);
  for (const duration of [0, NaN, Infinity, 30 * M, 31 * M]) {
    assert.equal(Timer.redistribute(list, duration, 30.5 * M), false);
    assert.deepEqual(list, phases(10, 30, 15));
  }
  assert.equal(Timer.redistribute([], M), false);
});

test('uma hora final exata preserva as fronteiras anteriores', () => {
  const list = phases(1, 2);
  const duration = 3 * M + 17321;
  assert.equal(Timer.position(list, M - 1, duration).remaining, 1);
  assert.deepEqual(Timer.position(list, M, duration), { index: 1, progress: 0, remaining: duration - M });
  assert.equal(Timer.position(list, duration, duration).index, -1);
});

test('o último segundo só zera no fim', () => {
  assert.equal(Timer.format(1), '00:01');
  assert.equal(Timer.format(0), '00:00');
  assert.equal(Timer.format(60001), '01:01');
  assert.equal(Timer.format(120 * M), '120:00');
});

test('a interpolação visual termina em dez segundos', () => {
  const transition = {start: 1000, from: 10 * M};
  assert.equal(Timer.visualEnd(20 * M, transition, 1000), 10 * M);
  assert.equal(Timer.visualEnd(20 * M, transition, 6000), 15 * M);
  assert.equal(Timer.visualEnd(20 * M, transition, 11000), 20 * M);
});
