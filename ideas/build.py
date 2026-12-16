import json,subprocess,colorsys,os
m=json.load(open('collections/manifest.json'))
child={'strangers-pets','stranger-days','strange-occurances','strange-punks','stranger-danger'}
def cols(f):
    b=subprocess.run(['ffmpeg','-v','fatal','-i',f,'-vf','scale=44:44','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    px=[tuple(b[i:i+3]) for i in range(0,len(b)-2,3)]
    def sc(p):
        h,s,v=colorsys.rgb_to_hsv(*[x/255 for x in p]); return s*(v**.8)
    a=max(px,key=sc); far=lambda p:sum((x-y)**2 for x,y in zip(p,a))
    k=sorted(px,key=lambda p:sum(p)); return ['#%02x%02x%02x'%c for c in (a,k[len(k)//8],k[-len(k)//12])]
T=json.load(open('art/covers/thumbs.json'))
out=[]
def add(id,title,chain,year,n,link,buy,loop=None):
    f=f'art/covers/{id}.jpg'; out.append(dict(id=id,title=title,chain=chain,year=year,n=n,link=link,buy=buy,loop=f'art/loops/{id}.mp4' if os.path.exists(f'art/loops/{id}.mp4') else None,t=T.index(id),c=cols(f)))
add('trollbox','Trollbox','ordinals',2026,2222,'https://trollbox.strangersolemn.art','')
add('strange-tv','Strange TV','ordinals',2026,300,'https://strangetv.strangersolemn.art','')
for c in m:
    if c['id'] in child or c['chain'] not in('ordinals','ethereum'): continue
    p=json.load(open(f"collections/{c['id']}.json"))['pieces']
    loop=next((q.get('loop') or q.get('preview') for q in p if q.get('loop') or q.get('preview')),None)
    n={'the-ord-lot':100}.get(c['id'],c.get('supply') or len(p))
    add(c['id'],c['title'],c['chain'],c['year'],n,f"../sites/main/work.html?c={c['id']}",next(iter((c.get('marketplaces')or{}).values()),'') or c.get('galleryUrl',''),loop)
order=['the-ord-lot','trollbox','strange-tv','btc-editions','frontrun','renascent']
out.sort(key=lambda x:(-x['year'],order.index(x['id']) if x['id'] in order else 9))
open('ideas/data.js','w').write('window.W='+json.dumps(out)+';window.TN='+str(len(T))+';')
for o in out: print(o['title'],o['year'],o['n'],o['c'],o['loop'])
