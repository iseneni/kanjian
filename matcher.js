'use strict';
const normalize = s => String(s??'').normalize('NFKC').toLowerCase().replace(/[\s《》〈〉]/g,'').trim();
function namesOf(j){
 const name=normalize(j.name), aliases=[name];
 const renamed=name.match(/^(.+?)\(现改名[:：](.+)\)$/);
 if(renamed)aliases.push(renamed[1],renamed[2]);
 return aliases;
}
function journalMatches(term, data=JOURNALS){
 const key=normalize(term);
 if(!key)return [];
 return data.filter(j=>namesOf(j).some(n=>n.includes(key))).sort((a,b)=>Number(namesOf(b).includes(key))-Number(namesOf(a).includes(key))||Number(a.status==='proposed')-Number(b.status==='proposed'));
}
function classify(journal,data=JOURNALS){
 const key=normalize(journal);
 if(!key) return {state:'unknown',hits:[]};
 const exact=data.filter(j=>namesOf(j).includes(key));
 if(exact.length)return {state:exact.some(j=>j.status==='listed')?'listed':'proposed',hits:exact};
 const partial=journalMatches(journal,data);
 return {state:partial.length?'review':'miss',hits:partial};
}
function splitBatch(input){
 const seen=new Set();
 return input.split(/[\n；;]+/).map(x=>x.trim()).filter(x=>{const key=normalize(x);if(!key||seen.has(key))return false;seen.add(key);return true});
}
function splitRefs(input){
 const lines=input.replace(/\r\n?/g,'\n').trim();
 if(!lines)return [];
 const numbered=/^\s*(?:[\[［]\d+[\]］]|\d+[.、．])\s*/gm;
 const starts=[...lines.matchAll(numbered)];
 if(starts.length&&lines.slice(0,starts[0].index).trim()===''){
  return starts.map((m,i)=>lines.slice(m.index,starts[i+1]?.index??lines.length).trim()).filter(Boolean);
 }
 return lines.split(/\n+/).map(s=>s.trim()).filter(Boolean);
}
function looksLikeReference(value){
 return /[\[［]\s*[A-Z]{1,3}(?:\s*[/／]\s*[A-Z]+)?\s*[\]］]|(?:载|刊于|发表于)\s*《|[|｜]|\t|(?:19|20)\d{2}\s*[（(]|(?:19|20)\d{2}年.{0,12}第.{0,5}期/i.test(value);
}
function parseRef(raw,index){
 const num=raw.match(/^\s*(?:[\[［](\d+)[\]］]|(\d+)[.、．])\s*/);
 const id=num?(num[1]||num[2]):String(index+1);
 const body=raw.slice(num?num[0].length:0).replace(/\s*\n\s*/g,' ').trim();
 const base={id,raw,title:'',journal:''};
 const manual=body.split(/\s*[|｜]\s*|\t+/);
 if(manual.length===2&&manual.every(s=>s.trim()))return {...base,title:manual[0].trim(),journal:manual[1].trim()};
 const marker=body.match(/[\[［]\s*([A-Z]{1,3})(?:\s*[/／]\s*[A-Z]+)?\s*[\]］]/i);
 if(!marker){
  // Legal footnote style: author：《title》，载《journal》year issue.
  const legal=body.match(/(?:载于|载|刊登于|刊于|发表于)\s*《([^》]+)》/);
  if(legal){
   const prefix=body.slice(0,legal.index).trim().replace(/[，,。．\s]+$/,'');
   const titleMatches=[...prefix.matchAll(/《([^》]+)》/g)];
   const title=titleMatches.length?titleMatches[titleMatches.length-1][1]:prefix.replace(/^[^：:]{1,35}[：:]\s*/,'');
   const journal=legal[1].trim(), after=body.slice(legal.index+legal[0].length);
   const known=JOURNALS.some(j=>namesOf(j).includes(normalize(journal)));
   if(known||/第\s*[\d一二三四五六七八九十]+\s*(?:卷|期)|\d{4}\s*[（(]\d+[）)]/.test(after))return {...base,title,journal};
   return {...base,title,journal,state:'unknown'};
  }
  // A bare recognized journal is still useful when users paste mixed lists.
  if(JOURNALS.some(j=>namesOf(j).includes(normalize(body))))return {...base,journal:body};
  return {...base,title:body,state:'unknown'};
 }
 const before=body.slice(0,marker.index).trim();
 // CNKI's GB/T 7714 export separates author and title by a full stop.
 const sep=before.search(/[。．]|\.(?=\s|[^0-9])/);
 const title=(sep>=0?before.slice(sep+1):before).trim()||before;
 if(marker[1].toUpperCase()!=='J')return {...base,title,state:'skip',type:marker[1].toUpperCase()};
 const tail=body.slice(marker.index+marker[0].length).replace(/^\s*[.。．:：]\s*/,'').trim();
 // Journal names precede publication year, volume or online-page information.
 let journal=tail.split(/[,，;；]|\s*[.。．]\s*(?=[(（]?\d{4}|[\[［]\d{4}|https?:|doi\b)/i)[0].replace(/\s+\d{4}(?=\s|[（(.:：]|$).*$/,'').trim().replace(/[.。．]+$/,'');
 if(!journal||/^\d|^https?:|^doi\b/i.test(journal)||!/[\p{L}]/u.test(journal))return {...base,title,state:'unknown'};

 return {...base,title,journal};
}
function inspectRefs(input){
 return splitRefs(input).map((raw,i)=>{const row=parseRef(raw,i);return row.state?{...row,hits:[]}:{...row,...classify(row.journal)}});
}
