import test from 'node:test';import assert from 'node:assert/strict';
import {formatRemaining} from '../progress-format.js';
test('compact minutes and seconds',()=>{assert.equal(formatRemaining(65000),'01:05');assert.equal(formatRemaining(1),'00:01')});
test('compact hours without truncation',()=>{assert.equal(formatRemaining(3661000),'01:01:01');assert.equal(formatRemaining(100*3600000),'100:00:00')});
test('complete or invalid time',()=>{assert.equal(formatRemaining(0),'00:00');assert.equal(formatRemaining(-1000),'00:00');assert.equal(formatRemaining(NaN),'--:--')});
