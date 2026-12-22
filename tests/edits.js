// Changes since the last export, and applying agent edits. Run by run.mjs.
(async()=>{const out=[];const ok=(n,c,x)=>out.push((c?"PASS ":"FAIL ")+n+(c?"":" :: "+JSON.stringify(x)));
try{
 localStorage.removeItem(AGENT_BASE_KEY); freshProject(); applyTemplate(CFG.templates[0]); const p=activePage(); p.name="One"; const p2=createPage("Two"); render();
 const by=n=>activePage().elements.find(e=>e.name===n), names=p.elements.map(e=>e.name), [A,B,C]=names.slice(-3);
 const base=buildAgentExport(), clone=o=>JSON.parse(JSON.stringify(o));
 ok("same design: same revision, no changes",AgentDiff.diff(base,buildAgentExport()).unchanged&&base.revision===buildAgentExport().revision);
 const keep=project; project=parseMarkdown(buildMarkdown()); migrate(); const re=buildAgentExport(); ok("new ids do not count as changes",AgentDiff.diff(base,re).unchanged&&base.revision===re.revision,AgentDiff.diff(base,re)); project=keep;
 // diff
 by(A).text="Changed & <b>"; by(B).name="renamed-b"; addElement("button",50,50); const added=selObjs()[0].name; p.elements=p.elements.filter(e=>e.name!==C); createPage("Three");
 const d=AgentDiff.diff(base,buildAgentExport()), pg=d.changedPages?.[0];
 ok("changed text",pg.changed.find(e=>e.name===A).changes.text.to==="Changed & <b>",pg); ok("rename found",pg.changed.some(e=>e.name==="renamed-b"&&e.renamedFrom===B),pg);
 ok("added / removed",pg.added.map(e=>e.name).join()===added&&pg.removed.join()===C,pg); ok("added page",d.addedPages.map(x=>x.name).join()==="Three"); ok("only touched parts listed",d.changedPages.length===1&&pg.changed.length===2,pg.changed);
 const o0=buildAgentExport(); p.elements.unshift(p.elements.pop()); const d2=AgentDiff.diff(o0,buildAgentExport()); ok("order change found",!!d2.changedPages?.[0].order,d2);
 // baseline
 ok("no baseline at first",agentBase()===null); await buildAgentPackage(); ok("package sets the baseline",AgentDiff.diff(agentBase(),buildAgentExport()).unchanged);
 let copied=null; const real=copyText; window.copyText=t=>{copied=JSON.parse(t)}; copyChanges(); ok("nothing to copy when unchanged",copied===null);
 by(A).text="again"; copyChanges(); ok("copy only the changes",copied?.changedPages[0].changed.length===1&&copied.from!==copied.to,copied); ok("copy moves the baseline",AgentDiff.diff(agentBase(),buildAgentExport()).unchanged); window.copyText=real;
 // apply edits
 const ex=buildAgentExport(), node=n=>AgentDiff.flatten(ex.pages[0].elements).find(e=>e.name===n);
 const mk=(name,set,page="One")=>({page,name,set,was:Object.fromEntries(Object.keys(set).map(k=>[k,node(name)?AgentDiff.valueOf(node(name),k):null]))});
 const file=edits=>({format:"ui_prompted-edits",version:1,baseRevision:ex.revision,edits});
 const before=JSON.stringify(project.pages), box0={...by(A)};
 let r=applyAgentEdits(file([mk(A,{text:'<img src=x onerror=1> & "q"',intent:"why",states:["error","loading"],constraint:"fixed",color:"#112233",linkTo:"Two",box:{x:5}})]));
 const a=by(A); ok("all fields applied",r.applied===7&&!r.skipped.length&&a.note==="why"&&a.states.join()==="loading,error"&&a.constraint==="fixed"&&a.color==="#112233"&&a.linkTo===p2.id&&a.x===5&&a.y===box0.y&&a.w===box0.w,[r,a]);
 ok("text stays text",!document.querySelector("#props img, #canvas img"));
 undo(); ok("one undo reverts all",JSON.stringify(project.pages)===before);
 by(A).text="human edit"; r=applyAgentEdits(file([mk(A,{text:"agent",constraint:"fixed"})])); ok("human edit is kept",by(A).text==="human edit"&&by(A).constraint==="fixed"&&r.applied===1&&/changed here/.test(r.skipped[0]),r);
 const s0=JSON.stringify(project); const bad=[mk("nope",{text:"x"}),mk(A,{x:1}),mk(A,{color:"red"}),mk(A,{states:["bogus"]}),mk(A,{linkTo:"Nowhere"}),mk(A,{box:{w:-1}}),mk(A,{text:"x"},"No page")];
 r=applyAgentEdits(file(bad)); ok("invalid edits skipped, nothing changed",r.applied===0&&r.skipped.length===bad.length&&JSON.stringify(project)===s0,r);
 let threw=0; for(const f of [null,{},{format:"ui_prompted-edits",version:9,edits:[]}]) try{applyAgentEdits(f)}catch(e){threw++} ok("wrong files refused",threw===3);
}catch(e){out.push("FAIL exception "+e.stack)}
const d=document.createElement("pre");d.id="RESULT";d.textContent=JSON.stringify({out});document.body.innerHTML="";document.body.appendChild(d);})();
