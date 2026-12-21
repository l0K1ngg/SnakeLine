import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('desk opens directly to voice and live pairing',()=>{
 const nodes={};
 const make=()=>({style:{},children:[],setAttribute(){},append(){},replaceChildren(a){this.children=a?[a]:[]},prepend(a){this.children.unshift(a);this.lastChild={remove:()=>this.children.pop()}}});
 const document={getElementById:id=>nodes[id]??=make(),createElement:make};
 const page=readFileSync(new URL('../src/dispatch.html',import.meta.url),'utf8');
 runInNewContext(page.split('<script>')[1].split('</script>')[0],{crypto,document,performance,clearInterval,location:{protocol:'file:'}});
 assert.doesNotMatch(page,/Try a guided call|Demo mode|id="drill"/i);
 assert.match(page,/href="\/call"/);
 assert.equal(typeof nodes.pair.onclick,'function');
});
