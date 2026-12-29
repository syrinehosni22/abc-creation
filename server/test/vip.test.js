import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brandOf } from '../src/services/vip.js';
test('marque d’un article VIP', () => {
  for (const [reference, name, brand] of [['NDM811', 'Coffret conférencier', 'Cerruti 1881'], ['CEL035R', 'Coffret portefeuille et porte-clés', 'Cacharel'], ['RPBM630A', 'Carnet A6 et stylo', 'Nina Ricci'], ['HLW421A-2', 'Portefeuille en cuir', 'Hugo Boss'], ['UPBM817A', 'Set carnet Cerruti', 'Ungaro'], ['LSL4245', 'Stylo roller', 'Christian Lacroix'], ['X1', 'Montre FESTINA', 'Festina'], ['X2', 'Stylo', null]]) assert.equal(brandOf({ reference, name }), brand, reference);
});
