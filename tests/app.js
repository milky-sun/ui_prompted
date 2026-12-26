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
  // a call by name, or the function taken from an object by a string or by its name / 直接调用，或经由对象取得
  const blocking=t=>(t.match(/\b(alert|prompt|confirm)\s*(\?\.\s*)?\(|\[\s*["'`](alert|prompt|confirm)["'`]\s*\]|\b(window|self|globalThis|top|parent)\s*\??\.\s*(alert|prompt|confirm)\b/g)||[]).length;
  ok("the check for blocking calls sees every form",["alert(1)","confirm ('x')",'window["confirm"]("x")',"window['prompt']('x')","globalThis[`alert`](1)","const c=window.confirm; c()","window?.alert?.(1)"].every(t=>blocking(t)>0)&&["confirmed(1)","el.prompted=1",'x["alerts"]','// "confirm" in a text'].every(t=>blocking(t)===0));
  const code=["sketcher.js","agent_export.js","agent_diff.js","html_import.js",location.href].map(u=>[u.split("/").pop(),blocking(src(u))]);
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
  // discarded code edits come back only while the design is the one they were written for, however it was changed
  {const start=()=>{freshProject(); migrate(); undoStack.length=redoStack.length=0; setMode("visual"); addElement("button",50,50); setMode("code"); type(codeArea.value.replace('text="Button"','text="Old edit"')); viewBtn("visual").click(); menu()[1].click();}, kept=()=>mode==="visual"&&!codeDirty, texts=()=>activePage().elements.map(e=>e.text).join();
   start(); undo(); ok("discarded code: undo at once brings it back",mode==="code"&&codeArea.value.includes("Old edit")&&codeDirty); discardCode(); setMode("visual");
   start(); importProject({pages:[{id:"p1",name:"Imported",isHome:true,elements:[],memos:[]}],seq:1}); undo(); ok("discarded code: undo after a JSON import undoes the import",kept()&&activePage().name==="Home"&&texts()==="Button",[mode,project.pages]);
   codeDiscarded=null; freshProject(); migrate(); undoStack.length=redoStack.length=0; setMode("visual"); addElement("button",50,50); undo(); setMode("code"); type(codeArea.value+" Old edit"); viewBtn("visual").click(); menu()[1].click(); redo(); undo(); ok("discarded code: undo after a redo undoes the redo",kept()&&texts()==="",[mode,texts()]); redo(); ok("discarded code: and redo works again",kept()&&texts()==="Button",texts());
   start(); setSel("el",[activePage().elements[0].id]); render(); const f=document.querySelector("#pText"); f.dispatchEvent(new Event("focusin",{bubbles:true})); f.value="Panel"; f.dispatchEvent(new Event("input",{bubbles:true})); f.dispatchEvent(new Event("change",{bubbles:true})); const panel=texts(); undo(); ok("discarded code: undo after an edit in the panel undoes that edit",panel==="Panel"&&kept()&&texts()==="Button",[mode,panel,texts()]);
   start(); setMode("preview"); addElement("text",5,5); key(); ok("discarded code: not in the preview either after a change",mode==="preview",mode); setMode("visual"); codeDiscarded=null;}
  // unapplied code edits and a change of the design from outside the code: both are kept, also after Apply
  {const T="settle: ", bad="## x\n```xml\n<screen><a></screen>\n```", said=()=>document.querySelector("#toast").textContent, pages=()=>project.pages.map(p=>p.name).join(), texts=()=>project.pages.flatMap(p=>p.elements.map(e=>e.text)).join();
   const start=()=>{codeDiscarded=null; closePopmenu(); codeDirty=false; freshProject(); migrate(); setMode("visual"); undoStack.length=redoStack.length=0; addElement("button",50,50); const h=activePage(), p=createPage("Second"); project.activePageId=p.id; addElement("text",9,9); migrate(); render(); setMode("code");}, edit=()=>type(codeArea.value.replace('text="Button"','text="Edited"'));
   const row=n=>[...document.querySelectorAll("#pageList .page-item")][n].querySelector(".pgmenu").click(), pick=l=>menu().find(b=>b.textContent.includes(l)).click(), size=(q,v)=>{const i=$(q); i.value=v; i.dispatchEvent(new Event("change",{bubbles:true}));};
   const ops={
    "new page":[()=>click('[data-act="newpage"]'),()=>project.pages.length===3],
    "template":[()=>{click('[data-act="template"]'); menu()[0].click();},()=>project.pages.length===3],
    "delete page":[()=>{row(1); pick("Delete");},()=>pages()==="Home"],
    "duplicate page":[()=>{row(1); pick("Duplicate");},()=>project.pages.length===3&&/^Home,Second,Second \(/.test(pages())],
    "set as home":[()=>{row(1); pick("Set as Home");},()=>project.pages.find(p=>p.isHome).name==="Second"],
    "rename page":[()=>{row(1); pick("Rename"); const i=document.querySelector("#pageList input"); if(i){i.value="Third"; i.onkeydown(new KeyboardEvent("keydown",{key:"Enter"}));}},()=>pages()==="Home,Third"],
    "canvas width":[()=>size("#canvasW","555"),()=>project.pages[1].canvasW===555&&project.pages[0].canvasW!==555],
    "canvas height":[()=>size("#canvasH","666"),()=>project.pages[1].canvasH===666&&project.pages[0].canvasH!==666],
    "canvas preset":[()=>size("#canvasPreset","1"),()=>project.pages[1].canvasW===CANVAS_PRESETS[1].w&&project.pages[1].canvasH===CANVAS_PRESETS[1].h],
    "agent edits":[()=>applyAgentEdits({format:AgentDiff.EDITS_FORMAT,version:AgentDiff.EDITS_VERSION,edits:[{page:"Second",name:"text-1",set:{intent:"by agent"},was:{intent:""}}]}),()=>project.pages[1].elements[0].note==="by agent"],
   };
   for(const [k,[run,done]] of Object.entries(ops)){
    start(); edit(); run(); const at=[mode,codeDirty,pages(),texts()], both=()=>done()&&texts().startsWith("Edited"); ok(T+k+" keeps the code edits",mode==="code"&&!codeDirty&&both()&&codeArea.value.includes('text="Edited"'),at);
    $("#cApply").click(); ok(T+k+", then Apply",both(),[pages(),texts()]);
    start(); const before=JSON.stringify(project.pages); type(bad); run(); ok(T+k+" stops when the code is broken",JSON.stringify(project.pages)===before&&codeDirty&&codeArea.value===bad&&/code edits/.test(said()),[said(),pages()]);}
   start(); edit(); click('[data-act="clear"]'); menu()[0].click(); ok(T+"clear",project.pages.length===1&&!texts()&&!codeDirty,texts()); $("#cApply").click(); ok(T+"clear, then Apply",!texts(),texts()); undo(); undo(); ok(T+"clear is undone back to the code edits",texts().startsWith("Edited"),texts());
   start(); const all=JSON.stringify(project.pages); type(bad); click('[data-act="clear"]'); menu()[0].click(); ok(T+"clear stops when the code is broken",JSON.stringify(project.pages)===all&&codeDirty);
   start(); type(codeArea.value.replace(/Second/g,"Other")); row(1); pick("Delete"); ok(T+"a page renamed in the code is not deleted by its old name",pages()==="Home,Other"&&/choose again/.test(said()),[pages(),said()]);
   start(); ops["agent edits"][0](); const col=project.pages[1].elements[0].color, bar=$("#fillColor"); bar.value="#ff0000"; bar.dispatchEvent(new Event("input",{bubbles:true})); ok(T+"the Style color changes nothing behind the code",project.pages[1].elements[0].color===col&&codeArea.value===buildMarkdown(),project.pages[1].elements[0].color);
   start(); project.pages[1].name="Home"; migrate(); render(); edit(); row(1); pick("Delete"); ok(T+"of two pages that had the same name the right one is deleted",pages()==="Home"&&texts()==="Edited",[pages(),texts()]);
   start(); $("#cApply").click(); ok("Apply stays on the open page",activePage().name==="Second",activePage().name); codeDirty=false; setMode("visual");}
  // the keys for undo and redo in the visual view
  {const press=(k,o)=>document.dispatchEvent(new KeyboardEvent("keydown",Object.assign({key:k,bubbles:true,cancelable:true},o))), n=()=>activePage().elements.length, start=()=>{codeDiscarded=null; codeDirty=false; freshProject(); migrate(); setMode("visual"); undoStack.length=redoStack.length=0; if(document.activeElement) document.activeElement.blur(); addElement("button",50,50);};
   for(const [name,mod] of [["ctrl",{ctrlKey:true}],["cmd",{metaKey:true}]]){
    start(); press("z",mod); ok(`keys: ${name}+Z undoes`,n()===0,n()); press("Z",{...mod,shiftKey:true}); ok(`keys: ${name}+Shift+Z redoes`,n()===1,n()); press("z",mod); press("y",mod); ok(`keys: ${name}+Y redoes`,n()===1,n());}
   start(); const p=createPage("Gone"); migrate(); render(); deletePage(p); press("z",{ctrlKey:true}); ok("keys: a deleted page comes back",project.pages.length===2,project.pages.length);
   start(); press("z",{}); ok("keys: Z alone does nothing",n()===1); setMode("preview"); press("z",{ctrlKey:true}); ok("keys: no undo in the preview",n()===1); setMode("visual"); setSel("el",[activePage().elements[0].id]); render(); document.querySelector("#pText").focus(); press("z",{ctrlKey:true}); ok("keys: in a text field undo is left to the field",n()===1); document.activeElement.blur();}
  // Code view: what cannot be read is an error with its line and changes nothing; what is left out is listed
  {freshProject(); migrate(); addElement("button",50,50); createPage("Two"); project.activePageId=project.pages[1].id; addElement("text",20,20); project.pages[0].memos.push({id:"m90",x:1,y:2,w:180,h:70,text:"Memo"}); project.activePageId=project.pages[0].id; migrate(); setMode("visual");
   const md=buildMarkdown(), was=JSON.stringify(project), T=codeArea, notes=()=>[...document.querySelectorAll("#codeNotes li")].map(l=>l.textContent), msg=()=>document.querySelector("#toast").textContent, all=()=>project.pages.flatMap(p=>p.elements), put=t=>{undoStack.length=0; project=JSON.parse(was); setMode("code"); type(t); return applyCode();};
   const L=md.split("\n"), at=re=>L.findIndex(l=>re.test(l))+1, button=L[at(/<button/)-1], line=t=>md.replace(button,()=>t), B='<button name="b" x="1" y="2" w="30" h="20"', open=at(/```xml/), n=at(/<button/), two=at(/^## Two/), close=at(/^```$/);
   ok("code: the generated text is taken in without remarks",put(md)&&!notes().length&&all().length===2&&project.pages[0].memos.length===1,[msg(),notes()]);
   for(const [name,text,want] of [
    ["closing fence missing",L.filter((l,i)=>i!==close-1).join("\n"),open],["last closing fence missing",md.slice(0,md.lastIndexOf("```")),two+2],["##Two without a space",md.replace("## Two","##Two"),two],["heading with a space before it",md.replace("## Two"," ## Two"),two],["heading of the second page removed",md.replace("## Two",""),two+2],["heading with one # only",md.replace("## Two","# Two"),two+2],
    ["element in an element",line(`<card name="c" x="1" y="1" w="90" h="90">\n${B}/>\n</card>`),n+1],["group in a group",line(`<group>\n<group>\n${B}/>\n</group></group>`),n+1],["text between elements",line(button+"\nHello"),n],["x is a word",line(`${B.replace('x="1"','x="auto"')}/>`),n],["w is a percentage",line(`${B.replace('w="30"','w="50%"')}/>`),n],["opacity is a word",line(`${B} opacity="x"/>`),n],["x is too large",line(`${B.replace('x="1"','x="1e999"')}/>`),n],
    ["canvas width is a word",md.replace(/width="\d+"/,'width="wide"'),open+1],["broken tag",line(`${B}>`),null],["two screens in a block",md.replace("</screen>",'</screen>\n<screen name="X"></screen>'),at(/<\/screen/)+1],["element after the screen",md.replace("</screen>",`</screen>\n${B}/>`),at(/<\/screen/)+1],["element outside the block",md.replace("### 💭",`${B}/>\n### 💭`),at(/💭/)],["second block",md.replace("### 💭","```xml\n<screen></screen>\n```\n### 💭"),at(/💭/)],["memo with a huge number",md.replace("@(1,2)",`@(${"9".repeat(400)},2)`),at(/@\(1,2\)/)],["memo with a huge size",md.replace("@(1,2)",`@(1,2,${"9".repeat(400)},9)`),at(/@\(1,2\)/)],["element after the closing fence",md.replace(/^```$/m,"``` "+B+"/>"),close],["only page without a space",md.slice(0,md.indexOf("## Two")).replace("## Home","##Home"),at(/^## Home/)],["one ``` too many",md.replace(/^```$/m,"```\n```"),close+1],["memo without numbers",md.replace("@(1,2)","@(a,2)"),at(/@\(1,2\)/)],["text twice",line(`${B} text="A">B</button>`),n]
   ]){const r=put(text); ok("code error: "+name,text!==md&&!r&&(want===null?/line \d+/:new RegExp(`line ${want}:`)).test(msg())&&JSON.stringify(project)===was&&T.value===text&&codeDirty&&!undoStack.length,[want,msg()]);}
   for(const [name,text,test] of [
    ["text between the tags",line(`${B}>Hello</button>`),()=>all()[0].text==="Hello"],["two comments",line(`<!-- one -->\n<!-- two -->\n${B}/>`),()=>all()[0].note==="one\ntwo"],["a comment and a note",line(`<!-- one -->${B} note="two"/>`),()=>all()[0].note==="one\ntwo"],["a comment above a group",line(`<!-- one --><group>${B}/></group>`),()=>all()[0].note==="one"&&!!all()[0].groupId],
    ["a fence without xml",md.replace("```xml","```"),()=>all().length===2],["a fence with XML in capitals",md.replace("```xml","```XML"),()=>all().length===2],["px",line(`${B.replace('x="1"','x="12px"')}/>`),()=>all()[0].x===12],["an empty number",line(`${B.replace('x="1"','x=""')}/>`),()=>all()[0].x===0],["a > in a text",line(`${B} text="a > b"/>\n${B} opacity=".5"/>`),()=>all()[0].text==="a > b"&&all()[1].opacity===0.5],["Windows line ends",md.replace(/\n/g,"\r\n"),()=>all().length===2]
   ]) ok("code: taken in: "+name,put(text)&&test()&&!notes().length,[msg(),notes(),all()]);
   for(const [name,text,re] of [["prose",md.replace("### 💭","Some words\n### 💭"),new RegExp(`line ${at(/💭/)}: Some words`)],["prose before the pages",md.replace("## Home","Hello there\n\n## Home"),new RegExp(`line ${at(/^## Home/)}: Hello there`)],["unknown attribute",line(`${B} radius="8"/>`),new RegExp(`line ${n}: radius="8"`)],["unknown state",line(`${B} states="error,hover"/>`),/states="hover"/],["link to no page",line(`${B} link="Nowhere"/>`),new RegExp(`line ${n}: link="Nowhere"`)],["comment at the end",md.replace("</screen>","<!-- bye -->\n</screen>"),/bye/],["memo without a place",md.replace("- `@(1,2)`","- "),/Memo/],["a block of other code",md.replace("### 💭","```\ncode\n```\n### 💭"),/``` \(3 lines\)/],["words after the closing fence",md.replace(/^```$/m,"``` bye"),new RegExp(`line ${close}: bye`)],["words after ```xml",md.replace("```xml","```xml big"),new RegExp(`line ${open}: big`)],["a quote before the pages",md.replace("## Home","> remember this\n## Home"),/remember/],["another title",md.replace("# UI Design","# My app"),/line 1: # My app/],["a comment before the pages",md.replace("## Home","<!-- hi -->\n## Home"),/hi/],["an address before the pages",md.replace("## Home","<https://example.com>\n## Home"),/example/],["a link line added by hand",md+"### 🔗 Links\n- **text** `zz` → **Home**\n",/zz/],["another section",md+"\n### Ideas\n",/### Ideas/]])
    ok("code: left out and listed: "+name,put(text)&&notes().length===1&&re.test(notes()[0]),[msg(),notes()]);
   ok("code: the list shows markup as text",put(md.replace("### 💭","a <img src=x>\n### 💭"))&&!document.querySelector("#codeNotes img")&&/<img/.test(notes()[0]),notes()); put(md); ok("code: the list goes away with a clean Apply",!document.querySelector("#codeNotes"));
   setMode("code"); type(md.replace("## Two","##Two")); const pages=project.pages.length; click('[data-act="newpage"]'); ok("code: other actions stop at such an error too",project.pages.length===pages&&codeDirty&&new RegExp(`Not done.*line ${two}:`).test(msg()),msg()); discardCode(); codeDiscarded=null; setMode("visual");}
  // JSON edited by hand: ids that are doubled or numbers
  {const E=(o)=>Object.assign({type:"button",x:1,y:2,w:30,h:20,text:"B",color:"#ffffff"},o), take=d=>{freshProject(); migrate(); setMode("visual"); importProject(JSON.parse(JSON.stringify(d))); return project;}, ids=()=>project.pages.flatMap(p=>[p.id,...p.elements.map(e=>e.id),...p.memos.map(m=>m.id)]), unique=()=>new Set(ids()).size===ids().length&&ids().every(x=>typeof x==="string"&&x);
   let P=take({pages:[{id:"p1",name:"A",isHome:true,elements:[E({id:"e1",text:"one",groupId:"g1"}),E({id:"e1",text:"two",groupId:"g1",linkTo:"p2"}),E({id:"e3",text:"three"})],memos:[{id:"m1",x:1,y:1,text:"x"},{id:"m1",x:9,y:9,text:"y"}]},{id:"p2",name:"B",elements:[]}],activePageId:"p1",seq:3});
   ok("ids: a copied element gets its own",unique()&&P.pages[0].elements[0].id==="e1"&&P.pages[0].elements[1].linkTo==="p2",ids()); const [a,b]=P.pages[0].elements; ok("ids: the group is kept",a.groupId===b.groupId&&!!a.groupId&&!P.pages[0].elements[2].groupId); b.groupId=null; setSel("el",[a.id]); deleteSelected(); ok("ids: deleting one keeps the other",P.pages[0].elements.map(e=>e.text).join()==="two,three",P.pages[0].elements);
   P=take({pages:[{id:"p1",name:"A",isHome:true,elements:[E({id:"e1",linkTo:"p1"})]},{id:"p1",name:"A2",isHome:true,elements:[E({id:"e1",linkTo:"p1"})]}],activePageId:"p1",seq:"x"}); ok("ids: a copied page gets its own, links go to the first",unique()&&P.pages[0].id==="p1"&&P.pages.every(p=>p.elements[0].linkTo==="p1")&&P.pages.filter(p=>p.isHome).length===1,P); deletePage(P.pages[1]); ok("ids: deleting one page keeps the other",project.pages.map(p=>p.name).join()==="A");
   P=take({pages:[{id:1,name:"A",elements:[E({id:7,linkTo:2,groupId:5}),E({id:8,linkTo:"2",groupId:5}),E({id:9,type:"include",ref:2}),E({id:"7"})]},{id:2,name:"B",elements:[]}],activePageId:2,seq:0}); const X=P.pages[0].elements; ok("ids: numbers become text and stay connected",unique()&&X[0].linkTo===P.pages[1].id&&X[1].linkTo===P.pages[1].id&&X[2].ref===P.pages[1].id&&X[0].groupId===X[1].groupId&&!!X[0].groupId&&activePage().name==="B",P);
   project.activePageId=P.pages[0].id; setSel("el",[X[0].id]); render(); ok("ids: such an element can be selected",selObjs()[0]===X[0]); addElement("button",50,50); ok("ids: new ids do not meet old ones",unique(),ids());
   P=take({pages:[{id:{},name:"A",elements:[E({id:null}),E({id:true}),E({id:""}),E({id:"e99999999999999999999"}),E({id:"x",groupId:{}})]}]}); addElement("button",5,5); addElement("button",5,5); ok("ids: values that are no ids are replaced",unique()&&P.pages[0].elements[4].groupId===null,ids()); undoStack.length=redoStack.length=0;}
  // data under the old key is written under the new one / 旧键的数据写入新键
  if(STORE_KEY_LEGACY){const keep=[STORE_KEY,STORE_KEY_LEGACY].map(k=>[k,localStorage.getItem(k)]); localStorage.clear(); localStorage.setItem(STORE_KEY_LEGACY,JSON.stringify({pages:[{id:"p1",name:"Old",elements:[]}],activePageId:"p1",seq:1}));
   boot(); saveNow(); ok("old key: read, and saved under the new key",project.pages[0].name==="Old"&&/Old/.test(localStorage.getItem(STORE_KEY)||"")); localStorage.clear(); boot(); saveNow(); ok("nothing is written before something is drawn",localStorage.getItem(STORE_KEY)===null); keep.forEach(([k,v])=>{if(v!==null) localStorage.setItem(k,v);});}
  // the same sketch in two tabs: localStorage plays the other tab
  {const start=()=>{freshProject(); migrate(); undoStack.length=redoStack.length=0; setMode("visual"); localStorage.removeItem(STORE_KEY); storedRaw=null; savedDesign=null; addElement("button",50,50); saveNow();}, raw=()=>localStorage.getItem(STORE_KEY), leave=()=>{const e=new Event("beforeunload",{cancelable:true}); window.dispatchEvent(e); return e.defaultPrevented;}, bar=()=>document.querySelector("#otherTab"), press=t=>[...bar().querySelectorAll("button")].find(b=>b.textContent===t).click(), texts=()=>project.pages.flatMap(p=>p.elements.map(e=>e.text)).join(),
     other=(()=>{const p=JSON.parse(JSON.stringify(project)); return t=>{const q=JSON.parse(raw()); q.pages[0].elements[0].text=t; const r=JSON.stringify(q); localStorage.setItem(STORE_KEY,r); return r;};})();
   start(); let o=other("Newer"); ok("two tabs: closing an unchanged tab keeps the newer version",!leave()&&raw()===o,raw());
   start(); createPage("Two"); migrate(); saveNow(); o=other("Newer"); project.activePageId=project.pages[1].id; ok("two tabs: only another page open is not a change",!leave()&&raw()===o,raw());
   start(); o=other("Newer"); activePage().elements[0].text="Mine"; saveNow(); ok("two tabs: both changed: nothing is overwritten, the user is told",raw()===o&&!!bar()&&/another tab/.test(bar().textContent)&&bar().getBoundingClientRect().height>0,raw()); ok("two tabs: closing asks while something is unsaved",leave()&&raw()===o);
   press("Load that version"); ok("two tabs: load the other version",texts()==="Newer"&&!bar()&&!leave(),texts()); undo(); ok("two tabs: undo brings back this tab's version",texts()==="Mine"); saveNow(); ok("two tabs: saved again after the choice",/Mine/.test(raw())&&!bar(),raw());
   start(); other("Newer"); activePage().elements[0].text="Mine"; saveNow(); press("Keep this one"); ok("two tabs: keep this version",/Mine/.test(raw())&&!bar()&&!leave(),raw()); undo(); ok("two tabs: undo shows the other version",texts()==="Newer",texts());
   start(); o=other("Newer"); window.dispatchEvent(new StorageEvent("storage",{key:STORE_KEY,newValue:o})); ok("two tabs: told as soon as the other tab saves",!!bar()); hideOtherTab(); window.dispatchEvent(new StorageEvent("storage",{key:PREFS_KEY,newValue:"{}"})); ok("two tabs: other keys do not matter",!bar());
   start(); {const q=JSON.parse(raw()); q.activePageId="p77"; q.seq=99; o=JSON.stringify(q);} localStorage.setItem(STORE_KEY,o); window.dispatchEvent(new StorageEvent("storage",{key:STORE_KEY,newValue:o})); activePage().elements[0].text="Mine"; saveNow(); ok("two tabs: another page opened there is no other version",!bar()&&/Mine/.test(raw()),raw());
   start(); localStorage.setItem(STORE_KEY,"{broken"); activePage().elements[0].text="Mine"; saveNow(); press("Load that version"); ok("two tabs: a version that cannot be read changes nothing",texts()==="Mine"&&!!bar()); press("Keep this one"); ok("two tabs: and can be replaced",/Mine/.test(raw())&&!bar());
   start(); localStorage.removeItem(STORE_KEY); ok("a sketch deleted from the storage is not written back on closing",!leave()&&raw()===null,raw()); activePage().elements[0].text="Mine"; saveNow(); ok("but a change is saved",/Mine/.test(raw()||""));
   start(); project.activePageId=createPage("Two").id; saveNow(); project.activePageId=project.pages[0].id; saveNow(); ok("the open page is still remembered",JSON.parse(raw()).activePageId===project.pages[0].id);
   start(); const set=Storage.prototype.setItem; Storage.prototype.setItem=()=>{throw new Error("full")}; activePage().elements[0].text="Mine"; ok("closing asks when saving fails",leave()); Storage.prototype.setItem=set; saveNow(); ok("and not when it works again",!leave()&&/Mine/.test(raw()));}
  // names of pages: taken names that come later, two new pages, names of spaces only
  {project={pages:[{id:"p1",name:" ",elements:[]},{id:"p2",name:"Page 1",elements:[]},{id:"p3",name:"\t",elements:[]},{id:"p4",name:"Page 3",elements:[]}],activePageId:"p1",seq:9}; migrate(); const names=project.pages.map(p=>p.name); ok("names given to unnamed pages avoid the ones that come later",new Set(names).size===4&&names[1]==="Page 1"&&names[3]==="Page 3"&&names.every(x=>x.trim()),names);
   freshProject(); createPage("Page 3"); migrate(); render(); click('[data-act="newpage"]'); click('[data-act="newpage"]'); ok("new pages avoid names that are taken",new Set(project.pages.map(p=>p.name)).size===4,project.pages.map(p=>p.name)); renamingPageId=null; render();}
  // only a change of the order is told as a change of the order; the target counts as part of the design
  {freshProject(); migrate(); setMode("visual"); for(let i=0;i<3;i++) addElement("button",50+i*200,50); const a=buildAgentExport(); addElement("text",9,300); const b=buildAgentExport(), added=AgentDiff.diff(a,b), gone=AgentDiff.diff(b,a); ok("adding or removing an element is not a new order",!added.unchanged&&!gone.unchanged&&!added.changedPages[0].order&&!gone.changedPages[0].order,[added,gone]);
   const E=activePage().elements; E.push(E.shift()); ok("a new order is told",!!AgentDiff.diff(b,buildAgentExport()).changedPages[0].order);
   freshProject(); migrate(); setMode("code"); type(codeArea.value+" x"); discardCode(); project.target="Elsewhere"; ok("discarded code does not come back for another target",!canRestoreCode()); codeDiscarded=null; setMode("visual");}
  ok("no dialog was opened",dialogs===0,dialogs);}
 // JSON import: a file that cannot be used changes nothing; one that can is undone by undo and survives Apply
 {const type=t=>{codeArea.value=t;codeArea.dispatchEvent(new Event("input",{bubbles:true}));}, said=()=>document.querySelector("#toast").textContent;
  const pick=async text=>{const i=document.querySelector("#fileInput"), d=new DataTransfer(); d.items.add(new File([text],"p.json",{type:"application/json"})); document.querySelector("#toast").textContent=""; i.files=d.files; i.dispatchEvent(new Event("change")); for(let n=0;n<100&&!said();n++) await new Promise(r=>setTimeout(r,20)); return said();};
  const stored=()=>{saveNow(); return localStorage.getItem(STORE_KEY);}, texts=()=>project.pages.flatMap(p=>p.elements.map(e=>e.text)).join(), el=o=>Object.assign({id:"e2",type:"button",x:1,y:2,w:30,h:20,text:"New",note:"",color:"#ffffff",opacity:1},o);
  const good=JSON.stringify({pages:[{id:"p1",name:"Other",isHome:true,elements:[el()],memos:[]}],activePageId:"p1",seq:2});
  freshProject(); migrate(); render(); addElement("button",50,50); activePage().elements[0].text="Mine"; render(); addElement("text",9,9); undo(); const start=stored(), screen=elLayer.innerHTML, redos=redoStack.length, undos=undoStack.length;
  const refused={"not JSON":"{","null":"null","a list":"[]","no pages":'{"pages":[]}',"page without elements":'{"pages":[{"id":"p1","name":"A"}],"activePageId":"p1"}',"a null page":'{"pages":[null]}',"element without a type":'{"pages":[{"id":"p1","elements":[{"id":"e1"}]}]}',"memos not a list":'{"pages":[{"id":"p1","elements":[],"memos":{}}]}',"cannot be drawn":JSON.stringify({pages:[{id:"p1",name:"A",elements:[el({text:{toString:1}})]}]}),"a color that is no text":JSON.stringify({pages:[{id:"p1",name:"A",elements:[el({color:{toString:1}})]}]}),"cannot be written":JSON.stringify({pages:[{id:"p1",name:"A",elements:[el({textPos:{toString:1}})]}]}),"a target that is no text":JSON.stringify({target:{toString:1},pages:[{id:"p1",name:"A",elements:[]}]})};
  for(const [k,t] of Object.entries(refused)){
   const m=await pick(t); ok("json import refused: "+k,/failed/.test(m)&&stored()===start&&elLayer.innerHTML===screen&&redoStack.length===redos&&undoStack.length===undos,[m,project.pages]);}
  for(const [k,t] of Object.entries(refused)){ setMode("code"); const text=codeArea.value.replace('text="Mine"','text="Edited"'); type(text); const m=await pick(t); ok("json import refused with code edits: "+k,/failed/.test(m)&&stored()===start&&codeDirty&&codeArea.value===text&&undoStack.length===undos&&redoStack.length===redos,[m,codeDirty,undoStack.length]); discardCode(); codeDiscarded=null; setMode("visual");}
  let m=await pick(JSON.stringify({pages:[{id:"p1",name:"A",elements:[]},{id:"p2",name:"B",isHome:true,elements:[]}],activePageId:"gone"})); ok("json import: opens the home page if the open one is gone",project.activePageId==="p2",project.activePageId); undo();
  m=await pick(good); ok("json import: done",/^Imported/.test(m)&&texts()==="New"&&JSON.parse(stored()).pages[0].name==="Other",[m,texts()]); undo(); ok("json import: undo brings the old project back",stored()===start,project);
  setMode("code"); type(codeArea.value.replace('text="Mine"','text="Edited"')); await pick(good); ok("json import with code edits: the imported design is in the code",texts()==="New"&&!codeDirty&&codeArea.value.includes('text="New"'),texts()); document.querySelector("#cApply").click(); ok("json import with code edits: Apply keeps it",texts()==="New",texts());
  undo(); undo(); ok("json import with code edits: undo brings the edits back",texts()==="Edited",texts()); undo(); ok("json import with code edits: and then the start",stored()===start);
  setMode("code"); const bad="## x\n```xml\n<screen><a></screen>\n```"; type(bad); m=await pick(good); ok("json import with broken code edits: nothing changes",stored()===start&&codeDirty&&codeArea.value===bad&&/code edits/.test(m),m); await pick("{"); ok("json import with code edits: a refused file leaves them alone",codeDirty&&codeArea.value===bad&&stored()===start); discardCode(); setMode("visual");
  await pick('{"pages":[{"name":"A","elements":[{"type":"text","x":null,"id":"e7"},{"type":"text"}]},{"name":"B","elements":[]}]}'); const ids=project.pages.flatMap(p=>[p.id,...p.elements.map(e=>e.id)]); addElement("text",5,5); ok("json import: missing ids and numbers are filled in",new Set([...ids,activePage().elements.at(-1).id]).size===5&&ids.every(Boolean)&&activePage().elements.every(e=>[e.x,e.y,e.w,e.h].every(Number.isFinite)),project.pages);}
 // text stays readable on a dark fill and is unchanged on a light one, for every type; the PNG is drawn the same way
 {const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
  const hex=f=>{f=String(f||"").toLowerCase(); if(/^#[0-9a-f]{3}$/.test(f))f="#"+[...f.slice(1)].map(c=>c+c).join(""); return /^#[0-9a-f]{6}$/.test(f)?f:null;};
  const over=(h,op)=>"#"+[1,3,5].map(i=>Math.round(parseInt(h.slice(i,i+2),16)*op+255*(1-op)).toString(16).padStart(2,"0")).join("");
  const contrast=(a,b)=>{const x=lum(a)+.05,y=lum(b)+.05;return Math.max(x,y)/Math.min(x,y);};
  // what a text stands on: the last shape painted before it that covers it (null: nothing of its own element)
  const texts=g=>[...g.querySelectorAll(":scope > text")].map(t=>{const a=t.getAttribute("text-anchor"),s=+t.getAttribute("font-size"),x=+t.getAttribute("x")+(a==="end"?-3:a==="middle"?0:3),y=+t.getAttribute("y")-s*.3; let bg=null;
    for(let n=t.previousElementSibling;n&&!bg;n=n.previousElementSibling){const f=hex(n.getAttribute("fill")); if(!f)continue; const A=k=>+n.getAttribute(k);
      const hit=n.tagName==="rect"?x>=A("x")&&x<=A("x")+A("width")&&y>=A("y")&&y<=A("y")+A("height"):n.tagName==="circle"?Math.hypot(x-A("cx"),y-A("cy"))<=A("r"):false;
      if(hit)bg=over(f,n.hasAttribute("fill-opacity")?A("fill-opacity"):1);}
    return {text:t.textContent,fill:hex(t.getAttribute("fill")),bg};});
  const sample=(type,color,opacity=1)=>{const d=TYPES[type];return {type,w:d.w,h:d.h,x:0,y:0,text:d.text||"Label",color,opacity,textPos:null};};
  const drawn=(type,color,opacity)=>{const g=document.createElementNS(SVGNS,"g"); drawShapes(g,sample(type,color,opacity),0); return texts(g);};
  const types=Object.keys(TYPES), DARK=["#101828","#0d6efd","#7a1f1f"], bad=L=>L.filter(t=>t.bg&&contrast(t.fill,t.bg)<3);
  const SHARED={include:"#3a6dd0",select:"#444444,#8a8f99",checkbox:"#2563eb,#1d2330",radio:"#1d2330",tabs:"#2563eb,#4a4f59,#4a4f59",dialog:"#1d2330,#8a8f99,#4a4f59,#ffffff",toast:"#ffffff",text:"self",rect:"#1d2330",image:"#8a8f99",icon:"self",divider:"",button:"#1d2330",card:"#1d2330",list:Array(5).fill("#4a4f59").join()};
  const LIGHT=CFG.types.navbar?{...SHARED,heading:"self",link:"self",input:"#444444",textarea:"#444444",navbar:"#1d2330,#4a4f59,#4a4f59,#4a4f59,#4a4f59",header:"#1d2330,#8a8f99",footer:"#c4c9d2",sidebar:"#4a4f59,#4a4f59,#4a4f59",section:"#8a8f99",table:"#1d2330,#1d2330,#1d2330",video:"#2b2f3a"}
   :{...SHARED,textfield:"#444444",toggle:"",topbar:"#ffffff,#ffffff,#ffffff",bottombar:"#5b9dff,#8a8f99,#8a8f99",sheet:"#1d2330",fab:"#ffffff"};
  const fills=(t,c,op)=>drawn(t,c,op).map(x=>["heading","text","link","icon"].includes(t)&&x.fill===c?"self":x.fill).join();   // text whose color is the element's own
  const light=Object.fromEntries(types.map(t=>[t,fills(t,"#fff7e0")]));
  ok("light fill: text colors as before",types.every(t=>light[t]===LIGHT[t]),types.filter(t=>light[t]!==LIGHT[t]).map(t=>[t,light[t]]));
  ok("white fill: text colors as on a light fill",types.every(t=>fills(t,"#ffffff")===light[t]),types.filter(t=>fills(t,"#ffffff")!==light[t]));
  const onFill=types.filter(t=>drawn(t,"#fff7e0").some(x=>x.bg==="#fff7e0"));
  ok("the check sees the types that write on their own fill",["button","rect","select","tabs","dialog","card","list","image"].every(t=>onFill.includes(t)),onFill);
  DARK.forEach(c=>{const f=types.flatMap(t=>bad(drawn(t,c)).map(x=>[t,x.text,x.fill,x.bg])); ok("dark fill "+c+": every text is readable",!f.length,f);});
  ok("dark but nearly transparent fill: text stays dark",types.every(t=>fills(t,"#101828",.1)===light[t]),types.filter(t=>fills(t,"#101828",.1)!==light[t]));
  freshProject(); migrate(); const pg=activePage(); pg.canvasW=1400; pg.canvasH=types.length*40+900; types.forEach((t,i)=>pg.elements.push(Object.assign(sample(t,"#101828"),{id:nextId("e"),name:t,y:i*40,note:"",states:[],constraint:"flexible",linkTo:null,ref:null,groupId:null})));
  const svg=pageSvg(pg,false), f=[...svg.querySelectorAll(":scope > g")].flatMap((g,i)=>bad(texts(g)).map(x=>[types[i],x.text,x.fill,x.bg]));
  ok("exported picture: every text on a dark fill is readable",svg.querySelectorAll(":scope > g").length===types.length&&!f.length,f);
  const png=await pagePng(pg,false); ok("exported picture: PNG is made",png.size>1000,png.size);}
 // white is written out where it is a real choice, and left out where it means "never set"
 {freshProject(); migrate(); const pg=activePage(), own=pal.filter(t=>TYPES[t].color), none=pal.filter(t=>!TYPES[t].color&&t!=="include");
  pal.filter(t=>t!=="include").forEach((t,i)=>{$("#fillColor").value="#ffffff"; addElement(t,100,40+i*20); pg.elements.at(-1).name=t;});
  const md=()=>Object.fromEntries([...buildMarkdown().matchAll(/<(\w+) name="([^"]+)"([^>]*)\/>/g)].map(m=>[m[2],(m[3].match(/color="([^"]*)"/)||[])[1]])), ui=()=>Object.fromEntries(AgentDiff.flatten(buildAgentExport().pages[0].elements).map(n=>[n.name,n.style.color]));
  ok("no color chosen: left out as before",none.length>5&&none.every(t=>md()[t]===undefined&&ui()[t]===undefined)&&own.every(t=>md()[t]===TYPES[t].color&&ui()[t]===TYPES[t].color),[md(),ui()]);
  pg.elements.forEach(e=>{e.color="#ffffff";}); ok("white text is written out",["text","icon"].every(t=>own.includes(t))&&own.every(t=>md()[t]==="#ffffff"&&ui()[t]==="#ffffff")&&none.every(t=>md()[t]===undefined&&ui()[t]===undefined),[md(),ui()]);
  const old=strip(project); project=parseMarkdown(buildMarkdown()); migrate(); ok("white survives the Markdown round trip",strip(project)===old);
  project=parseMarkdown(buildMarkdown().replace(/ color="[^"]*"/g,"")); migrate(); ok("older Markdown without the white color reads as before",project.pages[0].elements.every(e=>e.color==="#ffffff"));}
 // notes come back as they were, and the XML is read correctly by any XML parser
 {freshProject(); migrate(); const pg=activePage(), notes=["a.card--big → https://example.com/?a=1&b=2","https://example.com/?a=1&amp;b=2&copy=3","--","-- start & end --","a - b - c-","<!-- \"quoted\" & 'x' --> <b>","plain","&#45;&","R&D"];
  notes.forEach((n,i)=>{addElement(i%3===2?"include":"text",100,40+i*20); pg.elements.at(-1).note=n;}); pg.elements.filter((e,i)=>i>5).forEach(e=>{e.groupId="g99";});
  const got=()=>activePage().elements.map(e=>e.note), md=buildMarkdown(), xml=md.match(/```xml\n([\s\S]*?)```/)[1], doc=new DOMParser().parseFromString(xml,"application/xml");
  const read=[...doc.querySelectorAll("text,include")].map(n=>{let p=n.previousSibling; while(p&&p.nodeType===3)p=p.previousSibling; return n.getAttribute("note")??(p&&p.nodeType===8?p.data.trim():"");});
  ok("notes: the exported XML is valid and holds them exactly",!doc.querySelector("parsererror")&&JSON.stringify(read)===JSON.stringify(notes),read);
  project=parseMarkdown(md); migrate(); ok("notes: Markdown round trip",JSON.stringify(got())===JSON.stringify(notes),got()); ok("notes: a second round trip is the same",buildMarkdown()===md);
  ok("notes: a plain one is still a comment",md.includes("<!-- plain -->")&&md.includes("<!-- R&D -->"));
  project=parseMarkdown('## A\n```xml\n<screen><!-- old & note --><text name="t" text="a & b"/></screen>\n```'); migrate(); ok("bare & in older Markdown is still read",got()[0]==="old & note"&&activePage().elements[0].text==="a & b",activePage().elements[0]);}
 // backticks, line breaks and control characters in a text
 {freshProject(); migrate(); const pg=activePage(), f="```", T=["a "+f+" b",f,f+"xml <x/> "+f,"two\nlines\tand a tab\n"+f+"\n## not a page","bell\x07 nul\x00 esc\x1b[1m\ufffe half\ud83d emoji \u{1F600}"], clean=T.map(t=>t.replace(/[\x00-\x08\x1b\ufffe]|\ud83d(?![\udc00-\udfff])/g,""));
  T.forEach((t,i)=>{addElement("text",100,40+i*20); const e=pg.elements.at(-1); e.text=t; e.note=f+" note "+f+(i>3?"\x07":""); e.linkTo=i===3?pg.id:null;}); pg.memos.push({id:nextId("m"),x:5,y:5,w:180,h:70,text:f+" memo\x07"});
  const got=()=>activePage().elements.map(e=>e.text), ui=()=>AgentDiff.flatten(buildAgentExport().pages[0].elements).map(n=>n.text); const png=await pagePng(pg,true); ok("odd characters: PNG is made",png.size>1000);
  ok("odd characters: ui.json holds the cleaned text",JSON.stringify(ui())===JSON.stringify(clean),ui());
  setMode("code"); const applied=applyCode(); setMode("visual"); ok("odd characters: Apply works and keeps the texts",applied&&project.pages.length===1&&JSON.stringify(got())===JSON.stringify(clean),[applied,got()]);
  ok("odd characters: notes and memos come back",activePage().elements.every(e=>e.note===f+" note "+f)&&activePage().memos.length===1&&activePage().memos[0].text===f+" memo",[activePage().elements.map(e=>e.note),activePage().memos]);
  project={pages:[{id:"p1",name:"Old\x01",isHome:true,elements:[{id:"e1",type:"text",x:1,y:1,w:9,h:9,text:"x\x02y\ud83d"}]}],activePageId:"p1",seq:1}; migrate(); ok("odd characters: stored data is cleaned when it is loaded",project.pages[0].name==="Old"&&got()[0]==="xy",project.pages[0]);
  project=parseMarkdown('## A\n'+f+'xml\n<screen><text name="t" text="one line"/></screen>'+f+'\n'); migrate(); ok("hand-written block closed on the same line is still read",got()[0]==="one line");}
 // texts that look like parts of the Markdown, notes with line breaks, a page without a name
 {const T=["a\u2028## b","a\u2029## b","### \u{1F4AD} Vibe Memos","x\n### Vibe Memos\n- `@(1,2)` no","## c"], N=["one\ntwo","one\r\ntwo\tthree","a\u2028## b","### Vibe Memos","- -- -"];
  freshProject(); migrate(); const pg=activePage(); T.forEach((t,i)=>{addElement("text",100,40+i*20); const e=pg.elements.at(-1); e.text=t; e.note=N[i];}); pg.memos.push({id:nextId("m"),x:5,y:6,w:180,h:70,text:"real memo\u2028## d"},{id:nextId("m"),x:7,y:8,w:180,h:70,text:"### Vibe Memos"});
  project.pages.push({id:"p90",isHome:false,elements:[{id:"e90",type:"text",x:1,y:1,w:9,h:9,text:"kept",color:"#1d2330"}]}); migrate(); ok("a page without a name gets one",project.pages[1].name==="Page 2",project.pages[1].name);
  const st=()=>project.pages.map(p=>[p.name,p.elements.map(e=>[e.text,e.note]),p.memos.map(m=>[m.x,m.y,m.text.replace("\u2028","\n")])]), before=JSON.stringify(st()), md=buildMarkdown(); setMode("code"); const done=applyCode(); setMode("visual");
  ok("texts like Markdown: pages, elements, notes and memos survive Apply",done&&JSON.stringify(st())===before&&buildMarkdown()===md,[JSON.parse(before),st()]);
  const intents=AgentDiff.flatten(buildAgentExport().pages[0].elements).map(n=>n.intent); ok("texts like Markdown: ui.json holds the same notes",JSON.stringify(intents)===JSON.stringify(N),intents);
  freshProject(); activePage().name="長".repeat(300); createPage("長".repeat(300)+"x"); createPage("\u{1F468}\u200D\u{1F469}\u200D\u{1F467}".repeat(40)); createPage("short"); const f=[...screenFiles().values()];
  ok("long page names give usable file names",new Set(f).size===4&&f.every(n=>new TextEncoder().encode(`${n}.labeled.png`).length<=255&&!/\p{Cs}/u.test(n))&&f[3]==="short",f.map(n=>n.length));}
 // what the Markdown used to lose: every page is drawn the same after Apply, and links go where they went
 {const pics=()=>project.pages.map(p=>new XMLSerializer().serializeToString(pageSvg(p,false))), at=id=>project.pages.findIndex(p=>p.id===id), go=()=>project.pages.map(p=>p.elements.map(e=>[at(e.linkTo),at(e.ref),e.opacity])), memos=()=>project.pages.map(p=>p.memos.map(m=>[m.x,m.y,m.w,m.h,m.text])), all=()=>JSON.stringify([pics(),go(),memos(),project.pages.map(p=>p.name),AgentDiff.revision(buildAgentExport())]);
  const E=(id,o)=>Object.assign({id,type:"text",x:10,y:10,w:100,h:30,text:(o||{}).type==="include"?"":id,note:"",color:"#1d2330",opacity:1},o), P=(id,name,elements,memos=[])=>({id,name,elements,memos,isHome:id==="p1"}), put=(...pages)=>{project={pages,activePageId:"p1",seq:99}; migrate();}, apply=()=>{setMode("code"); codeDirty=true; const d=applyCode(); setMode("visual"); return d;};
  const trip=(name,...pages)=>{put(...pages); const a=all(), md=buildMarkdown(), d=apply(); ok("round trip: "+name,d&&all()===a&&buildMarkdown()===md,[JSON.parse(a).slice(1),JSON.parse(all()).slice(1)]);};
  trip("pages with the same name",P("p1","A",[E("e1",{linkTo:"p2"}),E("e2",{linkTo:"p3"}),E("e3",{type:"include",ref:"p2"})]),P("p2","A",[E("e4",{linkTo:"p1"})]),P("p3","A (2)",[])); ok("same names: the first keeps its name, links their page",project.pages.map(p=>p.name).join()==="A,A (3),A (2)"&&JSON.stringify(go()[0].map(x=>x[0]))==="[1,2,-1]",[go(),project.pages.map(p=>p.name)]);
  trip("opacity of an include",P("p1","A",[E("e1",{type:"include",ref:"p2",opacity:.4}),E("e2",{type:"include",ref:"p2"})]),P("p2","B",[E("e3")])); ok("include: opacity in ui.json only if it is not 1",JSON.stringify(AgentDiff.flatten(buildAgentExport().pages[0].elements).map(n=>n.style))==='[{"opacity":0.4},null]',buildAgentExport().pages[0].elements);
  const M=(id,o)=>Object.assign({id,x:3,y:4,w:180,h:70,text:""},o);
  trip("memos",P("p1","A",[],[M("m1",{text:"one\ntwo\n\n  three\n",w:240,h:99}),M("m2",{text:"\n## x\n### Vibe Memos\n- `@(9,9)` no\n```\n```xml\n<screen/>"}),M("m3"),M("m4",{text:"  x  ",h:71}),M("m5",{text:"a\n\n\n\nb"})]),P("p2","B",[E("e1")],[M("m6",{text:"last\n"})]));
  put(P("p1","A",[["heading","text","link","image","icon","divider","toggle","fab","button","rect","card"].filter(t=>TYPES[t]).map((type,i)=>{const e=E("e"+i,{type,y:i*40}); delete e.color; return e;})].flat())); const drawn=project.pages[0].elements.map(e=>{const g=document.createElementNS(SVGNS,"g"), h=g.cloneNode(), c={...e}; if((TYPES[e.type]||{}).color) delete c.color; drawShapes(g,e,0); drawShapes(h,c,0); return g.innerHTML===h.innerHTML;}); ok("old data without a color: drawn as before",drawn.every(Boolean),drawn); const a=all(); ok("old data without a color: round trip",apply()&&all()===a,project.pages[0].elements.map(e=>[e.type,e.color]));
  // a page renamed in its heading keeps its links, also when two names are swapped
  const edit=(...r)=>{put(P("p1","A",[E("e1",{linkTo:"p2"}),E("e2",{type:"include",ref:"p2"})]),P("p2","B",[E("e3",{linkTo:"p1"})])); let md=buildMarkdown(); r.forEach(([x,y])=>{if(!md.includes(x)) throw new Error("no "+x); md=md.replace(x,y);}); project=parseMarkdown(md); migrate(); return JSON.stringify([project.pages.map(p=>p.name),go().map(p=>p.map(e=>e.slice(0,2))),project.pages.findIndex(p=>p.isHome)]);};
  const want=(a,b)=>JSON.stringify([[a,b],[[[1,-1],[-1,1]],[[0,-1]]],0]);
  let g=edit(["## B\n","## New\n"]); ok("heading renamed: links follow",g===want("A","New"),g); g=edit(["## A (entry point)\n","## New (entry point)\n"]); ok("heading of the home page renamed: links follow",g===want("New","B"),g);
  g=edit(["## A (entry point)\n","## X\n"],["## B\n","## A\n"],["## X\n","## B\n"]); ok("headings swapped: links and home stay with the page",g===want("B","A"),g);
  g=edit(["## B\n","## New\n"],['link="B"','link="New"'],['ref="B"','ref="New"']); ok("heading and links renamed",g===want("A","New"),g);
  // renaming in the list to a name that is taken
  put(P("p1","A",[]),P("p2","B",[])); renamingPageId="p2"; render(); const inp=document.querySelector("#pageList input"); inp.value="A"; inp.onkeydown(new KeyboardEvent("keydown",{key:"Enter"})); ok("rename to a name that is taken",project.pages.map(p=>p.name).join()==="A,A (2)",project.pages.map(p=>p.name));
  const h=parseMarkdown("## A\n```xml\n<screen name=\"A\"></screen>\n```\n\u3000### Vibe Memos\n  - `@(1,2)` one\r\n    more\n\n    end\n### Links\n- `@(8,8)` no\n### Vibe Memos again\n\t- `@(3,4, 200, 80)` two\n").pages[0].memos.map(m=>[m.x,m.y,m.w,m.h,m.text]); ok("hand-written memos: indented, two sections, CRLF",JSON.stringify(h)===JSON.stringify([[1,2,180,70,"one\nmore\n\nend"],[3,4,200,80,"two"]]),h);}
 // memos of hand-written Markdown, wherever they stand
 {const f="```", x='<screen name="A"><text name="t" text="### Vibe Memos '+f+'"/></screen>', m="### \u{1F4AD} Vibe Memos\n- `@(5,6)` keep me\n", forms={after:`${f}xml\n${x}\n${f}\n\n${m}`,before:`${m}\n${f}xml\n${x}\n${f}\n`,"indented heading":`${f}xml\n${x}\n${f}\n ${m}`,"closed on the same line":`${f}xml\n${x}${f}\n${m}\n${f}\nother\n${f}\n`,"closed on the same line, nothing after":`${m}${f}xml\n${x}${f}`};
  Object.entries(forms).forEach(([k,v])=>{const p=parseMarkdown("## A\n"+v).pages; ok("hand-written memos: "+k,p.length===1&&p[0].memos.length===1&&p[0].memos[0].text==="keep me"&&p[0].elements.length===1&&p[0].elements[0].text==="### Vibe Memos "+f,p);});
  freshProject(); migrate(); const pg=activePage(); addElement("text",100,40); pg.elements[0].note="</screen>"+f+" x"; pg.elements[0].text="</screen>"+f; project=parseMarkdown(buildMarkdown()); migrate(); ok("the end of a block inside a text or note is not the end",activePage().elements[0]?.note==="</screen>"+f+" x"&&activePage().elements[0].text==="</screen>"+f,project.pages);
  project={pages:[{id:"p1",name:"Home",isHome:true,elements:[]},{id:"p2",name:"Page 3",elements:[{id:"e1",type:"text",x:1,y:1,w:9,h:9,text:"a",color:"#1d2330",linkTo:"p3"}]},{id:"p3",name:" ",elements:[]},{id:"p4",name:"",elements:[]}],activePageId:"p1",seq:9}; migrate(); const names=project.pages.map(p=>p.name); project=parseMarkdown(buildMarkdown()); migrate();
  ok("pages without a name get names of their own; links keep their target",new Set(names).size===4&&project.pages[1].elements[0].linkTo===project.pages[2].id,names);
  {const f="```", pg=(h,l)=>`## ${h}\n${f}xml\n<screen><text name="t" text="${h}" link="${l}"/></screen>\n${f}\n`; project=parseMarkdown(pg("(entry point)","Page 1")+pg("Page 1","Page 2")+pg("Page 2","Page 1")); migrate(); const P=project.pages, to=i=>P.findIndex(p=>p.id===P[i].elements[0].linkTo);
   ok("hand-written page without a name does not take a name that comes later",new Set(P.map(p=>p.name)).size===3&&[to(0),to(1),to(2)].join()==="1,2,1",P.map(p=>p.name));}}
 // HTML import
 if(window.HtmlImport){const f=new File(['<html><body><nav><a href=#>A</a><a href=#>B</a></nav><h1>Hi</h1><form><input placeholder=x><select><option>o</option></select><input type=checkbox><button>Go</button></form></body></html>'],"a.html",{type:"text/html"});
  freshProject(); const res=await HtmlImport.importHtmlFiles([f],{canvasW:1280,htmlFile:f}); applyHtmlImport(res); ok("html import names",activePage().elements.length>=5&&uniq(activePage())&&activePage().elements.every(e=>Array.isArray(e.states)),activePage().elements);}
}catch(e){out.push("FAIL exception "+e.stack)}
const d=document.createElement("pre"); d.id="RESULT"; d.textContent=JSON.stringify({out}); document.body.innerHTML=""; document.body.appendChild(d);
})();
