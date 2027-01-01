"""Send only recent, newly indexed local alerts. Never log subscription data."""
import base64, json, os, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit

def select(previous, current, now):
    seen={s['url'] for s in previous['items']}
    return [s for s in current['items'] if s.get('breaking') and s['url'] not in seen
            and now-timedelta(hours=6)<=datetime.fromisoformat(s['date'])<=now]

def send(code,payload):
    from pywebpush import webpush
    data=json.loads(base64.b64decode(code,validate=True))
    sub=data['subscription']
    target=urlsplit(sub['endpoint'])
    if target.scheme!='https' or target.netloc not in {
        'web.push.apple.com','fcm.googleapis.com','updates.push.services.mozilla.com'}:
        raise ValueError('Unsupported push service')
    webpush(subscription_info=sub,data=json.dumps(payload),vapid_private_key=data['key'],
            vapid_claims={'sub':'https://acschmit.github.io'},ttl=1800,timeout=15)

def main():
    code=os.getenv('RIDGE_PUSH')
    if not code: return
    previous=json.loads(Path(sys.argv[1]).read_text())
    current=json.loads(Path('public/news.json').read_text())
    matches=select(previous,current,datetime.now(timezone.utc))
    if os.getenv('TEST_PUSH')=='true':
        send(code,dict(title='The Ridge · Test',body='Breaking news notifications are connected.'))
    if matches:
        first=matches[0]
        send(code,dict(title='The Ridge · '+first['source'],body=first['title'],url=first['url']))
    print('Notification check complete.')

if __name__=='__main__':
    try: main()
    except Exception:
        # Push exceptions can embed the private endpoint and request headers.
        print('::warning::Push failed. Recheck RIDGE_PUSH or reconnect the device.')
        sys.exit(1)
