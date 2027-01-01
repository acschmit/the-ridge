"""Build the static headline index. Requires Python 3.11+ and curl."""
import concurrent.futures, html, json, re, subprocess, xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

OUT = Path(__file__).parent / 'public/news.json'
PLACES = {'morgan-park':'Morgan Park','beverly':'Beverly Hills','mt-greenwood':'Mount Greenwood','blue-island':'Blue Island'}
FEEDS = {
    'review':'https://www.beverlyreview.net/search/?f=rss&t=article&c=news*&s=start_time&sd=desc',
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
    if key == 'review':
        for item in ET.fromstring(body).iter('item'):
            title=item.findtext('title')
            pic=item.find('enclosure')
            yield story('The Beverly Review',title,item.findtext('link'),
                        parsedate_to_datetime(item.findtext('pubDate')),
                        pic.get('url') if pic is not None else '',
                        areas(title+' '+item.findtext('description','')))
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

def fetch(key):
    try:
        raw=subprocess.check_output(['curl','-fsSL','--compressed','--proto','=https','--max-time','25',FEEDS[key]])
        items=list(parse(key,raw.decode()))
        if not items: raise ValueError('No headlines')
        print(key,len(items))
        return items
    except Exception as error:
        print(key,error)
        return []

def main():
    previous=json.loads(OUT.read_text())['items'] if OUT.exists() else []
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        batches=list(pool.map(fetch,FEEDS))
    if not any(batches): raise SystemExit('No feeds available, retaining previous index')
    stories={}
    for item in [s for batch in batches for s in batch]+previous:
        existing=stories.setdefault(item['url'],item)
        existing['areas']=sorted(set(existing['areas']+item['areas']))
    ordered=sorted(stories.values(),key=lambda s:s['date'],reverse=True)
    # Preserve coverage for quieter places when trimming the archive.
    kept=ordered[:100]
    for place in PLACES.values():
        for item in [s for s in ordered if place in s['areas']][:10]:
            if item not in kept: kept.append(item)
    data=dict(updated=datetime.now(timezone.utc).isoformat(),failed=[k for k,b in zip(FEEDS,batches) if not b],
              items=sorted(kept,key=lambda s:s['date'],reverse=True))
    temp=OUT.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2))
    temp.replace(OUT)

if __name__=='__main__': main()
