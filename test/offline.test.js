import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
test('offline page: five caller turns, receipt lookup and override',async()=>{
 const nodes={};
 const node=()=>({append(){},scrollIntoView(){},replaceChildren(el){this.firstChild=el}});
 const document={getElementById:id=>nodes[id]??=node(),createElement:node};
 const page=readFileSync(new URL('../SnakeLine.html',import.meta.url),'utf8');
 runInNewContext(page.split('<script>')[1].split('</script>')[0],{crypto,document,performance,queueMicrotask});
 await Promise.resolve();
 for(let i=0;i<5;i++)nodes.next.onclick();
 assert.equal(nodes.state.textContent,'done');
 const id=nodes.proof.firstChild.href.slice(9);
 document.getElementById('ref').value=id;
 nodes.lookup.onsubmit({preventDefault(){}});
 assert.match(nodes.proof.textContent,/Mia/);
 nodes.danger.onclick();
 assert.match(nodes.proof.textContent,/Cancelled/);
 nodes.next.onclick();
 assert.match(nodes.state.textContent,/locked/);
});

test('local voice rehearsal reaches receipt, interruption cancels playback',async()=>{
 const nodes={},queue=[],speech=[];let stops=0;
 const node=()=>({dataset:{},append(){},scrollIntoView(){},replaceChildren(el){this.firstChild=el}});
 const document={getElementById:id=>nodes[id]??=node(),createElement:node};
 const page=readFileSync(new URL('../SnakeLine.html',import.meta.url),'utf8');
 const synth={getVoices:()=>[{lang:'en-AU',localService:true}],cancel(){stops++;queue.length=0},speak(u){speech.push(u.text);queue.push(u)}};
 runInNewContext(page.split('<script>')[1].split('</script>')[0],{crypto,document,performance,queueMicrotask,window:{speechSynthesis:synth},SpeechSynthesisUtterance:class{constructor(text){this.text=text}}});
 await Promise.resolve();nodes.auto.onclick();
 for(let i=0;i<10;i++)queue.shift().onend();
 assert.equal(nodes.state.textContent,'done');
 assert.equal(nodes.match.textContent,'Mia Torres / 25 min');
 const prev=stops;nodes.danger.onclick();
 assert.ok(stops>prev);assert.match(speech.at(-1),/triple zero/);assert.match(nodes.proof.textContent,/Cancelled/);
});
