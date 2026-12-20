import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LANGUAGE_KEY,readLanguage,writeLanguage,translate,EN} from '../farm-i18n.js';
import {ACHIEVEMENTS,periodDefinitions,dailyOrders,FARM_METRICS} from '../quest-rules.js';
function memoryStorage(initial={}){const values=new Map(Object.entries(initial));return {values,getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)}}
test('UI locale defaults to Vietnamese, persists separately from all farm and account records',()=>{
 const guest='lucky-farm-v6-alpha',account='lucky-farm-v6-account:'+ 'a'.repeat(64),journal=account+':journal-v2';
 const old={coins:5829,xp:6178,plots:[null],positions:{},claimed:['farm-rank:10']};
 const storage=memoryStorage({[guest]:JSON.stringify(old),[journal]:JSON.stringify({state:old,rev:4,dirty:false})});
 const before=new Map(storage.values);
 assert.equal(readLanguage(storage),'vi');
 assert.equal(writeLanguage(storage,'en'),true);assert.equal(readLanguage(storage),'en');
 assert.equal(writeLanguage(storage,'vi'),true);assert.equal(readLanguage(storage),'vi');
 assert.equal(storage.values.size,before.size+1);
 for(const [key,value] of before)assert.equal(storage.getItem(key),value);
 storage.setItem(LANGUAGE_KEY,'unsupported');assert.equal(readLanguage(storage),'vi');
 const blocked={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}};
 assert.equal(readLanguage(blocked),'vi');assert.equal(writeLanguage(blocked,'en'),false);
});
test('translation keeps Vietnamese source and maps UI, dynamic prices, and errors to English',()=>{
 const examples=[
 ['Cửa hàng · 5829 xu','Shop · 5829 coins'],
 ['30 xu/hạt · 5 phút · Bán 12 xu','30 coins/seed · 5 min · Sells for 12 coins'],
 ['Cây ăn quả','Fruit trees'],['Nâng cấp','Upgrades'],['Gà con','Chick'],
 ['3 ô Ngô sẵn sàng thu hoạch','3 Corn plots ready to harvest'],
 ['Cam - 50%','Orange - 50%'],
 ['Không đăng nhập được: Phiên đăng nhập đã hết hạn','Login failed: Login session has expired'],
 ['Đang mưa','Raining now'],['✓ Xác nhận','✓ Confirm'],
 ['Tham quan · Chỉ xem','Visit · View only'],
 ['↻ Xoay 90°','↻ Rotate 90°'],
 ['π Đăng nhập bằng Pi Network','π Sign in with Pi Network']
 ];
 for(const [source,en] of examples){assert.equal(translate(source,'en'),en,source);assert.equal(translate(source,'vi'),source)}
});
test('user handles in account, gift confirmation and friendship messages are opaque',()=>{
 for(const name of ['Cam','Mua','huytrong1988','@Cam','Kho']){
  assert.equal(translate('✓ '+name+' · Lv.10','en'),'✓ '+name+' · Lv.10');
  assert.equal(translate('Tặng 500 xu cho '+name+' · Lv.10?','en'),'Gift 500 coins to '+name+' · Lv.10?');
  assert.equal(translate('Đã tặng 500 xu cho '+name,'en'),'Sent 500 coins to '+name);
  assert.equal(translate('Hủy kết bạn với '+name+'?','en'),'Remove friend '+name+'?');
  assert.equal(translate('Đang tải nông trại '+name+'…','en'),'Loading farm of '+name+'…');
 }
 assert.equal(translate('Cam\n☁ Đã đồng bộ','en'),'Cam\n☁ Synced');
});
test('every active quest name, rank, requirement, and order name has an English display translation',()=>{
 const quests=[...periodDefinitions('day',35),...periodDefinitions('week',35)];
 for(const quest of quests){assert.ok(EN[quest.name],quest.name);assert.ok(EN[quest.unit],quest.unit)}
 for(const rank of ACHIEVEMENTS)assert.ok(EN[rank.name],rank.name);
 for(const [,name] of FARM_METRICS)assert.ok(EN[name],name);
 const market=Array.from({length:10},()=>({name:'Ngô',product:'Trứng gà',price:10,model:'corn'}));
 for(const order of dailyOrders(25,1,market,[],market,market))assert.ok(EN[order.name],order.name);
});
test('switch is beside logo, independent before game module, and does not reload or save farm',()=>{
 const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
 const js=fs.readFileSync(new URL('../farm-i18n.js',import.meta.url),'utf8');
 assert.match(html,/<div class="brandRow"><div class="brandTitle">[\s\S]*?<\/small><\/div><div id="languageSwitch"[^>]*>/u);
 assert.match(html,/<button type="button" data-lang="vi"[^>]*>VI<\/button><button type="button" data-lang="en"[^>]*>EN<\/button>/);
 assert.ok(html.indexOf('src="./farm-i18n.js"')<html.indexOf("import * as THREE"));
 assert.doesNotMatch(js,/location\.reload|accountRequest|queueCloud|persistGameLocal|writeGuest|writeJournal/);
 assert.match(html,/const confirm=message=>window\.confirm\(translate\(message\)\)/);
 assert.match(html,/const prompt=\(message,value\)=>window\.prompt\(translate\(message\),value\)/);
});
