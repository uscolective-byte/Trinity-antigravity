import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatTTK,TETRAKIS_CONFIG} from '../../tetrakis/src/ttk-contract.js';

test('Tetrakis read-only helpers load as JavaScript and correctly format a fixed amount',()=>{
  assert.equal(TETRAKIS_CONFIG.contractAddress,null);
  assert.equal(formatTTK('1000200000000000000'),'1.0002');
});
