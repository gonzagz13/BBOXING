window.addEventListener("error",function(ev){
  try{
    var n=document.getElementById("falla");if(!n||n.style.display==="block")return;
    n.textContent="Error en la página: "+((ev&&ev.message)||"desconocido");
    n.style.display="block";document.body.style.paddingTop="46px";
  }catch(e){}
});
(function(){
"use strict";

/* ===================== utilidades ===================== */
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
function el(tag,cls,txt){var n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n}
function pad(n){return (n<10?"0":"")+n}
function hoyISO(d){d=d||new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function mesISO(d){d=d||new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)}
function parseISO(s){if(!s)return null;var p=String(s).split("-");if(p.length<3)return null;var d=new Date(+p[0],+p[1]-1,+p[2]);return isNaN(d)?null:d}
function diasHasta(iso){var d=parseISO(iso);if(!d)return null;var h=new Date();h.setHours(0,0,0,0);return Math.round((d-h)/86400000)}
function fmtFecha(iso){var d=parseISO(iso);if(!d)return "—";return pad(d.getDate())+"/"+pad(d.getMonth()+1)+"/"+d.getFullYear()}
function money(n){n=Number(n)||0;return "$"+n.toLocaleString("es-AR",{maximumFractionDigits:0})}
function mmss(s){s=Math.max(0,Math.round(s));return Math.floor(s/60)+":"+pad(s%60)}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function norm(s){return String(s==null?"":s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"")}
function iniciales(n){var p=String(n||"?").trim().split(/\s+/);return ((p[0]||"")[0]||"")+((p[1]||"")[0]||"")}
function blobUrl(id){
  id=String(id||"");
  if(!id)return "";
  if(/^https?:\/\//.test(id))return id;
  return BBOX_CONFIG.url+"/storage/v1/object/public/fotos/"+id.split("/").map(encodeURIComponent).join("/");
}
var toastT;
function toast(m){var t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove("on")},2400)}

/* ===================== estado ===================== */
var S={perfiles:[],reservas:[],socios:[],pagos:[],gastos:[],asisDocs:[],asistencias:[],clases:[],combos:[],planes:[],profes:[],turnos:[],ejercicios:[],rutinas:[],asignaciones:[],rol:"invitado",uid:null,puedeEscribir:false};
var sb=null,sesion=null,perfil=null;
var filtroAcc="esperando",filtroAviso="porvencer",selAviso={},plantillaActual="vence";
var filtroAl="todos";

function plan(id){return S.planes.filter(function(p){return p.id===id})[0]||null}
/* nombre del servicio de un alumno: el guardado en su ficha o, si falta, el del plan al que apunta */
function nombrePlan(s){
  if(!s)return "";
  if(s.plan)return s.plan;
  var p=plan(s.planId);return p?p.nombre:"";
}
/* "1 ejercicio" / "2 ejercicios": el plural bien dicho en todas partes */
function cant(n,uno,varios){n=Number(n)||0;return n+" "+(n===1?uno:varios)}
function profe(id){return S.profes.filter(function(p){return p.id===id})[0]||null}
function ejer(id){return S.ejercicios.filter(function(e){return e.id===id})[0]||null}
function turnoAbierto(){return S.turnos.filter(function(t){return t.abierto})[0]||null}

/* Las asistencias se guardan en un documento por alumno y por mes, con un día
   por clave. Así 200 alumnos generan ~2.400 documentos al año en vez de 30.000. */
function aplanarAsis(){
  var out=[];
  S.asisDocs.forEach(function(d){
    var dias=d.dias||{};
    Object.keys(dias).forEach(function(f){
      var v=dias[f]||{};
      out.push({socioId:d.socioId,nombre:d.nombre,fecha:f,ts:v.t||0,via:v.v||"manual",claseId:v.c||"",docId:d.id});
    });
  });
  S.asistencias=out;
}
function docAsis(socioId,mes){return S.asisDocs.filter(function(d){return d.id===socioId+"__"+mes})[0]||null}

function estado(s){
  if(s.activo===false)return {k:"inactivos",t:"Inactivo",c:"n"};
  if(s.bloqueado)return {k:"bloqueados",t:"Bloqueado",c:"bad"};
  var d=diasHasta(s.vencimiento);
  if(d===null)return {k:"vencidos",t:"Sin servicio",c:"bad"};
  if(d<0)return {k:"vencidos",t:"Vencido hace "+Math.abs(d)+"d",c:"bad"};
  if(d<=5)return {k:"por-vencer",t:d===0?"Vence hoy":"Vence en "+d+"d",c:"warn"};
  return {k:"al-dia",t:"Al día",c:"ok"};
}
/* ingresos restantes del período, si el servicio tiene cupo */
function ingresosRestantes(s){
  var p=plan(s.planId);
  if(!p||!Number(p.ingresos))return null;
  var desde=s.desde||s.alta||"0000-00-00";
  var usados=S.asistencias.filter(function(a){return a.socioId===s.id&&a.fecha>=desde}).length;
  return Math.max(0,Number(p.ingresos)-usados);
}

/* ===================== navegación ===================== */
var VIEWS=[
 {id:"panel",k:"p",t:"Panel",ic:"M3 10.5 12 4l9 6.5M5.5 9.5V20h13V9.5"},
 {id:"alumnos",k:"a",t:"Alumnos",ic:"M16 19v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V19M9.5 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6M21 19v-1.5a4 4 0 0 0-3-3.8M16.5 4a3 3 0 0 1 0 5.9"},
 {id:"puerta",k:"u",t:"Puerta",ic:"M14 20H5.5V4H14M11 12h9M17 9l3 3-3 3"},
 {id:"caja",k:"c",t:"Caja",ic:"M3.5 7.5h17v11h-17zM3.5 11.5h17M16.5 15H18"},
 {id:"clases",k:"l",t:"Clases",ic:"M7 3v3M17 3v3M3.5 9.5h17M5 6h14a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 5 6"},
 {id:"rutinas",k:"r",t:"Rutinas",ic:"M4 9v6M20 9v6M7 6.5v11M17 6.5v11M7 12h10"},
 {id:"micuenta",k:"m",t:"Mi cuenta",ic:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1"},
 {id:"entrenar",k:"e",t:"Entrenar",ic:"M6.5 9.5h4l1 5h1l1-5h4M8 9.5V7a4 4 0 0 1 8 0v2.5M9 14.5v3a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-3"},
 {id:"avisos",k:"v",t:"Avisos",ic:"M4 10v4h3l5 4V6l-5 4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"},
 {id:"accesos",k:"s",t:"Accesos",ic:"M15 19v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V19M8.5 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6M16 11l2 2 4-4"},
 {id:"ajustes",k:"j",t:"Ajustes",ic:"M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1 2 2 0 1 1-4 0 1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 4.6 15a2 2 0 1 1 0-4 1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 11 4.6a2 2 0 1 1 4 0 1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.6 1.6 0 0 0 19.4 11a2 2 0 1 1 0 4"}
];
var NAV_ALUMNO=["micuenta","entrenar","clases","ajustes"];
function svgIc(d){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'}
function visibles(){
  return VIEWS.filter(function(v){
    if(v.id==="accesos")return S.rol==="admin";
    if(v.id==="avisos")return S.puedeEscribir;
    if(v.id==="micuenta")return !!S.alumnoId;
    return S.rol!=="alumno"||NAV_ALUMNO.indexOf(v.id)>-1;
  });
}
function construirNav(){
  var side=$("#side"),bot=$("#nav")||el("nav","nav");
  bot.id="nav";bot.setAttribute("aria-label","Secciones");
  side.innerHTML="";bot.innerHTML="";
  var sb=el("div","sb");
  var im=el("img");im.src="logo-full.png";im.alt="BBOXING";im.style.width="100%";im.style.display="block";
  sb.appendChild(im);side.appendChild(sb);
  visibles().forEach(function(v){
    var b=el("button","nb");b.innerHTML=svgIc(v.ic)+"<span></span>";b.lastChild.textContent=v.t;b.dataset.go=v.id;
    if(v.k){var kk=el("kbd",null,v.k.toUpperCase());kk.className="tecla";b.appendChild(kk)}
    b.title=v.t+"  (G luego "+v.k.toUpperCase()+")";
    side.appendChild(b);
    var b2=el("button");b2.innerHTML=svgIc(v.ic)+"<span></span>";b2.lastChild.textContent=v.t;b2.dataset.go=v.id;bot.appendChild(b2);
  });
  side.appendChild(el("div","sp"));
  var ay=el("button","btn-ayuda");
  ay.innerHTML="";
  var kk2=el("kbd",null,"?");ay.appendChild(kk2);
  ay.appendChild(el("span",null,"Atajos de teclado"));
  ay.onclick=ayudaAtajos;
  side.appendChild(ay);
  var w2=el("div","who");w2.id="who2";side.appendChild(w2);
  if(!bot.parentNode)document.body.appendChild(bot);
  pintarQuien();
}
function ir(id){
  var vis=visibles().map(function(v){return v.id});
  if(vis.indexOf(id)<0)id=vis[0];
  $$(".view").forEach(function(s){s.classList.toggle("on",s.id==="v-"+id)});
  $$("[data-go]").forEach(function(b){
    if(b.classList.contains("nb")||(b.parentNode&&b.parentNode.id==="nav")){
      if(b.dataset.go===id)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
    }
  });
  if(location.hash.slice(1)!==id)history.replaceState(null,"","#"+id);
  window.scrollTo(0,0);
}
document.addEventListener("click",function(e){var g=e.target.closest("[data-go]");if(g)ir(g.dataset.go)});
function vistaDelHash(){
  var h=location.hash.slice(1);
  if(!h||h.indexOf("=")>-1||h.indexOf("access_token")>-1)return "";
  return h;
}
window.addEventListener("hashchange",function(){ir(vistaDelHash()||"panel")});

/* ===================== ATAJOS DE TECLADO =====================
   Pensados para recepción: con gente esperando, mover la mano al mouse
   cuesta. G y una letra para ir a cualquier parte, N para crear lo que
   corresponda a la pantalla donde estás, barra para buscar. */
function vistaActual(){
  var v=document.querySelector(".view.on");
  return v?v.id.replace(/^v-/,""):"";
}
function enCampo(t){
  if(!t)return false;
  if(t.isContentEditable)return true;
  var n=(t.tagName||"").toUpperCase();
  return n==="INPUT"||n==="TEXTAREA"||n==="SELECT";
}
function botonNuevo(){
  var v=vistaActual();
  if(v==="alumnos")return $("#btnNuevoAlumno");
  if(v==="clases")return $("#btnNuevaClase");
  if(v==="caja")return $("#btnPago");
  if(v==="ajustes")return $("#btnNuevoPlan");
  if(v==="entrenar")return $("#btnGenRut");
  if(v==="rutinas")return $("#paneEjercicios").hidden?$("#btnNuevaRut"):$("#btnNuevoEj");
  return null;
}
function campoBusqueda(){
  var v=vistaActual();
  if(v==="alumnos")return $("#qAl");
  if(v==="puerta")return null;
  if(v==="rutinas"&&!$("#paneEjercicios").hidden)return $("#qEj");
  return null;
}
function ayudaAtajos(){
  var box=el("div"),g=el("div","ayuda-at");
  function fila(teclas,desc){
    var t=el("div","t");
    teclas.split(" ").forEach(function(k,i){
      if(i){var mas=el("span",null," luego ");mas.style.cssText="color:var(--dim);font-size:11px";t.appendChild(mas)}
      t.appendChild(el("kbd",null,k));
    });
    g.appendChild(t);g.appendChild(el("div","d",desc));
  }
  function grupo(t){g.appendChild(el("div","g",t))}
  grupo("Ir a");
  visibles().forEach(function(v){if(v.k)fila("G "+v.k.toUpperCase(),v.t)});
  grupo("Hacer");
  fila("N","Crear lo que corresponda a la pantalla donde estés");
  if(S.puedeEscribir){
    fila("C","Cobrar una cuota, desde donde estés");
    fila("D","Abrir la puerta y empezar a marcar un documento");
  }
  fila("/","Ir al buscador de la pantalla");
  fila("?","Ver esta ayuda");
  fila("Esc","Cerrar lo que esté abierto");
  grupo("En la puerta");
  fila("0-9","Marcar el documento");
  fila("Enter","Validar");
  fila("Esc","Limpiar");
  box.appendChild(g);
  box.appendChild(el("p","muted","Los atajos no funcionan mientras escribís en un campo. Tocá Escape para salir del campo y volver a usarlos."));
  abrirHoja("Atajos de teclado",box,null);
}
var esperaG=null;
document.addEventListener("keydown",function(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  var hoja=$("#sheetBg").classList.contains("on");
  var pantalla=$("#fsTimer").classList.contains("on")||$("#fsGuia").classList.contains("on");
  if(e.key==="Escape"){
    if(esperaG){clearTimeout(esperaG);esperaG=null;return}
    if(enCampo(e.target)){e.target.blur();return}
    return;
  }
  if(enCampo(e.target)||hoja||pantalla)return;

  /* G y una letra: ir a una sección */
  if(esperaG){
    clearTimeout(esperaG);esperaG=null;
    var dest=visibles().filter(function(v){return v.k===e.key.toLowerCase()})[0];
    if(dest){ir(dest.id);toast(dest.t);e.preventDefault()}
    return;
  }
  if(e.key==="g"||e.key==="G"){
    esperaG=setTimeout(function(){esperaG=null},1400);
    toast("G… ahora la letra de la sección");
    e.preventDefault();return;
  }
  if(e.key==="?"){ayudaAtajos();e.preventDefault();return}
  if(e.key==="/"){
    var c=campoBusqueda();
    if(c){c.focus();c.select&&c.select();e.preventDefault()}
    return;
  }
  /* en la puerta los números son del documento, no atajos */
  if(vistaActual()==="puerta")return;
  if(e.key==="n"||e.key==="N"){
    if(!S.puedeEscribir)return;
    var b=botonNuevo();
    if(b){b.click();e.preventDefault()}
    return;
  }
  if((e.key==="c"||e.key==="C")&&S.puedeEscribir){formPago(null);e.preventDefault();return}
  if((e.key==="d"||e.key==="D")&&S.puedeEscribir){ir("puerta");e.preventDefault();return}
});

/* ===================== hoja modal ===================== */
function abrirHoja(titulo,contenido,onOk,okTxt){
  var sh=$("#sheet");sh.innerHTML="";
  sh.appendChild(el("h3",null,titulo));
  sh.appendChild(contenido);
  if(onOk){
    var row=el("div","row");row.style.marginTop="14px";
    var c=el("button","btn g grow","Cancelar"),o=el("button","btn grow",okTxt||"Guardar");
    c.onclick=cerrarHoja;o.onclick=function(){if(onOk()!==false)cerrarHoja()};
    row.appendChild(c);row.appendChild(o);sh.appendChild(row);
  }else{
    var cl=el("button","btn g wide","Cerrar");cl.style.marginTop="14px";cl.onclick=cerrarHoja;sh.appendChild(cl);
  }
  $("#sheetBg").classList.add("on");
  var f=sh.querySelector("input,select,textarea");if(f)setTimeout(function(){f.focus()},60);
}
function cerrarHoja(){$("#sheetBg").classList.remove("on");$("#sheet").innerHTML=""}
$("#sheetBg").addEventListener("click",function(e){if(e.target===this)cerrarHoja()});
document.addEventListener("keydown",function(e){if(e.key==="Escape")cerrarHoja()});
function campo(label,tag,attrs,val){
  var l=el("label","f");l.appendChild(el("span",null,label));
  var i=document.createElement(tag);
  for(var k in attrs)if(k!=="__opts")i.setAttribute(k,attrs[k]);
  if(tag==="select"&&attrs.__opts)attrs.__opts.forEach(function(o){var op=el("option",null,o.t);op.value=o.v;i.appendChild(op)});
  if(val!=null)i.value=val;
  l.appendChild(i);l.__input=i;return l;
}
function confirmar(titulo,texto,onSi){
  var box=el("div");box.appendChild(el("p","muted",texto));
  abrirHoja(titulo,box,function(){onSi()},"Confirmar");
}

/* ===================== datos ===================== */
function necesitaEscritura(){if(S.puedeEscribir)return false;toast("Esta vista es de solo lectura");return true}

/* ===================== DATOS (Supabase) =====================
   Todo vive en la tabla "docs": una fila por registro, con la
   colección a la que pertenece y su contenido. Quién puede ver
   y escribir qué lo deciden las reglas de la base, no el navegador. */
var COLECCIONES=["config","reservas","socios","pagos","gastos","asisDocs","clases","planes","profes","turnos","ejercicios","rutinas","asignaciones","combos"];
var TABLA={config:"config",reservas:"reservas",socios:"socios",pagos:"pagos",gastos:"gastos",asisDocs:"asistencias",clases:"clases",
  planes:"planes",profes:"profes",turnos:"turnos",ejercicios:"ejercicios",rutinas:"rutinas",
  asignaciones:"asignaciones",combos:"combos"};
var CLAVE={};Object.keys(TABLA).forEach(function(k){CLAVE[TABLA[k]]=k});
var llegaron={};

function guardar(coll,doc,obj){
  if(!sb){toast("Sin conexión con la base");return Promise.resolve(false)}
  var fila={coll:coll,id:String(doc),data:obj};
  return sb.from("docs").upsert(fila,{onConflict:"coll,id"}).then(function(r){
    if(r.error){console.warn("guardar "+coll,r.error);toast("No se pudo guardar");return false}
    aplicarLocal(coll,String(doc),obj);
    return true;
  },function(e){console.warn(e);toast("No se pudo guardar");return false});
}
function guardarVarios(coll,items){
  if(!sb||!items.length)return Promise.resolve(true);
  var filas=items.map(function(it){return {coll:coll,id:String(it.id),data:it.data}});
  return sb.from("docs").upsert(filas,{onConflict:"coll,id"}).then(function(r){
    if(r.error){console.warn("guardarVarios "+coll,r.error);toast("No se pudo guardar todo");return false}
    return true;
  },function(e){console.warn(e);return false});
}
function borrar(coll,doc){
  if(!sb)return Promise.resolve(false);
  return sb.from("docs").delete().eq("coll",coll).eq("id",String(doc)).then(function(r){
    if(r.error){console.warn("borrar "+coll,r.error);toast("No se pudo borrar");return false}
    quitarLocal(coll,String(doc));
    return true;
  },function(e){console.warn(e);toast("No se pudo borrar");return false});
}
/* al guardar o borrar actualizamos la copia local sin esperar al servidor,
   para que la pantalla responda en el acto */
function claveDe(coll){return CLAVE[coll]||coll}
function aplicarLocal(coll,id,obj){
  var k=claveDe(coll),lista=S[k];if(!lista)return;
  var o={};for(var p in obj)o[p]=obj[p];o.id=id;
  var i=-1;lista.forEach(function(x,n){if(x.id===id)i=n});
  if(i<0)lista.push(o);else lista[i]=o;
  if(k==="asisDocs")aplanarAsis();
  dibujar();
}
function quitarLocal(coll,id){
  var k=claveDe(coll),lista=S[k];if(!lista)return;
  S[k]=lista.filter(function(x){return x.id!==id});
  if(k==="asisDocs")aplanarAsis();
  dibujar();
}

var dibujarPend=null;
function dibujar(){
  clearTimeout(dibujarPend);
  dibujarPend=setTimeout(function(){try{renderTodo()}catch(e){console.warn("dibujar",e)}},60);
}

function cargarTodo(){
  if(!sb)return Promise.resolve(false);
  return sb.from("docs").select("coll,id,data").then(function(r){
    if(r.error){
      console.warn("cargar",r.error);
      avisoFalla("La base rechazó la lectura ("+(r.error.message||"sin detalle")+"). Revisá que hayas corrido el esquema y que tu usuario tenga rol.");
      return false;
    }
    COLECCIONES.forEach(function(k){S[k]=[]});
    llegaron={};
    (r.data||[]).forEach(function(f){
      var k=claveDe(f.coll);
      if(!S[k])S[k]=[];
      var o={};for(var p in (f.data||{}))o[p]=f.data[p];
      o.id=f.id;S[k].push(o);
      llegaron[f.coll]=(llegaron[f.coll]||0)+1;
    });
    aplanarAsis();
    S.config=(S.config||[]).filter(function(c){return c.id==="avisos"})[0]||{};
    var tx=$("#plantillaTxt");
    if(tx&&!tx.dataset.tocado)tx.value=textoPlantilla(plantillaActual);
    renderTodo();
    return true;
  },function(e){console.warn(e);avisoFalla("No se pudo contactar la base.");return false});
}

/* cambios hechos desde otro dispositivo */
function escucharCambios(){
  if(!sb||!sb.channel)return;
  try{
    sb.channel("docs-vivo")
      .on("postgres_changes",{event:"*",schema:"public",table:"docs"},function(){cargarTodo()})
      .subscribe();
  }catch(e){console.warn("tiempo real",e)}
}

function avisoFalla(txt){
  var n=document.getElementById("falla");if(!n)return;
  n.innerHTML="";
  var b=document.createElement("b");b.textContent="Problema con los datos. ";
  n.appendChild(b);n.appendChild(document.createTextNode(txt));
  n.style.display="block";
  document.body.style.paddingTop="46px";
}

/* ===================== PANEL ===================== */
/* un número que llega contando en vez de aparecer de golpe */
function sinMovimiento(){
  try{return window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){return false}
}
function ponerNumero(n,valor,fmt){
  if(!n)return;
  fmt=fmt||function(v){return String(Math.round(v))};
  var hasta=Number(valor)||0,desde=Number(n.dataset.v);
  if(isNaN(desde))desde=0;
  n.dataset.v=hasta;
  if(desde===hasta||sinMovimiento()||!window.requestAnimationFrame){n.textContent=fmt(hasta);return}
  var t0=null,dur=560;
  function paso(t){
    if(t0===null)t0=t;
    var k=Math.min(1,(t-t0)/dur);
    k=1-Math.pow(1-k,3);
    n.textContent=fmt(desde+(hasta-desde)*k);
    if(k<1)requestAnimationFrame(paso);
  }
  requestAnimationFrame(paso);
}
/* onda que sale del punto que tocaste */
document.addEventListener("click",function(e){
  var b=e.target.closest(".btn");
  if(!b||sinMovimiento())return;
  try{
    var r=b.getBoundingClientRect(),d=Math.max(r.width,r.height),o=document.createElement("span");
    o.className="onda";
    o.style.width=o.style.height=d+"px";
    o.style.left=(e.clientX-r.left-d/2)+"px";
    o.style.top=(e.clientY-r.top-d/2)+"px";
    b.appendChild(o);
    setTimeout(function(){if(o.parentNode)o.parentNode.removeChild(o)},560);
  }catch(err){}
},true);

function renderPanel(){
  var dm=S.socios.filter(function(s){return s.demo}).length;
  $("#demoNota").textContent=dm?("Hay "+dm+" alumnos de ejemplo para que puedas probar. Se borran desde Ajustes."):"";
  var act=S.socios.filter(function(s){return s.activo!==false});
  ponerNumero($("#kAl"),act.length);
  var venc=act.filter(function(s){return estado(s).k==="vencidos"});
  ponerNumero($("#kVenc"),venc.length);
  $("#kVencBox").classList.toggle("alert",venc.length>0);
  var h=hoyISO();
  ponerNumero($("#kAsis"),S.asistencias.filter(function(a){return a.fecha===h}).length);
  var m=mesISO();
  ponerNumero($("#kCaja"),S.pagos.filter(function(p){return vale(p)&&String(p.fecha||"").slice(0,7)===m}).reduce(function(a,p){return a+(Number(p.monto)||0)},0),money);
  var esp=S.rol==="admin"?esperando():0;
  var dn=$("#demoNota");
  if(esp)dn.textContent=esp===1?"1 cuenta esperando que la habilites en Accesos."
                               :esp+" cuentas esperando que las habilites en Accesos.";
  renderRecordatorio();
  var ul=$("#proxVenc");ul.innerHTML="";
  var prox=act.filter(function(s){var d=diasHasta(s.vencimiento);return d!==null&&d>=0&&d<=7})
    .sort(function(a,b){return diasHasta(a.vencimiento)-diasHasta(b.vencimiento)});
  if(!prox.length){ul.appendChild(el("li","empty","Nadie vence esta semana"));return}
  prox.slice(0,12).forEach(function(s){
    var li=el("li");
    li.appendChild(el("div","av",iniciales(s.nombre)));
    var g=el("div","grow");
    g.appendChild(el("div","nm",s.nombre));
    var pl=plan(s.planId);
    g.appendChild(el("div","sub",(nombrePlan(s)||"sin plan")+(pl&&pl.precio?" · "+money(pl.precio):"")+" · vence "+fmtFecha(s.vencimiento)));
    li.appendChild(g);
    var e=estado(s);
    li.appendChild(el("span","pill "+e.c,e.t));
    if(S.puedeEscribir){
      /* cobrarle acá mismo: es la lista que mirás cada mañana */
      var bc=el("button","btn sm ok","Cobrar");
      bc.onclick=function(ev){ev.stopPropagation();formPago(s)};
      li.appendChild(bc);
      var tel=telWhatsapp(s.tel);
      if(tel){
        var bw=el("button","wsp","WhatsApp");
        bw.onclick=function(ev){ev.stopPropagation();abrirWhatsapp(s)};
        li.appendChild(bw);
      }
      li.style.cursor="pointer";
      li.onclick=function(){ficha(s)};
    }
    ul.appendChild(li);
  });
}

/* ===================== ALUMNOS ===================== */
function renderAlumnos(){
  var q=norm($("#qAl").value),ul=$("#listaAl");ul.innerHTML="";
  var arr=S.socios.filter(function(s){
    if(filtroAl!=="todos"&&estado(s).k!==filtroAl)return false;
    if(!q)return true;
    return norm(s.nombre).indexOf(q)>-1||String(s.dni||"").indexOf(q)>-1||String(s.nro||"").indexOf(q)>-1;
  }).sort(function(a,b){return norm(a.nombre)<norm(b.nombre)?-1:1});
  $("#contAl").textContent=arr.length+" de "+cant(S.socios.length,"alumno","alumnos");
  if(!arr.length){ul.appendChild(el("li","empty",S.socios.length?"Sin resultados":"Todavía no hay alumnos"));return}
  arr.forEach(function(s){
    var li=el("li");if(s.bloqueado)li.className="blq";
    li.appendChild(el("div","av",iniciales(s.nombre)));
    var g=el("div","grow");g.appendChild(el("div","nm",s.nombre));
    var pr=profe(s.profeId);
    g.appendChild(el("div","sub",(s.demo?"ejemplo · ":"")+"N° "+(s.nro||"—")+" · "+(nombrePlan(s)||"sin servicio")+(pr?" · "+pr.nombre:"")));
    li.appendChild(g);
    var e=estado(s);li.appendChild(el("span","pill "+e.c,e.t));
    li.style.cursor="pointer";li.onclick=function(){ficha(s)};
    ul.appendChild(li);
  });
}
$("#qAl").addEventListener("input",renderAlumnos);
$("#filtroAl").addEventListener("click",function(e){
  var b=e.target.closest("button[data-f]");if(!b)return;
  filtroAl=b.dataset.f;$$("button",this).forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
  renderAlumnos();
});

function ficha(s){
  var box=el("div"),e=estado(s);
  var top=el("div","row");top.style.marginBottom="12px";
  top.appendChild(el("div","av",iniciales(s.nombre)));
  var ti=el("div","grow");ti.appendChild(el("div","nm",s.nombre));
  ti.appendChild(el("div","sub","N° "+(s.nro||"—")+(s.dni?" · DNI "+s.dni:"")));
  top.appendChild(ti);top.appendChild(el("span","pill "+e.c,e.t));box.appendChild(top);

  var rest=ingresosRestantes(s),pr=profe(s.profeId);
  var info=el("div","card");info.style.marginBottom="12px";
  [["Servicio",nombrePlan(s)||"—"],["Vence",fmtFecha(s.vencimiento)],["Edad",edad(s.nac)],
   ["Ingresos restantes",rest===null?"sin tope":String(rest)],
   ["Profesor",pr?pr.nombre:"sin asignar"],["Teléfono",s.tel||"—"],["Correo",s.mail||"—"],
   ["Domicilio",s.domicilio||"—"],["Alta",fmtFecha(s.alta)]].forEach(function(p){
    var r=el("div","row");r.style.padding="5px 0";
    r.appendChild(el("div","muted grow",p[0]));r.appendChild(el("div",null,p[1]));info.appendChild(r);
  });
  box.appendChild(info);

  var asis=S.asistencias.filter(function(a){return a.socioId===s.id});
  var ult=S.pagos.filter(function(p){return p.socioId===s.id}).sort(function(a,b){return a.fecha<b.fecha?1:-1})[0];
  var asg=S.asignaciones.filter(function(a){return a.socioId===s.id})[0];
  var rut=asg?S.rutinas.filter(function(r){return r.id===asg.rutinaId})[0]:null;
  var st=el("div","tot");st.style.marginBottom="12px";
  [[String(asis.length),"Ingresos"],[ult?money(ult.monto):"—","Último pago"],[rut?rut.nombre:"—","Rutina"]].forEach(function(p){
    var d=el("div");d.appendChild(el("div","v num",p[0]));d.appendChild(el("div","l",p[1]));st.appendChild(d);
  });
  box.appendChild(st);

  var pagos=S.pagos.filter(function(p){return p.socioId===s.id})
    .sort(function(a,b){return String(a.fecha)<String(b.fecha)?1:-1});
  if(pagos.length){
    box.appendChild(el("div","sec","Historial de pagos"));
    var hp=el("div","card");hp.style.marginBottom="12px";
    pagos.slice(0,14).forEach(function(p){
      var r=el("div","row");r.style.cssText="padding:7px 0;border-top:1px solid var(--line)";
      var g2=el("div","grow");
      g2.appendChild(el("div","sub",fmtFecha(p.fecha)+(p.metodo?" · "+p.metodo:"")+(p.periodo?" · "+p.periodo:"")));
      r.appendChild(g2);
      var m=el("div","mt"+(vale(p)?" in":""),money(p.monto));
      if(!vale(p)){m.style.textDecoration="line-through";m.style.color="var(--dim)"}
      r.appendChild(m);
      hp.appendChild(r);
    });
    if(pagos.length>14)hp.appendChild(el("p","muted","y "+(pagos.length-14)+" pagos más."));
    var tot=pagos.filter(vale).reduce(function(a,p){return a+(Number(p.monto)||0)},0);
    var rt=el("div","row");rt.style.cssText="padding:9px 0 0;border-top:1px solid var(--line);margin-top:4px";
    rt.appendChild(el("div","nm grow","Total pagado"));
    rt.appendChild(el("div","mt",money(tot)));
    hp.appendChild(rt);
    box.appendChild(hp);
  }
  if(s.editadoPor){
    box.appendChild(el("p","muted","Última modificación: "+s.editadoPor+(s.editadoEl?" el "+fmtFecha(s.editadoEl):"")));
  }

  if(S.puedeEscribir){
    var acc=el("div","grid");acc.style.gridTemplateColumns="1fr 1fr";
    var bp=el("button","btn ok","Cobrar");bp.onclick=function(){cerrarHoja();formPago(s)};
    var bc=el("button","btn g","Marcar ingreso");bc.onclick=function(){cerrarHoja();ingresar(s,"manual")};
    var be=el("button","btn g","Editar");be.onclick=function(){cerrarHoja();formAlumno(s)};
    var bb=el("button","btn g",s.bloqueado?"Quitar bloqueo":"Bloquear acceso");
    bb.onclick=function(){var o=Object.assign({},s);delete o.id;o.bloqueado=!s.bloqueado;guardar("socios",s.id,o).then(function(){cerrarHoja();toast(o.bloqueado?"Acceso bloqueado":"Acceso habilitado")})};
    var bx=el("button","btn g",s.activo===false?"Reactivar":"Dar de baja");
    bx.onclick=function(){var o=Object.assign({},s);delete o.id;o.activo=(s.activo===false);guardar("socios",s.id,o).then(function(){cerrarHoja();toast(o.activo?"Alumno reactivado":"Alumno dado de baja")})};
    var br=el("button","btn g","Asignar rutina");br.onclick=function(){cerrarHoja();asignarRutina(s)};
    [bp,bc,be,br,bb,bx].forEach(function(b){acc.appendChild(b)});
    box.appendChild(acc);
  }
  abrirHoja("Ficha del alumno",box,null);
}
function edad(iso){
  var d=parseISO(iso);if(!d)return "—";
  var h=new Date(),a=h.getFullYear()-d.getFullYear(),m=h.getMonth()-d.getMonth();
  if(m<0||(m===0&&h.getDate()<d.getDate()))a--;
  return a+" años";
}
function planOpts(){
  var o=S.planes.map(function(p){return {v:p.id,t:p.nombre+" · "+money(p.precio)}});
  return o.length?o:[{v:"",t:"Cargá un servicio en Ajustes"}];
}
function profeOpts(){
  return [{v:"",t:"Sin asignar"}].concat(S.profes.filter(function(p){return p.activo!==false}).map(function(p){return {v:p.id,t:p.nombre}}));
}
function formAlumno(s){
  s=s||{};
  var box=el("div");
  var f1=campo("Nombre y apellido","input",{type:"text",placeholder:"Juan Pérez"},s.nombre);
  var f2=campo("N° de alumno","input",{type:"text",inputmode:"numeric"},s.nro||String(S.socios.length+1));
  var f3=campo("DNI (es la llave de la puerta)","input",{type:"text",inputmode:"numeric"},s.dni);
  var f4=campo("Teléfono","input",{type:"tel",placeholder:"353 ..."},s.tel);
  var fm=campo("Correo","input",{type:"email"},s.mail);
  var fdo=campo("Domicilio","input",{type:"text"},s.domicilio);
  var fn=campo("Fecha de nacimiento","input",{type:"date"},s.nac);
  var f5=campo("Servicio","select",{__opts:planOpts()},s.planId);
  var f6=campo("Profesor","select",{__opts:profeOpts()},s.profeId||"");
  var f7=campo("Vence el","input",{type:"date"},s.vencimiento||hoyISO(new Date(Date.now()+30*86400000)));
  [f1,f2,f3,f4,fm,fdo,fn,f5,f6,f7].forEach(function(f){box.appendChild(f)});
  abrirHoja(s.id?"Editar alumno":"Nuevo alumno",box,function(){
    var nombre=f1.__input.value.trim();
    if(!nombre){toast("Falta el nombre");return false}
    var dniLimpio=f3.__input.value.replace(/\D/g,"");
    if(dniLimpio&&(dniLimpio.length<7||dniLimpio.length>9)){toast("El DNI tiene que tener entre 7 y 9 números");return false}
    var repetido=dniLimpio&&S.socios.filter(function(x){return x.id!==s.id&&String(x.dni||"").replace(/\D/g,"")===dniLimpio})[0];
    if(repetido){toast("Ese DNI ya es de "+repetido.nombre);return false}
    var p=plan(f5.__input.value);
    var o={nombre:nombre,nro:f2.__input.value.trim(),dni:dniLimpio,tel:f4.__input.value.trim(),
      mail:fm.__input.value.trim(),domicilio:fdo.__input.value.trim(),nac:fn.__input.value,planId:f5.__input.value,plan:p?p.nombre:"",profeId:f6.__input.value,vencimiento:f7.__input.value,
      alta:s.alta||hoyISO(),desde:s.desde||hoyISO(),activo:s.activo!==false,bloqueado:!!s.bloqueado,
      avisadoEl:s.avisadoEl||"",
      editadoPor:(sesion&&sesion.user&&sesion.user.email)||"",editadoEl:hoyISO()};
    if(s.demo)o.demo=true;
    guardar("socios",s.id||uid(),o).then(function(ok){if(ok)toast(s.id?"Alumno actualizado":"Alumno dado de alta")});
  });
}
$("#btnNuevoAlumno").onclick=function(){if(!necesitaEscritura())formAlumno()};

/* exportación a Excel (CSV con BOM, lo abre Excel directo) */
$("#btnExportar").onclick=function(){
  var cols=["N°","Nombre","DNI","Teléfono","Servicio","Vence","Profesor","Estado","Alta"];
  var filas=S.socios.map(function(s){
    var pr=profe(s.profeId);
    return [s.nro||"",s.nombre||"",s.dni||"",s.tel||"",nombrePlan(s),fmtFecha(s.vencimiento),pr?pr.nombre:"",estado(s).t,fmtFecha(s.alta)];
  });
  var csv="﻿"+[cols].concat(filas).map(function(r){
    return r.map(function(c){return '"'+String(c).replace(/"/g,'""')+'"'}).join(";");
  }).join("\r\n");
  var nombre="alumnos-bboxing-"+hoyISO()+".csv";
  try{
    var url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    var a=document.createElement("a");a.href=url;a.download=nombre;
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    setTimeout(function(){URL.revokeObjectURL(url)},4000);
    toast("Planilla descargada");
  }catch(e){
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(csv).then(function(){toast("Planilla copiada: pegala en Excel")},function(){toast("No se pudo copiar")});
  }else toast("No se puede exportar en este dispositivo");
  }
};

/* ===================== PUERTA DE INGRESO ===================== */
var dniBuf="";
function pintarDni(){
  var b=$("#dniBox");
  if(!dniBuf){b.className="dnibox ph";b.textContent="Marcá tu DNI o escribilo con el teclado"}
  else{b.className="dnibox num";b.textContent=dniBuf}
}
/* Esperamos a que deje de teclear antes de validar. Así funciona igual
   escribiendo a mano, tocando el teclado de pantalla, o con un lector
   de códigos de los que escriben solos y terminan con Enter. */
var autoVal=null,limpiarVeredicto=null;
function tecleoDni(){
  pintarDni();
  clearTimeout(autoVal);
  if(dniBuf.length>=7)autoVal=setTimeout(function(){validarDni(true)},320);
}
document.addEventListener("keydown",function(e){
  var vista=document.getElementById("v-puerta");
  if(!vista||!vista.classList.contains("on"))return;
  if($("#sheetBg").classList.contains("on"))return;
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  var t=e.target;
  if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"))return;
  if(/^[0-9]$/.test(e.key)){
    if(dniBuf.length<9)dniBuf+=e.key;
    tecleoDni();e.preventDefault();return;
  }
  if(e.key==="Backspace"){dniBuf=dniBuf.slice(0,-1);clearTimeout(autoVal);pintarDni();e.preventDefault();return}
  if(e.key==="Enter"){clearTimeout(autoVal);validarDni();e.preventDefault();return}
  if(e.key==="Escape"){dniBuf="";clearTimeout(autoVal);pintarDni();$("#verdictBox").innerHTML="";e.preventDefault()}
});
(function(){
  var p=$("#padBox");
  ["1","2","3","4","5","6","7","8","9","C","0","OK"].forEach(function(k){
    var b=el("button",null,k);
    if(k==="OK"){b.style.background="var(--acc)";b.style.borderColor="var(--acc)";b.style.color="#fff";b.style.fontSize="16px"}
    b.onclick=function(){
      if(k==="C"){dniBuf="";clearTimeout(autoVal);pintarDni();$("#verdictBox").innerHTML="";return}
      if(k==="OK"){clearTimeout(autoVal);validarDni();return}
      if(dniBuf.length<9)dniBuf+=k;
      tecleoDni();
    };
    p.appendChild(b);
  });
})();
function validarDni(silencioso){
  var v=$("#verdictBox");
  if(dniBuf.length<7){if(!silencioso)toast("DNI incompleto");return}
  var s=S.socios.filter(function(x){return String(x.dni||"").replace(/\D/g,"")===dniBuf})[0];
  if(!s){if(!silencioso){v.innerHTML="";var d=el("div","verdict no");d.appendChild(el("div","big","NO REGISTRADO"));d.appendChild(el("div","muted","Ese DNI no figura entre los alumnos."));v.appendChild(d);beep(300,500)}return}
  var e=estado(s),rest=ingresosRestantes(s);
  var pasa=(e.k==="al-dia"||e.k==="por-vencer")&&(rest===null||rest>0);
  v.innerHTML="";
  var d=el("div","verdict "+(pasa?"si":"no"));
  d.appendChild(el("div","big",pasa?"ADELANTE":"NO PUEDE PASAR"));
  d.appendChild(el("div","nm2",s.nombre));
  var det=pasa?nombrePlan(s)+(rest!==null?" · quedan "+cant(Math.max(0,rest-1),"ingreso","ingresos"):""):
    (s.bloqueado?"Acceso bloqueado por administración":(rest!==null&&rest<=0?"Agotó los ingresos del período":"Servicio vencido el "+fmtFecha(s.vencimiento)));
  d.appendChild(el("div","muted",det));
  if(S.puedeEscribir){
    var acc=el("div","row");acc.style.cssText="justify-content:center;margin-top:13px;gap:9px";
    var bf=el("button","btn g sm","Ver ficha");
    bf.onclick=function(){clearTimeout(limpiarVeredicto);ficha(s)};
    acc.appendChild(bf);
    if(!pasa){
      var bc=el("button","btn sm ok","Cobrar ahora");
      bc.onclick=function(){clearTimeout(limpiarVeredicto);formPago(s)};
      acc.appendChild(bc);
    }
    d.appendChild(acc);
  }
  v.appendChild(d);
  if(pasa){beep(900,160);setTimeout(function(){beep(1300,220)},180);ingresar(s,"puerta",true)}
  else beep(260,600);
  dniBuf="";pintarDni();
  clearTimeout(limpiarVeredicto);
  limpiarVeredicto=setTimeout(function(){if(v.firstChild===d)v.innerHTML=""},S.puedeEscribir?20000:8000);
}
/* Qué clase está corriendo ahora: la de hoy cuyo horario esté más cerca,
   desde media hora antes de empezar hasta algo más de una hora después. */
function claseDeAhora(){
  var ahora=new Date(),dow=(ahora.getDay()+6)%7;
  var min=ahora.getHours()*60+ahora.getMinutes();
  var mejor=null,mejorDif=1e9;
  S.clases.filter(function(c){return Number(c.dia)===dow}).forEach(function(c){
    var p=String(c.hora||"").split(":");
    if(p.length<2)return;
    var h=(+p[0])*60+(+p[1]),dif=min-h;
    if(dif<-30||dif>75)return;
    if(Math.abs(dif)<mejorDif){mejorDif=Math.abs(dif);mejor=c}
  });
  return mejor;
}
function claseDe(id){return S.clases.filter(function(c){return c.id===id})[0]||null}
function vinieron(c,fecha){
  return S.asistencias.filter(function(a){return a.fecha===fecha&&a.claseId===c.id}).length;
}

function ingresar(s,via,silencioso){
  if(!S.puedeEscribir){if(!silencioso)toast("Solo lectura");return}
  var h=hoyISO(),mes=h.slice(0,7),d=docAsis(s.id,mes);
  if(d&&d.dias&&d.dias[h]){if(!silencioso)toast(s.nombre.split(" ")[0]+" ya ingresó hoy");return}
  var dias={};
  if(d&&d.dias)for(var k in d.dias)dias[k]=d.dias[k];
  var cl=claseDeAhora();
  dias[h]={t:Date.now(),v:via||"manual",c:cl?cl.id:""};
  guardar("asistencias",s.id+"__"+mes,{socioId:s.id,nombre:s.nombre,mes:mes,dias:dias}).then(function(ok){
    if(ok&&!silencioso)toast("Ingreso registrado: "+s.nombre.split(" ")[0]);
  });
}
function quitarAsis(a){
  var d=S.asisDocs.filter(function(x){return x.id===a.docId})[0];
  if(!d)return;
  var dias={};
  for(var k in (d.dias||{}))if(k!==a.fecha)dias[k]=d.dias[k];
  if(!Object.keys(dias).length)borrar("asistencias",d.id);
  else guardar("asistencias",d.id,{socioId:d.socioId,nombre:d.nombre,mes:d.mes,dias:dias});
}
$("#btnKiosco").onclick=function(){
  var elm=document.documentElement;
  try{(elm.requestFullscreen?elm.requestFullscreen():null)}catch(e){toast("El navegador no permitió pantalla completa")}
};
function renderAsis(){
  var h=hoyISO(),ul=$("#asisHoy");ul.innerHTML="";
  var arr=S.asistencias.filter(function(a){return a.fecha===h}).sort(function(a,b){return (b.ts||0)-(a.ts||0)});
  $("#asisHoyN").textContent=arr.length;
  if(!arr.length){ul.appendChild(el("li","empty","Sin ingresos todavía"));return}
  arr.forEach(function(a){
    var li=el("li");li.appendChild(el("div","av",iniciales(a.nombre)));
    var g=el("div","grow");g.appendChild(el("div","nm",a.nombre||"Alumno"));
    var t=a.ts?new Date(a.ts):null;
    var cl=a.claseId?claseDe(a.claseId):null;
    g.appendChild(el("div","sub",(t?pad(t.getHours())+":"+pad(t.getMinutes()):"")+(a.via==="puerta"?" · puerta":" · manual")+(cl?" · "+cl.nombre:"")));
    li.appendChild(g);
    if(S.puedeEscribir){var x=el("button","btn g sm","Quitar");x.onclick=function(){quitarAsis(a)};li.appendChild(x)}
    ul.appendChild(li);
  });
}

/* ===================== CAJA ===================== */
$("#mesCaja").value=mesISO();
$("#mesCaja").addEventListener("change",renderCaja);
function renderTurno(){
  var box=$("#turnoBox"),t=turnoAbierto();
  box.innerHTML="";box.className="turno"+(t?" abierto":"");
  var hd=el("div","row");
  var dot=el("span","dot"+(t?" on":""));
  var ti=el("div","grow");
  var h3=el("div","nm");h3.appendChild(dot);h3.appendChild(document.createTextNode(t?"Turno abierto":"Turno cerrado"));
  ti.appendChild(h3);
  if(t){
    var ab=new Date(t.aperturaTs||Date.now());
    ti.appendChild(el("div","sub","Cajero: "+(t.cajero||"—")+" · desde "+pad(ab.getHours())+":"+pad(ab.getMinutes())));
  }else ti.appendChild(el("div","sub","Abrí el turno para registrar cobros del día"));
  hd.appendChild(ti);
  if(S.puedeEscribir){
    var b=el("button","btn sm"+(t?" g":""),t?"Cerrar turno":"Abrir turno");
    b.onclick=t?cerrarTurno:abrirTurno;hd.appendChild(b);
  }
  box.appendChild(hd);
  if(t){
    var ps=S.pagos.filter(function(p){return p.turnoId===t.id&&vale(p)});
    var gs=S.gastos.filter(function(g){return g.turnoId===t.id&&vale(g)});
    var porMedio={};
    ps.forEach(function(p){porMedio[p.metodo||"Otro"]=(porMedio[p.metodo||"Otro"]||0)+(Number(p.monto)||0)});
    var cont=el("div");cont.style.marginTop="11px";
    var tot=ps.reduce(function(a,p){return a+(Number(p.monto)||0)},0);
    var gto=gs.reduce(function(a,g){return a+(Number(g.monto)||0)},0);
    Object.keys(porMedio).forEach(function(k){
      var r=el("div","row");r.style.padding="4px 0";
      r.appendChild(el("div","muted grow",k));r.appendChild(el("div","mt in",money(porMedio[k])));cont.appendChild(r);
    });
    if(gto){var rg=el("div","row");rg.style.padding="4px 0";rg.appendChild(el("div","muted grow","Gastos"));rg.appendChild(el("div","mt out","−"+money(gto)));cont.appendChild(rg)}
    var rt=el("div","row");rt.style.paddingTop="8px";rt.style.borderTop="1px solid var(--line)";rt.style.marginTop="6px";
    rt.appendChild(el("div","nm grow","En caja ahora"));
    rt.appendChild(el("div","mt",money((Number(t.montoInicial)||0)+tot-gto)));
    cont.appendChild(rt);
    box.appendChild(cont);
  }
}
function abrirTurno(){
  var box=el("div");
  var f1=campo("Cajero","select",{__opts:profeOpts().filter(function(o){return o.v})},"");
  var f2=campo("Monto inicial en caja","input",{type:"number",inputmode:"numeric",min:"0"},0);
  if(!S.profes.length){box.appendChild(el("p","muted","Cargá primero el personal en Ajustes."))}
  [f1,f2].forEach(function(f){box.appendChild(f)});
  abrirHoja("Abrir turno",box,function(){
    var pr=profe(f1.__input.value);
    guardar("turnos",uid(),{abierto:true,aperturaTs:Date.now(),cajero:pr?pr.nombre:"—",cajeroId:f1.__input.value,montoInicial:Number(f2.__input.value)||0,fecha:hoyISO()})
      .then(function(ok){if(ok)toast("Turno abierto")});
  },"Abrir");
}
function cerrarTurno(){
  var t=turnoAbierto();if(!t)return;
  var ps=S.pagos.filter(function(p){return p.turnoId===t.id&&vale(p)});
  var gs=S.gastos.filter(function(g){return g.turnoId===t.id&&vale(g)});
  var tot=ps.reduce(function(a,p){return a+(Number(p.monto)||0)},0);
  var gto=gs.reduce(function(a,g){return a+(Number(g.monto)||0)},0);
  var esperado=(Number(t.montoInicial)||0)+tot-gto;
  var box=el("div");
  box.appendChild(el("p","muted","Cobros del turno: "+money(tot)+" · Gastos: "+money(gto)+" · Esperado en caja: "+money(esperado)));
  var f1=campo("Monto real contado","input",{type:"number",inputmode:"numeric"},esperado);
  var f2=campo("Observaciones","textarea",{rows:"2",placeholder:"Diferencias, notas del turno…"},"");
  box.appendChild(f1);box.appendChild(f2);
  abrirHoja("Cerrar turno",box,function(){
    var o=Object.assign({},t);delete o.id;
    o.abierto=false;o.cierreTs=Date.now();o.montoFinal=Number(f1.__input.value)||0;
    o.esperado=esperado;o.cobrado=tot;o.gastado=gto;o.nota=f2.__input.value.trim();
    guardar("turnos",t.id,o).then(function(ok){if(ok)toast("Turno cerrado")});
  },"Cerrar turno");
}
function renderCaja(){
  renderTurno();
  renderResumen();
  var m=$("#mesCaja").value||mesISO();
  var ps=S.pagos.filter(function(p){return String(p.fecha||"").slice(0,7)===m});
  var gs=S.gastos.filter(function(g){return String(g.fecha||"").slice(0,7)===m});
  var inn=ps.filter(vale).reduce(function(a,p){return a+(Number(p.monto)||0)},0);
  var out=gs.filter(vale).reduce(function(a,g){return a+(Number(g.monto)||0)},0);
  ponerNumero($("#tIn"),inn,money);ponerNumero($("#tOut"),out,money);ponerNumero($("#tNet"),inn-out,money);
  var ul=$("#listaMov");ul.innerHTML="";
  var movs=ps.map(function(p){return {t:"in",o:p}}).concat(gs.map(function(g){return {t:"out",o:g}}))
    .sort(function(a,b){return String(a.o.fecha)<String(b.o.fecha)?1:-1});
  if(!movs.length){ul.appendChild(el("li","empty","Sin movimientos este mes"));return}
  movs.slice(0,80).forEach(function(mv){
    var o=mv.o,li=el("li"),g=el("div","grow");
    var nulo=!vale(o);
    if(nulo)li.style.opacity=".55";
    var tit=el("div","nm",mv.t==="in"?(o.nombre||"Cobro"):(o.concepto||"Gasto"));
    if(nulo)tit.style.textDecoration="line-through";
    g.appendChild(tit);
    var det=fmtFecha(o.fecha)+(o.metodo?" · "+o.metodo:"")+(o.cajero?" · "+o.cajero:"");
    if(nulo)det+=" · ANULADO por "+(o.anuladoPor||"alguien")+(o.anuladoEl?" el "+fmtFecha(o.anuladoEl):"");
    g.appendChild(el("div","sub",det));
    li.appendChild(g);
    var imp=el("div","mt "+(mv.t==="in"?"in":"out"),(mv.t==="in"?"+":"−")+money(o.monto));
    if(nulo)imp.style.textDecoration="line-through";
    li.appendChild(imp);
    if(S.puedeEscribir&&!nulo){
      var x=el("button","btn g sm","Anular");
      x.onclick=function(){anularMovimiento(mv.t==="in"?"pagos":"gastos",o)};
      li.appendChild(x);
    }
    ul.appendChild(li);
  });
}
/* Un movimiento de caja no se borra: se anula y queda el rastro de quién
   y cuándo. Con recepción manejando efectivo, esto es lo que te cubre. */
function vale(o){return !o.anulado}
function anularMovimiento(coll,o){
  var quien=(sesion&&sesion.user&&sesion.user.email)||"el sistema";
  confirmar("Anular movimiento",
    "El movimiento deja de contar en los totales pero queda a la vista, con el registro de quién lo anuló. No se borra: así nadie puede hacer desaparecer un cobro sin dejar rastro.",
    function(){
      var n={};for(var k in o)if(k!=="id")n[k]=o[k];
      n.anulado=true;n.anuladoPor=quien;n.anuladoEl=hoyISO();
      guardar(coll,o.id,n).then(function(ok){if(ok)toast("Movimiento anulado")});
    });
}

/* Comparar con el mes anterior: el número solo no dice nada. */
function mesAnterior(m){
  var p=String(m).split("-"),a=+p[0],x=+p[1]-1;
  if(x<1){x=12;a--}
  return a+"-"+pad(x);
}
function renderResumen(){
  var caja=$("#resumenMes");if(!caja)return;
  caja.innerHTML="";
  var m=$("#mesCaja").value||mesISO(),ant=mesAnterior(m);
  var sumaPagos=function(mm){
    return S.pagos.filter(function(p){return vale(p)&&String(p.fecha||"").slice(0,7)===mm})
      .reduce(function(a,p){return a+(Number(p.monto)||0)},0);
  };
  var cuenta=function(arr,mm,campo){
    return arr.filter(function(s){return String(s[campo]||"").slice(0,7)===mm}).length;
  };
  var fil=function(etiqueta,ahora,antes,fmt){
    fmt=fmt||function(v){return String(v)};
    var r=el("div","comp");
    r.appendChild(el("div","et",etiqueta));
    r.appendChild(el("div","nu",fmt(ahora)));
    var dif=ahora-antes,cl="igual",txt="igual que el mes pasado";
    if(antes===0&&ahora>0){cl="sube";txt="nuevo"}
    else if(dif>0){cl="sube";txt="+"+(antes?Math.round(dif/antes*100)+"%":fmt(dif))}
    else if(dif<0){cl="baja";txt=(antes?Math.round(dif/antes*100)+"%":"−"+fmt(-dif))}
    var d=el("span","delta "+cl,txt);
    r.appendChild(d);
    caja.appendChild(r);
  };
  fil("Cobrado",sumaPagos(m),sumaPagos(ant),money);
  fil("Altas nuevas",cuenta(S.socios,m,"alta"),cuenta(S.socios,ant,"alta"));
  var asisMes=function(mm){return S.asistencias.filter(function(a){return String(a.fecha).slice(0,7)===mm}).length};
  fil("Asistencias",asisMes(m),asisMes(ant));
  var venceEn=function(mm){return S.socios.filter(function(s){return s.activo!==false&&String(s.vencimiento||"").slice(0,7)===mm}).length};
  var r=el("div","comp");
  r.appendChild(el("div","et","Vencen este mes"));
  r.appendChild(el("div","nu",String(venceEn(m))));
  caja.appendChild(r);

  /* qué planes se venden */
  var porPlan={};
  S.pagos.filter(function(p){return vale(p)&&String(p.fecha||"").slice(0,7)===m}).forEach(function(p){
    var s=S.socios.filter(function(x){return x.id===p.socioId})[0];
    var k=nombrePlan(s)||"Sin plan";
    porPlan[k]=(porPlan[k]||0)+(Number(p.monto)||0);
  });
  var lista=Object.keys(porPlan).map(function(k){return [k,porPlan[k]]}).sort(function(a,b){return b[1]-a[1]});
  if(lista.length){
    caja.appendChild(el("div","sec","De dónde vino la plata"));
    var max=lista[0][1]||1;
    lista.slice(0,6).forEach(function(p){
      var row=el("div","ranking");
      var et=el("div","sub");et.style.width="38%";et.textContent=p[0];
      row.appendChild(et);
      var bar=el("div","bar2"),i=el("i");i.style.width=Math.round(p[1]/max*100)+"%";bar.appendChild(i);
      row.appendChild(bar);
      var nu=el("div","sub");nu.style.whiteSpace="nowrap";nu.textContent=money(p[1]);
      row.appendChild(nu);
      caja.appendChild(row);
    });
  }
}

function formPago(s){
  var opts=S.socios.filter(function(x){return x.activo!==false}).sort(function(a,b){return norm(a.nombre)<norm(b.nombre)?-1:1})
    .map(function(x){return {v:x.id,t:x.nombre+" (N° "+(x.nro||"—")+")"}});
  if(!opts.length){toast("Cargá un alumno primero");return}
  var t=turnoAbierto();
  var box=el("div");
  if(!t)box.appendChild(el("p","muted","No hay turno abierto: el cobro se registra igual, pero queda fuera del arqueo."));
  var f0=campo("Alumno","select",{__opts:opts},s?s.id:opts[0].v);
  var pl=s?plan(s.planId):null;
  var f1=campo("Monto","input",{type:"number",inputmode:"numeric",min:"0"},pl?pl.precio:"");
  var f2=campo("Fecha","input",{type:"date"},hoyISO());
  var f3=campo("Medio de pago","select",{__opts:[{v:"Efectivo",t:"Efectivo"},{v:"Transferencia",t:"Transferencia"},{v:"Débito",t:"Débito"},{v:"Crédito",t:"Crédito"},{v:"Mercado Pago",t:"Mercado Pago"}]},"Efectivo");
  var f4=campo("Período que cubre","input",{type:"month"},mesISO());
  var f5=campo("Renovar vencimiento","select",{__opts:[{v:"plan",t:"Según la vigencia del servicio"},{v:"30",t:"+30 días"},{v:"7",t:"+7 días"},{v:"90",t:"+90 días"},{v:"0",t:"No cambiar"}]},"plan");
  [f0,f1,f2,f3,f4,f5].forEach(function(f){box.appendChild(f)});
  abrirHoja("Registrar cobro",box,function(){
    var sid=f0.__input.value,monto=Number(f1.__input.value);
    if(!monto){toast("Falta el monto");return false}
    var so=S.socios.filter(function(x){return x.id===sid})[0];
    guardar("pagos",uid(),{socioId:sid,nombre:so?so.nombre:"",monto:monto,fecha:f2.__input.value||hoyISO(),
      metodo:f3.__input.value,periodo:f4.__input.value,turnoId:t?t.id:"",cajero:t?t.cajero:""});
    var sel=f5.__input.value,dd;
    if(sel==="plan"){var pp=so?plan(so.planId):null;dd=pp&&Number(pp.dias)?Number(pp.dias):30}
    else dd=Number(sel);
    if(dd&&so){
      var base=parseISO(so.vencimiento),hoy=new Date();hoy.setHours(0,0,0,0);
      if(!base||base<hoy)base=hoy;
      var o=Object.assign({},so);delete o.id;
      o.vencimiento=hoyISO(new Date(base.getTime()+dd*86400000));
      o.desde=hoyISO();
      guardar("socios",sid,o);
    }
    toast("Cobro registrado");
  });
}
$("#btnPago").onclick=function(){if(!necesitaEscritura())formPago()};
$("#btnGasto").onclick=function(){
  if(necesitaEscritura())return;
  var t=turnoAbierto(),box=el("div");
  var f1=campo("Concepto","input",{type:"text",placeholder:"Alquiler, guantes, luz…"},"");
  var f2=campo("Monto","input",{type:"number",inputmode:"numeric",min:"0"},"");
  var f3=campo("Fecha","input",{type:"date"},hoyISO());
  [f1,f2,f3].forEach(function(f){box.appendChild(f)});
  abrirHoja("Registrar gasto",box,function(){
    var c=f1.__input.value.trim(),m=Number(f2.__input.value);
    if(!c||!m){toast("Completá concepto y monto");return false}
    guardar("gastos",uid(),{concepto:c,monto:m,fecha:f3.__input.value||hoyISO(),turnoId:t?t.id:""})
      .then(function(ok){if(ok)toast("Gasto registrado")});
  });
};

/* ===================== CLASES ===================== */
var DIAS=["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"];
var diaSel=(new Date().getDay()+6)%7;
function renderDiasNav(){
  var n=$("#diasNav");n.innerHTML="";
  DIAS.forEach(function(d,i){
    var b=el("button",null,d);b.setAttribute("aria-pressed",String(i===diaSel));
    b.onclick=function(){diaSel=i;renderDiasNav();renderClases()};n.appendChild(b);
  });
}
/* La próxima vez que cae ese día de la semana, hoy incluido. */
function fechaDelDia(d){
  var hoy=new Date();hoy.setHours(0,0,0,0);
  var dow=(hoy.getDay()+6)%7,delta=d-dow;
  if(delta<0)delta+=7;
  return hoyISO(new Date(hoy.getTime()+delta*86400000));
}
function idReserva(c,fecha,socioId){return c.id+"__"+fecha+"__"+socioId}
function anotados(c,fecha){
  return S.reservas.filter(function(r){return r.claseId===c.id&&r.fecha===fecha});
}
function miReserva(c,fecha){
  if(!S.alumnoId)return null;
  return anotados(c,fecha).filter(function(r){return r.socioId===S.alumnoId})[0]||null;
}
function anotarme(c,fecha){
  if(!S.alumnoId){toast("Tu cuenta no está vinculada con tu ficha");return}
  var s=S.socios.filter(function(x){return x.id===S.alumnoId})[0];
  if(s){
    var e=estado(s);
    if(e.k==="vencidos"||e.k==="bloqueados"){toast("Tu cuota no está al día: hablá con el gimnasio");return}
  }
  var ya=miReserva(c,fecha);
  if(ya){borrar("reservas",ya.id).then(function(ok){if(ok)toast("Te bajaste de la clase")});return}
  var cupo=Number(c.cupo)||0;
  if(S.puedeEscribir&&cupo&&anotados(c,fecha).length>=cupo){toast("Esa clase ya está llena");return}
  guardar("reservas",idReserva(c,fecha,S.alumnoId),{claseId:c.id,socioId:S.alumnoId,fecha:fecha,ts:Date.now()})
    .then(function(ok){if(ok)toast("Anotado para el "+fmtFecha(fecha))});
}
function verAnotados(c,fecha){
  var arr=anotados(c,fecha);
  var box=el("div");
  box.appendChild(el("p","muted",(c.nombre||"Clase")+" · "+fmtFecha(fecha)+" · "+arr.length+" de "+(c.cupo||"—")));
  if(!arr.length)box.appendChild(el("p","empty","Todavía no se anotó nadie"));
  else{
    var ul=el("ul","clean");
    arr.forEach(function(r){
      var s=S.socios.filter(function(x){return x.id===r.socioId})[0];
      var li=el("li");li.style.cssText="display:flex;gap:10px;align-items:center;padding:9px 0;border-top:1px solid var(--line)";
      li.appendChild(el("div","av",iniciales(s?s.nombre:"?")));
      var g=el("div","grow");
      g.appendChild(el("div","nm",s?s.nombre:"Alumno dado de baja"));
      var entro=s&&S.asistencias.some(function(a){return a.socioId===s.id&&a.fecha===fecha});
      if(s)g.appendChild(el("div","sub",estado(s).t+(entro?" · ya entró":"")));
      li.appendChild(g);
      if(entro)li.appendChild(el("span","pill ok","vino"));
      if(S.puedeEscribir){
        var x=el("button","btn g sm","Quitar");
        x.onclick=function(){borrar("reservas",r.id).then(function(){cerrarHoja();toast("Lo bajaste de la clase")})};
        li.appendChild(x);
      }
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  abrirHoja("Anotados",box,null);
}
function renderClases(){
  var box=$("#listaClases");box.innerHTML="";
  var fecha=fechaDelDia(diaSel);
  var fd=$("#fechaDia");
  if(fd)fd.textContent="Mostrando el "+DIAS[diaSel]+" "+fmtFecha(fecha)+(fecha===hoyISO()?" · hoy":"");
  var arr=S.clases.filter(function(c){return Number(c.dia)===diaSel}).sort(function(a,b){return String(a.hora)<String(b.hora)?-1:1});
  if(!arr.length){box.appendChild(el("p","empty","No hay clases cargadas para "+DIAS[diaSel]));return}
  arr.forEach(function(c){
    var d=el("div","cl"),cupo=Number(c.cupo)||0;
    /* La cantidad de anotados es información del gimnasio: solo la ve
       el personal. El alumno ve si hay lugar o no, nada más. */
    var an=S.puedeEscribir?anotados(c,fecha).length:0;
    var lleno=S.puedeEscribir&&cupo&&an>=cupo;
    d.appendChild(el("div","hr num",c.hora||"—"));
    var g=el("div","grow"),pr=profe(c.profeId);
    g.appendChild(el("div","nm",c.nombre||"Clase"));
    if(S.puedeEscribir){
      var vin=vinieron(c,fecha);
      g.appendChild(el("div","sub",(pr?pr.nombre+" · ":"")+an+(an===1?" anotado":" anotados")+" de "+(cupo||"sin tope")+(lleno?" · completa":"")+(vin?" · vinieron "+vin:"")));
      var bar=el("div","bar"),i=el("i");
      i.style.width=cupo?Math.min(100,Math.round(an/cupo*100))+"%":"0%";
      if(lleno)i.style.background="var(--warn)";
      bar.appendChild(i);g.appendChild(bar);
    }else if(pr){
      g.appendChild(el("div","sub",pr.nombre));
    }
    d.appendChild(g);
    if(S.alumnoId){
      var mia=miReserva(c,fecha);
      var b=el("button","btn sm"+(mia?" g":""),mia?"Anotado ✓":"Anotarme");
      b.onclick=function(){anotarme(c,fecha)};
      d.appendChild(b);
    }
    if(S.puedeEscribir){
      var v=el("button","btn g sm","Anotados");v.onclick=function(){verAnotados(c,fecha)};d.appendChild(v);
      var e=el("button","btn g sm","Editar");e.onclick=function(){formClase(c)};d.appendChild(e);
    }
    box.appendChild(d);
  });
}
function formClase(c){
  c=c||{};
  var box=el("div");
  var f1=campo("Nombre","input",{type:"text",placeholder:"Boxeo inicial"},c.nombre);
  var f2=campo("Día","select",{__opts:DIAS.map(function(d,i){return {v:String(i),t:d}})},String(c.dia!=null?c.dia:diaSel));
  var f3=campo("Hora","input",{type:"time"},c.hora||"19:00");
  var f4=campo("Profesor","select",{__opts:profeOpts()},c.profeId||"");
  var f5=campo("Cupo","input",{type:"number",min:"1"},c.cupo||20);
  [f1,f2,f3,f4,f5].forEach(function(f){box.appendChild(f)});
  abrirHoja(c.id?"Editar clase":"Nueva clase",box,function(){
    var n=f1.__input.value.trim();if(!n){toast("Falta el nombre");return false}
    guardar("clases",c.id||uid(),{nombre:n,dia:Number(f2.__input.value),hora:f3.__input.value,profeId:f4.__input.value,cupo:Number(f5.__input.value)||20})
      .then(function(ok){if(ok)toast("Clase guardada")});
  });
}
$("#btnNuevaClase").onclick=function(){if(!necesitaEscritura())formClase()};


/* ===================== DIBUJOS DE LOS EJERCICIOS =====================
   Ilustraciones propias, hechas acá: pesan nada, se ven nítidas en
   cualquier pantalla y acompañan el color de la marca. Son el respaldo
   para cuando un ejercicio todavía no tiene foto ni video propio. */
var TRAZO='fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"';
var ACENTO='fill="none" stroke="var(--acc)" stroke-width="2.6" stroke-linecap="round" opacity=".85"';
function lienzo(interior){
  return '<svg viewBox="0 0 120 90" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" '+
         'style="width:100%;height:100%;color:#6d7784">'+interior+'</svg>';
}
var DIBUJOS={
  soga:lienzo('<circle cx="60" cy="22" r="7" '+TRAZO+'/><path d="M60 29v22M60 36l-11 7M60 36l11 7M60 51l-7 14M60 51l7 14" '+TRAZO+'/><path d="M49 43C28 46 24 74 60 76s32-30 11-33" '+ACENTO+'/>'),
  boxeo:lienzo('<circle cx="46" cy="24" r="7" '+TRAZO+'/><path d="M46 31v20M46 51l-7 16M46 51l8 16M46 38l12-4 8 5M46 40l10 6" '+TRAZO+'/><circle cx="70" cy="30" r="5.5" '+TRAZO+'/><path d="M80 28c6-1 11 1 14 4M80 36c6 1 11-1 14-4" '+ACENTO+'/>'),
  bolsa:lienzo('<circle cx="36" cy="26" r="7" '+TRAZO+'/><path d="M36 33v19M36 52l-6 15M36 52l7 15M36 40l13-3" '+TRAZO+'/><path d="M82 10v8M74 18h16v42a8 8 0 0 1-16 0z" '+TRAZO+'/><path d="M58 32c3-2 7-2 10 0" '+ACENTO+'/>'),
  flexiones:lienzo('<circle cx="26" cy="44" r="7" '+TRAZO+'/><path d="M33 47h32l24 10M44 47v16M70 52v12M44 63h-6M70 64h-6" '+TRAZO+'/><path d="M26 28v-9M20 24l6-6 6 6" '+ACENTO+'/>'),
  sentadilla:lienzo('<circle cx="40" cy="20" r="7" '+TRAZO+'/><path d="M40 27v16M40 43h18l3 13-1 12M40 43h16l2 13v12" '+TRAZO+'/><path d="M40 32l20-5" '+TRAZO+'/><path d="M26 70h52" '+TRAZO+' opacity=".45"/><path d="M88 28v20M82 42l6 7 6-7" '+ACENTO+'/>'),
  plancha:lienzo('<circle cx="24" cy="40" r="7" '+TRAZO+'/><path d="M31 44h30l28 14M36 44v10h-8M89 58h-8" '+TRAZO+'/><path d="M40 28h42" '+ACENTO+' stroke-dasharray="5 6"/>'),
  abdominales:lienzo('<circle cx="30" cy="54" r="7" '+TRAZO+'/><path d="M37 56h22M59 56l10-12 8 4M59 56l12 10 10-4" '+TRAZO+'/><path d="M40 48l14-6" '+TRAZO+'/><path d="M50 30c6-4 14-4 20 0" '+ACENTO+'/>'),
  brazo:lienzo('<circle cx="42" cy="20" r="7" '+TRAZO+'/><path d="M42 27v24M42 51l-7 17M42 51l7 17" '+TRAZO+'/><path d="M42 35l17 7 4-15" '+TRAZO+'/><path d="M56 23h15M59 18v10M68 18v10" '+TRAZO+'/><path d="M74 44a17 17 0 0 0-9-17" '+ACENTO+'/>'),
  burpee:lienzo('<circle cx="54" cy="24" r="7" '+TRAZO+'/><path d="M54 31v18M54 49l-8 13M54 49l8 13M54 36l-13-9M54 36l13-9" '+TRAZO+'/><path d="M24 72h60" '+TRAZO+' opacity=".45"/><path d="M92 50V28M86 34l6-6 6 6" '+ACENTO+'/>'),
  movilidad:lienzo('<circle cx="60" cy="24" r="7" '+TRAZO+'/><path d="M60 31v24M60 55l-8 14M60 55l8 14M60 38l-16 4M60 38l16 4" '+TRAZO+'/><path d="M30 30a14 14 0 1 0 14 14" '+ACENTO+'/><path d="M90 30a14 14 0 1 1-14 14" '+ACENTO+'/>'),
  generico:lienzo('<circle cx="60" cy="24" r="7" '+TRAZO+'/><path d="M60 31v22M60 53l-9 16M60 53l9 16M60 38l-14 6M60 38l14 6" '+TRAZO+'/>')
};
var PORGRUPO={"Boxeo":"boxeo","Cardio":"soga","Core":"plancha","Tren superior":"brazo","Tren inferior":"sentadilla","Movilidad":"movilidad","Entrada en calor":"movilidad"};
function dibujoDe(ej){
  if(!ej)return DIBUJOS.generico;
  var n=norm(ej.nombre||"");
  if(n.indexOf("soga")>-1)return DIBUJOS.soga;
  if(n.indexOf("bolsa")>-1||n.indexOf("saco")>-1)return DIBUJOS.bolsa;
  if(n.indexOf("sombra")>-1||n.indexOf("guardia")>-1||n.indexOf("guanteo")>-1)return DIBUJOS.boxeo;
  if(n.indexOf("flexion")>-1||n.indexOf("fondo")>-1)return DIBUJOS.flexiones;
  if(n.indexOf("sentadilla")>-1)return DIBUJOS.sentadilla;
  if(n.indexOf("plancha")>-1)return DIBUJOS.plancha;
  if(n.indexOf("abdominal")>-1||n.indexOf("bicicleta")>-1)return DIBUJOS.abdominales;
  if(n.indexOf("curl")>-1||n.indexOf("triceps")>-1||n.indexOf("biceps")>-1||n.indexOf("patada")>-1||n.indexOf("extension")>-1)return DIBUJOS.brazo;
  if(n.indexOf("burpee")>-1)return DIBUJOS.burpee;
  if(n.indexOf("movilidad")>-1)return DIBUJOS.movilidad;
  return DIBUJOS[PORGRUPO[ej.grupo]]||DIBUJOS.generico;
}

/* ---- video: subido al gimnasio, o un enlace de YouTube ---- */
function idYoutube(u){
  var m=String(u||"").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/);
  return m?m[1]:"";
}
function tieneVideo(ej){return !!(ej&&ej.video)}
function nodoMedio(ej,conControles){
  /* devuelve el mejor medio disponible: video, foto, o el dibujo */
  var cont=el("div");cont.style.width="100%";cont.style.height="100%";
  if(ej&&ej.video){
    var yid=idYoutube(ej.video);
    if(yid){
      var f=document.createElement("iframe");
      f.src="https://www.youtube-nocookie.com/embed/"+yid+"?rel=0&playsinline=1";
      f.title="Cómo se hace el ejercicio";
      f.allow="accelerometer; encrypted-media; picture-in-picture";
      f.setAttribute("allowfullscreen","");
      f.style.cssText="width:100%;height:100%;border:0;display:block";
      cont.appendChild(f);return cont;
    }
    var src=/^https:\/\//.test(ej.video)?ej.video:blobUrl(ej.video);
    if(src){
      var v=document.createElement("video");
      v.src=src;v.playsInline=true;v.muted=true;v.loop=true;
      if(conControles)v.controls=true;else v.autoplay=true;
      v.style.cssText="width:100%;height:100%;object-fit:cover;display:block";
      cont.appendChild(v);return cont;
    }
  }
  if(ej&&ej.assetId&&blobUrl(ej.assetId)){
    var im=el("img");im.src=blobUrl(ej.assetId);im.alt="";
    im.style.cssText="width:100%;height:100%;object-fit:cover;display:block";
    cont.appendChild(im);return cont;
  }
  var d=el("div");
  d.style.cssText="width:100%;height:100%;display:grid;place-items:center;padding:10px";
  d.innerHTML=dibujoDe(ej);
  cont.appendChild(d);return cont;
}

/* ===================== BIBLIOTECA DE EJERCICIOS ===================== */
$("#tabsRut").addEventListener("click",function(e){
  var b=e.target.closest("button[data-r]");if(!b)return;
  $$("button",this).forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
  $("#paneRutinas").hidden=b.dataset.r!=="rutinas";
  $("#paneEjercicios").hidden=b.dataset.r!=="ejercicios";
});
function renderEjercicios(){
  var g=$("#gridEj");g.innerHTML="";
  if(!S.ejercicios.length){g.appendChild(el("p","empty","La biblioteca está vacía. Agregá el primer ejercicio."));return}
  var qe=norm(($("#qEj")&&$("#qEj").value)||"");
  var lista=S.ejercicios.filter(function(x){
    return !qe||norm(x.nombre).indexOf(qe)>-1||norm(x.grupo||"").indexOf(qe)>-1;
  });
  if(!lista.length){g.appendChild(el("p","empty","Ningún ejercicio coincide con la búsqueda"));return}
  lista.sort(function(a,b){return norm(a.nombre)<norm(b.nombre)?-1:1}).forEach(function(x){
    var c=el("button","ej");
    var ph=el("div","ph");
    ph.appendChild(nodoMedio(x,false));
    if(tieneVideo(x)){var pl=el("span","marca","▶ video");ph.appendChild(pl)}
    else if(S.puedeEscribir){var fa=el("span","marca falta","sin video");ph.appendChild(fa)}
    c.appendChild(ph);
    var tx=el("div","tx");tx.appendChild(el("b",null,x.nombre));tx.appendChild(el("small",null,x.grupo||""));
    c.appendChild(tx);
    c.onclick=function(){verEjercicio(x)};
    g.appendChild(c);
  });
}
function verEjercicio(x){
  var box=el("div");
  var ph=el("div","gpic");ph.style.marginBottom="12px";
  ph.appendChild(nodoMedio(x,true));box.appendChild(ph);
  if(!tieneVideo(x)&&S.puedeEscribir)box.appendChild(el("p","muted","Este ejercicio todavía no tiene video. Mientras tanto se muestra el dibujo."));
  if(x.grupo)box.appendChild(el("p","pill acc",x.grupo));
  if(x.descripcion){var p=el("p");p.textContent=x.descripcion;p.style.marginTop="10px";box.appendChild(p)}
  if(x.variantes){
    box.appendChild(el("div","sec","Variantes"));
    String(x.variantes).split(/\n|,/).map(function(v){return v.trim()}).filter(Boolean).forEach(function(v){
      var d=el("div","sub");d.textContent="· "+v;box.appendChild(d);
    });
  }
  if(S.puedeEscribir){
    var r=el("div","row");r.style.marginTop="14px";
    var e=el("button","btn g grow","Editar");e.onclick=function(){cerrarHoja();formEjercicio(x)};
    var b=el("button","btn g","Borrar");b.onclick=function(){cerrarHoja();confirmar("Borrar ejercicio","Se quita de la biblioteca. Las rutinas que lo usan quedan con el hueco.",function(){borrar("ejercicios",x.id)})};
    r.appendChild(e);r.appendChild(b);box.appendChild(r);
  }
  abrirHoja(x.nombre,box,null);
}
function formEjercicio(x){
  x=x||{};
  var box=el("div");
  var f1=campo("Nombre","input",{type:"text",placeholder:"Sentadilla con salto"},x.nombre);
  var f2=campo("Grupo","select",{__opts:["Boxeo","Tren superior","Tren inferior","Core","Cardio","Movilidad","Entrada en calor"].map(function(v){return {v:v,t:v}})},x.grupo||"Boxeo");
  var f3=campo("Cómo se hace","textarea",{rows:"3",placeholder:"Explicación breve para el alumno"},x.descripcion);
  var f4=campo("Variantes (una por línea)","textarea",{rows:"2",placeholder:"Con mancuerna\nApoyando rodillas"},x.variantes);
  [f1,f2,f3,f4].forEach(function(f){box.appendChild(f)});
  var assetId=x.assetId||"",video=x.video||"";
  var prev=el("div","gpic");prev.style.marginBottom="10px";
  function pintarPrev(){
    prev.innerHTML="";
    prev.appendChild(nodoMedio({nombre:f1.__input.value||x.nombre,grupo:f2.__input.value,assetId:assetId,video:video},true));
  }
  pintarPrev();box.appendChild(prev);
  if(S.puedeEscribir){
    var lf=el("label","f");lf.appendChild(el("span",null,"Foto del ejercicio"));
    var fi=document.createElement("input");fi.type="file";fi.accept="image/*";
    fi.onchange=function(){
      var f=fi.files&&fi.files[0];if(!f)return;
      toast("Subiendo foto…");
      var ruta="ej/"+uid()+"-"+f.name.replace(/[^A-Za-z0-9._-]/g,"_");
      sb.storage.from("fotos").upload(ruta,f,{upsert:true}).then(function(r){
        if(r.error){toast("No se pudo subir la foto");return}
        assetId=ruta;pintarPrev();toast("Foto lista");
      },function(){toast("No se pudo subir la foto")});
    };
    lf.appendChild(fi);box.appendChild(lf);

    var lv=el("label","f");lv.appendChild(el("span",null,"Video del ejercicio (archivo del celular)"));
    var vi=document.createElement("input");vi.type="file";vi.accept="video/*";
    vi.onchange=function(){
      var f=vi.files&&vi.files[0];if(!f)return;
      if(f.size>45*1024*1024){toast("El video es muy pesado: filmá uno más corto, de hasta 45 MB");return}
      toast("Subiendo video…");
      var ruta="ej/"+uid()+"-"+f.name.replace(/[^A-Za-z0-9._-]/g,"_");
      sb.storage.from("fotos").upload(ruta,f,{upsert:true}).then(function(r){
        if(r.error){toast("No se pudo subir el video");return}
        video=ruta;pintarPrev();toast("Video listo");
      },function(){toast("No se pudo subir el video")});
    };
    lv.appendChild(vi);box.appendChild(lv);

    var fe=campo("…o pegá un enlace de YouTube","input",{type:"url",placeholder:"https://youtu.be/..."},/^https:\/\//.test(video)?video:"");
    fe.__input.onchange=function(){video=fe.__input.value.trim();pintarPrev()};
    box.appendChild(fe);
    box.appendChild(el("p","muted","Lo mejor es filmar a tus profes haciendo el ejercicio: es tu gimnasio y queda tuyo. El enlace de YouTube sirve mientras tanto."));
  }else box.appendChild(el("p","muted","Las fotos y videos los sube el personal del gimnasio."));
  abrirHoja(x.id?"Editar ejercicio":"Nuevo ejercicio",box,function(){
    var n=f1.__input.value.trim();if(!n){toast("Falta el nombre");return false}
    guardar("ejercicios",x.id||uid(),{nombre:n,grupo:f2.__input.value,descripcion:f3.__input.value.trim(),variantes:f4.__input.value.trim(),assetId:assetId,video:video})
      .then(function(ok){if(ok)toast("Ejercicio guardado")});
  });
}
$("#btnNuevoEj").onclick=function(){if(!necesitaEscritura())formEjercicio()};
$("#qEj").addEventListener("input",renderEjercicios);

/* ===================== ARMADOR DE RUTINAS ===================== */
function renderRutinas(){
  var ul=$("#listaRut");ul.innerHTML="";
  if(!S.rutinas.length){ul.appendChild(el("li","empty","Todavía no hay rutinas armadas"));return}
  S.rutinas.forEach(function(r){
    var box=r.tipo==="boxeo";
    var li=el("li"),hd=el("div","row");
    var g=el("div","grow");
    var tit=el("div","nm");tit.textContent=r.nombre;
    g.appendChild(tit);
    var nAsg=S.asignaciones.filter(function(a){return a.rutinaId===r.id}).length;
    g.appendChild(el("div","sub",box
      ? (cant(r.cfg&&r.cfg.rounds||6,"round","rounds")+" · "+cant((r.combos||[]).length,"combinación","combinaciones")+" · "+cant(nAsg,"alumno","alumnos"))
      : (cant((r.dias||[]).length,"día","días")+" · "+(r.frecuencia||"—")+" por semana · "+cant(nAsg,"alumno","alumnos"))));
    hd.appendChild(g);
    hd.appendChild(el("span","pill "+(box?"acc":"n"),box?"Boxeo":"Gimnasio"));
    if(S.puedeEscribir){
      var e=el("button","btn g sm","Editar");e.onclick=function(){editorRutina(r)};hd.appendChild(e);
      var a=el("button","btn sm","Asignar");a.onclick=function(){asignarRutinaA(r)};hd.appendChild(a);
    }
    li.appendChild(hd);
    if(box){
      var ch=el("div","cmbchips");
      (r.combos||[]).forEach(function(c){ch.appendChild(el("span",null,c.seq+(c.nombre?" · "+c.nombre:"")))});
      li.appendChild(ch);
    }else{
      (r.dias||[]).forEach(function(d){
        var bq=el("div","blq");
        bq.appendChild(el("h4",null,d.nombre||"Día"));
        (d.bloques||[]).forEach(function(b){
          bq.appendChild(el("div","sub",(b.nombre||"Bloque")+": "+cant((b.items||[]).length,"ejercicio","ejercicios")));
        });
        li.appendChild(bq);
      });
    }
    ul.appendChild(li);
  });
}
function nuevaRutina(){
  var box=el("div");
  box.appendChild(el("p","muted","¿Qué tipo de rutina vas a armar?"));
  var g=el("div","modesel");
  var t1=el("button");t1.innerHTML="";
  t1.appendChild(el("b",null,"Gimnasio"));t1.appendChild(el("small",null,"Ejercicios con series y descanso"));
  var t2=el("button");
  t2.appendChild(el("b",null,"Boxeo"));t2.appendChild(el("small",null,"Combinaciones cantadas por voz"));
  t1.onclick=function(){cerrarHoja();setTimeout(function(){editorRutina(null,"gimnasio")},10)};
  t2.onclick=function(){cerrarHoja();setTimeout(function(){editorRutina(null,"boxeo")},10)};
  g.appendChild(t1);g.appendChild(t2);box.appendChild(g);
  abrirHoja("Nueva rutina",box,null);
}
function editorRutina(r,tipoNuevo){
  var nueva=!r;
  var tipo=r?(r.tipo||"gimnasio"):(tipoNuevo||"gimnasio");
  if(tipo==="boxeo")return editorBoxeo(r);
  r=r?JSON.parse(JSON.stringify(r)):{nombre:"",nivel:"intermedio",frecuencia:3,dias:[]};
  var box=el("div");
  var f1=campo("Nombre de la rutina","input",{type:"text",placeholder:"Bíceps y tríceps"},r.nombre);
  var f2=campo("Nivel","select",{__opts:[{v:"principiante",t:"Principiante"},{v:"intermedio",t:"Intermedio"},{v:"avanzado",t:"Avanzado"}]},r.nivel);
  var f3=campo("Veces por semana","input",{type:"number",min:"1",max:"7"},r.frecuencia||3);
  [f1,f2,f3].forEach(function(f){box.appendChild(f)});
  var cont=el("div");box.appendChild(cont);
  function pintar(){
    cont.innerHTML="";
    cont.appendChild(el("div","sec","Días"));
    r.dias.forEach(function(d,di){
      var bq=el("div","blq");
      var hd=el("div","row");
      var inm=document.createElement("input");inm.value=d.nombre||("Día "+(di+1));inm.className="grow";
      inm.oninput=function(){d.nombre=inm.value};
      hd.appendChild(inm);
      var xd=el("button","btn g sm","×");xd.setAttribute("aria-label","Borrar día");
      xd.onclick=function(){r.dias.splice(di,1);pintar()};
      hd.appendChild(xd);bq.appendChild(hd);
      (d.bloques||[]).forEach(function(b,bi){
        var sub=el("div");sub.style.marginTop="9px";
        var hb=el("div","row");
        var inb=document.createElement("input");inb.value=b.nombre||"Bloque";inb.className="grow";
        inb.oninput=function(){b.nombre=inb.value};
        hb.appendChild(inb);
        var xb=el("button","btn g sm","×");xb.setAttribute("aria-label","Borrar bloque");
        xb.onclick=function(){d.bloques.splice(bi,1);pintar()};
        hb.appendChild(xb);sub.appendChild(hb);
        (b.items||[]).forEach(function(it,ii){
          var ex=ejer(it.ejId);
          var row=el("div","it");
          var g2=el("div","grow");
          g2.appendChild(el("div","nm",ex?ex.nombre:"(ejercicio borrado)"));
          g2.appendChild(el("div","d",it.modo==="tiempo"?(it.series+" x "+it.seg+"s · descanso "+it.descanso+"s"):(it.series+" x "+it.reps+" reps · descanso "+it.descanso+"s")));
          row.appendChild(g2);
          var xi=el("button","btn g sm","×");xi.setAttribute("aria-label","Quitar ejercicio");
          xi.onclick=function(){b.items.splice(ii,1);pintar()};
          row.appendChild(xi);
          sub.appendChild(row);
        });
        var ad2=el("button","btn g sm","+ Ejercicio");ad2.style.marginTop="8px";
        ad2.onclick=function(){agregarItem(b,pintar)};
        sub.appendChild(ad2);
        bq.appendChild(sub);
      });
      var ab=el("button","btn g sm","+ Bloque");ab.style.marginTop="10px";
      ab.onclick=function(){d.bloques=d.bloques||[];d.bloques.push({nombre:"Bloque "+(d.bloques.length+1),items:[]});pintar()};
      bq.appendChild(ab);
      cont.appendChild(bq);
    });
    var ad=el("button","btn g sm wide","+ Agregar día");ad.style.marginTop="10px";
    ad.onclick=function(){r.dias.push({nombre:"Día "+(r.dias.length+1),bloques:[{nombre:"Bloque 1",items:[]}]});pintar()};
    cont.appendChild(ad);
  }
  pintar();
  abrirHoja(nueva?"Nueva rutina de gimnasio":"Editar rutina",box,function(){
    var n=f1.__input.value.trim();if(!n){toast("Falta el nombre");return false}
    guardar("rutinas",r.id||uid(),{tipo:"gimnasio",nombre:n,nivel:f2.__input.value,frecuencia:Number(f3.__input.value)||3,dias:r.dias})
      .then(function(ok){if(ok)toast("Rutina guardada")});
  });
}
function editorBoxeo(r){
  var nueva=!r;
  r=r?JSON.parse(JSON.stringify(r)):{nombre:"",combos:[],cfg:{rounds:6,work:180,rest:60,ritmo:5,nivel:"principiante",guardia:"ortodoxa",enfoque:"tecnica"}};
  var c=r.cfg||{};
  var box=el("div");
  var f1=campo("Nombre de la rutina","input",{type:"text",placeholder:"Golpes básicos"},r.nombre);
  var f2=campo("Nivel","select",{__opts:[{v:"principiante",t:"Principiante"},{v:"intermedio",t:"Intermedio"},{v:"avanzado",t:"Avanzado"}]},c.nivel||"principiante");
  var f3=campo("Guardia","select",{__opts:[{v:"ortodoxa",t:"Ortodoxa"},{v:"zurda",t:"Zurda / southpaw"}]},c.guardia||"ortodoxa");
  var f4=campo("Rounds","input",{type:"number",min:"1",max:"15"},c.rounds||6);
  var f5=campo("Segundos por round","input",{type:"number",min:"30",max:"600"},c.work||180);
  var f6=campo("Segundos de descanso","input",{type:"number",min:"10",max:"300"},c.rest||60);
  var f7=campo("Un golpe cada (segundos)","input",{type:"number",min:"2",max:"12"},c.ritmo||5);
  [f1,f2,f3,f4,f5,f6,f7].forEach(function(f){box.appendChild(f)});
  var txt=(r.combos||[]).map(function(x){return x.seq+(x.nombre?" "+x.nombre:"")}).join("\n");
  var f8=campo("Combinaciones (una por línea)","textarea",{rows:"7",placeholder:"1 jab solo\n1-1 doble jab\n1-2 uno dos"},txt);
  box.appendChild(f8);
  box.appendChild(el("p","muted","1 jab · 2 directo · 3 gancho adelantado · 4 gancho atrasado · 5 y 6 uppercuts. Después del número podés escribir el nombre."));
  abrirHoja(nueva?"Nueva rutina de boxeo":"Editar rutina de boxeo",box,function(){
    var n=f1.__input.value.trim();if(!n){toast("Falta el nombre");return false}
    var combos=[],malas=[];
    f8.__input.value.split("\n").forEach(function(linea){
      linea=linea.trim();if(!linea)return;
      var m=linea.match(/^([1-6](?:\s*-\s*[1-6])*)\s*(.*)$/);
      if(!m){malas.push(linea);return}
      combos.push({seq:m[1].replace(/\s+/g,""),nombre:(m[2]||"").trim()});
    });
    if(malas.length){toast("Revisá: "+malas[0]);return false}
    if(!combos.length){toast("Cargá al menos una combinación");return false}
    guardar("rutinas",r.id||uid(),{tipo:"boxeo",nombre:n,combos:combos,
      cfg:{nivel:f2.__input.value,guardia:f3.__input.value,rounds:Number(f4.__input.value)||6,
           work:Number(f5.__input.value)||180,rest:Number(f6.__input.value)||60,
           ritmo:Number(f7.__input.value)||5,enfoque:"tecnica"}})
      .then(function(ok){if(ok)toast("Rutina de boxeo guardada")});
  });
}
function agregarItem(bloque,luego){
  if(!S.ejercicios.length){toast("Cargá ejercicios en la biblioteca primero");return}
  var box=el("div");
  var f1=campo("Ejercicio","select",{__opts:S.ejercicios.map(function(e){return {v:e.id,t:e.nombre}})},S.ejercicios[0].id);
  var f2=campo("Modo","select",{__opts:[{v:"reps",t:"Por repeticiones"},{v:"tiempo",t:"Por tiempo (rounds)"}]},"reps");
  var f3=campo("Series","input",{type:"number",min:"1"},3);
  var f4=campo("Repeticiones","input",{type:"number",min:"1"},12);
  var f5=campo("Segundos por serie","input",{type:"number",min:"5"},40);
  var f6=campo("Descanso entre series (seg)","input",{type:"number",min:"0"},60);
  [f1,f2,f3,f4,f5,f6].forEach(function(f){box.appendChild(f)});
  function modo(){var t=f2.__input.value==="tiempo";f4.style.display=t?"none":"";f5.style.display=t?"":"none"}
  f2.__input.onchange=modo;modo();
  abrirHoja("Agregar ejercicio",box,function(){
    bloque.items=bloque.items||[];
    bloque.items.push({ejId:f1.__input.value,modo:f2.__input.value,series:Number(f3.__input.value)||3,
      reps:Number(f4.__input.value)||12,seg:Number(f5.__input.value)||40,descanso:Number(f6.__input.value)||60});
    cerrarHoja();setTimeout(luego,10);
    return false;
  },"Agregar");
}
function asignarRutinaA(r){
  var box=el("div");
  box.appendChild(el("p","muted","Marcá los alumnos que van a seguir esta rutina."));
  var lista=el("div");
  var sel={};
  S.asignaciones.filter(function(a){return a.rutinaId===r.id}).forEach(function(a){sel[a.socioId]=a.id});
  S.socios.filter(function(s){return s.activo!==false}).sort(function(a,b){return norm(a.nombre)<norm(b.nombre)?-1:1}).forEach(function(s){
    var row=el("label","row");row.style.padding="7px 0";row.style.cursor="pointer";
    var cb=document.createElement("input");cb.type="checkbox";cb.style.width="20px";cb.checked=!!sel[s.id];
    cb.onchange=function(){if(cb.checked)sel[s.id]=sel[s.id]||true;else delete sel[s.id]};
    row.appendChild(cb);row.appendChild(el("div","grow nm",s.nombre));
    lista.appendChild(row);
  });
  box.appendChild(lista);
  abrirHoja("Asignar «"+r.nombre+"»",box,function(){
    var previas=S.asignaciones.filter(function(a){return a.rutinaId===r.id});
    previas.forEach(function(a){if(!sel[a.socioId])borrar("asignaciones",a.id)});
    Object.keys(sel).forEach(function(sid){
      if(previas.some(function(a){return a.socioId===sid}))return;
      guardar("asignaciones",uid(),{rutinaId:r.id,socioId:sid,desde:hoyISO(),ajustes:""});
    });
    toast("Asignación actualizada");
  },"Asignar");
}
function asignarRutina(s){
  if(!S.rutinas.length){toast("Armá una rutina primero");return}
  var box=el("div");
  box.appendChild(el("p","muted","Marcá todas las rutinas que va a seguir este alumno."));
  var actuales={};
  S.asignaciones.filter(function(a){return a.socioId===s.id}).forEach(function(a){actuales[a.rutinaId]=a});
  var sel={},ajuste={};
  S.rutinas.forEach(function(r){
    var a=actuales[r.id];
    if(a){sel[r.id]=1;ajuste[r.id]=a.ajustes||""}
    var row=el("label","row");row.style.padding="8px 0";row.style.cursor="pointer";
    var cb=document.createElement("input");cb.type="checkbox";cb.style.width="20px";cb.checked=!!a;
    cb.onchange=function(){if(cb.checked)sel[r.id]=1;else delete sel[r.id]};
    row.appendChild(cb);
    var g=el("div","grow");
    g.appendChild(el("div","nm",r.nombre));
    g.appendChild(el("div","sub",r.tipo==="boxeo"?"Boxeo":"Gimnasio"));
    row.appendChild(g);
    box.appendChild(row);
  });
  var fa=campo("Ajustes para este alumno","textarea",{rows:"2",placeholder:"Bajar a 2 series, sin saltos por la rodilla…"},
    Object.keys(ajuste).map(function(k){return ajuste[k]}).filter(Boolean)[0]||"");
  box.appendChild(fa);
  abrirHoja("Rutinas de "+s.nombre,box,function(){
    var previas=S.asignaciones.filter(function(a){return a.socioId===s.id});
    previas.forEach(function(a){if(!sel[a.rutinaId])borrar("asignaciones",a.id)});
    Object.keys(sel).forEach(function(rid){
      var ya=previas.filter(function(a){return a.rutinaId===rid})[0];
      if(ya)guardar("asignaciones",ya.id,{rutinaId:rid,socioId:s.id,desde:ya.desde||hoyISO(),ajustes:fa.__input.value.trim()});
      else guardar("asignaciones",uid(),{rutinaId:rid,socioId:s.id,desde:hoyISO(),ajustes:fa.__input.value.trim()});
    });
    toast("Rutinas asignadas");
  },"Asignar");
}
$("#btnNuevaRut").onclick=function(){if(!necesitaEscritura())nuevaRutina()};

/* ===================== MI RUTINA (vista del alumno) ===================== */
var miAlumno=null;
function renderMiRutina(){
  var box=$("#miRutBox");box.innerHTML="";
  if(!S.asignaciones.length){
    box.appendChild(el("p","empty","Todavía no hay rutinas asignadas. Armalas en la sección Rutinas y asignáselas a un alumno."));
    return;
  }
  /* alumnos que tienen al menos una rutina */
  var ids={},alumnos=[];
  S.asignaciones.forEach(function(a){
    if(ids[a.socioId])return;
    var s=S.socios.filter(function(x){return x.id===a.socioId})[0];
    if(s){ids[a.socioId]=1;alumnos.push(s)}
  });
  alumnos.sort(function(a,b){return norm(a.nombre)<norm(b.nombre)?-1:1});
  if(!alumnos.length){box.appendChild(el("p","empty","Las rutinas asignadas son de alumnos que ya no están"));return}
  if(!miAlumno||!ids[miAlumno])miAlumno=alumnos[0].id;
  var cuerpo=el("div");
  if(S.puedeEscribir&&alumnos.length>1){
    var f=campo("Ver la rutina de","select",{__opts:alumnos.map(function(s){return {v:s.id,t:s.nombre}})},miAlumno);
    f.__input.onchange=function(){miAlumno=f.__input.value;pintar()};
    box.appendChild(f);
  }
  box.appendChild(cuerpo);
  function pintar(){
    cuerpo.innerHTML="";
    var mias=S.asignaciones.filter(function(a){return a.socioId===miAlumno});
    var alum=S.socios.filter(function(x){return x.id===miAlumno})[0];
    if(alum&&alumnos.length===1)cuerpo.appendChild(el("div","sec",alum.nombre));
    mias.forEach(function(a){
      var r=S.rutinas.filter(function(x){return x.id===a.rutinaId})[0];
      if(!r)return;
      var card=el("div","blq");
      var hd=el("div","row");
      var g=el("div","grow");
      g.appendChild(el("div","nm",r.nombre));
      g.appendChild(el("div","sub",r.tipo==="boxeo"
        ? (cant(r.cfg&&r.cfg.rounds||6,"round","rounds")+" · voz activa")
        : (cant((r.dias||[]).length,"día","días")+" · "+(r.frecuencia||"—")+" por semana")));
      hd.appendChild(g);
      hd.appendChild(el("span","pill "+(r.tipo==="boxeo"?"acc":"n"),r.tipo==="boxeo"?"Boxeo":"Gimnasio"));
      card.appendChild(hd);
      if(a.ajustes){var n=el("div","sub");n.style.color="var(--acc2)";n.style.marginTop="6px";n.textContent="Ajuste del profe: "+a.ajustes;card.appendChild(n)}
      if(r.tipo==="boxeo"){
        var ch=el("div","cmbchips");
        (r.combos||[]).forEach(function(c){ch.appendChild(el("span",null,c.seq+(c.nombre?" · "+c.nombre:"")))});
        card.appendChild(ch);
        var b=el("button","btn wide","Empezar con voz");b.style.marginTop="11px";
        b.onclick=function(){arrancarBoxeo(rutinaBoxeoDesde(r))};
        card.appendChild(b);
      }else{
        (r.dias||[]).forEach(function(d,di){
          var row=el("div","it");
          var g2=el("div","grow");
          g2.appendChild(el("div","nm",d.nombre||("Día "+(di+1))));
          var tot=(d.bloques||[]).reduce(function(x,b2){return x+((b2.items||[]).length)},0);
          g2.appendChild(el("div","d",cant(tot,"ejercicio","ejercicios")));
          row.appendChild(g2);
          var b2=el("button","btn sm","Empezar");
          b2.onclick=function(){empezarGuia(r,di)};
          row.appendChild(b2);
          card.appendChild(row);
        });
      }
      cuerpo.appendChild(card);
    });
  }
  pintar();
}

/* ===================== ENTRENAMIENTO GUIADO ===================== */
var G={on:false,rut:null,di:0,plan:[],i:0,serie:1,fase:"trabajo",resta:0,tick:null};
function construirPlan(rut,di){
  var d=(rut.dias||[])[di];if(!d)return [];
  var out=[];
  (d.bloques||[]).forEach(function(b){
    (b.items||[]).forEach(function(it){
      out.push({bloque:b.nombre||"Bloque",it:it,ej:ejer(it.ejId)});
    });
  });
  return out;
}
function empezarGuia(rut,di){
  var plan=construirPlan(rut,di);
  if(!plan.length){toast("Ese día no tiene ejercicios cargados");return}
  G={on:true,rut:rut,di:di,plan:plan,i:0,serie:1,fase:"trabajo",resta:0,tick:null};
  $("#fsGuia").classList.add("on");
  beep(700,180);
  arrancarTrabajo();   /* si el primero es por tiempo, el reloj tiene que arrancar solo */
}
function pintarGuia(){
  var p=G.plan[G.i];if(!p)return;
  var d=(G.rut.dias||[])[G.di]||{};
  $("#gHd").textContent=(d.nombre||"Día")+" · "+(G.i+1)+"/"+G.plan.length;
  $("#gBloque").textContent=p.bloque;
  $("#gName").textContent=p.ej?p.ej.nombre:"(ejercicio borrado)";
  var it=p.it;
  $("#gDose").textContent=it.modo==="tiempo"?(it.seg+" segundos"):(it.reps+" repeticiones");
  $("#gNota").textContent=p.ej&&p.ej.descripcion?p.ej.descripcion:"";
  var pic=$("#gPic");pic.innerHTML="";
  pic.appendChild(nodoMedio(p.ej,false));
  var ser=$("#gSer");ser.innerHTML="";
  for(var k=1;k<=it.series;k++){var i2=el("i");if(k<G.serie)i2.className="done";else if(k===G.serie)i2.className="now";ser.appendChild(i2)}
  $("#gProg").style.width=Math.round((G.i/G.plan.length)*100)+"%";
  var descanso=G.fase==="descanso";
  $("#gRing").hidden=!descanso&&!(it.modo==="tiempo"&&G.fase==="trabajo");
  $("#gRing").classList.toggle("rest",descanso);
  $("#gPhase").textContent=descanso?"Descanso":"Trabajo";
  $("#gTime").textContent=mmss(G.resta);
  var total=descanso?(it.descanso||1):(it.seg||1);
  $("#gRing .prg").setAttribute("stroke-dashoffset",String(276.5*(1-Math.max(0,Math.min(1,G.resta/total)))));
  $("#gOk").textContent=descanso?"Saltar descanso":(it.modo==="tiempo"&&G.fase==="trabajo"&&G.tick?"Terminar antes":"Serie lista");
}
function guiaLoop(){
  G.resta--;
  if(G.resta<=0){
    clearInterval(G.tick);G.tick=null;
    if(G.fase==="descanso"){campana();G.fase="trabajo";avanzarSerie()}
    else{beep(800,200);G.fase="descanso";iniciarDescanso()}
  }
  pintarGuia();
}
function iniciarDescanso(){
  var p=G.plan[G.i],d=p.it.descanso||0;
  if(!d){G.fase="trabajo";avanzarSerie();return}
  G.fase="descanso";G.resta=d;
  clearInterval(G.tick);G.tick=setInterval(guiaLoop,1000);
  pintarGuia();
}
function avanzarSerie(){
  var p=G.plan[G.i];
  if(G.serie<p.it.series){G.serie++;arrancarTrabajo();return}
  if(G.i<G.plan.length-1){G.i++;G.serie=1;arrancarTrabajo();beep(1000,200);return}
  clearInterval(G.tick);G.tick=null;
  $("#gName").textContent="¡Terminaste!";
  $("#gDose").textContent="";
  $("#gNota").textContent="Estirá y tomá agua.";
  $("#gProg").style.width="100%";
  $("#gRing").hidden=true;
  $("#gOk").textContent="Cerrar";
  G.fase="fin";
  campana();
}
function arrancarTrabajo(){
  var p=G.plan[G.i];G.fase="trabajo";
  clearInterval(G.tick);G.tick=null;
  if(p.it.modo==="tiempo"){G.resta=p.it.seg||30;G.tick=setInterval(guiaLoop,1000)}
  else G.resta=0;
  pintarGuia();
}
$("#gOk").onclick=function(){
  if(G.fase==="fin"){cerrarGuia();return}
  if(G.fase==="descanso"){clearInterval(G.tick);G.tick=null;campana();G.fase="trabajo";avanzarSerie();return}
  clearInterval(G.tick);G.tick=null;
  iniciarDescanso();
};
$("#gAtras").onclick=function(){
  clearInterval(G.tick);G.tick=null;
  if(G.serie>1)G.serie--;
  else if(G.i>0){G.i--;G.serie=1}
  G.fase="trabajo";arrancarTrabajo();
};
function cerrarGuia(){clearInterval(G.tick);G.tick=null;G.on=false;$("#fsGuia").classList.remove("on")}
$("#gSalir").onclick=cerrarGuia;

/* ===================== MOTOR DE BOXEO ===================== */
var GOLPES={"1":{o:"jab (izquierda recta)",z:"jab (derecha recta)"},"2":{o:"directo de derecha",z:"directo de izquierda"},
 "3":{o:"gancho de izquierda",z:"gancho de derecha"},"4":{o:"gancho de derecha",z:"gancho de izquierda"},
 "5":{o:"uppercut de izquierda",z:"uppercut de derecha"},"6":{o:"uppercut de derecha",z:"uppercut de izquierda"}};
var DEFENSAS=["slip a la derecha","slip a la izquierda","rolo de hombro","bloqueo alto","agachada","paso atrás"];
var MOVS=["pivot y salí de la línea","salida lateral a la derecha","salida lateral a la izquierda","entrada corta y salí","dos pasos de costado"];
var FISICO=["20 saltos de soga","10 flexiones","15 sentadillas","20 escaladores","5 burpees","plancha 20 segundos","sprint en el lugar 15 segundos"];
var BASE={principiante:["1","1-1","1-2","1-2-1","2","1-1-2","1-2-3","3-2","1-6","2-3"],
 intermedio:["1-2-3-2","1-2-5-2","1-1-2-3","2-3-2","1-6-3-2","1-2-3-4","3-4-2","1-5-2","1-2-3-5-2","2-5-2-3","1-4-3-2","1-2-6-3"],
 avanzado:["1-2-3-2-5-2","1-6-3-4-2","2-3-2-5-2","1-1-2-5-2-3","3-2-1-2-3","1-2-3-4-5-6","1-5-2-3-2","2-6-3-2-4","1-2-5-3-2-1","1-3-2-4-3-2"]};
var FOCOS={tecnica:["Técnica y precisión","Combinaciones largas","Doble jab y entrada","Cintura y rotación"],
 defensa:["Defensa y contragolpe","Slip y respuesta","Bloqueo y salida","Lectura de distancia"],
 fisico:["Potencia y resistencia","Ritmo alto","Volumen de golpes","Explosión"],
 bolsa:["Bolsa: golpe pleno","Bolsa: volumen","Bolsa: potencia por serie","Bolsa: combinaciones al cuerpo"],
 mixto:["Técnica y precisión","Defensa y contragolpe","Potencia y resistencia","Combinaciones al cuerpo","Ritmo y movimiento","Entrada y salida"]};
function describeSeq(seq,guardia){var k=guardia==="zurda"?"z":"o";return seq.split("-").map(function(n){var g=GOLPES[n];return g?g[k]:n}).join(", ")}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function comboPool(nivel){
  var base=BASE[nivel]||BASE.intermedio;
  var mios=S.combos.filter(function(c){return !c.nivel||c.nivel===nivel||c.nivel==="todos"}).map(function(c){return c.seq});
  return base.concat(mios,mios);
}
function generarRutina(cfg){
  var rounds=[],pool=comboPool(cfg.nivel),focos=FOCOS[cfg.enfoque]||FOCOS.mixto;
  for(var i=0;i<cfg.rounds;i++){
    var n=cfg.nivel==="principiante"?3:(cfg.nivel==="avanzado"?5:4);
    var combos=[],usado={};
    while(combos.length<n){
      var c=pick(pool);
      if(!usado[c]){usado[c]=1;combos.push(c)}
      if(Object.keys(usado).length>=new Set(pool).size)break;
    }
    var extras=[];
    if(cfg.enfoque==="defensa"||cfg.enfoque==="mixto")extras.push(pick(DEFENSAS));
    if(cfg.enfoque==="fisico")extras.push(pick(FISICO));
    if(i%2===1)extras.push(pick(MOVS));
    rounds.push({n:i+1,foco:focos[i%focos.length],combos:combos,extras:extras});
  }
  return {cfg:cfg,rounds:rounds};
}
var cfgRut={rounds:6,work:180,rest:60,nivel:"intermedio",guardia:"ortodoxa",enfoque:"mixto",ritmo:5,voz:true};
var rutina=null;
function pintarCfg(){$("#svRounds").textContent=cfgRut.rounds;$("#svWork").textContent=mmss(cfgRut.work);$("#svRest").textContent=mmss(cfgRut.rest)}
$$("[data-step]").forEach(function(b){
  b.onclick=function(){
    var k=b.dataset.step,d=Number(b.dataset.d);
    if(k==="rounds")cfgRut.rounds=Math.max(1,Math.min(15,cfgRut.rounds+d));
    if(k==="work")cfgRut.work=Math.max(30,Math.min(600,cfgRut.work+d));
    if(k==="rest")cfgRut.rest=Math.max(15,Math.min(300,cfgRut.rest+d));
    pintarCfg();
  };
});
function leerCfg(){
  cfgRut.nivel=$("#rNivel").value;cfgRut.guardia=$("#rGuardia").value;cfgRut.enfoque=$("#rEnfoque").value;
  cfgRut.ritmo=Number($("#rRitmo").value);cfgRut.voz=$("#rVoz").value==="on";
}
function renderRutinaBox(){
  var ul=$("#rutLista");ul.innerHTML="";if(!rutina)return;
  $("#rutDur").textContent=Math.round(rutina.cfg.rounds*(rutina.cfg.work+rutina.cfg.rest)/60)+" min";
  rutina.rounds.forEach(function(r){
    var li=el("li");li.style.padding="11px 0";li.style.borderTop="1px solid var(--line)";
    li.appendChild(el("div","rnum","Round "+r.n+" · "+r.foco));
    var ch=el("div","cmbchips");
    r.combos.forEach(function(c){ch.appendChild(el("span",null,c))});
    r.extras.forEach(function(x){var s=el("span",null,x);s.style.borderColor="var(--acc)";ch.appendChild(s)});
    li.appendChild(ch);ul.appendChild(li);
  });
  $("#rutWrap").hidden=false;$("#btnRegen").hidden=false;
}
$("#btnGenRut").onclick=function(){leerCfg();rutina=generarRutina(cfgRut);renderRutinaBox();toast("Rutina lista")};
$("#btnRegen").onclick=function(){leerCfg();rutina=generarRutina(cfgRut);renderRutinaBox()};
$$("#v-entrenar .modesel button").forEach(function(b){
  b.onclick=function(){
    $$("#v-entrenar .modesel button").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
    $("#modoRutina").hidden=b.dataset.m!=="rutina";
    $("#modoBoxeo").hidden=b.dataset.m!=="boxeo";
  };
});
function renderCombos(){
  var box=$("#chipsCombos");box.innerHTML="";
  if(!S.combos.length){box.appendChild(el("span","muted","Usa solo las combinaciones de base."));return}
  S.combos.forEach(function(c){
    var s=el("span",null,c.seq+(c.nombre?" · "+c.nombre:""));
    if(S.puedeEscribir){s.style.cursor="pointer";s.title="Tocar para borrar";s.onclick=function(){borrar("combos",c.id)}}
    box.appendChild(s);
  });
}
$("#btnNuevoCombo").onclick=function(){
  if(necesitaEscritura())return;
  var box=el("div");
  var f1=campo("Secuencia","input",{type:"text",placeholder:"1-2-3-2"},"");
  var f2=campo("Nombre o patrón","input",{type:"text",placeholder:"Entrada con doble jab"},"");
  var f3=campo("Nivel","select",{__opts:[{v:"todos",t:"Todos"},{v:"principiante",t:"Principiante"},{v:"intermedio",t:"Intermedio"},{v:"avanzado",t:"Avanzado"}]},"todos");
  [f1,f2,f3].forEach(function(f){box.appendChild(f)});
  box.appendChild(el("p","muted","1 jab · 2 directo · 3 gancho adelantado · 4 gancho atrasado · 5 y 6 uppercuts"));
  abrirHoja("Nueva combinación",box,function(){
    var seq=f1.__input.value.trim().replace(/\s+/g,"");
    if(!/^[1-6](-[1-6])*$/.test(seq)){toast("Usá números del 1 al 6 separados por guión");return false}
    guardar("combos",uid(),{seq:seq,nombre:f2.__input.value.trim(),nivel:f3.__input.value}).then(function(ok){if(ok)toast("Combinación agregada")});
  });
};

/* ===================== SONIDO Y VOZ ===================== */
var audioCtx=null;
function beep(freq,dur){
  try{
    if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    var o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.frequency.value=freq;o.type="square";g.gain.value=.12;
    o.connect(g);g.connect(audioCtx.destination);o.start();
    setTimeout(function(){try{o.stop()}catch(e){}},dur||160);
  }catch(e){}
}
function campana(){beep(1180,220);setTimeout(function(){beep(1480,300)},230)}
function decir(txt){
  if(!cfgRut.voz)return;
  try{
    if(window.speechSynthesis){
      var u=new SpeechSynthesisUtterance(txt);u.lang="es-AR";u.rate=1.15;
      window.speechSynthesis.cancel();window.speechSynthesis.speak(u);
    }
  }catch(e){}
}
function notaVoz(){
  $("#vozNota").textContent=window.speechSynthesis
    ?"Voz activa: canta las combinaciones en voz alta."
    :"Sin voz en este dispositivo: las combinaciones se muestran en pantalla con aviso sonoro.";
}

/* ===================== TIMER DE BOXEO ===================== */
var T={on:false,i:0,fase:"prep",resta:0,pausa:false,tick:null,ultCanto:0};
function dots(){
  var d=$("#fsDots");d.innerHTML="";
  for(var i=0;i<rutina.cfg.rounds;i++){
    var n=el("i");if(i<T.i)n.className="done";if(i===T.i&&T.fase!=="fin")n.className="now";d.appendChild(n);
  }
}
function pintarTimer(){
  var r=rutina.rounds[T.i];
  $("#fsRound").textContent=T.fase==="fin"?"Terminado":"Round "+(T.i+1)+" de "+rutina.cfg.rounds;
  $("#fsFocus").textContent=r&&T.fase==="work"?r.foco:(T.fase==="rest"?"Descanso":"");
  $("#fsTime").textContent=mmss(T.resta);
  $("#fsPhase").textContent=T.fase==="prep"?"Preparate":T.fase==="work"?"Round":T.fase==="rest"?"Descanso":"Listo";
  var total=T.fase==="work"?rutina.cfg.work:(T.fase==="rest"?rutina.cfg.rest:10);
  $("#fsRing .prg").setAttribute("stroke-dashoffset",String(276.5*(1-Math.max(0,Math.min(1,T.resta/(total||1))))));
  $("#fsRing").classList.toggle("rest",T.fase==="rest");
  dots();
}
function mostrarCombo(){
  var r=rutina.rounds[T.i];if(!r)return;
  if(r.extras.length&&Math.random()<.22){
    var x=pick(r.extras);$("#fsCombo").textContent=x;$("#fsDet").textContent="";decir(x);
  }else{
    var c=pick(r.combos);
    $("#fsCombo").textContent=c;$("#fsDet").textContent=describeSeq(c,rutina.cfg.guardia);
    decir(c.split("-").join(" "));
  }
  if(!cfgRut.voz)beep(880,90);
}
function faseSig(){
  if(T.fase==="prep"){T.fase="work";T.resta=rutina.cfg.work;decir("Round 1. "+rutina.rounds[0].foco);campana();T.ultCanto=0;mostrarCombo();return}
  if(T.fase==="work"){
    if(T.i>=rutina.cfg.rounds-1){
      T.fase="fin";T.resta=0;$("#fsCombo").textContent="¡Terminaste!";
      $("#fsDet").textContent=rutina.cfg.rounds+" rounds completos. Estirá y tomá agua.";
      decir("Entrenamiento terminado. Buen trabajo.");campana();pintarTimer();clearInterval(T.tick);return;
    }
    T.fase="rest";T.resta=rutina.cfg.rest;$("#fsCombo").textContent="Descanso";
    $("#fsDet").textContent="Respirá por la nariz. Soltá los hombros.";decir("Descanso");campana();return;
  }
  if(T.fase==="rest"){T.i++;T.fase="work";T.resta=rutina.cfg.work;decir("Round "+(T.i+1)+". "+rutina.rounds[T.i].foco);campana();T.ultCanto=0;mostrarCombo()}
}
function loop(){
  if(T.pausa||T.fase==="fin")return;
  T.resta--;
  if(T.fase==="work"){
    T.ultCanto++;
    if(T.ultCanto>=rutina.cfg.ritmo){T.ultCanto=0;mostrarCombo()}
    if(T.resta===10){decir("Diez segundos");beep(900,150)}
  }
  if(T.resta<=0)faseSig();
  pintarTimer();
}
/* arma los rounds de una rutina de boxeo guardada, repartiendo sus combinaciones */
function rutinaBoxeoDesde(r){
  var c=r.cfg||{};
  var cfg={rounds:Number(c.rounds)||6,work:Number(c.work)||180,rest:Number(c.rest)||60,
    nivel:c.nivel||"principiante",guardia:c.guardia||"ortodoxa",enfoque:c.enfoque||"tecnica",
    ritmo:Number(c.ritmo)||5,voz:true};
  var seqs=(r.combos||[]).map(function(x){return x.seq}).filter(Boolean);
  if(!seqs.length)seqs=BASE[cfg.nivel]||BASE.principiante;
  var focos=FOCOS[cfg.enfoque]||FOCOS.mixto;
  var porRound=Math.min(seqs.length,4),rounds=[];
  for(var i=0;i<cfg.rounds;i++){
    var combos=[];
    for(var k=0;k<porRound;k++)combos.push(seqs[(i*porRound+k)%seqs.length]);
    rounds.push({n:i+1,foco:focos[i%focos.length],combos:combos,extras:[]});
  }
  return {cfg:cfg,rounds:rounds};
}
function arrancarBoxeo(r){
  if(r)rutina=r;
  if(!rutina)return;
  cfgRut.voz=rutina.cfg.voz!==false;
  cfgRut.guardia=rutina.cfg.guardia;
  T={on:true,i:0,fase:"prep",resta:10,pausa:false,tick:null,ultCanto:0};
  $("#fsTimer").classList.add("on");$("#fsPause").textContent="Pausa";
  $("#fsCombo").textContent="Preparate";$("#fsDet").textContent="Guardia arriba, pies al ancho de los hombros.";
  beep(600,200);decir("Preparate");pintarTimer();
  clearInterval(T.tick);T.tick=setInterval(loop,1000);
}
$("#btnEmpezar").onclick=function(){arrancarBoxeo(null)};
$("#fsPause").onclick=function(){T.pausa=!T.pausa;this.textContent=T.pausa?"Seguir":"Pausa";if(T.pausa&&window.speechSynthesis)try{window.speechSynthesis.cancel()}catch(e){}};
$("#fsSkip").onclick=function(){T.resta=1};
$("#fsSalir").onclick=function(){
  clearInterval(T.tick);T.on=false;
  if(window.speechSynthesis)try{window.speechSynthesis.cancel()}catch(e){}
  $("#fsTimer").classList.remove("on");
};

/* ===================== AJUSTES ===================== */
function renderPlanes(){
  var box=$("#listaPlanes");box.innerHTML="";
  if(!S.planes.length){box.appendChild(el("p","empty","Sin servicios cargados"));return}
  S.planes.forEach(function(p){
    var r=el("div","row");r.style.padding="9px 0";r.style.borderTop="1px solid var(--line)";
    var g=el("div","grow");g.appendChild(el("div","nm",p.nombre));
    g.appendChild(el("div","sub",cant(Number(p.dias)||30,"día","días")+" · "+(Number(p.ingresos)?cant(p.ingresos,"ingreso","ingresos"):"ingresos libres")));
    r.appendChild(g);r.appendChild(el("div","mt",money(p.precio)));
    if(S.puedeEscribir){
      var e=el("button","btn g sm","Editar");e.onclick=function(){formPlan(p)};r.appendChild(e);
      var x=el("button","btn g sm","×");x.setAttribute("aria-label","Borrar plan");
      x.onclick=function(){borrarPlan(p)};r.appendChild(x);
    }
    box.appendChild(r);
  });
}
/* Un plan puede estar en uso. Borrarlo sin más dejaría a esos alumnos sin
   saber cuántos ingresos les tocan ni cuánto renovarles al cobrar, así que
   primero se los mueve. */
function alumnosDelPlan(p){
  return S.socios.filter(function(s){
    if(s.planId)return s.planId===p.id;
    return norm(s.plan||"")===norm(p.nombre||"");
  });
}
function borrarPlan(p){
  var usan=alumnosDelPlan(p),box=el("div");
  if(!usan.length){
    box.appendChild(el("p","muted","No lo usa ningún alumno, así que se borra sin consecuencias."));
    abrirHoja("Borrar «"+p.nombre+"»",box,function(){
      borrar("planes",p.id).then(function(ok){if(ok)toast("Plan borrado")});
    },"Borrar");
    return;
  }
  box.appendChild(el("p","muted","Lo usan "+usan.length+" alumnos. Decime a qué plan los paso antes de borrarlo. Si los dejás sin plan, el sistema no va a saber cuántos ingresos les corresponden ni cuánto renovarles cuando cobres."));
  var opts=S.planes.filter(function(x){return x.id!==p.id})
    .map(function(x){return {v:x.id,t:x.nombre+" · "+money(x.precio)}})
    .concat([{v:"",t:"Dejarlos sin plan"}]);
  var f=campo("Pasar esos "+usan.length+" alumnos a","select",{__opts:opts},opts[0]?opts[0].v:"");
  box.appendChild(f);
  var ver=el("p","muted");
  ver.textContent="Son: "+usan.slice(0,6).map(function(s){return s.nombre}).join(", ")+(usan.length>6?" y "+(usan.length-6)+" más.":".");
  box.appendChild(ver);
  abrirHoja("Borrar «"+p.nombre+"»",box,function(){
    var np=f.__input.value?plan(f.__input.value):null;
    var cambios=usan.map(function(s){
      var o={};for(var k in s)if(k!=="id")o[k]=s[k];
      o.planId=np?np.id:"";o.plan=np?np.nombre:"";
      return {id:s.id,data:o};
    });
    guardarVarios("socios",cambios).then(function(ok){
      if(!ok)return;
      borrar("planes",p.id).then(function(ok2){
        if(!ok2)return;
        cargarTodo().then(function(){
          toast("Plan borrado · "+usan.length+" alumnos pasaron a "+(np?np.nombre:"sin plan"));
        });
      });
    });
  },"Borrar");
}

function formPlan(p){
  p=p||{};
  var box=el("div");
  var f1=campo("Nombre del servicio","input",{type:"text",placeholder:"3 veces por semana"},p.nombre);
  var f2=campo("Precio","input",{type:"number",inputmode:"numeric"},p.precio);
  var f3=campo("Vigencia en días","input",{type:"number",min:"1"},p.dias||30);
  var f4=campo("Cantidad de ingresos (0 = libre)","input",{type:"number",min:"0"},p.ingresos||0);
  [f1,f2,f3,f4].forEach(function(f){box.appendChild(f)});
  if(p.id){
    var usan=alumnosDelPlan(p);
    box.appendChild(el("p","muted",usan.length?("Lo usan "+usan.length+" alumnos."):"No lo usa ningún alumno."));
    var bb=el("button","btn g wide","Borrar este plan");
    bb.onclick=function(){cerrarHoja();setTimeout(function(){borrarPlan(p)},20)};
    box.appendChild(bb);
  }
  abrirHoja(p.id?"Editar servicio":"Nuevo servicio",box,function(){
    var n=f1.__input.value.trim();if(!n){toast("Falta el nombre");return false}
    guardar("planes",p.id||uid(),{nombre:n,precio:Number(f2.__input.value)||0,dias:Number(f3.__input.value)||30,ingresos:Number(f4.__input.value)||0})
      .then(function(ok){if(ok)toast("Servicio guardado")});
  });
}
$("#btnNuevoPlan").onclick=function(){if(!necesitaEscritura())formPlan()};
function renderProfes(){
  var box=$("#listaProfes");box.innerHTML="";
  if(!S.profes.length){box.appendChild(el("p","empty","Sin personal cargado"));return}
  S.profes.forEach(function(p){
    var r=el("div","row");r.style.padding="9px 0";r.style.borderTop="1px solid var(--line)";
    r.appendChild(el("div","av",iniciales(p.nombre)));
    var g=el("div","grow");g.appendChild(el("div","nm",p.nombre));
    g.appendChild(el("div","sub",p.rol||"profesor"));
    r.appendChild(g);
    var n=S.socios.filter(function(s){return s.profeId===p.id}).length;
    r.appendChild(el("span","pill n",cant(n,"alumno","alumnos")));
    if(S.puedeEscribir){var e=el("button","btn g sm","Editar");e.onclick=function(){formProfe(p)};r.appendChild(e)}
    box.appendChild(r);
  });
}
function formProfe(p){
  p=p||{};
  var box=el("div");
  var f1=campo("Nombre","input",{type:"text"},p.nombre);
  var f2=campo("Rol","select",{__opts:[{v:"profesor",t:"Profesor"},{v:"recepción",t:"Recepción"},{v:"administración",t:"Administración"}]},p.rol||"profesor");
  box.appendChild(f1);box.appendChild(f2);
  abrirHoja(p.id?"Editar persona":"Nueva persona",box,function(){
    var n=f1.__input.value.trim();if(!n){toast("Falta el nombre");return false}
    guardar("profes",p.id||uid(),{nombre:n,rol:f2.__input.value,activo:true}).then(function(ok){if(ok)toast("Guardado")});
  });
}
$("#btnNuevoProfe").onclick=function(){if(!necesitaEscritura())formProfe()};
/* El plan gratuito de Supabase no hace respaldos solo, así que el sistema
   insiste hasta que bajes uno. Guardamos la fecha del último en este
   navegador, no en la base: es un recordatorio, no un dato del gimnasio. */
function ultimoRespaldo(){
  try{return localStorage.getItem("bbox_respaldo")||""}catch(e){return ""}
}
function marcarRespaldo(){
  try{localStorage.setItem("bbox_respaldo",hoyISO())}catch(e){}
  renderAvisoRespaldo();
}
function diasSinRespaldo(){
  var u=ultimoRespaldo();
  if(!u)return 999;
  var d=diasHasta(u);
  return d===null?999:Math.abs(d);
}
function renderAvisoRespaldo(){
  var n=$("#avisoResp");if(!n)return;
  n.innerHTML="";
  var d=diasSinRespaldo();
  if(d<7)return;
  var c=el("div","aviso");
  c.appendChild(el("b",null,d>=999?"Nunca bajaste un respaldo. ":(d===1?"Hace 1 día que no bajás un respaldo. ":"Hace "+d+" días que no bajás un respaldo. ")));
  c.appendChild(document.createTextNode("Supabase no los hace solo en el plan gratuito: si se borra algo, no hay vuelta atrás. Bajá uno ahora y guardalo donde tengas tus cosas importantes."));
  n.appendChild(c);
}
$("#btnExport").onclick=function(){
  var data={gimnasio:"BBOXING",exportado:new Date().toISOString(),
    alumnos:S.socios,pagos:S.pagos,gastos:S.gastos,asistencias:S.asisDocs,clases:S.clases,
    servicios:S.planes,profes:S.profes,turnos:S.turnos,ejercicios:S.ejercicios,
    rutinas:S.rutinas,asignaciones:S.asignaciones,combos:S.combos};
  try{
    var url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    var a=document.createElement("a");a.href=url;a.download="respaldo-bboxing-"+hoyISO()+".json";
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    setTimeout(function(){URL.revokeObjectURL(url)},4000);
    marcarRespaldo();
    toast("Respaldo descargado");
  }catch(e){toast("No se pudo descargar el respaldo")}
};
$("#btnLimpiar").onclick=function(){
  if(necesitaEscritura())return;
  var dem=S.socios.filter(function(s){return s.demo});
  if(!dem.length){toast("No quedan datos de ejemplo");return}
  confirmar("Borrar datos de ejemplo","Se eliminan "+dem.length+" alumnos de ejemplo con sus pagos e ingresos. No afecta a los alumnos reales.",function(){
    var ids={};dem.forEach(function(s){ids[s.id]=1;borrar("socios",s.id)});
    S.pagos.forEach(function(p){if(ids[p.socioId])borrar("pagos",p.id)});
    S.asisDocs.forEach(function(d){if(ids[d.socioId])borrar("asistencias",d.id)});
    S.asignaciones.forEach(function(a){if(ids[a.socioId])borrar("asignaciones",a.id)});
    toast("Datos de ejemplo borrados");
  });
};
/* ===================== MI CUENTA (lo que ve el alumno) ===================== */
function renderMiCuenta(){
  var box=$("#miCuentaBox");if(!box)return;
  box.innerHTML="";
  if(!S.alumnoId){box.appendChild(el("p","empty","Tu cuenta todavía no está vinculada con tu ficha. Pedíselo a la administración del gimnasio."));return}
  var s=S.socios.filter(function(x){return x.id===S.alumnoId})[0];
  if(!s){box.appendChild(el("p","empty","No encontramos tu ficha. Avisale a la administración."));return}

  var e=estado(s),d=diasHasta(s.vencimiento),rest=ingresosRestantes(s);
  var clase=e.k==="al-dia"?"ok":(e.k==="por-vencer"?"warn":"bad");
  var caja=el("div","estado-grande "+clase);
  var titulo=e.k==="al-dia"?"Al día":(e.k==="por-vencer"?(d===0?"Vence hoy":(d===1?"Vence mañana":"Vence en "+d+" días"))
            :(e.k==="bloqueados"?"Acceso bloqueado":(e.k==="inactivos"?"Inactivo":"Cuota vencida")));
  caja.appendChild(el("div","t",titulo));
  var sub=e.k==="bloqueados"?"Hablá con la administración del gimnasio."
        :(s.vencimiento?("Tu cuota "+(d!==null&&d<0?"venció":"vence")+" el "+fmtFecha(s.vencimiento)):"No tenés un vencimiento cargado.");
  caja.appendChild(el("div","s",sub));
  box.appendChild(caja);

  var asis=S.asistencias.filter(function(a){return a.socioId===s.id});
  var mes=mesISO();
  var esteMes=asis.filter(function(a){return String(a.fecha).slice(0,7)===mes}).length;
  var mini=el("div","mini");
  [[rest===null?"libre":String(rest),"Clases que te quedan"],
   [String(esteMes),"Veniste este mes"],
   [nombrePlan(s)||"—","Tu plan"],
   [String(asis.length),"Veces en total"]].forEach(function(p){
    var dv=el("div");
    var v=el("div","v");v.textContent=p[0];
    if(String(p[0]).length>8)v.style.fontSize="16px";
    dv.appendChild(v);dv.appendChild(el("div","l",p[1]));mini.appendChild(dv);
  });
  box.appendChild(mini);

  var ult=asis.sort(function(a,b){return a.fecha<b.fecha?1:-1}).slice(0,10);
  box.appendChild(el("div","sec","Tus últimas veces"));
  var c=el("div","card");
  if(!ult.length)c.appendChild(el("p","empty","Todavía no registraste ninguna entrada."));
  else{
    var ul=el("ul","clean");
    ult.forEach(function(a){
      var li=el("li");li.style.cssText="padding:9px 0;border-top:1px solid var(--line)";
      var t=a.ts?new Date(a.ts):null;
      li.textContent=fmtFecha(a.fecha)+(t?"  ·  "+pad(t.getHours())+":"+pad(t.getMinutes()):"");
      ul.appendChild(li);
    });
    c.appendChild(ul);
  }
  box.appendChild(c);
  box.appendChild(el("p","muted","Si algo de esto no coincide, avisale a la administración del gimnasio."));
}

/* ===================== AVISOS POR WHATSAPP =====================
   No se puede mandar solo: WhatsApp no deja que una página envíe
   mensajes por vos. Lo que sí se puede es abrir el chat de cada
   persona con el texto ya escrito, que es casi igual de rápido y
   no pone en riesgo el número del gimnasio. */
var PLANTILLAS={
  vence:{t:"Aviso de vencimiento",m:"Hola {nombre}! Te escribo de {gimnasio}. Tu cuota del plan {plan} vence el {vence}. Cuando quieras pasás y la renovamos. Te esperamos!"},
  vencido:{t:"Cuota vencida",m:"Hola {nombre}! Te escribo de {gimnasio}. Se te venció la cuota el {vence} y todavía no la renovaste. Pasá cuando puedas asi seguís entrenando. Cualquier cosa avisanos!"},
  vuelta:{t:"Invitación a volver",m:"Hola {nombre}! Te extrañamos en {gimnasio}. Hace rato que no te vemos por el gimnasio. Si querés volver, escribinos y arreglamos. Te esperamos!"},
  libre:{t:"Mensaje libre",m:"Hola {nombre}! "}
};
function nombreGim(){return "BBOXING"}

/* WhatsApp necesita el número en formato internacional. En Argentina
   los celulares llevan un 9 después del 54 que las planillas casi nunca
   traen, así que lo agregamos. El número final se muestra en pantalla
   para que se vea si quedó mal. */
function telWhatsapp(tel){
  var d=String(tel||"").replace(/\D/g,"");
  if(!d)return "";
  if(d.indexOf("54")===0){
    var resto=d.slice(2);
    if(resto.indexOf("9")===0)return d;
    if(resto.indexOf("15")===0)resto=resto.slice(2);
    return "549"+resto;
  }
  if(d.length>=10&&d.length<=11)return "549"+d;
  return d;
}
function armarMensaje(txt,s){
  var p=plan(s.planId),rest=ingresosRestantes(s),d=diasHasta(s.vencimiento);
  return String(txt||"")
    .replace(/\{nombre\}/g,(s.nombre||"").split(" ")[0])
    .replace(/\{nombrecompleto\}/g,s.nombre||"")
    .replace(/\{vence\}/g,fmtFecha(s.vencimiento))
    .replace(/\{dias\}/g,d===null?"—":(d<0?("hace "+cant(Math.abs(d),"día","días")):(d===0?"hoy":(d===1?"mañana":"en "+d+" días"))))
    .replace(/\{plan\}/g,nombrePlan(s)||"—")
    .replace(/\{clases\}/g,rest===null?"sin tope":String(rest))
    .replace(/\{gimnasio\}/g,nombreGim());
}
function candidatosAviso(){
  var act=S.socios.filter(function(s){return s.activo!==false});
  if(filtroAviso==="todos")return act;
  return act.filter(function(s){
    var d=diasHasta(s.vencimiento);
    if(d===null)return filtroAviso==="vencidos";
    if(filtroAviso==="vencidos")return d<0;
    if(filtroAviso==="hoy")return d===0;
    return d>=0&&d<=5;
  });
}
function avisadoHoy(s){return s.avisadoEl===hoyISO()}
function diasDesdeAviso(s){
  if(!s.avisadoEl)return null;
  var d=diasHasta(s.avisadoEl);
  return d===null?null:Math.abs(d);
}
/* A quién conviene avisarle hoy: vence pronto o ya venció, tiene
   teléfono, y no le escribimos en la última semana. */
function paraAvisar(){
  return S.socios.filter(function(s){
    if(s.activo===false||s.bloqueado)return false;
    if(!telWhatsapp(s.tel))return false;
    var d=diasHasta(s.vencimiento);
    if(d===null||d>5)return false;
    var da=diasDesdeAviso(s);
    if(da!==null&&da<7)return false;
    return true;
  });
}
function renderRecordatorio(){
  var n=$("#recordatorio");if(!n)return;
  n.innerHTML="";
  if(!S.puedeEscribir)return;
  var arr=paraAvisar();
  if(!arr.length)return;
  var c=el("div","aviso");
  c.style.cssText="display:flex;gap:11px;align-items:center;flex-wrap:wrap";
  var tx=el("div","grow");
  var b=el("b",null,arr.length===1?"1 alumno para avisar hoy. ":arr.length+" alumnos para avisar hoy. ");
  tx.appendChild(b);
  tx.appendChild(document.createTextNode("Vencen pronto o ya vencieron y no les escribiste en la última semana."));
  c.appendChild(tx);
  var bt=el("button","btn sm","Avisarles");
  bt.onclick=function(){
    filtroAviso="porvencer";selAviso={};
    arr.forEach(function(s){selAviso[s.id]=1});
    $$("#filtroAvisos button").forEach(function(x){x.setAttribute("aria-pressed",String(x.dataset.v==="porvencer"))});
    ir("avisos");renderAvisos();
  };
  c.appendChild(bt);
  n.appendChild(c);
}
function marcarAvisado(s){
  var o={};for(var k in s)if(k!=="id")o[k]=s[k];
  o.avisadoEl=hoyISO();
  guardar("socios",s.id,o);
}
function abrirWhatsapp(s){
  var tel=telWhatsapp(s.tel);
  if(!tel){toast(s.nombre.split(" ")[0]+" no tiene teléfono cargado");return}
  var tx=$("#plantillaTxt");
  var base=(tx&&tx.value.trim())||textoPlantilla(plantillaActual);
  var msg=armarMensaje(base,s);
  var url="https://wa.me/"+tel+"?text="+encodeURIComponent(msg);
  var a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener";
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  marcarAvisado(s);
}
function renderAvisos(){
  var ul=$("#listaAvisos");if(!ul)return;
  var sel=$("#plantillaSel");
  if(sel&&!sel.options.length){
    Object.keys(PLANTILLAS).forEach(function(k){
      var o=el("option",null,PLANTILLAS[k].t);o.value=k;sel.appendChild(o);
    });
    sel.value=plantillaActual;
    if(!$("#plantillaTxt").value)$("#plantillaTxt").value=textoPlantilla(plantillaActual);
  }
  ul.innerHTML="";
  var arr=candidatosAviso().sort(function(a,b){
    var da=diasHasta(a.vencimiento),db=diasHasta(b.vencimiento);
    if(da===null)return 1; if(db===null)return -1;
    return da-db;
  });
  var n=0;
  arr.forEach(function(s){if(selAviso[s.id])n++});
  $("#contSel").textContent=n+" de "+arr.length;
  if(!arr.length){ul.appendChild(el("li","empty","Nadie en este filtro. Buena señal."));return}
  arr.forEach(function(s){
    var li=el("li","av-li");
    var cb=document.createElement("input");cb.type="checkbox";cb.checked=!!selAviso[s.id];
    cb.onchange=function(){if(cb.checked)selAviso[s.id]=1;else delete selAviso[s.id];renderAvisos()};
    li.appendChild(cb);
    var g=el("div","grow");
    g.appendChild(el("div","nm",s.nombre));
    var e=estado(s),tel=telWhatsapp(s.tel);
    var sub=el("div","tel");
    var da=diasDesdeAviso(s);
    var cuando=da===null?"":(da===0?" · avisado hoy":(da===1?" · avisado ayer":" · avisado hace "+da+" días"));
    sub.textContent=(tel?("+"+tel):"sin teléfono")+" · "+e.t+cuando;
    g.appendChild(sub);
    li.appendChild(g);
    if(tel){
      var b=el("button","wsp"+(avisadoHoy(s)?" listo":""),avisadoHoy(s)?"Reenviar":"WhatsApp");
      b.onclick=function(){abrirWhatsapp(s)};
      li.appendChild(b);
    }else li.appendChild(el("span","pill bad","sin tel"));
    ul.appendChild(li);
  });
}
function textoPlantilla(k){
  var g=S.config&&S.config.plantillas&&S.config.plantillas[k];
  return g||PLANTILLAS[k].m;
}
function conectarAvisos(){
  $("#filtroAvisos").addEventListener("click",function(e){
    var b=e.target.closest("button[data-v]");if(!b)return;
    filtroAviso=b.dataset.v;selAviso={};
    $$("button",this).forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
    renderAvisos();
  });
  $("#plantillaSel").onchange=function(){
    plantillaActual=this.value;
    $("#plantillaTxt").value=textoPlantilla(plantillaActual);
  };
  $("#btnTodos").onclick=function(){candidatosAviso().forEach(function(s){if(telWhatsapp(s.tel))selAviso[s.id]=1});renderAvisos()};
  $("#btnNinguno").onclick=function(){selAviso={};renderAvisos()};
  $("#btnSinAvisar").onclick=function(){
    selAviso={};
    candidatosAviso().forEach(function(s){if(telWhatsapp(s.tel)&&!avisadoHoy(s))selAviso[s.id]=1});
    renderAvisos();
  };
  $("#btnVerPrevia").onclick=function(){
    var arr=candidatosAviso();
    if(!arr.length){toast("No hay nadie para previsualizar");return}
    var s=arr.filter(function(x){return selAviso[x.id]})[0]||arr[0];
    var box=el("div");
    box.appendChild(el("p","muted","Así le va a llegar a "+s.nombre+":"));
    var c=el("div","card");c.style.whiteSpace="pre-wrap";c.textContent=armarMensaje($("#plantillaTxt").value,s);
    box.appendChild(c);
    abrirHoja("Vista previa",box,null);
  };
  $("#btnGuardarPlantilla").onclick=function(){
    if(necesitaEscritura())return;
    var pl={};
    if(S.config&&S.config.plantillas)for(var k in S.config.plantillas)pl[k]=S.config.plantillas[k];
    pl[plantillaActual]=$("#plantillaTxt").value;
    guardar("config","avisos",{plantillas:pl}).then(function(ok){if(ok)toast("Mensaje guardado")});
  };
  $("#btnEnviarTanda").onclick=function(){
    var arr=candidatosAviso().filter(function(s){return selAviso[s.id]&&telWhatsapp(s.tel)});
    if(!arr.length){toast("Marcá al menos un alumno");return}
    var s=arr[0];
    abrirWhatsapp(s);
    delete selAviso[s.id];
    setTimeout(function(){
      renderAvisos();
      var quedan=candidatosAviso().filter(function(x){return selAviso[x.id]&&telWhatsapp(x.tel)}).length;
      toast(quedan?("Enviá ese y volvé: quedan "+quedan):"Era el último");
    },400);
  };
}

/* ===================== ACCESOS =====================
   Cuentas que se registraron. Vincular una cuenta con la ficha de un
   alumno es lo que la habilita: sin eso, la base no le muestra nada. */
function cargarPerfiles(){
  if(!sb||S.rol!=="admin")return Promise.resolve();
  return sb.from("perfiles").select("id,rol,alumno_id,nombre,creado").then(function(r){
    if(r.error){console.warn("perfiles",r.error);return}
    S.perfiles=r.data||[];
    renderAccesos();renderPanel();
  },function(e){console.warn(e)});
}
function socioDe(p){return S.socios.filter(function(s){return s.id===p.alumno_id})[0]||null}
function claseAcc(p){
  if(p.rol==="admin"||p.rol==="staff")return "personal";
  return p.alumno_id?"alumnos":"esperando";
}
function esperando(){return S.perfiles.filter(function(p){return claseAcc(p)==="esperando"}).length}

function renderAccesos(){
  var ul=$("#listaAcc");if(!ul)return;
  ul.innerHTML="";
  var av=$("#avisoAcc");av.innerHTML="";
  var n=esperando();
  if(n){
    var d=el("div","aviso");
    var b=el("b",null,n===1?"1 cuenta esperando. ":n+" cuentas esperando. ");
    d.appendChild(b);
    d.appendChild(document.createTextNode("Se registraron pero todavía no ven nada. Tocá cada una y vinculala con su ficha."));
    av.appendChild(d);
  }
  var arr=S.perfiles.filter(function(p){return filtroAcc==="todos"||claseAcc(p)===filtroAcc});
  arr.sort(function(a,b){return String(a.creado)<String(b.creado)?1:-1});
  $("#contAcc").textContent=arr.length+" de "+S.perfiles.length+" cuentas";
  if(!arr.length){
    ul.appendChild(el("li","empty",S.perfiles.length?"Ninguna cuenta en este filtro":"Todavía no se registró nadie"));
    return;
  }
  arr.forEach(function(p){
    var li=el("li"),cl=claseAcc(p);
    li.appendChild(el("div","av",iniciales((p.nombre||"?").replace(/[@.]/g," "))));
    var g=el("div","grow");
    g.appendChild(el("div","mail",p.nombre||"(sin correo)"));
    var so=socioDe(p);
    var txt=cl==="personal"?(p.rol==="admin"?"Administración":"Recepción o profe")
      :(so?"Vinculado con "+so.nombre:"Sin habilitar: no ve nada");
    g.appendChild(el("div","sub",txt));
    li.appendChild(g);
    li.appendChild(el("span","pill "+(cl==="esperando"?"warn":(cl==="personal"?"acc":"ok")),
      cl==="esperando"?"Esperando":(cl==="personal"?"Personal":"Habilitado")));
    li.style.cursor="pointer";
    li.onclick=function(){gestionarAcceso(p)};
    ul.appendChild(li);
  });
}
$("#filtroAcc").addEventListener("click",function(e){
  var b=e.target.closest("button[data-a]");if(!b)return;
  filtroAcc=b.dataset.a;
  $$("button",this).forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
  renderAccesos();
});

function gestionarAcceso(p){
  if(S.rol!=="admin"){toast("Solo el administrador maneja los accesos");return}
  var propio=sesion&&sesion.user&&sesion.user.id===p.id;
  var box=el("div");
  var cab=el("div","card");cab.style.marginBottom="12px";
  cab.appendChild(el("div","mail",p.nombre||"(sin correo)"));
  cab.appendChild(el("div","sub","Se registró el "+(p.creado?fmtFecha(String(p.creado).slice(0,10)):"—")));
  box.appendChild(cab);
  if(propio)box.appendChild(el("p","muted","Esta es tu propia cuenta. Si te sacás el rol de administrador perdés el acceso, así que esa opción está bloqueada."));

  var opts=[{v:"",t:"Sin vincular (no ve nada)"}].concat(
    S.socios.filter(function(s){return s.activo!==false})
      .sort(function(a,b){return norm(a.nombre)<norm(b.nombre)?-1:1})
      .map(function(s){return {v:s.id,t:s.nombre+" · N° "+(s.nro||"—")}}));
  var fa=campo("Ficha del alumno","select",{__opts:opts},p.alumno_id||"");
  var fr=campo("Rol","select",{__opts:[{v:"alumno",t:"Alumno"},{v:"staff",t:"Recepción o profe"},{v:"admin",t:"Administración"}]},p.rol||"alumno");
  box.appendChild(fa);
  if(!propio)box.appendChild(fr);
  box.appendChild(el("p","muted","El personal ve y edita todo el sistema. Un alumno solo ve su ficha y sus rutinas, y únicamente si está vinculado."));

  abrirHoja("Acceso de esta cuenta",box,function(){
    var cambios={alumno_id:fa.__input.value||null};
    if(!propio)cambios.rol=fr.__input.value;
    sb.from("perfiles").update(cambios).eq("id",p.id).then(function(r){
      if(r.error){console.warn(r.error);toast("No se pudo guardar: "+(r.error.message||""));return}
      toast(cambios.alumno_id?"Cuenta habilitada":"Cuenta sin vincular");
      cargarPerfiles();
    });
  });
}

function renderDiag(){
  var ul=$("#diag");ul.innerHTML="";
  var total=Object.keys(llegaron).reduce(function(a,k){return a+llegaron[k]},0);
  [["Base de datos",sb?"conectada":"no disponible"],
   ["Registros cargados",Object.keys(llegaron).length?total+" en "+Object.keys(llegaron).length+" tablas":"ninguno todavía"],
   ["Usuario",sesion&&sesion.user?sesion.user.email:"sin sesión"],
   ["Rol",S.rol],
   ["Permiso de escritura",S.puedeEscribir?"sí":"no"],
   ["Voz",window.speechSynthesis?"disponible":"no disponible"]].forEach(function(p){
    var li=el("li");li.style.display="flex";li.style.padding="5px 0";
    li.appendChild(el("span","grow muted",p[0]));li.appendChild(el("span",null,p[1]));ul.appendChild(li);
  });
}

/* ===================== ARRANQUE ===================== */
function renderTodo(){
  renderPanel();renderAlumnos();renderAsis();renderClases();renderCaja();
  renderPlanes();renderProfes();renderCombos();renderEjercicios();renderRutinas();renderMiRutina();renderMiCuenta();renderAccesos();renderAvisos();renderAvisoRespaldo();renderDiag();
}
function pintarQuien(){
  var txt=S.rol==="admin"?"Administración":S.rol==="staff"?"Recepción / profe":S.rol==="alumno"?"Alumno":"Visitante";
  var mail=(sesion&&sesion.user&&sesion.user.email)||"";
  [$("#who1"),$("#who2")].filter(Boolean).forEach(function(n){
    n.innerHTML="";n.appendChild(el("b",null,txt));
    if(mail)n.appendChild(el("div",null,mail));
  });
}
$("#hoyTxt").textContent=new Date().toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"long"});
renderDiasNav();pintarCfg();notaVoz();construirNav();pintarQuien();pintarDni();conectarAvisos();
$("#plantillaTxt").addEventListener("input",function(){this.dataset.tocado="1"});
ir(vistaDelHash()||"panel");

renderTodo();

/* ===================== INGRESO Y ARRANQUE ===================== */
function mostrarLogin(sub){
  $("#app").hidden=true;
  $("#login").classList.add("on");
  modoIngreso();
  if(sub)$("#loginSub").textContent=sub;
}
function ocultarLogin(){
  $("#login").classList.remove("on");
  $("#app").hidden=false;
}
function errLogin(t){$("#loginErr").textContent=t||""}
function modoIngreso(){
  $("#loginForm").hidden=false;$("#nuevaPassForm").hidden=true;
  $("#altCrear").hidden=false;$("#altOlvide").hidden=false;
}
function modoNuevaPass(){
  $("#login").classList.add("on");$("#app").hidden=true;
  $("#loginForm").hidden=true;$("#nuevaPassForm").hidden=false;
  $("#altCrear").hidden=true;$("#altOlvide").hidden=true;
  $("#loginSub").textContent="Elegí tu nueva contraseña";
  errLogin("");
}

function aplicarPerfil(p){
  perfil=p||null;
  var rol=(p&&p.rol)||"alumno";
  S.rol=rol==="admin"?"admin":(rol==="staff"?"staff":"alumno");
  S.puedeEscribir=(rol==="admin"||rol==="staff");
  S.alumnoId=(p&&p.alumno_id)||null;
  if(!S.puedeEscribir&&S.alumnoId)miAlumno=S.alumnoId;
  document.body.classList.toggle("es-personal",S.puedeEscribir);
  pintarQuien();construirNav();
  ir(vistaDelHash()||(S.puedeEscribir?"panel":"entrenar"));
}

function entrar(ses){
  sesion=ses;
  ocultarLogin();
  sb.from("perfiles").select("rol,alumno_id,nombre").eq("id",ses.user.id).maybeSingle().then(function(r){
    if(r.error){
      console.warn("perfil",r.error);
      avisoFalla("No se pudo leer tu perfil: "+(r.error.message||"sin detalle")+". Revisá que el esquema se haya aplicado completo.");
    }else if(!r.data){
      avisoFalla("Tu usuario ("+ses.user.email+") todavía no tiene perfil en la base. Corré el alta de administrador con ESE correo exacto.");
    }
    aplicarPerfil(r.data);
    renderDiag();
    cargarTodo().then(function(ok){if(ok)escucharCambios()});
    cargarPerfiles();
  },function(e){
    console.warn(e);aplicarPerfil(null);cargarTodo();
  });
}

function salir(){
  if(!sb)return;
  sb.auth.signOut().then(function(){
    sesion=null;perfil=null;
    S.rol="invitado";S.puedeEscribir=false;
    COLECCIONES.forEach(function(k){S[k]=[]});
    S.asistencias=[];llegaron={};
    mostrarLogin("Ingresá con tu cuenta");
  });
}

(function arrancar(){
  if(!window.supabase){
    avisoFalla("No se pudo cargar el sistema. Revisá tu conexión a internet y recargá la página.");
    mostrarLogin("Sin conexión");
    return;
  }
  if(!window.BBOX_CONFIG||!BBOX_CONFIG.url||!BBOX_CONFIG.key){
    avisoFalla("Falta la configuración de la base. Revisá js/config.js.");
    mostrarLogin("Configuración incompleta");
    return;
  }
  sb=window.supabase.createClient(BBOX_CONFIG.url,BBOX_CONFIG.key);

  $("#loginForm").addEventListener("submit",function(ev){
    ev.preventDefault();errLogin("");
    var mail=$("#loginMail").value.trim(),pass=$("#loginPass").value;
    if(!mail||pass.length<6){errLogin("Completá el correo y una contraseña de 6 caracteres o más");return}
    $("#loginBtn").disabled=true;$("#loginBtn").textContent="Entrando…";
    sb.auth.signInWithPassword({email:mail,password:pass}).then(function(r){
      $("#loginBtn").disabled=false;$("#loginBtn").textContent="Entrar";
      if(r.error){errLogin(traducirError(r.error.message));return}
      entrar(r.data.session);
    },function(){
      $("#loginBtn").disabled=false;$("#loginBtn").textContent="Entrar";
      errLogin("No se pudo conectar. Revisá tu internet.");
    });
  });

  /* el correo de recuperación vuelve a esta misma página */
  $("#loginOlvide").onclick=function(){
    errLogin("");
    var mail=$("#loginMail").value.trim();
    if(!mail){errLogin("Escribí tu correo arriba y volvé a tocar acá");return}
    var vuelta=location.origin+location.pathname;
    sb.auth.resetPasswordForEmail(mail,{redirectTo:vuelta}).then(function(r){
      if(r.error){errLogin(traducirError(r.error.message));return}
      errLogin("");
      $("#loginSub").textContent="Te mandamos un correo a "+mail+". Abrí el enlace y elegí tu nueva contraseña.";
    },function(){errLogin("No se pudo enviar el correo. Revisá tu internet.")});
  };

  $("#nuevaPassForm").addEventListener("submit",function(ev){
    ev.preventDefault();errLogin("");
    var a=$("#pass1").value,b=$("#pass2").value;
    if(a.length<6){errLogin("La contraseña necesita al menos 6 caracteres");return}
    if(a!==b){errLogin("Las dos contraseñas no coinciden");return}
    sb.auth.updateUser({password:a}).then(function(r){
      if(r.error){errLogin(traducirError(r.error.message));return}
      $("#pass1").value="";$("#pass2").value="";
      modoIngreso();
      $("#loginSub").textContent="Contraseña cambiada. Entrá con la nueva.";
      sb.auth.getSession().then(function(s){if(s.data&&s.data.session)entrar(s.data.session)});
    },function(){errLogin("No se pudo guardar la contraseña")});
  });

  $("#loginCrear").onclick=function(){
    errLogin("");
    var mail=$("#loginMail").value.trim(),pass=$("#loginPass").value;
    if(!mail||pass.length<6){errLogin("Escribí tu correo y una contraseña de 6 caracteres o más, y volvé a tocar acá");return}
    sb.auth.signUp({email:mail,password:pass}).then(function(r){
      if(r.error){errLogin(traducirError(r.error.message));return}
      if(r.data.session)entrar(r.data.session);
      else errLogin("Cuenta creada. Revisá tu correo para confirmarla y después entrá.");
    });
  };

  $("#btnSalir").onclick=salir;

  $("#btnPass").onclick=function(){
    var box=el("div");
    var f1=campo("Nueva contraseña","input",{type:"password",minlength:"6",autocomplete:"new-password"},"");
    var f2=campo("Repetila","input",{type:"password",minlength:"6",autocomplete:"new-password"},"");
    box.appendChild(f1);box.appendChild(f2);
    box.appendChild(el("p","muted","Mínimo 6 caracteres. Vas a seguir con la sesión abierta."));
    abrirHoja("Cambiar mi contraseña",box,function(){
      var a=f1.__input.value,b=f2.__input.value;
      if(a.length<6){toast("Necesita al menos 6 caracteres");return false}
      if(a!==b){toast("Las dos contraseñas no coinciden");return false}
      sb.auth.updateUser({password:a}).then(function(r){
        if(r.error){toast(traducirError(r.error.message));return}
        toast("Contraseña cambiada");
      });
    });
  };

  sb.auth.getSession().then(function(r){
    if(r.data&&r.data.session)entrar(r.data.session);
    else mostrarLogin("Ingresá con tu cuenta");
  },function(){mostrarLogin("Ingresá con tu cuenta")});

  sb.auth.onAuthStateChange(function(ev,ses){
    if(ev==="PASSWORD_RECOVERY"){sesion=ses||sesion;modoNuevaPass();return}
    if(ev==="SIGNED_OUT")mostrarLogin("Ingresá con tu cuenta");
    else if(ses&&(!sesion||sesion.user.id!==ses.user.id))entrar(ses);
    else if(ses)sesion=ses;
  });
})();

function traducirError(m){
  m=String(m||"");
  if(/Invalid login/i.test(m))return "Correo o contraseña incorrectos";
  if(/already registered/i.test(m))return "Ese correo ya tiene cuenta. Poné la contraseña y tocá Entrar.";
  if(/Password should be/i.test(m))return "La contraseña necesita al menos 6 caracteres";
  if(/Email not confirmed/i.test(m))return "Falta confirmar el correo. Mirá tu casilla.";
  if(/rate limit|too many/i.test(m))return "Demasiados intentos seguidos. Esperá un minuto.";
  return m;
}

/* ===================== IMPORTAR UNA PLANILLA DE ALUMNOS =====================
   Sirve para traer los alumnos de cualquier sistema anterior: casi todos
   exportan a Excel, y Excel guarda como CSV. Leemos el archivo, mostramos
   las columnas que trae y el gimnasio dice cuál es cuál. */
function partirCSV(txt){
  txt=String(txt||"").replace(/^﻿/,"");
  var sep=";";
  var cab=txt.split(/\r?\n/)[0]||"";
  if((cab.split(",").length-1)>(cab.split(";").length-1))sep=",";
  if((cab.split("\t").length-1)>(cab.split(sep).length-1))sep="\t";
  var filas=[],campo="",fila=[],comillas=false;
  for(var i=0;i<txt.length;i++){
    var c=txt[i];
    if(comillas){
      if(c==='"'){ if(txt[i+1]==='"'){campo+='"';i++} else comillas=false }
      else campo+=c;
    }else if(c==='"')comillas=true;
    else if(c===sep){fila.push(campo);campo=""}
    else if(c==="\n"){fila.push(campo);filas.push(fila);fila=[];campo=""}
    else if(c!=="\r")campo+=c;
  }
  if(campo.length||fila.length){fila.push(campo);filas.push(fila)}
  return filas.filter(function(f){return f.some(function(x){return String(x).trim()!==""})});
}
function fechaDePlanilla(v){
  v=String(v||"").trim();
  if(!v)return "";
  var m=v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if(m){
    var a=m[3].length===2?("20"+m[3]):m[3];
    return a+"-"+pad(+m[2])+"-"+pad(+m[1]);
  }
  m=v.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if(m)return m[1]+"-"+pad(+m[2])+"-"+pad(+m[3]);
  return "";
}
function adivinarCol(cabs,claves){
  /* Recorremos por palabra buscada y no por columna: así la primera palabra
     de la lista manda. Si no, una columna "Num Socio" se lleva el campo
     "Nombre" sólo porque contiene la palabra socio. */
  for(var k=0;k<claves.length;k++){
    for(var i=0;i<cabs.length;i++){
      if(norm(cabs[i]).indexOf(claves[k])>-1)return String(i);
    }
  }
  return "";
}
$("#impCsv").addEventListener("change",function(){
  if(necesitaEscritura()){this.value="";return}
  var f=this.files&&this.files[0];if(!f)return;
  var lector=new FileReader();
  var entrada=this;
  lector.onload=function(){
    entrada.value="";
    var filas=partirCSV(lector.result);
    if(filas.length<2){toast("La planilla no tiene filas de datos");return}
    mapearPlanilla(filas);
  };
  lector.onerror=function(){entrada.value="";toast("No se pudo leer el archivo")};
  lector.readAsText(f,"utf-8");
});
function mapearPlanilla(filas){
  var cabs=filas[0].map(function(c){return String(c).trim()});
  var datos=filas.slice(1);
  var opts=[{v:"",t:"— no está en la planilla —"}].concat(
    cabs.map(function(c,i){return {v:String(i),t:(c||("Columna "+(i+1)))+"  ·  ej: "+String((datos[0]||[])[i]||"").slice(0,22)}}));
  var box=el("div");
  box.appendChild(el("p","muted","La planilla trae "+datos.length+" filas. Decime qué columna es cada cosa; lo que no tengas, dejalo en «no está»."));
  var fn=campo("Nombre y apellido","select",{__opts:opts},adivinarCol(cabs,["nombre","apellido","socio","alumno","cliente"]));
  var fd=campo("DNI","select",{__opts:opts},adivinarCol(cabs,["dni","documento","doc"]));
  var ft=campo("Teléfono","select",{__opts:opts},adivinarCol(cabs,["tel","celu","movil","contacto"]));
  var fv=campo("Vencimiento de la cuota","select",{__opts:opts},adivinarCol(cabs,["vence","vencim","hasta","caduc"]));
  var fp=campo("Plan o servicio","select",{__opts:opts},adivinarCol(cabs,["abono","plan","servicio","membres","cuota"]));
  var fc=campo("Clases disponibles por período","select",{__opts:opts},adivinarCol(cabs,["clases disp","cupo","clases"]));
  var fx=campo("N° de alumno","select",{__opts:opts},adivinarCol(cabs,["num socio","numero","nro","legajo"]));
  var fb=campo("Fecha de nacimiento","select",{__opts:opts},adivinarCol(cabs,["nacim","nacimiento"]));
  var fi=campo("Fecha de ingreso al gimnasio","select",{__opts:opts},adivinarCol(cabs,["ingreso","alta"]));
  var fe=campo("Correo","select",{__opts:opts},adivinarCol(cabs,["mail","correo","email"]));
  var fo=campo("Domicilio","select",{__opts:opts},adivinarCol(cabs,["domicilio","direccion"]));
  [fp,fc,fx,fb,fi,fe,fo].forEach(function(x){box.appendChild(x)});
  var lch=el("label","row");lch.style.cssText="padding:8px 0;cursor:pointer";
  var cb=document.createElement("input");cb.type="checkbox";cb.checked=true;cb.style.width="20px";
  lch.appendChild(cb);lch.appendChild(el("div","grow nm","Crear los planes que todavía no existan"));
  box.appendChild(lch);
  box.appendChild(el("p","muted","Las fechas pueden venir como 31/12/2026 o 2026-12-31, las dos se entienden. Si un alumno ya existe con el mismo documento, se actualiza en vez de duplicarse. Los planes nuevos se crean sin precio: se lo ponés después en Ajustes."));

  abrirHoja("Importar alumnos",box,function(){
    var iN=fn.__input.value;
    if(iN===""){toast("Elegí al menos la columna del nombre");return false}
    var col=function(f,fila){var i=f.__input.value;return i===""?"":String(fila[+i]==null?"":fila[+i]).trim()};
    var porDni={};
    S.socios.forEach(function(s){if(s.dni)porDni[String(s.dni)]=s});
    var porPlan={};
    S.planes.forEach(function(p){porPlan[norm(p.nombre)]=p});

    /* planes que trae la planilla y todavía no existen */
    var nuevosPlanes={};
    if(cb.checked&&fp.__input.value!==""){
      datos.forEach(function(fila){
        var nom=col(fp,fila);if(!nom)return;
        var k=norm(nom);
        if(porPlan[k])return;
        var cup=parseInt(col(fc,fila),10);if(isNaN(cup))cup=0;
        if(!nuevosPlanes[k])nuevosPlanes[k]={nombre:nom,precio:0,dias:30,ingresos:cup};
        else nuevosPlanes[k].ingresos=Math.max(nuevosPlanes[k].ingresos,cup);
      });
    }
    var filasPlan=Object.keys(nuevosPlanes).map(function(k){
      var id=uid();
      porPlan[k]={id:id,nombre:nuevosPlanes[k].nombre};
      return {coll:"planes",id:id,data:nuevosPlanes[k]};
    });

    var ultimo=S.socios.reduce(function(a,s){var n=parseInt(s.nro,10);return isNaN(n)?a:Math.max(a,n)},0);
    datos.forEach(function(fila){var n=parseInt(col(fx,fila),10);if(!isNaN(n))ultimo=Math.max(ultimo,n)});
    var filasOk=[],saltadas=0,sinDoc=0;
    datos.forEach(function(fila){
      var nombre=col(fn,fila);
      if(!nombre){saltadas++;return}
      var dni=col(fd,fila).replace(/\D/g,"");
      if(!dni)sinDoc++;
      var ya=dni&&porDni[dni];
      var nom=col(fp,fila),pl=nom?porPlan[norm(nom)]:null;
      var nro=col(fx,fila);
      if(!nro)nro=ya?ya.nro:String(++ultimo);
      var alta=fechaDePlanilla(col(fi,fila));
      var o={
        nombre:nombre,
        dni:dni,
        tel:col(ft,fila),
        mail:col(fe,fila),
        domicilio:col(fo,fila),
        nac:fechaDePlanilla(col(fb,fila)),
        nro:nro,
        plan:nom||(ya?ya.plan:""),
        planId:pl?pl.id:(ya?ya.planId:""),
        vencimiento:fechaDePlanilla(col(fv,fila))||(ya?ya.vencimiento:""),
        alta:alta||(ya?ya.alta:hoyISO()),
        desde:alta||(ya?ya.desde:hoyISO()),
        activo:true,
        bloqueado:ya?!!ya.bloqueado:false
      };
      filasOk.push({coll:"socios",id:(ya?ya.id:uid()),data:o});
    });
    if(!filasOk.length){toast("No se pudo leer ninguna fila con nombre");return false}
    cerrarHoja();
    var detalle="Se van a cargar "+filasOk.length+" alumnos";
    if(filasPlan.length)detalle+=" y crear "+filasPlan.length+" planes nuevos sin precio";
    detalle+=".";
    if(saltadas)detalle+=" "+saltadas+" filas sin nombre quedan afuera.";
    if(sinDoc)detalle+=" "+sinDoc+" quedan sin documento y no van a poder entrar por la puerta hasta que se lo cargues.";
    detalle+=" Los que coincidan por documento se actualizan en lugar de duplicarse.";
    confirmar("Confirmar importación",detalle,
      function(){
        toast("Importando "+filasOk.length+" alumnos…");
        sb.from("docs").upsert(filasPlan.concat(filasOk),{onConflict:"coll,id"}).then(function(r){
          if(r.error){console.warn(r.error);toast("Falló: "+(r.error.message||""));return}
          cargarTodo().then(function(){
            toast(filasOk.length+" alumnos importados"+(filasPlan.length?" y "+filasPlan.length+" planes creados":""));
          });
        });
      });
    return false;
  },"Revisar");
}

/* ===================== IMPORTAR EL SISTEMA ANTERIOR ===================== */
$("#btnImportar").onclick=function(){
  if(necesitaEscritura())return;
  var txt=$("#impTxt").value.trim();
  if(!txt){toast("Pegá primero el respaldo");return}
  var d;
  try{d=JSON.parse(txt)}catch(e){toast("Eso no es un respaldo válido");return}
  var mapa=[["alumnos","socios"],["socios","socios"],["pagos","pagos"],["gastos","gastos"],
    ["asistencias","asistencias"],["clases","clases"],["servicios","planes"],["planes","planes"],
    ["profes","profes"],["turnos","turnos"],["ejercicios","ejercicios"],["rutinas","rutinas"],
    ["asignaciones","asignaciones"],["combos","combos"]];
  var filas=[],vistos={};
  mapa.forEach(function(par){
    var arr=d[par[0]];
    if(!Array.isArray(arr))return;
    arr.forEach(function(o){
      if(!o||!o.id)return;
      var llave=par[1]+"/"+o.id;
      if(vistos[llave])return;
      vistos[llave]=1;
      var copia={};for(var k in o)if(k!=="id")copia[k]=o[k];
      filas.push({coll:par[1],id:String(o.id),data:copia});
    });
  });
  if(!filas.length){toast("El respaldo no traía registros");return}
  confirmar("Importar respaldo","Se van a cargar "+filas.length+" registros. Los que ya existan con el mismo código se reemplazan.",function(){
    toast("Importando "+filas.length+" registros…");
    sb.from("docs").upsert(filas,{onConflict:"coll,id"}).then(function(r){
      if(r.error){console.warn(r.error);toast("Falló la importación: "+(r.error.message||""));return}
      $("#impTxt").value="";
      cargarTodo().then(function(){toast("Importado: "+filas.length+" registros")});
    });
  });
};


})();