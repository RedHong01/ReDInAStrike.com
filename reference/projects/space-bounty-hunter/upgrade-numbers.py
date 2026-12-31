"""Space Bounty Hunter: every number in the December 2026 upgrade, with its formula.

Part A re-reads the April sheet and the April prototype. Part B is the new design.
Values marked ASSUMED are design targets, not measurements: they have to be tested.

Run:  python3 reference/projects/space-bounty-hunter/upgrade-numbers.py
"""
import math, itertools, json, os, sys

out = {}
def head(t): print("\n== " + t)

# ---------------------------------------------------------------- A. April version
EXP = [800, 1500, 2200, 3000, 4000, 5200, 6600, 8000, 10000, 12500, 16000, 20000, 25000, 32000, 40000,
       50000, 62000, 75000, 90000, 108000, 130000, 155000, 187000, 222000, 260000, 310000, 400000, 550000, 800000, 1300000]
HUNT_XP, HUNT_MIN, SUCCESS = 2500, 25, 0.7      # result screen: +2,500 XP; sheet: 25 minutes, 70 %

head("A1 levels: the sheet's curve against the result screen's +2,500 XP")
hunts = sum(EXP) / HUNT_XP
print(f"  {sum(EXP):,} XP / {HUNT_XP:,} = {hunts:,.0f} won hunts x {HUNT_MIN} min = {hunts*HUNT_MIN/60:,.0f} h; with {SUCCESS:.0%} won = {hunts*HUNT_MIN/60/SUCCESS:,.0f} h")
print(f"  level 30 alone: {EXP[-1]:,} / {HUNT_XP:,} = {EXP[-1]/HUNT_XP:.0f} hunts = {EXP[-1]/HUNT_XP*HUNT_MIN/60:.0f} h")
out["old_level_hours"] = hunts*HUNT_MIN/60/SUCCESS

head("A2 rare drop at 10 %")
p = 0.10
print(f"  no drop in 10 wins: 0.9^10 = {0.9**10:.1%}; 19 of 20 players are done after {math.ceil(math.log(0.05)/math.log(1-p))} wins = {math.ceil(math.log(0.05)/math.log(1-p))*HUNT_MIN/60/SUCCESS:.1f} h for ONE drop")

RELEASES = [("Base game", 20, 25, .70, .10, 2, 8, .50), ("Hard Planets", 3, 35, .40, .10, 1, 8, .70), ("Monster Invasion", 12, 18, .70, .20, 3, 8, .40),
            ("Dungeon Bosses", 5, 32, .35, .075, 2, 8, .85), ("Android Aliens Return", 10, 20, .80, .10, 2, 8, .40)]
QUARTER_H = 13 * 10     # 13 weeks between releases x 10 h a week (ASSUMED: a keen player)
head("A3 hours of wanted rare items per release, sheet's own formula, against 13 weeks x 10 h = 130 h")
old_total = 0; old_rows = []
for n, mon, mins, suc, drop, need, per, want in RELEASES:
    h = math.ceil(mins/(suc*drop*60))*need*per*mon*want; old_total += h; old_rows.append((n, h))
    print(f"  {n:22s} {h:7.1f} h = {h/QUARTER_H:4.1f} x the time until the next release")
print(f"  year one: {old_total:,.1f} h = {old_total/52:.0f} h a week")

head("A4 attributes: weight of each background's own stats (S4 A3 B2 C1)")
W = {"S": 4, "A": 3, "B": 2, "C": 1}
OLD = {"Resolve": "SBBCCCCB", "Strength": "AASA", "Agility": "AA", "Marksman": "SACB", "Tech": "BSABBA", "Hack": "ASASSBBS", "Biology": "SS", "Chemistry": "BBSSSS",
       "Physics": "SSSABB", "Perception": "SSA", "Stealth": "AS", "Charm": "BBBS"}
GROUP = {"Wrecking Ball": ["Resolve", "Strength"], "Shadow": ["Agility", "Marksman"], "Technician": ["Tech", "Hack"], "Scientist": ["Biology", "Chemistry", "Physics"], "Deceiver": ["Perception", "Stealth", "Charm"]}
PAYS = {"Scientist": "Wrecking Ball", "Technician": "Deceiver", "Wrecking Ball": "Shadow", "Shadow": "Scientist", "Deceiver": "Technician"}
wo = {a: sum(W[g] for g in s) for a, s in OLD.items()}
go = {b: sum(wo[a] for a in v) for b, v in GROUP.items()}
for b in GROUP: print(f"  {b:14s} own {go[b]:2d} - pays {go[PAYS[b]]:2d} ({PAYS[b]}) = {go[b]-go[PAYS[b]]:+d}, times 5 points = {5*(go[b]-go[PAYS[b]]):+d}")
out["old_groups"] = go

head("A5 money in the April prototype")
print(f"  one hunt pays 5,000; one gun upgrade costs 500 = {5000/500:.0f} upgrades; one skin costs 1,500 = {5000/1500:.1f} skins; the shown balance of 45,680 buys {45680//1500} skins")
PACKS = [(500, 4.99), (1300, 9.99), (2800, 19.99), (6300, 39.99), (13500, 79.99), (30000, 149.99)]
def cheapest(need):
    best = None
    for k in itertools.product(range(4), repeat=3):
        amt = sum(a*PACKS[i][0] for i, a in enumerate(k)); usd = sum(a*PACKS[i][1] for i, a in enumerate(k))
        if amt >= need and (best is None or usd < best[1]): best = (amt, usd, k)
    return best
for need, what in ((1200, "season pass"), (1500, "one skin")):
    a, u, k = cheapest(need); print(f"  {what}: {need:,} gems -> cheapest packs give {a:,} for ${u:.2f}, {a-need} left over ({(a-need)/a:.0%})")
print(f"  season pass, tier n shows n x 1,000 XP. If those are running totals: 60,000 XP = {60000/2500:.0f} hunts = {60000/2500*25/60:.0f} h. If they add up: {1000*60*61//2:,} XP = {1000*60*61/2/2500:.0f} hunts = {1000*60*61/2/2500*25/60:.0f} h = {1000*60*61/2/2500*25/60/90:.1f} h a day for 90 days")

head("A6 text on the 54 screens a player can reach (px at 1080p)")
F = open(sys.argv[1]).read().split("\n") if len(sys.argv) > 1 else []
if F:
    n = lt16 = lt20 = lt26 = 0
    for l in F:
        if not l.strip(): continue
        _id, nm, tot, clip, mn, b, fonts = l.split("|"); a = [int(x) for x in b.split("/")]
        n += sum(a); lt16 += a[0]; lt20 += a[0]+a[1]; lt26 += a[0]+a[1]+a[2]
    print(f"  {n} visible text layers; under 16 px: {lt16} ({lt16/n:.0%}); under 20 px: {lt20} ({lt20/n:.0%}); under 26 px: {lt26} ({lt26/n:.0%})")

# ---------------------------------------------------------------- B. the upgrade
head("B1 part rule: a broken part always drops its material; a CORE drops at 30 %, and the third broken core always gives it (ASSUMED)")
q = 0.30; exp_wins = 1*q + 2*(1-q)*q + 3*(1-q)**2
print(f"  expected wins for one core: 1x0.30 + 2x0.21 + 3x0.49 = {exp_wins:.2f}; worst case 3")
new_total = 0; new_rows = []
for n, mon, mins, suc, drop, need, per, want in RELEASES:
    item_h = mins/suc/60*exp_wins; h = item_h*per*mon*want; new_total += h; new_rows.append((n, h))
    print(f"  {n:22s} {mins} min / {suc:.0%} x {exp_wins:.2f} = {item_h:4.2f} h per item x {per*mon*want:4.1f} wanted items = {h:6.1f} h = {h/QUARTER_H:4.2f} x 130 h")
print(f"  year one: {new_total:,.0f} h = {new_total/52:.1f} h a week (was {old_total:,.0f} h)")
print(f"  one base-game gun: {25/.7/60*exp_wins:.1f} h on average, {25/.7/60*3:.1f} h at worst (was {math.ceil(25/(.7*.1*60))*2} h on average, no upper limit)")
out["old_rows"] = old_rows; out["new_rows"] = new_rows

head("B2 levels: level L costs 1,000 + 200 x (L-1) XP; a won hunt pays 1,000, a lost one 300 (ASSUMED)")
new_xp = [1000+200*(l-1) for l in range(1, 31)]; tot = sum(new_xp); per_try = .7*1000+.3*300
print(f"  total {tot:,} XP / {per_try:.0f} per try = {tot/per_try:.0f} hunts x 25 min = {tot/per_try*25/60:.0f} h; last level {new_xp[-1]:,} XP = {new_xp[-1]/per_try:.1f} hunts")

head("B3 thirty guns: damage to the body x damage to a part = the same number inside a class")
# name, role, trigger pulls a minute, bullets a pull, pulls a magazine, reload s, part multiplier, range m, material
GUNS = [
 ("AUTO", 160, [("01", "All-rounder", 600, 1, 30, 2.0, 1.0, 40, "Metal Plating"), ("02", "Hard hitter", 450, 1, 24, 2.2, 1.3, 50, "Granite"), ("03", "Bullet hose", 900, 1, 45, 2.6, .7, 25, "Carbon Fiber"), ("04", "Part breaker", 360, 1, 20, 2.4, 1.7, 40, "Iridium"), ("05", "Quick reload", 600, 1, 30, 1.2, .9, 40, "Liquid Metal")]),
 ("BURST", 160, [("01", "All-rounder", 180, 3, 10, 2.0, 1.2, 60, "Metal Plating"), ("02", "Long reach", 130, 3, 8, 1.8, 1.5, 75, "Granite"), ("03", "Fast bursts", 220, 3, 12, 2.2, .9, 45, "Carbon Fiber"), ("04", "Big magazine", 150, 4, 14, 2.6, 1.1, 55, "Titanium"), ("05", "Part breaker", 120, 5, 6, 2.6, 1.9, 60, "Iridium")]),
 ("PISTOLS", 160, [("01", "All-rounder", 300, 2, 15, 1.4, .8, 20, "Metal Plating"), ("02", "Heavy pair", 200, 2, 9, 1.5, 1.2, 25, "Granite"), ("03", "Close spray", 480, 2, 24, 1.8, .55, 12, "Carbon Fiber"), ("04", "Never empty", 300, 2, 12, .8, .85, 20, "Liquid Metal"), ("05", "Poison", 260, 2, 13, 1.6, .7, 20, "Bio Spores")]),
 ("SNIPER", 260, [("01", "All-rounder", 60, 1, 5, 2.6, 1.6, 150, "Metal Plating"), ("02", "Far shot", 45, 1, 4, 2.8, 2.0, 200, "Granite"), ("03", "Quick shots", 90, 1, 8, 2.6, 1.2, 110, "Timber"), ("04", "One-shot breaker", 32, 1, 2, 3.0, 2.6, 170, "Iridium"), ("05", "Shock", 60, 1, 5, 2.4, 1.4, 150, "Silver")]),
 ("SHOTGUN", 260, [("01", "All-rounder", 80, 12, 6, 3.0, 1.0, 10, "Metal Plating"), ("02", "Sweeper", 200, 12, 10, 3.0, .6, 7, "Carbon Fiber"), ("03", "Steady", 140, 8, 8, 2.6, .8, 14, "Timber"), ("04", "Slug breaker", 100, 1, 6, 2.8, 1.9, 28, "Iridium"), ("05", "Big drum", 90, 12, 12, 4.2, .9, 10, "Titanium")]),
 ("ROCKET", 420, [("01", "All-rounder", 40, 1, 1, 3.0, 1.0, 60, "Metal Plating"), ("02", "Triple", 90, 1, 3, 4.2, .75, 40, "Titanium"), ("03", "Part breaker", 30, 1, 1, 3.6, 1.8, 50, "Iridium"), ("04", "Long reach", 34, 1, 1, 3.2, 1.25, 120, "Granite"), ("05", "Spore cloud", 40, 1, 1, 3.0, .6, 40, "Fungal Spores")]),
]
rows = []; worst = 0; seen = set()
for cls, base, guns in GUNS:
    for num, role, spm, pel, mag, rel, part, rng, mat in guns:
        body_target = math.sqrt(base*base/part); cycle = mag*60/spm + rel
        dmg = round(body_target*cycle/(mag*pel)); body = dmg*pel*mag/cycle; brk = body*part; dev = body*brk/(base*base)-1; worst = max(worst, abs(dev))
        rows.append(dict(cls=cls, num=num, role=role, dmg=dmg, spm=spm, pel=pel, mag=mag, reload=rel, part=part, range=rng, mat=mat, body=round(body), brk=round(brk), base=base))
        seen.add((cls, dmg, spm, pel, mag, rel, part, rng))
        print(f"  {cls:8s}{num} {role:17s} dmg {dmg:5d} x{pel:<2d} {spm:4d}/min mag {mag:2d} reload {rel:.1f}s | body {body:4.0f}/s  part x{part:<4} = {brk:4.0f}/s  range {rng:3d} m  {mat}")
print(f"  {len(seen)} different rows of 30; largest distance from the class curve: {worst:.1%} (rounding)")
mats = {}
for r in rows: mats[r['mat']] = mats.get(r['mat'], 0)+1
print("  guns per material:", mats)
out["guns"] = rows

head("B4 attributes: new grades, every background's own stats weigh 30")
NEW = {
 "Resolve": {"Health": "S", "Armor": "B", "Shield": "A", "Shock Resist": "C", "Toxin Resist": "C", "Burn Resist": "C", "Cryo Resist": "C", "Critical Resistance": "B"},
 "Strength": {"Health": "A", "Armor": "A", "Gun Stability": "S", "Physical Damage": "A", "Damage To Monsters": "B"},
 "Agility": {"Physical Damage": "A", "Critical Chance": "A", "Damage To Monsters": "A", "Gun Damage": "B", "Shield Regen Delay": "B", "Critical Resistance": "B"},
 "Marksman": {"Gun Damage": "S", "Gun Stability": "A", "Gun Weakspot Damage": "A", "Critical Damage": "B", "Damage To Monsters": "B", "Physical Damage": "C"},
 "Tech": {"Health": "C", "Armor": "S", "Grenade Damage": "A", "Shock Damage": "B", "Shock Resist": "B", "Damage To Robotics": "A"},
 "Hack": {"Shield": "C", "Shield Regen Rate": "S", "Shock Damage": "S", "Shock Resist": "B", "Damage To Robotics": "S"},
 "Biology": {"Toxin Damage": "S", "Toxin Resist": "S", "Damage To Monsters": "B"},
 "Chemistry": {"Burn Damage": "S", "Burn Resist": "C", "Cryo Damage": "S", "Cryo Resist": "C"},
 "Physics": {"Grenade Damage": "S", "Grenade Cooldown": "S", "Shield Regen Delay": "B"},
 "Perception": {"Gun Weakspot Damage": "S", "Critical Chance": "S", "Critical Resistance": "B"},
 "Stealth": {"Critical Damage": "S", "Gun Weakspot Damage": "A", "Damage To Monsters": "A"},
 "Charm": {"Damage to Humanoids": "S", "Critical Chance": "B", "Critical Damage": "B", "Critical Resistance": "B"},
}
wn = {a: sum(W[g] for g in s.values()) for a, s in NEW.items()}; gn = {b: sum(wn[a] for a in v) for b, v in GROUP.items()}
COLS = ["Health", "Armor", "Shield", "Shield Regen Rate", "Shield Regen Delay", "Gun Damage", "Gun Weakspot Damage", "Gun Stability", "Grenade Damage", "Grenade Cooldown", "Physical Damage", "Shock Damage", "Shock Resist", "Toxin Damage", "Toxin Resist", "Burn Damage", "Burn Resist", "Cryo Damage", "Cryo Resist", "Critical Chance", "Critical Damage", "Critical Resistance", "Damage to Humanoids", "Damage To Robotics", "Damage To Monsters"]
print("  each attribute:", wn); print("  each background:", gn, "-> +5 own, -5 other = 0 for all")
print("  columns nobody touches:", [c for c in COLS if not any(c in v for v in NEW.values())], "; graded cells:", sum(len(v) for v in NEW.values()))
APR = {
 "Resolve": {"Health": "S", "Armor": "B", "Shield": "B", "Shock Resist": "C", "Toxin Resist": "C", "Burn Resist": "C", "Cryo Resist": "C", "Critical Resistance": "B"},
 "Strength": {"Health": "A", "Armor": "A", "Gun Stability": "S", "Physical Damage": "A"}, "Agility": {"Physical Damage": "A", "Critical Chance": "A"},
 "Marksman": {"Gun Damage": "S", "Gun Stability": "A", "Physical Damage": "C", "Critical Damage": "B"},
 "Tech": {"Health": "B", "Armor": "S", "Grenade Damage": "A", "Shock Damage": "B", "Shock Resist": "B", "Damage To Robotics": "A"},
 "Hack": {"Shield": "A", "Shield Regen Rate": "S", "Grenade Cooldown": "A", "Shock Damage": "S", "Shock Resist": "S", "Cryo Damage": "B", "Cryo Resist": "B", "Damage To Robotics": "S"},
 "Biology": {"Toxin Damage": "S", "Toxin Resist": "S"}, "Chemistry": {"Toxin Damage": "B", "Toxin Resist": "B", "Burn Damage": "S", "Burn Resist": "S", "Cryo Damage": "S", "Cryo Resist": "S"},
 "Physics": {"Shield Regen Delay": "S", "Grenade Damage": "S", "Grenade Cooldown": "S", "Physical Damage": "A", "Burn Damage": "B", "Burn Resist": "B"},
 "Perception": {"Gun Weakspot Damage": "S", "Critical Chance": "S", "Critical Resistance": "A"}, "Stealth": {"Gun Weakspot Damage": "A", "Critical Damage": "S"},
 "Charm": {"Critical Chance": "B", "Critical Damage": "B", "Critical Resistance": "B", "Damage to Humanoids": "S"}}
add = sum(1 for a in NEW for c in NEW[a] if c not in APR[a]); rem = sum(1 for a in APR for c in APR[a] if c not in NEW[a]); chg = sum(1 for a in NEW for c in NEW[a] if c in APR[a] and APR[a][c] != NEW[a][c])
print(f"  against April: {add} added, {rem} removed, {chg} regraded")

head("B5 one week of bounty money, 10 h of play (ASSUMED)")
wins = 600/25*.7; inc = {"won hunts 17 x 400": 17*400, "first clears 2 x 1,200": 2400, "weekly board": 800}; snk = {"gun levels (200 x level, 9,000 to max)": 6300, "C.A.T.": 1200, "refining": 1000, "guild ship": 1000, "trade fee 5 % + 10 %": 500}
print(f"  600 min / 25 x 70 % = {wins:.1f} won hunts; in {sum(inc.values()):,} {inc}; out {sum(snk.values()):,} {snk}; gun level 1 to 10 = 200 x (1+...+9) = {200*45:,}")

head("B6 contract file: 30 rewards x 2 seals, 1 seal a won hunt + 3 a week (ASSUMED)")
print(f"  60 seals / (17 + 3) = {60/20:.0f} weeks at 10 h; never expires")

head("B7 contrast ratios of the new palette")
def lum(h):
    v = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]; v = [x/12.92 if x <= .03928 else ((x+.055)/1.055)**2.4 for x in v]; return .2126*v[0]+.7152*v[1]+.0722*v[2]
def cr(a, b): x, y = sorted((lum(a), lum(b)), reverse=True); return (x+.05)/(y+.05)
INK, FIELD, PAPER, STEEL, MID, THREAT, NEED, MONEY = "#0B0B0C", "#D5D5D5", "#FFFFFF", "#5A5A5E", "#A6A6A8", "#E3170A", "#00E0FF", "#E6FF00"
for a, b, w in ((PAPER, FIELD, "April: white HP on the grey field"), ("#5C5C5C", FIELD, "April: locked label, dark grey"), (INK, FIELD, "ink on field"), (PAPER, INK, "paper on ink"), (STEEL, FIELD, "quiet text on field"), (STEEL, PAPER, "quiet text on paper"), (MID, INK, "quiet text on ink"), (THREAT, PAPER, "threat on paper"), (THREAT, FIELD, "threat on field"), (THREAT, INK, "threat on ink"), (PAPER, THREAT, "paper on threat"), (NEED, INK, "need on ink"), (INK, NEED, "ink on need"), (NEED, THREAT, "need ring on the beast"), (MONEY, INK, "money on ink"), (NEED, FIELD, "need on field (never used alone)")):
    print(f"  {w:36s} {cr(a, b):5.2f}:1")
json.dump(out, open("numbers.json", "w") if len(sys.argv) > 1 else open(os.devnull, "w"))
