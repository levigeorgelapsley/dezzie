# Fetches the recordings from Wikimedia Commons (slowly: it asks for no more than a few a minute) and notes who made each. usage: get.py <folder>
import urllib.request,urllib.parse,json,time,re,html,os,sys
OUT=sys.argv[1]; UA={'User-Agent':'Mozilla/5.0 (generic asset search)'}
W={'wilhelm':'VOXScrm Man eaten by alligator; screams (Wilhelm CS USC).wav','polo':'Volkswagen Polo - engine and exhaust sound (YouTube r-caBc0XuEA).opus','lupo':'Volkswagen Lupo 1.0 - engine and exhaust sound (YouTube vot9lCt -bE).opus','subaru':'Subaru Impreza STI with modified exhaust - engine and exhaust sound (YouTube 7c4BSSRq3bo).opus','tractor':'WWS JohnDeereTractor.ogg','vanin':'WWS FSRTarpan233vancarinterior.ogg','vandrive':'WWS FSRTarpan239Dvandriving.ogg','vanstart':'WWS FSRTarpan239Dvanstarting.ogg','beetle':'Volkswagen Beetle 1300 (1972) - engine and exhaust sound (YouTube 6eRGDPTtxYI).opus',
'ladago':'255122 ylearkisto henkiloauto-lahto-asfaltilla-a-car-pulling-away-on-asphalt-lada-1500-combi-a-1981-model.wav','ladastop':'255126 ylearkisto henkiloauto-tulo-asfaltilla-a-car-approaching-stopping-shutting-down-lada-1500-combi-a-1981-model.wav','horn':'Car Horn.wav','horn2cv':'WWS CITROEN2CV6Charlestonhorn.ogg','hornnsu':'WWS CarPrinzNSU1200C8211horn.ogg','cattle':'WWS Cattleshed.ogg','sheep':'Sheep bleating.ogg','gull1':'Gull 1.ogg','gull2':'Gull 2.ogg','gulls':'Gulls above the street at dawn.ogg','blackbird':'Turdus merula 2.ogg','penguin':'20091121 Little Penguin calls at St Kilda Breakwater.ogg','scrap':'WWS Emptyingsteelscrapfromatruck.ogg','cabinet':'Metal cabinet door jarring.ogg','splash':'Bathtub water splashes.ogg','pebble':'On a pebble beach.ogg','wind':'帕卡颱風逼近下的風聲.ogg','cheer':'Clapping hurray.ogg'}
def op(u):
    for n in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
        except Exception as e: err=e; time.sleep(120*(n+1))
    raise err
strip=lambda s:re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',s or ''))).strip()
M={}
for k,t in W.items():
    d=json.loads(op('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',titles='File:'+t,prop='imageinfo',iiprop='url|size|extmetadata'))))
    i=list(d['query']['pages'].values())[0]['imageinfo'][0]; m=i['extmetadata']; g=lambda x:strip(m.get(x,{}).get('value'))
    assert i['url'].startswith('https://upload.wikimedia.org/'); assert 'SA' not in g('LicenseShortName')
    f=f'{OUT}/{k}'+os.path.splitext(t)[1]
    new = not os.path.exists(f)
    if new:
        b=op(i['url']); open(f,'wb').write(b); time.sleep(45)
    M[k]=dict(title=t,license=g('LicenseShortName'),licurl=g('LicenseUrl'),artist=g('Artist')[:160],credit=g('Credit')[:200],page=i['descriptionurl'],desc=g('ImageDescription')[:500],ok=os.path.getsize(f)==i['size'])
    print(k,M[k]['license'],'|',M[k]['artist'],'|',M[k]['credit'][:80],'|',M[k]['desc'][:260],'| size ok',M[k]['ok'],flush=True)
json.dump(M,open(OUT+'/../meta.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
