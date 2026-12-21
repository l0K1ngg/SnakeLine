import {readFileSync,writeFileSync} from 'node:fs';
import {SEED_CATCHERS} from '../src/db.js';
import {Script} from 'node:vm';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const core=['safety','engine','call'].map(n=>read(n+'.js').replace(/^import .*$/gm,'').replaceAll('export ','')).join('\n');
const adapter=`
const roster=${JSON.stringify(SEED_CATCHERS.map(({phone,...c})=>c))};
const records=new Map();
const memory={prepare(sql){return {
 all:()=>roster,get:id=>records.get(id),
 run(id,session,phone,suburb,level,species,catcher,name,eta){
 if(sql.includes("SET state='accepted'"))Object.assign(records.get(session),{eta:id,accepted:true});
 else if(sql.startsWith('UPDATE'))records.get(id).cancelled=true;
 else records.set(id,{name,eta});
 }
}}};
const engine=new SnakeEngine(memory);
function show(id){
 const d=records.get(id);
 $('proof').textContent=id+' · '+(!d?'Reference not found':d.cancelled?'Cancelled · Emergency override':d.name+' · '+d.eta+' min · No responder sent');
}
class LocalSession{
 constructor(){this.readyState=1;this.call=new Call(engine,crypto.randomUUID(),r=>{
 this.onmessage({data:JSON.stringify(r)});
 if(r.receipt){const id=r.receipt.slice(9);this.id=id;$('proof').firstChild.onclick=e=>{e.preventDefault();show(id)}}
 if(r.stage==='emergency'&&this.id)show(this.id);
 });queueMicrotask(()=>this.onopen())}
 close(){this.call.close();this.readyState=3}
 send(raw){const m=JSON.parse(raw);if(m.type==='setup')this.onmessage({data:JSON.stringify({stage:'screen',text:greeting})});else this.call.receive(m)}
}
`;
const page=read('desk.html').split("if(location.hostname===")[0]
.replace("new WebSocket('ws://'+location.host+'/practice')","new LocalSession()")
.replace("location.href='/receipt/SNK-'+","show('SNK-'+")
.replace("replace(/^SNK/,'')};","replace(/^SNK/,''))};")
.replace('<script>',()=>'<script>\n'+core+'\n'+adapter)
.replace('Local rules • text rehearsal','Offline • text rehearsal')+'start();</script></html>';
new Script(page.split('<script>')[1].split('</script>')[0]);
writeFileSync(new URL('../SnakeLine.html',import.meta.url),page);
const desk=readFileSync(new URL('./console.html',import.meta.url),'utf8')
 .replace('/*TEAM*/',()=>readFileSync(new URL('./team.js',import.meta.url),'utf8'))
 .replace('/*CORE*/',()=>core+'\n'+adapter.split('const engine=')[0]);
new Script(desk.split('<script>')[1].split('</script>')[0]);
writeFileSync(new URL('../src/dispatch.html',import.meta.url),desk);
