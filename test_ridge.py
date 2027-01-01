import json, unittest, base64
from datetime import datetime, timedelta, timezone
from unittest.mock import patch
from refresh import parse,calendar,metra,BREAKING,OPENING
from notify import select,send

class RidgeTest(unittest.TestCase):
    def test_multiple_dates(self):
        result=list(calendar('Blue Island Chamber','<p>2027</p><p>May 1 – Music Fest</p><p>June 1 – Music Fest</p>'))
        self.assertEqual(len(result),2)
        self.assertNotEqual(result[0][1],result[1][1])

    def test_line_isolation(self):
        page=json.dumps([{'alerts': [dict(title='Other')],'route_network_name':'Metra','route_short_name':'ME'},
                         {'alerts': [],'route_network_name':'Metra','route_short_name':'RI'}])
        self.assertEqual(metra('RI',page),[])
        with self.assertRaises(ValueError): metra('RI','missing')

    def test_headlines(self):
        self.assertTrue(OPENING.search('New restaurant opens in Blue Island'))
        self.assertTrue(BREAKING.search('Morgan Park house fire'))
        self.assertFalse(BREAKING.search('Community festival returns this summer'))

    def test_dedupe(self):
        now=datetime.now(timezone.utc)
        def item(url,age): return dict(url=url,date=(now-timedelta(hours=age)).isoformat(),breaking=True)
        prior=item('one',2)
        new=item('two',1)
        self.assertEqual(select({'items':[prior]},{'items':[prior,new,item('old',9)]},now),[new])

    def test_push(self):
        import requests
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.serialization import Encoding,PublicFormat
        enc=lambda b:base64.urlsafe_b64encode(b).decode().rstrip('=')
        vapid=ec.generate_private_key(ec.SECP256R1())
        receiver=ec.generate_private_key(ec.SECP256R1()).public_key()
        data=dict(key=enc(vapid.private_numbers().private_value.to_bytes(32,'big')),
                  subscription=dict(endpoint='https://web.push.apple.com/test',
                  keys=dict(auth=enc(b'0'*16),p256dh=enc(receiver.public_bytes(Encoding.X962,PublicFormat.UncompressedPoint)))))
        with patch.object(requests.sessions.Session,'send') as mock:
            mock.return_value.status_code=201
            send(base64.b64encode(json.dumps(data).encode()),{'title':'Sample alert'})
            request=mock.call_args.args[0]
            self.assertIn('Authorization',request.headers)
            self.assertNotIn(b'Sample alert',request.body)
