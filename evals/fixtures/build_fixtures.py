#!/usr/bin/env python3
import json
from pathlib import Path
D=Path(__file__).resolve().parent

def promo(letter="A",percent=20,cap=10,period="transaction",minimum=None,days=None,vf="2026-12-28",vt="2027-01-31",step="none"):
 return dict(id=f"fixture-promo-{letter}",fixture_only=True,bank="TEST FIXTURE BANK",product="TEST FIXTURE CARD",
  category="test-fixture",merchant="TEST FIXTURE MERCHANT",percent=percent,
  cap=None if cap is None else dict(amount_usd=cap,period=period),minimum=minimum,days=days,
  valid_from=vf,valid_to=vt,prior_step=dict(type=step,text=None if step=="none" else "Paso previo de prueba"),
  exclusions=[],source_url=None,retrieved_at=None)

def buy(amount,date="2026-12-29",done=()):
 return dict(amount_usd=amount,date=date,completed_prior_steps=[f"fixture-promo-{x}" for x in done])

def ev(savings,reason="ok",conditional=None):
 return dict(savings_usd=savings,reason=reason,show_prior_step=reason=="prior_step_required",conditional_savings_usd=conditional)

def out(selected,savings,**evals):
 return dict(selected_promo_id=None if selected is None else f"fixture-promo-{selected}",savings_usd=savings,
   evaluations={f"fixture-promo-{k}":v for k,v in evals.items()})

cases=[]
def add(name,tags,promos,purchases,expected,arithmetic):
 total=round(sum(e["savings_usd"] for e in expected),2)
 cases.append(dict(id=f"calc-{len(cases)+1:02d}",fixture_only=True,name=name,tags=tags,arithmetic=arithmetic,
   input=dict(promos=promos,purchases=purchases),expected=dict(purchases=expected,total_savings_usd=total)))

def single(name,tags,p,amount,savings,arithmetic,reason="ok",date="2026-12-29",done=(),conditional=None):
 add(name,tags,[p],[buy(amount,date,done)],[out("A" if savings>0 else None,savings,A=ev(savings,reason,conditional))],arithmetic)

single("Savings below cap",["basic"],promo(),30,6,"$30 × 20% = $6; $6 < cap $10 → $6.")
single("Savings exactly reach cap",["cap"],promo(),50,10,"$50 × 20% = $10; savings equal the $10 cap → $10.")
single("Savings exceed cap",["cap"],promo(),80,10,"$80 × 20% = $16; min($16, $10) = $10.")
single("No stated cap",["cap","null"],promo(percent=15,cap=None),40,6,"$40 × 15% = $6; cap is null → $6.")
single("Purchase below minimum",["minimum"],promo(percent=20,cap=20,minimum=30),29.99,0,"$29.99 < minimum $30 → $0.",reason="below_minimum")
single("Purchase exactly at minimum",["minimum"],promo(percent=20,cap=20,minimum=30),30,6,"$30 = minimum $30 → $30 × 20% = $6.")
single("Purchase one cent above minimum",["minimum"],promo(percent=20,cap=20,minimum=30),30.01,6,"$30.01 × 20% = $6.002 → $6.00.")
single("Wrong weekday",["days"],promo(days=[4]),40,0,"2026-12-29 is Tuesday (ISO 2); only Thursday (4) applies → $0.",reason="wrong_weekday")
single("Correct weekday",["days"],promo(days=[2,6]),40,8,"2026-12-29 is Tuesday (ISO 2), included in [2,6]; $40 × 20% = $8.")
single("Sunday uses ISO weekday 7",["days"],promo(percent=10,cap=None,days=[7]),20,2,"2027-01-03 is Sunday (ISO 7); $20 × 10% = $2.",date="2027-01-03")
single("Reporting step not completed",["prior_step"],promo(step="report"),40,0,
 "$40 × 20% = $8 conditional savings; reporting not completed → $0 and show report step.",reason="prior_step_required",conditional=8)
single("Activation completed",["prior_step"],promo(step="activate"),40,8,
 "Activation completed; $40 × 20% = $8 → $8.",done=("A",))
single("Enrollment not completed",["prior_step"],promo(percent=25,cap=15,step="enroll"),80,0,
 "$80 × 25% = $20; conditional min($20, $15) = $15; enrollment missing → $0 and show enroll step.",reason="prior_step_required",conditional=15)
single("Day before validity starts",["validity"],promo(),40,0,"2026-12-27 < 2026-12-28 → $0.",reason="outside_validity",date="2026-12-27")
single("Day after validity ends",["validity"],promo(),40,0,"2027-02-01 > 2027-01-31 → $0.",reason="outside_validity",date="2027-02-01")
single("First valid day is inclusive",["validity"],promo(),40,8,"2026-12-28 = valid_from; $40 × 20% = $8.",date="2026-12-28")
single("Last valid day is inclusive",["validity"],promo(),40,8,"2027-01-31 = valid_to; $40 × 20% = $8.",date="2027-01-31")

add("Monthly cap accumulates and resets in a new month",["cap_per_period"],
 [promo(percent=20,cap=15,period="month")],
 [buy(40,"2026-12-29"),buy(40,"2026-12-30"),buy(40,"2026-12-31"),buy(40,"2027-01-01")],
 [out("A",8,A=ev(8)),out("A",7,A=ev(7)),out(None,0,A=ev(0,"cap_reached")),out("A",8,A=ev(8))],
 "Each purchase: $40 × 20% = $8. Dec 29 → $8, remaining $7. Dec 30 → min($8, $7) = $7, remaining $0. Dec 31 → $0. Jan 1 → new month, $8. Total $8 + $7 + $0 + $8 = $23.")

add("Daily cap resets next day",["cap_per_period"],
 [promo(percent=10,cap=5,period="day")],
 [buy(30),buy(40),buy(30,"2026-12-30")],
 [out("A",3,A=ev(3)),out("A",2,A=ev(2)),out("A",3,A=ev(3))],
 "Dec 29: $30 × 10% = $3; next $40 × 10% = $4 → min($4, $5−$3) = $2. Dec 30: reset, $30 × 10% = $3. Total $8.")

add("Transaction cap applies independently",["cap_per_period"],
 [promo(percent=20,cap=10,period="transaction")],
 [buy(80),buy(80)],
 [out("A",10,A=ev(10)),out("A",10,A=ev(10))],
 "Each purchase independently: min($80 × 20%, $10) = $10. Total $20.")

add("Weekly cap resets on Monday",["cap_per_period"],
 [promo(percent=10,cap=5,period="week")],
 [buy(40,"2027-01-02"),buy(40,"2027-01-03"),buy(40,"2027-01-04")],
 [out("A",4,A=ev(4)),out("A",1,A=ev(1)),out("A",4,A=ev(4))],
 "Each purchase: $40 × 10% = $4. Sat Jan 2 → $4. Sun Jan 3 → $5−$4 = $1. Mon Jan 4 → new ISO week, $4. Total $9.")

add("Promotion-wide cap does not reset monthly",["cap_per_period"],
 [promo(percent=10,cap=5,period="promotion")],
 [buy(50,"2026-12-31"),buy(50,"2027-01-01")],
 [out("A",5,A=ev(5)),out(None,0,A=ev(0,"cap_reached"))],
 "Dec 31: $50 × 10% = $5, cap reached. Jan 1: same promotion → $0.")

add("Best savings wins over highest listed percentage",["multiple"],
 [promo("A",30,5,"promotion"),promo("B",20,15,"promotion"),promo("C",25,30,"promotion",minimum=150)],
 [buy(100)],
 [out("B",15,A=ev(5),B=ev(15),C=ev(0,"below_minimum"))],
 "A: min($100 × 30%, $5) = $5. B: min($100 × 20%, $15) = $15. C: $100 < $150 → $0. Choose B = $15; do not stack.")

add("Available promotion beats a pending conditional promotion",["multiple","prior_step"],
 [promo("A",30,None,step="activate"),promo("B",10,None)],
 [buy(50)],
 [out("B",5,A=ev(0,"prior_step_required",15),B=ev(5))],
 "A: conditional $50 × 30% = $15, but activation missing → $0; show activation. B: $50 × 10% = $5. Choose B.")

add("Only the chosen promotion consumes its cap",["multiple","cap_per_period"],
 [promo("A",20,10,"promotion"),promo("B",15,10,"promotion")],
 [buy(50),buy(50)],
 [out("A",10,A=ev(10),B=ev(7.5)),out("B",7.5,A=ev(0,"cap_reached"),B=ev(7.5))],
 "First $50: A = $10, B = $7.50 → choose A; only A consumes $10. Second $50: A remaining $0, B remaining $10 → B = $7.50. Total $17.50.")

add("Tie chooses the first promotion",["multiple"],
 [promo("A",10,None),promo("B",10,None)],
 [buy(20)],
 [out("A",2,A=ev(2),B=ev(2))],
 "$20 × 10% = $2 for both A and B. Choose first input promotion A; do not stack.")

single("Round half a cent up",["rounding"],promo(percent=5,cap=None),10.10,.51,
 "$10.10 × 5% = $0.505 → $0.51 (decimal half-up).")
single("Round below half a cent down",["rounding"],promo(percent=15,cap=None),12.23,1.83,
 "$12.23 × 15% = $1.8345 → $1.83.")
single("Round above half a cent up",["rounding"],promo(percent=12.5,cap=None),10.05,1.26,
 "$10.05 × 12.5% = $1.25625 → $1.26.")
single("Rounded savings then limited by remaining cap",["rounding","cap_per_period"],promo(percent=15,cap=1.50,period="month"),10.10,1.50,
 "$10.10 × 15% = $1.515 → $1.52; min($1.52, $1.50) = $1.50.")
single("Zero purchase amount",["edge"],promo(),0,0,"$0 × 20% = $0.")

doc=dict(fixture_only=True,label="SYNTHETIC TEST FIXTURES — NOT REAL PROMOTIONS. Do not ship as app data.",
 version=1,currency="USD",timezone="America/El_Salvador",cases=cases)
(D/"calculator_cases.json").write_text(json.dumps(doc,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(len(cases))
