'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalize } = require('../quiet-settings');

test('Mantém as frases originais nos três modelos', () => {
  assert.equal(normalize('classic').request, 'Um pouco de silêncio, por favor');
  assert.equal(normalize('serene').reply, 'Obrigado pela reverência!');
  assert.equal(normalize('ja').request, 'Silêncio, por favor');
});

test('Recupera campos inválidos sem descartar ajustes válidos', () => {
  for (const size of [69, 161, 72, null, '100', Infinity]) {
    assert.deepEqual(normalize('serene', {size, corner:'left', request:'   ', reply:' Obrigado! '}), {
      size:100, corner:'auto', request:'Um momento de reverência', reply:'Obrigado!'
    });
  }
  assert.deepEqual(normalize('ja',{reply:'x'.repeat(81),request:{}}), normalize('ja'));
  assert.deepEqual(normalize('constructor', null), normalize('classic'));
});

test('Aceita os limites de escala e de comprimento de frase', () => {
  for (const size of [70,160]) {
    const settings = {size, corner:'bottom-left', request:'a'.repeat(80), reply:'Muito obrigado!'};
    assert.deepEqual(normalize('classic', settings),settings);
  }
});
