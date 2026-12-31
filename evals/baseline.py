#!/usr/bin/env python3
"""Deterministic Spanish regex baseline."""
import re, unicodedata, calendar

def fold(s):
 return "".join(c for c in unicodedata.normalize("NFD",s) if unicodedata.category(c)!="Mn").lower()

def normalize(s):
 return re.sub(r"\s+"," ",fold(s)).strip()

NUM=r"(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?)"
MONEY=r"(?:us\$|usd\s*|\$)\s*"+NUM
MONTHS={"enero":1,"febrero":2,"marzo":3,"abril":4,"mayo":5,"junio":6,"julio":7,"agosto":8,"septiembre":9,"setiembre":9,"octubre":10,"noviembre":11,"diciembre":12}
DAY={"lunes":1,"martes":2,"miercoles":3,"jueves":4,"viernes":5,"sabado":6,"sabados":6,"domingo":7,"domingos":7}
DW="(?:"+"|".join(sorted(DAY,key=len,reverse=True))+")"

def number(s):
 if re.fullmatch(r"\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?",s):s=s.replace(",","")
 else:s=s.replace(",",".")
 v=float(s)
 return int(v) if v.is_integer() else v

def clauses(t):
 return [c.strip() for c in re.split(r"(?<=[.!?;])\s+(?=[a-z*])",t) if c.strip()]

def extract_percent(t):
 candidates=[]
 for m in re.finditer(r"(\d+(?:[.,]\d{1,2})?)\s*(?:%|por\s*ciento)",t):
  before=t[max(0,m.start()-35):m.start()]
  after=t[m.end():m.end()+45]
  if re.match(r"\s*(?:de\s+)?(?:interes|comision|recargo)",after):continue
  if re.search(r"(?:interes|comision|tasa|pagando el|pagar el)\s*(?:de\s*)?$",before):continue
  score=0
  if re.search(r"descuento|ahorr|reintegro|cashback|cash back|devolucion|dolares faciles|off|recib",before[-25:]+" "+after[:25]):score=2
  candidates.append((score,-m.start(),number(m.group(1))))
 return max(candidates)[2] if candidates else None

def extract_cap(cs):
 explicit=None
 for c in cs:
  for m in re.finditer(MONEY,c):
   before=c[max(0,m.start()-130):m.start()]
   # Cut at earlier monetary amounts so each amount has its own context.
   prev=list(re.finditer(MONEY,before))
   local=before[prev[-1].end():] if prev else before
   context=before if prev and not re.search(r"maxim|tope|hasta",local) else local
   if prev:
    # In "Monto máximo ... $25 por Cuenta Visa y $15 ..." later amounts are separate tiers.
    context=local if re.search(r"maxim|tope|hasta|limit",local) else ""
   if not re.search(r"maxim[oa]|tope|tope maximo|hasta",context):continue
   purchase=bool(re.search(r"maxim[oa](?:\s+de)?\s+compra|compra\s+maxim|monto\s+maxim[oa]\s+de\s+compra",context))
   if purchase:continue
   if not re.search(r"descuento|reintegro|devolucion|ahorr|cashback|acumulacion|tope",context):continue
   after=c[m.end():m.end()+45]
   window=context+" "+after
   period="unspecified"
   if re.search(r"(?:por|cada|al)\s+(?:dia)|cada dia de|diari[oa]|en cada dia",window):period="day"
   elif re.search(r"(?:por|cada|a la)\s+semana|semanal",window):period="week"
   elif re.search(r"(?:por|cada|al)\s+mes|mensual",window):period="month"
   elif re.search(r"(?:por|cada)\s+(?:compra|transaccion)|una sola compra",after):period="transaction"
   elif re.search(r"durante\s+(?:toda\s+)?(?:la\s+)?(?:promocion|vigencia)|por\s+promocion|toda la vigencia",window):period="promotion"
   value={"amount_usd":number(m.group(1)),"period":period}
   if explicit is None:explicit=value
   elif explicit["amount_usd"]==value["amount_usd"] and explicit["period"]=="unspecified" and period!="unspecified":
    explicit=value
 return explicit

def extract_minimum(cs):
 patterns=[
  r"(?:compra|compras|consumo|monto|valor|pago)\s+minim[oa]s?(?:\s+requerid[oa])?(?:\s+(?:de|por|es|desde))?\s*[:=]?\s*"+MONEY,
  r"minim[oa](?:\s+de)?(?:\s+compra)?(?:\s+de)?\s*[:=]?\s*"+MONEY,
  r"(?:compras?|consumos?|pagos?|transacciones)\s+(?:desde|mayores?\s+o\s+igual(?:es)?\s+a|superiores?\s+a|iguales?\s+o\s+mayores?\s+a)\s*"+MONEY,
  MONEY+r"\s+(?:o mas|como minimo)",
 ]
 for c in cs:
  if re.search(r"canjear|premio|sorteo",c):continue
  found=[]
  for p in patterns:
   m=re.search(p,c)
   if m:found.append((m.start(),number(m.group(1))))
  if found:return min(found)[1]
 return None

def extract_days(t):
 days=set()
 # Exclude individual excluded dates such as "No aplica: el miércoles 30 de diciembre".
 cleaned=re.sub(r"no aplica[^.]{0,20}?"+DW+r"\s+\d{1,2}\s+de\s+[a-z]+", " ",t)
 pattern=DW+r"(?:\s*(?:,|y|e|a|al|hasta|-|/)\s*(?:los\s+)?"+DW+r")*"
 for m in re.finditer(r"\b"+pattern+r"\b",cleaned):
  phrase=m.group()
  tokens=re.findall(r"\b(?:"+DW+r"|a|al|hasta)\b|-",phrase)
  prev=None;rng=False
  for tok in tokens:
   if tok in ("a","al","hasta","-"):
    rng=prev is not None
   elif tok in DAY:
    d=DAY[tok]
    if rng and prev is not None:
     cur=prev
     while cur!=d:
      cur=cur%7+1;days.add(cur)
    days.add(d);prev=d;rng=False
 if not days or len(days)==7:return None
 return sorted(days)

def extract_step(text):
 # Work on original sentences to preserve a verbatim quote.
 parts=[p.strip() for p in re.split(r"[\n]+|(?<=[.!?])\s+",text) if p.strip()]
 found={}
 rules=[
  ("report",r"\b(?:reporta|reportar|reporte|registra|registrar)\b.{0,60}\b(?:tu|su|cada|la|las|tus)\b.{0,20}\b(?:compra|compras|consumo|transaccion)"),
  ("enroll",r"\b(?:inscribete|inscribirse|inscribir|inscritos?|inscrita|afilia|afiliar|afiliacion|suscribirla|suscribir|suscribete|registrate|registrarse|registrate)\b"),
  ("activate",r"\b(?:activa|activar|active)\b.{0,40}\b(?:promocion|beneficio|cupon|descuento)"),
  ("register_app",r"\b(?:descarga|descargar|registra|registrar)\b.{0,50}\b(?:app|aplicacion)\b"),
  ("other",r"\b(?:debes|deberas|debera)\b.{0,30}\b(?:solicitar al mesero|presentar|mostrar|indicarlo)\b|\bsujeto a la identificacion\b"),
  ("enroll2",r"\b(?:unicamente|exclusivamente|aplica)\b.{0,30}\busuarios del programa\b"),
 ]
 for p in parts:
  f=normalize(p)
  for kind,pat in rules:
   m=re.search(pat,f)
   if not m:continue
   prefix=f[max(0,m.start()-30):m.start()]
   if re.search(r"(?:no necesitas|no es necesario|no requiere|no requiere de|sin necesidad de|no hace falta)\s*$",prefix):continue
   k="enroll" if kind=="enroll2" else kind
   if k=="enroll" and re.search(r"\bapp\b|aplicacion",f) and re.search(r"registr",f):k="register_app"
   found.setdefault(k,p)
 for k in ["report","enroll","activate","register_app","other"]:
  if k in found:return {"type":k,"text":found[k]}
 return {"type":"none","text":None}

def extract_dates(t):
 candidates=[]
 mon="|".join(MONTHS)
 # Restrict to clauses describing validity; discard reporting and crediting dates.
 for c in clauses(t):
  if re.search(r"periodo de reporte|debes reportar|se vera reflejado|sera acreditado|sera reflejado",c):continue
  if not re.search(r"valid|vigenc|promocion|del |de(?:sde)? ",c):continue
  if re.match(r"no aplica",c):continue
  start=end=None
  m=re.search(r"\b(\d{2})/(\d{2})/(\d{4})\s*(?:al|a|-)\s*(\d{2})/(\d{2})/(\d{4})",c)
  if m:
   start=f"{m[3]}-{m[2]}-{m[1]}";end=f"{m[6]}-{m[5]}-{m[4]}"
  if not m:
   m=re.search(rf"\b(?:del|desde(?: el)?|el)\s+(\d{{1,2}})(?:\s+de\s+({mon}))?(?:\s+(?:de\s+)?(\d{{4}}))?\s+(?:al|hasta(?: el)?)\s+(\d{{1,2}})\s+de\s+({mon})(?:\s+(?:de\s+)?(\d{{4}}))?",c)
   if m and m[6]:
    y2=int(m[6]);y1=int(m[3] or y2)
    start=f"{y1:04d}-{MONTHS[m[2] or m[5]]:02d}-{int(m[1]):02d}"
    end=f"{y2:04d}-{MONTHS[m[5]]:02d}-{int(m[4]):02d}"
  if start is None:
   m=re.search(rf"\b((?:\d{{1,2}})(?:\s*(?:,|y)\s*\d{{1,2}})*)\s+de\s+({mon})(?:\s+(?:de\s+)?(\d{{4}}))",c)
   if m:
    ds=[int(x) for x in re.findall(r"\d+",m[1])]
    start=f"{int(m[3]):04d}-{MONTHS[m[2]]:02d}-{min(ds):02d}"
    end=f"{int(m[3]):04d}-{MONTHS[m[2]]:02d}-{max(ds):02d}"
  if start is None:
   m=re.search(rf"\b({mon})(?:\s+y\s+({mon}))?\s+(?:de\s+)?(\d{{4}})",c)
   if m and re.search(r"valid|vigenc",c):
    y=int(m[3]);a=MONTHS[m[1]];b=MONTHS[m[2] or m[1]]
    start=f"{y:04d}-{a:02d}-01";end=f"{y:04d}-{b:02d}-{calendar.monthrange(y,b)[1]:02d}"
  if start:candidates.append((start,end))
 return candidates[0] if candidates else (None,None)

def extract(row):
 text=row["text"];t=normalize(text);cs=clauses(t)
 vf,vt=extract_dates(t)
 first=text.split("\n")[0].strip()
 merchant=None
 if row.get("bank")=="Promerica" and len(first)<70 and not re.search(r"aplica pagando|descuento inmediato",fold(first)):
  merchant=first.split(" | ")[0]
 else:
  # Conservative title-based merchant extraction: trailing phrase after "en".
  m=re.search(r"\ben\s+([A-ZÁÉÍÓÚÑ][^\n.!?*]{1,60})",first)
  if m:merchant=m.group(1).strip()
 cats=[
  ("combustible",r"gasolinera|combustible"),
  ("supermercados",r"supermercad|super selectos|walmart|despensa|seccion de mercados"),
  ("telecom",r"\b(?:tigo|claro|movistar)\b"),
  ("salud",r"farmacia|laboratori|optic|\blentes\b|\baros?\b"),
  ("belleza",r"alisado|salon de belleza"),
  ("restaurantes",r"restaurante|desayuno|brunch|almuerzo|\bcenas?\b|segundo plato"),
  ("viajes",r"\bavianca\b|a bordo"),
  ("moda",r"calzado|zapater|\bropa\b"),
  ("hogar",r"\bsalas y comedores\b|sistemas solares|renueva tu hogar"),
  ("ocio",r"membresia fine dining"),
  ("comercio",r"librerias|comercios participantes"),
 ]
 category=next((k for k,p in cats if re.search(p,t)),None)
 return dict(bank=row.get("bank"),merchant=merchant,category=category,percent=extract_percent(t),
  cap=extract_cap(cs),minimum=extract_minimum(cs),days=extract_days(t),valid_from=vf,valid_to=vt,
  prior_step=extract_step(text),source_url=row["source_url"],retrieved_at=row["retrieved_at"])
