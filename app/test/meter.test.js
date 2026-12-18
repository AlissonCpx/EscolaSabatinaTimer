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

const { smoothLevel } = require('../meter');

test('uma redução gradual preserva o movimento sem passar do alvo', () => {
  const level = smoothLevel(8);
  let previous = 8;
  for (let i=0; i<180; i++) {
    const current = level.advance(3,1/60);
    assert.ok(current >= 3 && current <= previous);
    assert.ok(previous-current < .1);
    previous = current;
  }
  assert.ok(level.value < 3.01);
});

test('ajustes sucessivos e inversão de direção não reiniciam a animação', () => {
  const level = smoothLevel(9);
  for (const target of [8,7,6,5,4,6,8,10,3]) {
    const before = level.value;
    assert.equal(level.advance(target,0),before);
    assert.ok(Math.abs(level.advance(target,1/60)-before)<.15);
  }
});

test('nível exibido independe da taxa de atualização', () => {
  const simulate = fps => {
    const level = smoothLevel(8);
    for (let i=0;i<fps;i++) level.advance(5,1/fps);
    return level.value;
  };
  assert.ok(Math.abs(simulate(30) - simulate(120)) < 1e-9);
});
