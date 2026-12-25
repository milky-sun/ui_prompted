// Engine: names, states, templates, Markdown round trip, HTML import. Run by run.mjs.
(async function(){
const out=[]; const ok=(n,c,x)=>out.push((c?"PASS ":"FAIL ")+n+(c?"":" :: "+JSON.stringify(x)));
let dialogs=0; window.alert=window.confirm=window.prompt=()=>{dialogs++;return null;};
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
 // no blocking dialogs: new page, clear, unapplied code, regenerate
 {const click=q=>document.querySelector(q).click(), menu=()=>[...document.querySelectorAll(".popmenu button")], key=()=>document.dispatchEvent(new KeyboardEvent("keydown",{key:"z",ctrlKey:true,bubbles:true}));
  const src=u=>{const x=new XMLHttpRequest();x.open("GET",u,false);x.send();return x.responseText;};
  const code=["sketcher.js","agent_export.js","agent_diff.js","html_import.js",location.href].map(u=>[u.split("/").pop(),(src(u).match(/\b(alert|prompt|confirm)\s*\(/g)||[]).length]);
  ok("no alert/prompt/confirm in the pages and scripts",code.every(c=>c[1]===0)&&src("sketcher.js").length>1000,code);
  freshProject(); migrate(); render(); addElement("button",50,50); const one=JSON.stringify(project);
  click('[data-act="newpage"]'); let inp=document.querySelector("#pageList input.page-rename");
  ok("new page: added at once, name editable in the list",project.pages.length===2&&activePage().name==="Page 2"&&!!inp,project.pages.map(p=>p.name));
  inp.value="Settings"; inp.onkeydown(new KeyboardEvent("keydown",{key:"Enter"})); ok("new page: renamed in place",activePage().name==="Settings"&&!document.querySelector("#pageList input"),activePage().name);
  undo(); undo(); ok("new page: undo removes it",JSON.stringify(project)===one,project.pages.map(p=>p.name));
  click('[data-act="newpage"]'); click('[data-act="newpage"]'); ok("new pages get different names",new Set(project.pages.map(p=>p.name)).size===3,project.pages.map(p=>p.name));
  document.querySelector("#pageList input").onkeydown(new KeyboardEvent("keydown",{key:"Escape"}));
  const three=JSON.stringify(project); click('[data-act="clear"]');
  ok("clear: asks in a menu, nothing removed yet",menu().length===1&&JSON.stringify(project)===three,menu().length);
  document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"})); ok("clear: closing the menu keeps everything",!menu().length&&JSON.stringify(project)===three);
  click('[data-act="clear"]'); menu()[0].click(); ok("clear: done from the menu",project.pages.length===1&&!activePage().elements.length,project.pages.length);
  undo(); ok("clear: undo restores",JSON.stringify(project)===three);
  const viewBtn=m=>[...document.querySelectorAll('[data-act="view"]')].find(b=>b.dataset.mode===m);
  const type=t=>{codeArea.value=t;codeArea.dispatchEvent(new Event("input",{bubbles:true}));};
  setMode("code"); const gen=codeArea.value, draft=gen.replace('text="Button"','text="Edited"'); type(draft);
  viewBtn("visual").click(); ok("unapplied code: stays in code and asks in a menu",mode==="code"&&menu().length===2&&codeArea.value===draft,[mode,menu().length]);
  menu()[1].click(); ok("unapplied code: discard leaves the design unchanged",mode==="visual"&&JSON.stringify(project)===three,mode);
  undo(); ok("unapplied code: undo brings the edits back",mode==="code"&&codeArea.value===draft&&codeDirty&&JSON.stringify(project)===three,[mode,codeDirty]);
  viewBtn("preview").click(); menu()[1].click(); key(); ok("unapplied code: restored from preview too",mode==="code"&&codeArea.value===draft,mode);
  viewBtn("visual").click(); menu()[0].click(); ok("unapplied code: apply changes the design",mode==="visual"&&project.pages.some(p=>p.elements.some(e=>e.text==="Edited")),mode);
  undo(); ok("unapplied code: applied edits can be undone",!project.pages.some(p=>p.elements.some(e=>e.text==="Edited")));
  setMode("code"); type("## broken\n```xml\n<screen><a></screen>\n```"); viewBtn("visual").click(); menu()[0].click(); ok("unapplied code: a parse error stays in code",mode==="code"&&codeDirty,mode);
  type(draft); $("#cRegen").click(); ok("regenerate: done at once",codeArea.value===gen&&!codeDirty,codeArea.value.slice(0,80));
  key(); ok("regenerate: ctrl+z restores the edits",codeArea.value===draft&&codeDirty);
  $("#cRegen").click(); type(gen+" "); key(); ok("regenerate: typing afterwards keeps the new text",codeArea.value===gen+" ");
  $("#cRegen").click(); setMode("visual"); addElement("text",9,9); undo(); ok("a later change of the design drops the discarded edits",mode==="visual"&&activePage().elements.every(e=>e.type!=="text"),mode);
  ok("no dialog was opened",dialogs===0,dialogs);}
 // HTML import
 if(window.HtmlImport){const f=new File(['<html><body><nav><a href=#>A</a><a href=#>B</a></nav><h1>Hi</h1><form><input placeholder=x><select><option>o</option></select><input type=checkbox><button>Go</button></form></body></html>'],"a.html",{type:"text/html"});
  freshProject(); const res=await HtmlImport.importHtmlFiles([f],{canvasW:1280,htmlFile:f}); applyHtmlImport(res); ok("html import names",activePage().elements.length>=5&&uniq(activePage())&&activePage().elements.every(e=>Array.isArray(e.states)),activePage().elements);}
}catch(e){out.push("FAIL exception "+e.stack)}
const d=document.createElement("pre"); d.id="RESULT"; d.textContent=JSON.stringify({out}); document.body.innerHTML=""; document.body.appendChild(d);
})();
