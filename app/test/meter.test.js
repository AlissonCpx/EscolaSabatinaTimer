const { test } = require('node:test');
const assert = require('node:assert/strict');
const { voices } = require('../meter');

test('a simulação varia e permanece no intervalo válido', () => {
  const series = Array.from({ length: 400 }, (_, i) => voices(1789000000 + i / 25));
  assert.ok(series.every(value => value >= 0 && value <= 1));
  assert.ok(Math.max(...series) - Math.min(...series) > 0.5);
});

test('painel e aviso obtêm o mesmo sinal no mesmo instante, com continuidade', () => {
  for (let i = 0; i < 300; i++) {
    const time = 1789000000 + i / 25;
    assert.equal(voices(time), voices(time));
    assert.ok(Math.abs(voices(time + 0.001) - voices(time)) < .05);
  }
});
