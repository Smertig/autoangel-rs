async function s(o,a){const n=new Set(o);let e=[...n];for(;e.length>0;){e=[...new Set(await a(e))].filter(t=>!n.has(t));for(const t of e)n.add(t)}}export{s as w};
