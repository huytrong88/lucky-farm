import test from 'node:test';import assert from 'node:assert/strict';
import {formatRemaining,formatProgressLabel} from '../progress-format.js';
test('compact minutes and seconds',()=>{assert.equal(formatRemaining(65000),'01:05');assert.equal(formatRemaining(1),'00:01')});
test('compact hours without truncation',()=>{assert.equal(formatRemaining(3661000),'01:01:01');assert.equal(formatRemaining(100*3600000),'100:00:00')});
test('complete or invalid time',()=>{assert.equal(formatRemaining(0),'00:00');assert.equal(formatRemaining(-1000),'00:00');assert.equal(formatRemaining(NaN),'--:--')});

test('progress label shows name and clamped percent',()=>{assert.equal(formatProgressLabel('Dưa hấu',.8),'Dưa hấu - 80%');assert.equal(formatProgressLabel('Gà con',.459),'Gà con - 45%');assert.equal(formatProgressLabel('Bò',1.2),'Bò - 100%');assert.equal(formatProgressLabel('Táo',NaN),'Táo - 0%')});
