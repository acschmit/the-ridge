"""Build the static headline index. Requires Python 3.11+ and curl."""
import concurrent.futures, html, json, re, subprocess, xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo
CHICAGO=ZoneInfo("America/Chicago")
from email.utils import parsedate_to_datetime
from pathlib import Path

OUT = Path(__file__).parent / 'public/news.json'
PLACES = {'morgan-park':'Morgan Park','beverly':'Beverly Hills','mt-greenwood':'Mount Greenwood','blue-island':'Blue Island'}
FEEDS = {
    'villager':'https://bapa.org/the-villager/',
    'openings':'https://bapa.org/?s=grand+opening',
    'spotlight':'https://bapa.org/category/business-spotlight/',
    'review':'https://www.beverlyreview.net/search/?f=rss&t=article&c=news*&s=start_time&sd=desc',
    'dining':'https://patch.com/illinois/beverly-mtgreenwood/restaurants-bars',
    'business':'https://patch.com/illinois/beverly-mtgreenwood/business',
    'patch':'https://patch.com/illinois/beverly-mtgreenwood',
    **{slug:f'https://abc7chicago.com/place/{slug}/' for slug in PLACES}
}

def areas(text):
    patterns = (r'\bmorgan park\b|\bbpmp\b',r'\bbeverly\b|dan ryan woods|rainbow cone',r'\bm(?:oun)?t\.? greenwood',r'\bblue island\b')
    return [name for name, pattern in zip(PLACES.values(),patterns) if re.search(pattern,text,re.I)]

def story(source,title,url,date,image,tags):
    if not url.startswith('https://'):
        raise ValueError('Invalid story link')
    return dict(source=source,title=html.unescape(title).strip(),url=url,
                date=date.astimezone(timezone.utc).isoformat(),image=image or '',areas=tags)

def parse(key, body):
    if key in ('villager','spotlight','openings'):
        for part in body.split('<article ')[1:]:
            card=part.split('</article>')[0]
            link=re.search(r'elementor-post__title">\s*<a href="(https://bapa.org/[^"]+)"[^>]*>(.*?)</a>',card,re.S)
            date=re.search(r'elementor-post-date">\s*([^<]+)',card)
            if not link or not date: continue
            pic=re.search(r'(?:data-)?src="(https://bapa.org/wp-content/uploads/[^"]+)"',card)
            title=clean(link[2])
            published=datetime.strptime(date[1].strip(),'%B %d, %Y').replace(tzinfo=CHICAGO)
            if key=='openings' and (datetime.now(CHICAGO)-published).days>540: continue
            entry=story('The Villager',title,link[1],published,html.unescape(pic[1]) if pic else '',
                        areas(title) or ['Beverly Hills','Morgan Park'])
            if key=='spotlight' or 'category-business-spotlight' in card: entry['business']=True
            if key=='openings' and ('business-beat' in link[1] or 'adorned-by-m' in link[1]):
                entry['reportedOpening']=True
            yield entry
    elif key == 'review':
        for item in ET.fromstring(body).iter('item'):
            title=item.findtext('title')
            pic=item.find('enclosure')
            yield story('The Beverly Review',title,item.findtext('link'),
                        parsedate_to_datetime(item.findtext('pubDate')),
                        pic.get('url') if pic is not None else '',
                        areas(title+' '+item.findtext('description','')))
    elif key in ('business','dining'):
        for m in re.finditer(r'\{"type":"article","id":',body):
            article=json.JSONDecoder().raw_decode(body,m.start())[0]
            path=article.get('canonicalUrl','')
            if not path.startswith('/illinois/beverly-mtgreenwood/'): continue
            title=article['title']
            summary=article.get('summary') or ''
            images=article.get('images') or []
            entry=story('Patch',title,'https://patch.com'+path,datetime.fromisoformat(article['created']),
                        images[0]['url'] if images else '',areas(title+' '+summary))
            entry['business']=True
            entry['reportedOpening']=bool(OPENING.search(summary) and not re.search('close|closing',title,re.I))
            yield entry
    elif key == 'patch':
        for part in re.split('<time dateTime="', body)[1:]:
            card=re.match(r'([^"]+)".*?</time></h6><h2[^>]*><a [^>]*title="([^"]+)" href="(/illinois/beverly-mtgreenwood/[^"]+)"',part,re.S)
            if not card: continue
            date,title,path=card.groups()
            img=re.search(r'Card__ThumbnailImage[^>]*src="(https://[^"]+)"',part)
            desc=re.search(r'Card__Description">([^<]+)',part)
            yield story('Patch',title,'https://patch.com'+path,datetime.fromisoformat(date),
                        html.unescape(img[1]) if img else '',areas(title+' '+(desc[1] if desc else '')))
    else:
        label={'mt-greenwood':'Mt. Greenwood','beverly':'Beverly'}.get(key, PLACES[key])
        section=body.split('"section":{"header":{"title":"'+label+'"',1)[1]
        block=json.JSONDecoder().raw_decode(section.split('"blocks":',1)[1])[0][0]
        for card in [block.get('mainCard'),*block['cards']]:
            if not card or not card.get('date') or not card.get('link','').startswith('https://abc7chicago.com/'): continue
            yield story('ABC7 Chicago',card['headline'],card['link'],datetime.fromisoformat(card['date']),
                        (card.get('image') or {}).get('crop16x9',{}).get('url'),[PLACES[key]])

CALENDARS={'BAPA':'https://bapa.org/events/','Blue Island Chamber':'https://blueislandchamber.org/meetings/'}
LINES={code:'https://transitapp.com/en/region/chicago/metra/commuter-rail-'+code.lower() for code in ['RI','ME']}
OPENING=re.compile(r"\b(?:grand opening|soft opening|ribbon[- ]cutting|opens|opening soon|to open|now open|opened|opens doors|welcome to the neighborhood|coming soon|new (?:restaurant|café|cafe|bakery|store|shop|brewery|eatery|pizzeria|bar|business))\b",re.I)
BREAKING=re.compile(r'\b(?:breaking|evacuat\w+|shelter.in.place|missing (?:child|teen|person)|amber alert|lockdown|tornado warning|flash flood warning|shooting|shot|fatal crash|train derailment|house fire|building fire|major fire|gas leak|boil water|road closed|power outage)\b',re.I)

def clean(text):
    return ' '.join(html.unescape(re.sub('<[^>]*>','',text)).split())

def calendar(key,body):
    if key=='BAPA':
        for part in body.split('<h1 ')[1:]:
            title=clean(part.split('>',1)[1].split('</h1>')[0])
            date=re.search(r'([A-Z][a-z]+ \d{1,2}, 20\d\d)',clean(part.split('</h1>')[-1]))
            link=re.search(r'href="(https://bapa.org/[^"]+)"',part)
            if date and link:
                yield title,datetime.strptime(date[1],'%B %d, %Y'),link[1],['Beverly Hills','Morgan Park']
    else:
        year=None
        for raw in re.findall(r'<p>(.*?)</p>',body,re.S):
            line=clean(raw)
            if re.fullmatch('20[0-9]{2}',line): year=line
            match=re.match(r'([A-Za-z]+ \d{1,2}) [–—-] (.+)',line)
            if match and year and 'Board Meeting' not in line:
                yield match[2],datetime.strptime(match[1]+' '+year,'%B %d %Y'),CALENDARS[key],['Blue Island']

def metra(key,body):
    # Transit includes other lines in the same document. Match the route explicitly.
    text=body.replace(r'\"','"')
    for m in re.finditer(r'\{"alerts":',text):
        try: route=json.JSONDecoder().raw_decode(text,m.start())[0]
        except ValueError: continue
        if route.get('route_short_name')!=key or route.get('route_network_name')!='Metra': continue
        result=[]
        for notice in route['alerts']:
            ends=[p.get('end') for p in notice.get('active_periods',[])]
            if ends and all(ends) and max(ends)<datetime.now().timestamp(): continue
            result.append(dict(title=notice['title'],detail=notice.get('description',''),end=max(ends) if ends and all(ends) else None))
        return result
    raise ValueError('Missing Metra route')

def fetch(key):
    try:
        url=(FEEDS|CALENDARS|LINES)[key]
        raw=subprocess.check_output(['curl','-fsSL','--compressed','--proto','=https','--max-time','25',url]).decode()
        if key in LINES:
            items=metra(key,raw)
        elif key in CALENDARS:
            items=[dict(source=key,title=t,date=d.replace(hour=12,tzinfo=CHICAGO).isoformat(),url=u,areas=a,event=True)
                   for t,d,u,a in calendar(key,raw)]
        else: items=list(parse(key,raw))
        if not items and key not in LINES: raise ValueError('No entries')
        if key in ('business','dining'):
            cutoff=(datetime.now(timezone.utc)-timedelta(days=540)).isoformat()
            items=[s for s in items if s['date']>=cutoff and (s['areas'] or s['reportedOpening'] or OPENING.search(s['title']))]
        print(key,len(items))
        return items
    except Exception as error:
        print(key,error)
        return None

def main():
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    keys=list(FEEDS|CALENDARS|LINES)
    # Limit checks of slower-changing calendars and category pages.
    now=datetime.now(timezone.utc)
    checked=old.get('checked',{})
    due=[]
    results={}
    for k in keys:
        minutes=360 if k in CALENDARS or k in ('spotlight','openings','villager','dining','business') else 60 if k=='review' else 0
        if k in checked and now-datetime.fromisoformat(checked[k])<timedelta(minutes=minutes):
            results[k]=[e for e in old.get('events',[]) if e['source']==k] if k in CALENDARS else []
        else: due.append(k)
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        results.update(zip(due,pool.map(fetch,due)))
    for k in due:
        if results[k] is not None: checked[k]=now.isoformat()
    if not any(results.values()): raise SystemExit('No feeds available, retaining previous index')
    now=datetime.now(timezone.utc)
    previous=old.get('items',[])
    stories={}
    for item in [s for k in FEEDS for s in results[k] or []]+previous:
        existing=stories.setdefault(item['url'],item)
        existing['areas']=sorted(set(existing['areas']+item['areas']))
        if item.get('reportedOpening'): existing['reportedOpening']=True
        if item.get('business'): existing['business']=True
    ordered=sorted(stories.values(),key=lambda s:s['date'],reverse=True)
    kept=ordered[:100]
    for place in PLACES.values():
        for item in [s for s in ordered if place in s['areas']][:10]:
            if item not in kept: kept.append(item)
    for item in ordered:
        title=item['title']
        item['opening']=bool(item.get('reportedOpening') or OPENING.search(title) and not re.search(r'open (house|enrollment|registration|gym|mic|meeting|call)|applications|season opener|opens (the )?season|sign.up|tickets',title,re.I))
        item['breaking']=bool(BREAKING.search(title) and item['areas'])
        if (item['opening'] or item.get('business')) and item not in kept and datetime.fromisoformat(item['date'])>now-timedelta(days=540):
            kept.append(item)
    events=[]
    for key in CALENDARS:
        batch=results[key] or [s for s in old.get('events',[]) if s['source']==key]
        events.extend(s for s in batch if s['date'][:10]>=now.astimezone(CHICAGO).date().isoformat())
    rail={k:dict(checked=now.isoformat(),notices=results[k]) if results[k] is not None else
          old.get('rail',{}).get(k) for k in LINES}
    data=dict(updated=now.isoformat(),checked=checked,failed=[k for k in keys if results[k] is None],
              events=sorted(events,key=lambda e:e['date']),rail=rail,
              items=sorted(kept,key=lambda s:s['date'],reverse=True))
    temp=OUT.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2))
    temp.replace(OUT)

if __name__=='__main__': main()
