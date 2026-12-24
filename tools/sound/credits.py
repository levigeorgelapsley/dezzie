import json,html,sys
M=json.load(open(sys.argv[1]+'/snd/meta.json',encoding='utf8'))
USE={'polo':"Dezzie's Polo: engine",'lupo':"Bridie's Micra: engine",'subaru':"Young Ciarán's Subaru: engine",'tractor':"Big Packie's tractor: engine",'vanstart':"Benedict's van: engine",'vandrive':"Benedict's van: engine",'beetle':'Beetle and Kombi: engine','ladago':'Cortina, Valiant and bakkie: engine','ladastop':'Cortina, Valiant and bakkie: engine','horn':"Polo's horn",'horn2cv':"Benedict's van: horn",'hornnsu':'Cape Town horns','cattle':'Sheep, and the cow (slowed down)','sheep':'Sheep','gull1':'Gulls','blackbird':'Blackbird','penguin':'Penguins','wilhelm':'People when you hit them (the Wilhelm scream)','scrap':'Crashes','cabinet':'Knocks and dustbins','splash':'Splash','pebble':'Water at the shore','cheer':'Crowd at the finish'}
U={'CC BY 3.0':'https://creativecommons.org/licenses/by/3.0/','CC BY 4.0':'https://creativecommons.org/licenses/by/4.0/','CC0':'https://creativecommons.org/publicdomain/zero/1.0/'}
R=[]
for k,u in USE.items():
    m=M[k]; R.append((u,m['title'].rsplit('.',1)[0],m['page'],m['artist'],m['license'],U.get(m['license'],'')))
e=html.escape; rows='\n'.join(f'<li><b>{e(u)}</b><br><a href="{e(p)}">{e(t)}</a> by {e(a)} · '+(f'<a href="{l}">{e(c)}</a>' if l else e(c))+'</li>' for u,t,p,a,c,l in R)
open('sound/credits.html','w',encoding='utf8',newline='\n').write(f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dezzie's Donegal Dash: sound credits</title>
<style>body{{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:24px 18px;background:#14231a;color:#eef3ea}}a{{color:#ffc46b}}li{{margin:0 0 14px}}ul{{padding-left:20px}}</style></head><body>
<h1>Sound credits</h1>
<p>These recordings, all from Wikimedia Commons, are used in the game. Each one was changed: cut into short pieces, evened out, moved in pitch, and in places mixed with sounds made for the game. The people who made them have no connection with the game and do not endorse it.</p>
<ul>
{rows}
</ul>
<p>Tyres, road, wind rush, signals and the exhaust notes under the engines were made for the game. Dezzie's voice is Levi's own.</p>
<p><a href="../">Back to the game</a></p>
</body></html>
''')
open('sound/CREDITS.md','w',encoding='utf8',newline='\n').write('# Sound credits\n\nAll from Wikimedia Commons; each was cut, evened out, moved in pitch and in places mixed with made sounds. The page players see is `credits.html`; `tools/sound/` has the scripts.\n\n| Used for | Recording | By | Licence |\n|---|---|---|---|\n'+'\n'.join(f'| {u} | [{t}]({p}) | {a} | {f"[{c}]({l})" if l else c} |' for u,t,p,a,c,l in R)+'\n')
print(len(R),'credited;',sorted({r[4] for r in R}))
