const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const reports = require('../frontend/assembly-reports.js');
const schema = require('../frontend/report-schema.json');
const parts = [
    {part_no:'P1',part_cut:'CUT-01',tqty:10,da_nhan:6,con_thieu:4,uweight:2.5,dates_received:{'02/12/2026':2,'30/11/2026':4}},
    {part_no:'P10',tqty:1,da_nhan:0,con_thieu:1},
    {part_no:'DONE',tqty:2,da_nhan:2,con_thieu:0}
];
const assemblies = [{id:'A',assembly_no:'CK1',parts}, {id:'B',assembly_no:'CK10',parts:[{part_no:'P100'}]}];
assert.deepEqual(reports.search(assemblies,'P1').get('A').parts.map(p=>p.part_no),['P1']);
assert.equal(reports.search(assemblies,'P1').size,1);
assert.deepEqual([...reports.search(assemblies,'CK1').keys()],['A']);
assert.equal(reports.search(assemblies,'CK1').get('A').parts.length,0);
assert.equal(reports.search(assemblies,'cut-01').get('A').parts.length,1);
assert.equal(reports.search(assemblies,'NOT-FOUND').size,0);
assert.equal(reports.search(assemblies,'P').size,2);
assert.equal(reports.receipts(parts[0]).text,'30/11/2026: 4; 02/12/2026: 2');
assert.match(reports.receipts({da_nhan:3,dates_received:{'01/12/2026':7}}).text,/Cần đối chiếu/);
const row = reports.checklistRow(assemblies[0],parts[0],1,schema);
assert.equal(row.length,33);
assert.deepEqual(row.slice(29),[6,15,4,10]);

// Exercise the real table renderer for all/missing modes and parent expansion.
const source = fs.readFileSync('frontend/app.js','utf8');
const start = source.indexOf('function buildPartsTableHtml(');
const end = source.indexOf('\nfunction attachPartDetailsToggleEvents',start);
const context = {
    state:{searchQuery:'P1',selectedStatus:'all',selectedDate:'all',partsExpandedAll:new Set(),searchMatches:reports.search(assemblies,'P1')},
    AssemblyReports:reports, escapeHtml:s=>String(s ?? ''), highlightText:s=>String(s ?? ''),
    parseDateSortKey:s=>s,formatDateDisplay:s=>s,getDvgBadgeClass:()=>''
};
parts.forEach(p=>Object.assign(p,{chung_loai:'Plate',display_name:p.part_no,shape_analysis:{}}));
vm.createContext(context);
vm.runInContext(source.slice(start,end),context);
let rendered = context.buildPartsTableHtml(assemblies[0]);
assert.match(rendered,/>P1<\/td>/);
assert.doesNotMatch(rendered,/>P10<\/td>/);
context.state.selectedStatus='missing';
assert.doesNotMatch(context.buildPartsTableHtml(assemblies[0]),/>P10<\/td>/);
context.state.partsExpandedAll.add('A');
rendered=context.buildPartsTableHtml(assemblies[0]);
assert.match(rendered,/>P10<\/td>/);
assert.match(rendered,/>DONE<\/td>/);
context.state.partsExpandedAll.clear();
context.state.searchQuery='DONE';
context.state.searchMatches=reports.search(assemblies,'DONE');
assert.match(context.buildPartsTableHtml(assemblies[0]),/>DONE<\/td>/);
context.state.selectedDate='02/12/2026';
context.state.searchQuery='P1';
context.state.searchMatches=reports.search(assemblies,'P1');
assert.match(context.buildPartsTableHtml(assemblies[0]),/>P1<\/td>/);
console.log('Search, exact matches, missing/all views, expansion, dates and 33-column mapping: PASS');
