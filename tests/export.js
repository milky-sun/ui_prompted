// AI export: tree, constraints, screenshots, ZIP. Run by run.mjs.
(async()=>{const out=[];const ok=(n,c,x)=>out.push((c?"PASS ":"FAIL ")+n+(c?"":" :: "+JSON.stringify(x)));let b64="";
try{
 freshProject(); applyTemplate(CFG.templates[1]); const p=activePage(); p.name='A/B "ホーム" & <x>';
 const flat=(ns,a=[])=>{ns.forEach(n=>{a.push(n);flat(n.children||[],a)});return a};
 const mk=(type,x,y,w,h,o)=>{const e=Object.assign({id:nextId("e"),type,x,y,w,h,text:"",note:"",color:"#ffffff",opacity:1,groupId:null},o);p.elements.push(e);return e};
 const box=mk("card",20,140,200,100,{name:"box"}), a=mk("button",30,150,60,20,{name:"ga",groupId:"g99",text:'Terms & <Conditions> "x" &amp; ok'}), b=mk("button",100,150,60,20,{name:"gb",groupId:"g99",constraint:"fixed",note:"why & how",states:["error"]});
 const p2=createPage("a/b ホーム"); project.pages.push(Object.assign(createPage("dup"),{})); project.pages.pop(); a.linkTo=p2.id; migrate(); render();
 const j=buildAgentExport(screenFiles()), all=flat(j.pages[0].elements), ids=all.filter(n=>n.type!=="group").map(n=>n.id);
 ok("each element exactly once",ids.length===p.elements.length&&new Set(ids).size===ids.length,[ids.length,p.elements.length]);
 const bx=all.find(n=>n.name==="box"), g=(bx.children||[]).find(n=>n.type==="group");
 ok("group nested in card",g&&g.children.map(n=>n.name).join()==="ga,gb",bx);
 const gb=all.find(n=>n.name==="gb"); ok("fixed/intent/states exported",gb.constraint==="fixed"&&gb.intent==="why & how"&&gb.states[0]==="error",gb);
 ok("default flexible",all.find(n=>n.name==="box").constraint==="flexible"); ok("linkTo page name",all.find(n=>n.name==="ga").linkTo===p2.name);
 ok("format+version",j.format==="ui_prompted-agent"&&j.version===1&&j.entryPage===p.name);
 ok("screenshot names unique",new Set(j.pages.map(q=>q.screenshots.clean)).size===j.pages.length,j.pages.map(q=>q.screenshots));
 ok("copy JSON has no dangling screenshots",!buildAgentExport().pages[0].screenshots);
 const md=buildMarkdown(); const q=parseMarkdown(md); const qa=q.pages[0].elements.find(e=>e.name==="ga"),qb=q.pages[0].elements.find(e=>e.name==="gb");
 ok("& < > quotes roundtrip",qa.text===a.text,qa.text); ok("constraint roundtrip",qb.constraint==="fixed"); 
 ok("link to a page with a special name survives",q.pages.find(x=>x.id===qa.linkTo)?.name===p2.name);
 const old=parseMarkdown('## H\n```xml\n<screen name="H"><text x="1" y="1" w="9" h="9" text="A & B &quot;c&quot;"/></screen>\n```'); ok("bare & tolerated",old.pages[0].elements[0].text==='A & B "c"',old.pages[0].elements[0].text);
 setSel("el",[box.id]);render(); const c=$("#pConstraint");c.focus();c.dispatchEvent(new FocusEvent("focusin",{bubbles:true}));c.value="fixed";c.dispatchEvent(new Event("change",{bubbles:true})); ok("UI sets fixed",box.constraint==="fixed"&&elLayer.textContent.includes("📌")); undo(); ok("undo fixed",activePage().elements.find(e=>e.id===box.id).constraint==="flexible");
 document.querySelector('[data-act="agent"]').click(); ok("menu opens",document.querySelectorAll(".popmenu button").length===5);
 const z=new Uint8Array(await (await buildAgentPackage()).arrayBuffer()); let s="";z.forEach(v=>s+=String.fromCharCode(v)); b64=btoa(s);
}catch(e){out.push("FAIL exception "+e.stack)}
const d=document.createElement("pre");d.id="RESULT";d.textContent=JSON.stringify({out,zip:b64});document.body.innerHTML="";document.body.appendChild(d);})();
