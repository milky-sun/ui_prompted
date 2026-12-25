// Import HTML: mapping rules found on real pages, and the warnings panel. Run by run.mjs.
(async()=>{const out=[];const ok=(n,c,x)=>out.push((c?"PASS ":"FAIL ")+n+(c?"":" :: "+JSON.stringify(x)));
try{
 const load=async(body,css="")=>{const f=new File([`<html><head><style>body{margin:0;font:16px sans-serif}${css}</style></head><body>${body}</body></html>`],"a.html",{type:"text/html"}); return HtmlImport.importHtmlFiles([f],{canvasW:1280,htmlFile:f});};
 const els=async(body,css)=>(await load(body,css)).pages[0].elements, of=(L,t)=>L.filter(e=>e.type===t), txt=(L,t)=>of(L,t).map(e=>e.text);
 let L;
 L=await els("<table><tr><td><table><tr><td><a href=#>One</a></td></tr></table></td></tr><tr><td>Two</td></tr></table>"); ok("layout table is opened",!of(L,"table").length&&/One/.test(JSON.stringify(L))&&/Two/.test(JSON.stringify(L)),L);
 L=await els("<table><thead><tr><th></th><th>Free</th><th>Pro, big</th></tr></thead><tbody><tr><th>Public</th><td>x</td><td>y</td></tr></tbody></table>"); ok("row headers are not columns",txt(L,"table").join()==="—,Free,Pro  big"||txt(L,"table").join()==="—,Free,Pro big",L);
 L=await els("<table><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></table>"); ok("plain data table stays a table",of(L,"table").length===1,L);
 L=await els('<div><svg width="24" height="24"></svg><svg width="300" height="200"></svg></div>'); ok("small svg = icon, large svg = image",of(L,"icon").length===1&&of(L,"image").length===1,L);
 L=await els('<div><input type=checkbox id=c><label for=c>Remember me</label></div><label><input type=radio> Card</label>'); ok("label belongs to the control",L.length===2&&txt(L,"checkbox")[0]==="Remember me"&&txt(L,"radio")[0]==="Card"&&of(L,"checkbox")[0].w>60,L);
 L=await els("<h2 style='border-bottom:1px solid #aaa'>Uses</h2>"); ok("underlined heading: heading + divider",of(L,"heading").length===1&&of(L,"divider").length===1&&!of(L,"rect").length,L);
 L=await els("<div style='border:1px solid #aaa;height:80px'><p>x</p></div>"); ok("four borders = box",of(L,"rect").length===1,L);
 L=await els("<div><a href=#>Read</a> | <a href=#>Edit</a></div>"); ok("row of links = links",txt(L,"link").join()==="Read,Edit"&&!of(L,"text").length,L);
 L=await els("<div>See <a href=#>this</a> and <a href=#>that</a> now</div>"); ok("sentence with links stays one text",L.length===1&&L[0].text==="See this and that now",L);
 L=await els("<div>Search: <input placeholder=q></div>"); ok("text beside a control is kept",txt(L,"text").join()==="Search:"&&of(L,"input").length===1,L);
 L=await els("<nav style='height:60px'><a href=#>A</a><a href=#>B</a><div style='opacity:0'><a href=#>Hidden</a></div></nav>"); ok("navbar lists visible links only",txt(L,"navbar").join()==="A,B",L);
 L=await els("<header style='height:60px'><a href=#>A</a><a href=#>B</a><input></header>"); ok("search box in a bar is kept",of(L,"input").length===1&&!of(L,"navbar").length,L);
 L=await els("<div>".repeat(25)+"<p>Deep</p>"+"</div>".repeat(25)); ok("deep content is kept",txt(L,"text").join()==="Deep",L);
 let res=await load("<div>".repeat(60)+"<p>Deep</p>"+"</div>".repeat(60)); ok("too deep is reported",res.warnings.some(w=>/nested deeper/.test(w)),res.warnings);
 L=await els("<p>Hi</p>","body{background:#222;color:#fff}"); ok("dark page background",L[0].type==="rect"&&L[0].color==="#222222"&&L[0].w===1280&&of(L,"text")[0].color==="#ffffff",L);
 L=await els("<pre style='background:#111;color:#eee;padding:8px'>code</pre>"); ok("text on a dark box is readable",of(L,"rect")[0]?.text===""&&of(L,"text")[0]?.color==="#eeeeee",L);
 L=await els("<h1 style='text-align:center'>Mid</h1>"); ok("alignment",L[0].textPos==="mc",L);
 // markup outside the tuned pages
 const S=L=>L.map(e=>e.type+":"+e.text).join("|");
 L=await els("<p><label for=u>Username</label><br><input id=u style='width:300px;height:40px'></p>"); ok("form field in <p>",S(L)==="text:Username|input:"&&L[0].h<30,L);
 L=await els("<p>Ready? <button>Sign up</button></p>"); ok("button in <p>",S(L).split("|").sort().join()==="button:Sign up,text:Ready?",L);
 L=await els("<p>Country <select><option>Japan</option><option>France</option></select></p>"); ok("select in <p>",S(L).split("|").sort().join()==="select:Japan,text:Country",L);
 L=await els("<p><input type=checkbox id=r><label for=r> Remember me</label></p>"); ok("checkbox in <p>",S(L)==="checkbox:Remember me",L);
 res=await load("<p>Watch: <iframe srcdoc='<b>hi</b>' width=300 height=200></iframe></p><p>Clip <video width=300 height=200></video></p>"); L=res.pages[0].elements; ok("iframe and video in <p>",res.pages.length===2&&of(L,"rect").length===1&&of(L,"video").length===1&&txt(L,"text").join()==="Watch:,Clip",L);
 L=await els("<h2>Title <button>Edit</button></h2>"); ok("heading with a button stays a heading",txt(L,"heading").join()==="Title"&&of(L,"button").length===1,L);
 const sr=".s{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);margin:-1px} .z{appearance:none;width:0;height:0;margin:0}";
 L=await els("<div><label><input type=checkbox class=s><span>Dark mode</span></label></div><div><input type=radio class=z id=z><label for=z>Card</label></div>",sr); ok("label of a hidden control is kept",/Dark mode/.test(S(L))&&/Card/.test(S(L)),L);
 L=await els("<label><input type=radio> Other: <input type=text placeholder=specify></label><br><label><input type=radio><img width=100 height=60 alt=Visa> Visa <select><option>one</option></select></label>"); ok("other content of a label is kept",txt(L,"radio").join()==="Other:,Visa"&&txt(L,"input").join()==="specify"&&txt(L,"image").join()==="Visa"&&txt(L,"select").join()==="one",L);
 L=await els("<label><input type=radio><h3>Pro plan</h3><p>All features</p></label>"); ok("card-like label is kept",/heading:Pro plan/.test(S(L))&&/text:All features/.test(S(L)),L);
 L=await els("<p>x</p>","body{background:rgba(0,0,0,.04)}"); ok("nearly transparent page background is not painted black",!L.some(e=>e.color==="#000000"&&e.type==="rect"),L);
 L=await els("<button style='background:transparent;color:#fff;border:1px solid #fff'>Go</button><input style='background:transparent'>","body{background:#111}"); ok("transparent controls on a dark page stay readable",of(L,"button")[0].color==="#ffffff"&&of(L,"input")[0].color==="#ffffff",L);
 L=await els("<div style='height:60px'><span style='display:none'>secret</span></div>"); ok("hidden text gives no element",!L.some(e=>e.type==="text"),L);
 L=await els("<blockquote style='border-left:4px solid #999'><p>Quote</p></blockquote>"); ok("quote line is kept",of(L,"divider").length===1&&of(L,"divider")[0].w===4,L);
 L=await els("<div style='background:rgba(255,255,255,.1);padding:12px'>Card text</div>","body{background:#111;color:#eee}"); ok("text on a translucent box of a dark page",of(L,"text")[0]?.color==="#eeeeee"&&of(L,"rect").every(e=>!e.text),L);
 const consent="I agree to the processing of my personal data "+"and to the terms ".repeat(8); L=await els(`<label><input type=checkbox> ${consent}</label>`); ok("long label: shown once",of(L,"checkbox")[0]?.text===" "&&txt(L,"text").length===1&&/^I agree/.test(txt(L,"text")[0]),L);
 L=await els("<input type=radio class=b id=k><label class=l for=k>Monthly</label>",".b{position:absolute;clip:rect(0,0,0,0)} .l{background:#0d6efd;border:1px solid #00f;display:inline-block;padding:8px;color:#fff}"); ok("button-like label of a clipped radio keeps its box",of(L,"rect").length===1&&!of(L,"radio").length&&/Monthly/.test(S(L)),L);
 L=await els("<label style='display:block;border:1px solid #888;background:#dde;padding:9px'><input type=radio><div>Pro plan</div><div>For teams</div></label>"); ok("card label made of divs",of(L,"rect").length===1&&of(L,"radio")[0].text===" "&&txt(L,"text").join()==="Pro plan,For teams",L);
 L=await els("<div style='width:500px'><p>This is a long paragraph with <b>bold words</b> and then a lot more text after it <button>?</button> and then even more trailing text here to wrap around</p></div>"); ok("wrapped sentence with a button stays one text",txt(L,"text").length===1&&/^This is.*bold words.*trailing/.test(txt(L,"text")[0])&&txt(L,"button").join()==="?",L);
 res=await load("<div>".repeat(41)+"<br><i style='display:none'>x</i>"+"</div>".repeat(41)); ok("nothing visible lost: no depth warning",!res.warnings.length,res.warnings);
 L=await els("<label><input type=checkbox><span style='display:contents'>Inside</span></label><div style='display:contents'><p>Kept</p></div>"); ok("display:contents is kept",txt(L,"checkbox").join()==="Inside"&&txt(L,"text").join()==="Kept",L);
 // drawing of long text
 const draw=(w,h,text)=>{const g=document.createElementNS(SVGNS,"g"); TYPES.text.draw(g,{type:"text",w,h,text,color:"#000",textPos:null}); return [...g.querySelectorAll("text")];};
 const long="word ".repeat(30).trim(), W=draw(300,120,long); ok("long text wraps, nothing lost",W.length>2&&W.map(t=>t.textContent).join(" ")===long,W.length); {const g=document.createElementNS(SVGNS,"g"); TYPES.heading.draw(g,{type:"heading",w:320,h:40,text:"Create your account today!",color:"#000"}); ok("default-size heading keeps its font size",g.querySelector("text").getAttribute("font-size")==="28");}
 ok("short text: one line",draw(300,24,"Hello").length===1);
 // emoji are never cut in half, wherever a text is shortened or wrapped
 {const F="\u{1F468}\u200D\u{1F469}\u200D\u{1F467}", many=k=>"x".repeat(k)+F.repeat(40), whole=t=>/^[^\ud800-\udfff\u200d]*$/.test(t.split(F).join("")), bad=[]; let shortened=0;
  for(let k=0;k<9;k++){const t=many(k); res=await load(`<nav style="height:60px"><a href=#>${t}</a></nav><h1>${t}</h1><p class="${t}">${t}</p><a href="/${t}">${t}</a><div>${t}<input placeholder=q></div><div style="width:300px">${t}<button>${t}</button> ${t}</div><select><option>${t}</option></select><label><input type=checkbox>${t}</label><input type=radio id=r><label for=r>${t}</label><table><tr><th>${t}</th><th>b</th></tr></table><iframe src="${t}" width=300 height=200></iframe><footer>${t}</footer>`);
   L=res.pages[0].elements; L.forEach(e=>[e.text,e.note].forEach(v=>{if(/…/.test(v))shortened++; if(!whole(v))bad.push([k,e.type,v.slice(-12)]);}));
   if(k===4){freshProject(); migrate(); applyHtmlImport(res); const count=()=>project.pages.reduce((s,p)=>s+p.elements.length,0), n=count(), png=await pagePng(activePage(),true); setMode("code"); const applied=applyCode(); setMode("visual"); ok("emoji: PNG and Apply work",png.size>1000&&applied&&n>12&&count()===n,[png.size,applied,n,count()]);}}
  ok("emoji: shortened texts end on a whole one",!bad.length&&shortened>90,[shortened,bad.slice(0,5)]);
  const lines=[]; for(let w=40;w<200;w+=7)for(const type of ["text","heading","link"]){const g=document.createElementNS(SVGNS,"g"); TYPES[type].draw(g,{type,w,h:300,text:"Hello "+F.repeat(9)+" \u{1F600}\u{1F600}漢字 end",color:"#000",textPos:null}); lines.push([...g.querySelectorAll("text")].map(t=>t.textContent));}
  ok("emoji: wrapped lines keep them whole, nothing lost",lines.every(l=>l.length>1&&l.every(t=>whole(t.replace(/\u{1F600}/gu,"")))&&l.join("").replace(/\s/g,"")==="Hello"+F.repeat(9)+"\u{1F600}\u{1F600}漢字end"),lines[0]);}
 // white text of a dark page is in both exports
 {res=await load("<h1>Big</h1><p>Small</p><a href=#>Go</a><button style='background:transparent'>No color</button>","body{background:#111;color:#fff} a{color:#fff}"); freshProject(); migrate(); applyHtmlImport(res); const md=buildMarkdown(), ui=AgentDiff.flatten(buildAgentExport().pages[1].elements);
  ok("dark page: white text is written out",["heading","text","link"].every(t=>new RegExp(`<${t} [^>]*color="#ffffff"`).test(md)&&ui.find(n=>n.type===t)?.style.color==="#ffffff")&&!/<button [^>]*color=/.test(md)&&!ui.find(n=>n.type==="button").style.color,md);}
 // titles that are awkward as page names keep their name and the iframe link through Markdown
 for(const [title,name] of [["My\n   long\ttitle","My long title"],["Welcome (Home)","Welcome (Home)"],["Docs (entry point)","Docs (entry point)"],["Shop: Home","Shop: Home"],["A `b` & <c> \"d\"","A `b` & <c> \"d\""],["## x\u0007","## x"]]){
  const f=new File(["<html><head><title>"+title.replace(/&/g,"&amp;").replace(/</g,"&lt;")+"</title></head><body><iframe srcdoc='<p>inner</p>' width=300 height=200></iframe></body></html>"],"a.html",{type:"text/html"});
  for(const home of [false,true]){freshProject(); migrate(); applyHtmlImport(await HtmlImport.importHtmlFiles([f],{canvasW:1280,htmlFile:f})); if(home){project.pages.forEach(p=>p.isHome=false); project.pages[1].isHome=true;}
   const st=()=>[project.pages.map(p=>[p.name,p.isHome]),project.pages[1].elements.map(e=>e.linkTo&&pageNameById(e.linkTo))], before=st(); setMode("code"); const done=applyCode(); setMode("visual");
   ok(`title ${JSON.stringify(title)}${home?" as home":""}: name and link survive Apply`,done&&before[0][1][0]===name&&before[1].includes(name+"_iframe")&&JSON.stringify(st())===JSON.stringify(before),[before,st()]);}}
 {freshProject(); migrate(); project=parseMarkdown(buildMarkdown().replace("## Home (entry point)","## Start (entry point)")); ok("a heading edited by hand renames the page",project.pages[0].name==="Start"&&project.pages[0].isHome,project.pages[0].name);}
 // a password in the page is not taken over
 {res=await load("<label>Key <input type=password value=s3cretA></label><input type=PassWord value=s3cretB><p>Pw <input type=password placeholder=Password value=s3cretC></p><input value=visible><iframe srcdoc='<input type=password value=s3cretD>' width=300 height=200></iframe>"); freshProject(); migrate(); applyHtmlImport(res);
  const all=JSON.stringify(res)+JSON.stringify(project)+buildMarkdown()+JSON.stringify(buildAgentExport()), inputs=project.pages.flatMap(p=>p.elements).filter(e=>e.type==="input").map(e=>e.text); ok("password values are not imported",!/s3cret/.test(all)&&inputs.length===5&&inputs.filter(t=>t==="").length===3&&inputs.includes("Password")&&inputs.includes("visible"),inputs);}
 // importing does not touch the network, whatever the page refers to
 {const N=window.TEST_NET, u=k=>`${N}/${k}`, log=async()=>(await fetch(N+"/log")).json(), css=k=>`@import url(${u(k+"-import")}); @font-face{font-family:F;src:url(${u(k+"-font")})} body{background:url(${u(k+"-bg")});font-family:F} p{list-style:url(${u(k+"-list")}) inside;display:list-item} p::before{content:url(${u(k+"-content")})}`;
  const page=k=>`<html><head><meta http-equiv=refresh content="0;url=${u(k+"-refresh")}"><link rel=preload as=image href=${u(k+"-preload")}><link rel=icon href=${u(k+"-icon")}><link rel=stylesheet href=${u(k+"-css")}><style>${css(k)}</style></head><body background=${u(k+"-body")}><p>Text</p><p style="background:url(${u(k+"-inline")})">x</p><video poster=${u(k+"-poster")} src=${u(k+"-video")} width=300 height=200></video><audio src=${u(k+"-audio")} controls></audio><input type=image src=${u(k+"-input")}><picture><source srcset=${u(k+"-source")}><img src=${u(k+"-img")} srcset=${u(k+"-srcset")} width=50 height=50></picture><svg width=100 height=100><image href=${u(k+"-svg")} width=50 height=50 /></svg><iframe src=${u(k+"-iframe")} width=300 height=200></iframe><iframe srcdoc="<img src=${u(k+"-inner")}><style>p{background:url(${u(k+"-innerbg")})}</style><p>in</p>" width=300 height=200></iframe></body></html>`;
  const f=new File([page("imported")],"a.html",{type:"text/html"}); res=await HtmlImport.importHtmlFiles([f],{canvasW:1280,htmlFile:f});
  const fr=document.createElement("iframe"); fr.srcdoc=page("control"); document.body.appendChild(fr); await new Promise(r=>setTimeout(r,1500)); fr.remove(); const seen=await log();
  ok("the network check sees requests of a page that is not imported",seen.filter(x=>x.startsWith("/control-")).length>=10,seen); ok("import: no request leaves the browser",!seen.some(x=>x.startsWith("/imported-")),seen.filter(x=>x.startsWith("/imported-"))); ok("import: the page is still measured",txt(res.pages[0].elements,"text").includes("Text"),res.pages[0].elements);}
 // import while the Code view is open: a later Apply keeps the imported page
 {const type=t=>{codeArea.value=t;codeArea.dispatchEvent(new Event("input",{bubbles:true}));}, all=()=>project.pages.flatMap(p=>p.elements.map(e=>e.text)).join();
  freshProject(); migrate(); render(); addElement("button",50,50); setMode("code"); const start=JSON.stringify(project); res=await load("<p>Imported text</p>");
  applyHtmlImport(res); ok("code view: shows the import",mode==="code"&&codeArea.value.includes("Imported text"),codeArea.value.slice(0,200)); $("#cApply").click(); ok("code view: import, then Apply",project.pages.length===2&&all()==="Button,Imported text",all());
  undo(); undo(); ok("code view: undo removes the import",JSON.stringify(project)===start,all());
  setMode("code"); type(codeArea.value.replace('text="Button"','text="Edited"')); applyHtmlImport(res); ok("code view with edits: import keeps both",!codeDirty&&all()==="Edited,Imported text"&&codeArea.value.includes("Edited"),all());
  $("#cApply").click(); ok("code view with edits: import, then Apply",project.pages.length===2&&all()==="Edited,Imported text",all()); undo(); undo(); undo(); ok("code view with edits: undo goes back to the start",JSON.stringify(project)===start,all());
  setMode("code"); const bad="## x\n```xml\n<screen><a></screen>\n```"; type(bad); applyHtmlImport(res); ok("code view with broken edits: nothing imported, edits kept",JSON.stringify(project)===start&&codeArea.value===bad&&codeDirty,all());
  applyHtmlImport({pages:[],warnings:[]}); ok("code view with edits: an empty import leaves them alone",codeArea.value===bad&&codeDirty&&JSON.stringify(project)===start);
  setMode("code"); ok("Code button keeps unapplied edits",codeArea.value===bad&&codeDirty); discardCode(); setMode("visual");}
 // warnings panel
 const panel=()=>document.querySelector("#importWarnings"), items=()=>[...panel().querySelectorAll("li")].map(l=>l.textContent), page=[{key:"pg0",name:"P",elements:[{type:"text",x:0,y:0,w:50,h:20,text:"a"}],suggestedW:1280,suggestedH:800}];
 freshProject(); render(); const many=Array.from({length:12},(_,i)=>"w"+i).concat("<img src=x>");
 applyHtmlImport({pages:page,warnings:many}); ok("panel lists every warning as text",items().join()===many.join()&&!panel().querySelector("img")&&panel().getBoundingClientRect().height>0,items());
 applyHtmlImport({pages:page,warnings:["again"]}); ok("one panel, latest import",document.querySelectorAll("#importWarnings").length===1&&items().join()==="again");
 panel().querySelector("button").click(); ok("panel can be closed",!panel());
 applyHtmlImport({pages:page,warnings:["x"]}); applyHtmlImport({pages:page,warnings:[]}); ok("no warnings: no panel",!panel());
 applyHtmlImport({pages:[],warnings:["why"]}); ok("shown also when nothing could be imported",items().join()==="why");
 res=await load("<img alt=a><p>x</p>"); applyHtmlImport(res); ok("real import: all warnings shown",res.warnings.length>0&&items().join()===res.warnings.join(),res.warnings);
}catch(e){out.push("FAIL exception "+e.stack)}
const d=document.createElement("pre");d.id="RESULT";d.textContent=JSON.stringify({out});document.body.innerHTML="";document.body.appendChild(d);})();
