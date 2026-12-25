// Entry page: what is saved is shown on the cards, and nothing is written. Run by run.mjs.
(async()=>{const out=[];const ok=(n,c,x)=>out.push((c?"PASS ":"FAIL ")+n+(c?"":" :: "+JSON.stringify(x)));
try{
 const box=href=>document.querySelector(`a.card[href="${href}"] .saved`), M=box("mobile_design.html"), W=box("webpage_design.html");
 const page=(name,n,m=0)=>({name,elements:Array(n).fill({}),memos:Array(m).fill({})}), put=(k,pages)=>localStorage.setItem(k,JSON.stringify({pages}));
 // keys must equal those of the design pages
 for(const [href,b] of [["mobile_design.html",M],["webpage_design.html",W]]){
  const x=new XMLHttpRequest(); x.open("GET",href,false); x.send();
  const key=n=>(x.responseText.match(new RegExp(n+':\\s*"([^"]+)"'))||[])[1], want=[key("storeKey"),key("storeKeyLegacy")].filter(Boolean).join(" ");
  ok("keys match "+href,!!key("storeKey")&&b.dataset.keys===want,[b.dataset.keys,want]);
 }
 const [mk,mOld]=M.dataset.keys.split(" "), wk=W.dataset.keys;
 localStorage.clear(); showSaved(); ok("nothing saved: nothing shown",M.hidden&&W.hidden);
 put(mk,[page("Home",0)]); showSaved(); ok("blank project: nothing shown",M.hidden,M.textContent);
 put(mk,[page("Plan",0)]); showSaved(); ok("renamed blank page is shown",/Continue: Plan/.test(M.textContent),M.textContent);
 put(mk,[page("Home",1)]); showSaved(); ok("one page, one element",!M.hidden&&W.hidden&&M.textContent==="Continue: Home1 page · 1 element",M.textContent);
 put(wk,[page("A",2,1),page("B",3),page("C",0),page("D",0),page("E",0)]); showSaved(); ok("many pages and memos",W.textContent==="Continue: A, B, C, +2 more5 pages · 5 elements · 1 memo",W.textContent);
 put(mOld,[page("Old",2)]); showSaved(); ok("current key wins over the old one",/Home/.test(M.textContent),M.textContent);
 localStorage.removeItem(mk); showSaved(); ok("old key is read",/Old/.test(M.textContent),M.textContent);
 put(wk,[page("<img src=x>",1)]); showSaved(); ok("page name stays text",!W.querySelector("img")&&/<img src=x>/.test(W.textContent),W.innerHTML);
 for(const bad of ["{broken","null","5",'{"pages":5}','{"pages":[null]}','{"pages":[{},{"elements":3}]}','{"pages":[{"name":{"toString":1,"valueOf":1}},{}]}']){ localStorage.setItem(wk,bad); let e=null; try{showSaved()}catch(x){e=x} ok("damaged data does not break the page: "+bad,!e&&!M.hidden,e&&e.message); }
 const all=()=>JSON.stringify(Object.entries(localStorage).sort()), before=all(); showSaved(); ok("reads only",all()===before);
 put(wk,[page("Later",1)]); window.dispatchEvent(new Event("pageshow")); ok("refreshed on return",/Later/.test(W.textContent),W.textContent);
 ok("links",[...document.querySelectorAll("a.card")].map(a=>a.getAttribute("href")).join()==="mobile_design.html,webpage_design.html");
}catch(e){out.push("FAIL exception "+e.stack)}
const d=document.createElement("pre");d.id="RESULT";d.textContent=JSON.stringify({out});document.body.innerHTML="";document.body.appendChild(d);})();
