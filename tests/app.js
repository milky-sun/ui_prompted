// Engine: names, states, templates, Markdown round trip, HTML import. Run by run.mjs.
(async function(){
const out=[]; const ok=(n,c,x)=>out.push((c?"PASS ":"FAIL ")+n+(c?"":" :: "+JSON.stringify(x)));
window.confirm=()=>true;
try{
 const strip=p=>JSON.stringify(p.pages.map(q=>({n:q.name,w:q.canvasW,h:q.canvasH,e:q.elements.map(e=>[e.type,e.name,e.states,e.text,Math.round(e.x),Math.round(e.y),Math.round(e.w),Math.round(e.h),e.note,e.color,e.textPos])})));
 const names=p=>p.elements.map(e=>e.name), uniq=p=>new Set(names(p)).size===p.elements.length&&names(p).every(Boolean);
 // palette covers every type
 const pal=CFG.palette.flatMap(g=>g.types);
 ok("palette types all defined",pal.every(t=>TYPES[t]),pal.filter(t=>!TYPES[t]));
 ok("all types in palette",Object.keys(TYPES).every(t=>pal.includes(t)),Object.keys(TYPES).filter(t=>!pal.includes(t)));
 freshProject(); pal.forEach((t,i)=>addElement(t,100,40+i*20)); addElement("button",50,50);
 ok("add all: unique names",uniq(activePage()),names(activePage()));
 ok("second button named button-2",names(activePage()).includes("button-2"));
 ok("elements rendered w/o fallback",elLayer.children.length===pal.length+1&&!elLayer.textContent.includes("? "));
 // props UI
 const b=activePage().elements.find(e=>e.name==="button-2"); setSel("el",[b.id]); render();
 const fire=(q,v,ev)=>{const e=$(q);e.focus();e.dispatchEvent(new FocusEvent("focusin",{bubbles:true}));if(v===true)e.checked=true;else e.value=v;e.dispatchEvent(new Event(ev,{bubbles:true}));};
 fire("#pName",'login <button>"&',"change"); ok("name sanitised",b.name==="login-button",b.name);
 fire("#pName","button-1","change"); ok("name conflict resolved",b.name==="button-2",b.name);
 fire("#pName","ログイン ボタン","change"); ok("japanese name",b.name==="ログイン-ボタン",b.name);
 fire('[data-state="loading"]',true,"change"); fire('[data-state="error"]',true,"change");
 ok("states set",b.states.join()==="loading,error",b.states);
 ok("badge drawn",elLayer.textContent.includes("loading · error"));
 undo(); ok("undo state",activePage().elements.find(e=>e.id===b.id).states.join()==="loading",activePage().elements.find(e=>e.id===b.id).states); redo();
 // clone
 setSel("el",[b.id]); duplicateSel(); ok("dup unique",uniq(activePage())); ok("dup keeps states",selObjs()[0].states.join()==="loading,error");
 selObjs()[0].states.push("disabled"); ok("dup states independent",activePage().elements.find(e=>e.id===b.id).states.length===2);
 // templates
 freshProject(); render();
 CFG.templates.forEach((t,i)=>{applyTemplate(t);const p=activePage();
  ok("tpl "+t.name+" valid",uniq(p)&&p.elements.every(e=>TYPES[e.type]&&isFinite(e.x+e.y+e.w+e.h)));
  ok("tpl "+t.name+" inside canvas",p.elements.every(e=>e.x>=0&&e.x+e.w<=p.canvasW+.5&&e.y+e.h<=p.canvasH+.5),p.elements.filter(e=>e.x+e.w>p.canvasW+.5||e.y+e.h>p.canvasH+.5).map(e=>[e.name,e.y+e.h,p.canvasH]));});
 ok("tpl first fills blank page",project.pages.length===CFG.templates.length,project.pages.length);
 applyTemplate(CFG.templates[1]); ok("tpl repeat name unique",new Set(project.pages.map(p=>p.name)).size===project.pages.length); undo();
 ok("tpl undo",project.pages.length===CFG.templates.length);
 // roundtrip
 const before=strip(project), md=buildMarkdown(); const p2=project; project=parseMarkdown(md); migrate();
 ok("markdown roundtrip",strip(project)===before,[before.slice(0,300),strip(project).slice(0,300)]);
 ok("states legend",md.includes("> `states`:")); ok("entry survives",project.pages[0].isHome);
 // legacy + junk
 project={pages:[{id:"p1",name:"Old",isHome:true,elements:[{id:"e1",type:"button",x:1,y:1,w:9,h:9},{id:"e2",type:"button",x:1,y:1,w:9,h:9,name:"button-1",states:["bogus","error"]},{id:"e3",type:"text",x:1,y:1,w:9,h:9,name:"button-1",states:"x"}]}],activePageId:"p1",seq:3}; migrate();
 ok("legacy migrate",uniq(project.pages[0])&&project.pages[0].elements[1].name==="button-1"&&project.pages[0].elements[1].states.join()==="error",project.pages[0].elements);
 // flatten
 const inc=createPage("Host"); project.activePageId=inc.id; addElement("include",100,100); const ie=activePage().elements[0]; ie.ref="p1"; addElement("button",10,10); flattenInclude(ie);
 ok("flatten unique",uniq(activePage())&&activePage().elements.length===4,names(activePage()));
 // HTML import
 if(window.HtmlImport){const f=new File(['<html><body><nav><a href=#>A</a><a href=#>B</a></nav><h1>Hi</h1><form><input placeholder=x><select><option>o</option></select><input type=checkbox><button>Go</button></form></body></html>'],"a.html",{type:"text/html"});
  freshProject(); const res=await HtmlImport.importHtmlFiles([f],{canvasW:1280,htmlFile:f}); applyHtmlImport(res); ok("html import names",activePage().elements.length>=5&&uniq(activePage())&&activePage().elements.every(e=>Array.isArray(e.states)),activePage().elements);}
}catch(e){out.push("FAIL exception "+e.stack)}
const d=document.createElement("pre"); d.id="RESULT"; d.textContent=JSON.stringify({out}); document.body.innerHTML=""; document.body.appendChild(d);
})();
