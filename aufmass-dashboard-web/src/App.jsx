
import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Upload, Download, Plus, Trash2, Search, Wand2 } from "lucide-react";

function round2(n){ return Math.round((n + Number.EPSILON)*100)/100; }
const sum = (arr, key) => (arr||[]).reduce((a,x)=>a+(Number(x?.[key])||0),0);

function compute(p){
  const totalLength = sum(p.segments,"lengthM");
  const openingsArea = sum(p.openings,"area");
  const h = Number(p.roomHeight)||0;
  const grossArea = totalLength*h;
  const netArea = Math.max(0, grossArea-openingsArea);
  const coats = Number(p.coats)||0;
  const coverage = Number(p.coverage)||0;
  const waste = (Number(p.wastePct)||0)/100;
  const liters = coverage && coats ? (netArea*coats)/coverage*(1+waste) : 0;
  return { totalLength, openingsArea, grossArea, netArea, liters };
}

function toCSV(projects){
  const header=["projectName","createdAt","roomHeight","coats","coverage","wastePct","totalLength_m","grossArea_m2","openingsArea_m2","netArea_m2","liters_L"];
  const rows=projects.map(p=>{
    const m=compute(p);
    return [p.projectName||"",p.createdAt||"",p.roomHeight??"",p.coats??"",p.coverage??"",p.wastePct??"",
      round2(m.totalLength),round2(m.grossArea),round2(m.openingsArea),round2(m.netArea),round2(m.liters)];
  });
  const esc=v=>{
    const s=String(v??"");
    return (s.includes(",")||s.includes("\n")||s.includes('"')) ? `"${s.replaceAll('"','""')}"` : s;
  };
  return [header.join(","), ...rows.map(r=>r.map(esc).join(","))].join("\n");
}
function downloadText(filename,text){
  const blob=new Blob([text],{type:"text/plain;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download=filename; a.click();
  URL.revokeObjectURL(url);
}

const seed=[{
  id:"seed-1",
  projectName:"Beispiel – Kassenbereich",
  roomHeight:2.9, coats:2, coverage:8, wastePct:10,
  segments:[{id:"s1",lengthM:7},{id:"s2",lengthM:10.3},{id:"s3",lengthM:10.3},{id:"s4",lengthM:7},{id:"s5",lengthM:7}],
  openings:[{id:"o1",name:"Tür",w:1,h:2.1,area:2.1}],
  createdAt:new Date().toISOString()
}];

export default function App(){
  const [projects,setProjects]=useState(seed);
  const [active,setActive]=useState(seed[0]);
  const [q,setQ]=useState("");
  const [tab,setTab]=useState("mengen");

  const filtered=useMemo(()=>{
    const s=q.trim().toLowerCase();
    if(!s) return projects;
    return projects.filter(p=>(p.projectName||"").toLowerCase().includes(s));
  },[projects,q]);

  const totals=useMemo(()=>{
    return filtered.reduce((acc,p)=>{
      const m=compute(p);
      acc.totalLength+=m.totalLength; acc.grossArea+=m.grossArea; acc.openingsArea+=m.openingsArea; acc.netArea+=m.netArea; acc.liters+=m.liters;
      return acc;
    },{totalLength:0,grossArea:0,openingsArea:0,netArea:0,liters:0});
  },[filtered]);

  const importFiles=async(files)=>{
    const list=Array.from(files||[]);
    if(!list.length) return;
    const readFile=f=>new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res({name:f.name,text:String(r.result||"")}); r.onerror=rej; r.readAsText(f); });
    try{
      const contents=await Promise.all(list.map(readFile));
      const imported=[];
      for(const c of contents){
        const name=c.name.toLowerCase();
        if(name.endsWith(".json")){
          const obj=JSON.parse(c.text);
          const arr=Array.isArray(obj)?obj:[obj];
          for(const p of arr){
            imported.push({id:p.id||crypto.randomUUID(), projectName:p.projectName||c.name.replace(/\.json$/i,""),
              roomHeight:p.roomHeight??2.9, coats:p.coats??2, coverage:p.coverage??8, wastePct:p.wastePct??10,
              segments:p.segments||[], openings:p.openings||[], createdAt:p.createdAt||new Date().toISOString()
            });
          }
        }
      }
      if(imported.length){
        setProjects(p=>[...imported,...p]);
        setActive(imported[0]);
      }
    }catch(e){
      alert("Import fehlgeschlagen. Bitte JSON prüfen.");
    }
  };

  const exportCSV=()=>downloadText(`aufmass_uebersicht_${new Date().toISOString().slice(0,10)}.csv`, toCSV(filtered));
  const exportActive=()=> active && downloadText(`${(active.projectName||"projekt").replaceAll(" ","_")}.json`, JSON.stringify(active,null,2));
  const removeProject=(id)=>{
    setProjects(p=>p.filter(x=>x.id!==id));
    if(active?.id===id) setActive(null);
  };
  const addProject=()=>{
    const p={id:crypto.randomUUID(), projectName:`Projekt ${projects.length+1}`, roomHeight:2.9, coats:2, coverage:8, wastePct:10, segments:[], openings:[], createdAt:new Date().toISOString()};
    setProjects(x=>[p,...x]); setActive(p);
  };

  const activeM = useMemo(()=> active ? compute(active) : null, [active]);

  return (
    <div className="container">
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"flex-end", gap:12, flexWrap:"wrap"}}>
        <div>
          <div className="h1"><Wand2/> Aufmaß – Web-Übersicht (Maler)</div>
          <div className="p">Importiere Messungen aus der Handy-App (JSON) und verwalte Mengen, Abzüge und Farbbedarf.</div>
        </div>
        <div className="row">
          <label className="btn secondary" style={{display:"inline-flex", gap:8, alignItems:"center"}}>
            <Upload size={16}/> Import
            <input className="hidden" type="file" accept=".json" multiple onChange={(e)=>importFiles(e.target.files)} />
          </label>
          <button className="btn secondary" onClick={addProject}><Plus size={16}/> Neues Projekt</button>
          <button className="btn" onClick={exportCSV}><Download size={16}/> CSV Export</button>
        </div>
      </div>

      <div style={{marginTop:16}} className="grid3">
        <div className="card"><div className="pad"><div className="label">Projekte</div><div className="kpi">{filtered.length}</div></div></div>
        <div className="card"><div className="pad"><div className="label">Netto Wandfläche</div><div className="kpi">{round2(totals.netArea)} <small>m²</small></div></div></div>
        <div className="card"><div className="pad"><div className="label">Farbbedarf</div><div className="kpi">{round2(totals.liters)} <small>L</small></div></div></div>
      </div>

      <div style={{marginTop:16}} className="grid12">
        <div className="card"><div className="pad">
          <div style={{display:"flex", alignItems:"center", gap:10}}>
            <Search size={16} color="#a9b4c2"/>
            <input className="input" placeholder="Projekte suchen…" value={q} onChange={e=>setQ(e.target.value)} />
            <span className="badge">{filtered.length}</span>
          </div>
          <div className="sep"/>
          <div className="list">
            <AnimatePresence initial={false}>
              {filtered.map(p=>{
                const m=compute(p);
                const isA = active?.id===p.id;
                return (
                  <motion.div key={p.id} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:8}}
                    className={"item"+(isA?" active":"")} onClick={()=>setActive(p)}>
                    <div style={{display:"flex", justifyContent:"space-between", gap:10}}>
                      <div>
                        <h3>{p.projectName}</h3>
                        <div className="meta">{new Date(p.createdAt).toLocaleString()} • H {p.roomHeight} m • {(p.segments||[]).length} Strecken</div>
                        <div style={{marginTop:8, display:"flex", gap:8, flexWrap:"wrap"}}>
                          <span className="badge">{round2(m.totalLength)} m</span>
                          <span className="badge">{round2(m.netArea)} m²</span>
                          <span className="badge">{round2(m.liters)} L</span>
                        </div>
                      </div>
                      <button className="btn ghost" onClick={(e)=>{e.stopPropagation(); removeProject(p.id);}} title="Löschen">
                        <Trash2 size={16}/>
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div></div>

        <div className="card"><div className="pad">
          {!active ? (
            <div className="item" style={{borderStyle:"dashed", textAlign:"center", padding:40, color:"#a9b4c2"}}>Projekt auswählen oder importieren.</div>
          ) : (
            <>
              <div style={{display:"flex", justifyContent:"space-between", gap:12, flexWrap:"wrap"}}>
                <div>
                  <div className="label">Projekt</div>
                  <div style={{fontSize:20,fontWeight:900}}>{active.projectName}</div>
                  <div className="small">Erstellt: {new Date(active.createdAt).toLocaleString()}</div>
                </div>
                <div className="row">
                  <button className="btn secondary" onClick={exportActive}><Download size={16}/> JSON</button>
                </div>
              </div>

              <div className="sep"/>

              <div className="tabs">
                {["mengen","strecken","oeffnungen","einstellungen"].map(t=>(
                  <div key={t} className={"tab"+(tab===t?" active":"")} onClick={()=>setTab(t)}>
                    {t==="mengen"?"Mengen":t==="strecken"?"Strecken":t==="oeffnungen"?"Öffnungen":"Einstellungen"}
                  </div>
                ))}
              </div>

              {tab==="mengen" && (
                <div style={{marginTop:12}} className="kv">
                  {[
                    ["Gesamtlänge", `${round2(activeM.totalLength)} m`],
                    ["Wandfläche brutto", `${round2(activeM.grossArea)} m²`],
                    ["Abzüge Öffnungen", `${round2(activeM.openingsArea)} m²`],
                    ["Wandfläche netto", `${round2(activeM.netArea)} m²`],
                    ["Farbbedarf", `${round2(activeM.liters)} L`],
                  ].map(([k,v])=>(
                    <div className="card" key={k}><div className="pad">
                      <div className="label">{k}</div>
                      <div className="value">{v}</div>
                    </div></div>
                  ))}
                </div>
              )}

              {tab==="strecken" && (
                <div style={{marginTop:12}} className="list">
                  {(active.segments||[]).length===0 ? <div className="small">Keine Strecken vorhanden.</div> :
                    (active.segments||[]).map((s,i)=>(
                      <div className="item" key={s.id||i} style={{cursor:"default"}}>
                        <div style={{display:"flex",justifyContent:"space-between"}}>
                          <div>
                            <div style={{fontWeight:900}}>Strecke #{i+1}</div>
                            <div className="small">{round2(s.lengthM)} m</div>
                          </div>
                          <span className="badge">{round2(s.lengthM)} m</span>
                        </div>
                      </div>
                    ))
                  }
                </div>
              )}

              {tab==="oeffnungen" && (
                <div style={{marginTop:12}} className="list">
                  {(active.openings||[]).length===0 ? <div className="small">Keine Öffnungen vorhanden.</div> :
                    (active.openings||[]).map((o,i)=>(
                      <div className="item" key={o.id||i} style={{cursor:"default"}}>
                        <div style={{display:"flex",justifyContent:"space-between"}}>
                          <div>
                            <div style={{fontWeight:900}}>{o.name||`Öffnung #${i+1}`}</div>
                            <div className="small">{o.w} × {o.h} = {round2(o.area)} m²</div>
                          </div>
                          <span className="badge">{round2(o.area)} m²</span>
                        </div>
                      </div>
                    ))
                  }
                </div>
              )}

              {tab==="einstellungen" && (
                <div style={{marginTop:12}} className="card"><div className="pad" style={{display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:10}}>
                  {[
                    ["Raumhöhe (m)", "roomHeight"],
                    ["Anstriche", "coats"],
                    ["Deckkraft (m²/L)", "coverage"],
                    ["Reserve (%)", "wastePct"]
                  ].map(([label,key])=>(
                    <div key={key}>
                      <div className="label">{label}</div>
                      <input className="input" value={String(active[key]??"")} onChange={(e)=>{
                        const v=e.target.value;
                        setProjects(ps=>ps.map(p=>p.id===active.id?{...p,[key]:Number(v)||v}:p));
                        setActive(a=>({...a,[key]:Number(v)||v}));
                      }}/>
                    </div>
                  ))}
                  <div style={{gridColumn:"1 / -1"}} className="small">Änderungen wirken sofort auf Mengen und Export.</div>
                </div></div>
              )}
            </>
          )}
        </div></div>
      </div>
    </div>
  );
}
