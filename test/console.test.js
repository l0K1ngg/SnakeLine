import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('guided desk blocks unsafe advice, changes suburb, revokes receipt and resets',()=>{
 const nodes={};
 const make=()=>({style:{},children:[],setAttribute(){},append(){},replaceChildren(a){this.children=a?[a]:[]},prepend(a){this.children.unshift(a);this.lastChild={remove:()=>this.children.pop()}}});
 const document={getElementById:id=>nodes[id]??=make(),createElement:make};
 const page=readFileSync(new URL('../src/dispatch.html',import.meta.url),'utf8');
 runInNewContext(page.split('<script>')[1].split('</script>')[0],{crypto,document,performance,clearInterval,location:{protocol:'file:'}});
 nodes.run.onclick();
 const next=()=>nodes.next.onclick();
 next();next();next();assert.match(nodes.stage.textContent,/blocked/);
 next();next();assert.match(nodes.match.textContent,/Mia/);
 next();assert.match(nodes.match.textContent,/Dave/);
 next();assert.match(nodes.proof.children[0].textContent,/SNK-/);
 nodes.danger.onclick();assert.match(nodes.proof.textContent,/Cancelled/);
 assert.equal(nodes.next.hidden,true);nodes.reset.onclick();assert.equal(nodes.proof.hidden,true);
});
