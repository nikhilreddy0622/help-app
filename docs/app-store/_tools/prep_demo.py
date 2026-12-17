"""Prepare LOCAL demo data for App Store screenshots. Talks only to localhost:4100 (local demo DB)."""
import json, re, sys, time, urllib.request
from pathlib import Path
API = 'http://localhost:4100/api/v1'
LOG = Path(sys.argv[1])

def call(method, path, body=None, tok=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'content-type': 'application/json', **({'authorization': f'Bearer {tok}'} if tok else {})})
    try:
        with urllib.request.urlopen(req) as r: return json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        print('HTTP', e.code, path, e.read()[:300]); raise

def login(phone):
    since = len(LOG.read_bytes())
    call('POST', '/auth/otp/request', {'phone': phone})
    for _ in range(40):
        txt = re.sub(r'\x1b\[[0-9;]*m', '', LOG.read_bytes()[since:].decode(errors='ignore'))
        m = re.findall(rf'DEV OTP for \{phone}: (\d{{6}})', txt)
        if m: break
        time.sleep(0.25)
    d = call('POST', '/auth/otp/verify', {'phone': phone, 'code': m[-1], 'platform': 'ios'})['data']
    return d['tokens']['accessToken'], d['me']

pro_tok, pro = login('+919000000202')
mine = call('GET', '/providers/me', tok=pro_tok)['data']
print('pro', mine['slug'])
creds = call('GET', '/providers/me/credentials', tok=pro_tok)['data']
for c in creds: call('DELETE', f"/providers/me/credentials/{c['id']}", tok=pro_tok)
for body in [
    {'kind': 'CERTIFICATE', 'title': 'Advanced Carpentry and Joinery', 'issuer': 'National Skill Development Corporation', 'issuedOn': '2021-06', 'credentialId': 'NSDC-CJ-48213', 'description': 'Modular furniture, wardrobes and kitchen cabinets.'},
    {'kind': 'MEDAL', 'title': 'Best Craftsperson, Bengaluru', 'issuer': 'Karnataka Woodworkers Guild', 'issuedOn': '2023-01'},
    {'kind': 'ACHIEVEMENT', 'title': '500+ homes furnished', 'issuedOn': '2024-08', 'description': 'Kitchens, wardrobes and repairs across south Bengaluru.'},
    {'kind': 'CERTIFICATE', 'title': 'Workplace Safety Level 2', 'issuer': 'ITI Bengaluru', 'issuedOn': '2019-03', 'expiresOn': '2027-03'},
]:
    call('POST', '/providers/me/credentials', body, tok=pro_tok)
print('credentials ok')

cust_tok, cust = login('+919000000101')
conv = call('POST', '/conversations', {'providerId': mine['id'], 'message': 'Hi Anita, can you fix a wardrobe door this Saturday?'}, tok=cust_tok)['data']
cid = conv['id'] if 'id' in conv else conv['conversation']['id']
call('POST', f'/conversations/{cid}/messages', {'body': 'Hello! Yes, Saturday 11 am works. Is it a sliding door or hinged?'}, tok=pro_tok)
call('POST', f'/conversations/{cid}/messages', {'body': 'Hinged, the top hinge is loose. Around 6 feet tall.'}, tok=cust_tok)
call('POST', f'/conversations/{cid}/messages', {'body': 'Got it. I will bring new hinges. Should take under an hour.'}, tok=pro_tok)
Path(sys.argv[2]).write_text(json.dumps({'slug': mine['slug'], 'conversationId': cid}))
print('conversation', cid)
