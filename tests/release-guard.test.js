import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {STATE_CAS} from '../api/gifts-core.js';
test('Redis release-state guard protects upgraded farms against old clients',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'lf-release-')),sock=join(dir,'redis.sock');
 const child=spawn('redis-server',['--port','0','--unixsocket',sock,'--save','','--appendonly','no'],{stdio:'ignore'});
 const run=(...args)=>execFileSync('redis-cli',['-s',sock,'--raw',...args],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
 try {
  for(let i=0;i<80;i++){try{if(run('PING')==='PONG')break}catch{}await new Promise(r=>setTimeout(r,25))}
  assert.equal(run('PING'),'PONG');
  const state={coins:500,plots:Array(9).fill(null),releaseSchema3:true};
  const old=JSON.stringify({rev:1,state});
  assert.equal(run('SET','account',old),'OK');
  const next=JSON.stringify({rev:2,state:{...state,coins:460}});
  assert.equal(run('EVAL',STATE_CAS,'2','account','gift-net','1',next,'','','2',''),'-4');
  assert.equal(run('GET','account'),old);
  assert.equal(run('EVAL',STATE_CAS,'2','account','gift-net','1',next,'','','2','3'),'2');
  assert.equal(run('GET','account'),next);
 }finally{child.kill();rmSync(dir,{recursive:true,force:true})}
});
