"""Capture iOS app screens from the LOCAL demo stack (Expo web :8083 -> API :4100, local DB). Never production.
Usage: python capture.py <api-log> <demo.json> <out-dir> [only...]"""
import json, re, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

LOG, DEMO, OUT = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text()), Path(sys.argv[3])
ONLY = set(sys.argv[4:])
OUT.mkdir(parents=True, exist_ok=True)
BASE = 'http://localhost:8083'

def settle(page, ms=1800):
    page.wait_for_load_state('networkidle'); page.wait_for_timeout(ms)

def shot(page, name, ms=1800):
    if ONLY and name not in ONLY: return
    settle(page, ms)
    # hide the browser-preview-only developer warning toast (not present on iPhone)
    loc = page.get_by_text(re.compile('not supported on'))
    for i in range(loc.count()):
        loc.nth(i).evaluate('''el => { let n = el; for (let k = 0; k < 14 && n; k++) { if (n.nodeType === 1) { const st = getComputedStyle(n); if (st.position === 'fixed' || st.position === 'absolute') n.style.visibility = 'hidden'; } n = n.parentNode || n.host; } }''')
    page.wait_for_timeout(200)
    page.screenshot(path=str(OUT / f'{name}.png')); print('shot', name)

def nav(page, path, name=None, ms=2500):
    # client-side navigation keeps the in-memory session (web has no secure storage)
    page.evaluate(f"(() => {{ window.history.pushState({{}}, '', '{path}'); window.dispatchEvent(new PopStateEvent('popstate')); }})()")
    if name: shot(page, name, ms)
    else: settle(page, ms)

def otp_for(phone, since):
    for _ in range(40):
        txt = re.sub(r'\x1b\[[0-9;]*m', '', LOG.read_bytes()[since:].decode(errors='ignore'))
        m = re.findall(rf'DEV OTP for \+91{phone}: (\d{{6}})', txt)
        if m: return m[-1]
        time.sleep(0.25)
    raise RuntimeError('no OTP')

def sign_in(page, phone):
    page.goto(BASE + '/auth/phone'); settle(page, 1500)
    page.get_by_placeholder('98765 43210').click(); page.keyboard.type(phone, delay=30)
    since = len(LOG.read_bytes())
    page.get_by_text('Send code', exact=True).click()
    code = otp_for(phone, since); page.wait_for_timeout(1200)
    page.keyboard.type(code); settle(page, 3000)

def scroll_to_text(page, text, offset=90):
    page.get_by_text(text, exact=True).first.evaluate(f'''el => {{
      let n = el; while (n && !(n.scrollHeight > n.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement;
      const r = el.getBoundingClientRect(); if (n) n.scrollTop += r.top - {offset};
    }}''')

with sync_playwright() as p:
    browser = p.chromium.launch(channel='msedge', headless=True, args=['--host-resolver-rules=MAP i.pravatar.cc 127.0.0.1', '--hide-scrollbars'])
    def ctx():
        return browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True,
                                   user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
                                   geolocation={'latitude': 12.9352, 'longitude': 77.6245}, permissions=['geolocation'], locale='en-IN')

    # ---- customer ----
    c = ctx(); page = c.new_page()
    page.goto(BASE + '/'); settle(page, 3000)
    shot(page, 'home', 2500)
    page.get_by_text('Carpenter', exact=True).first.click(); shot(page, 'category', 3000)
    nav(page, f"/provider/{DEMO['slug']}", 'profile', 3500)
    try:
        scroll_to_text(page, 'Certificates and awards'); shot(page, 'profile-credentials', 1500)
    except Exception as e: print('no credentials section', e)
    nav(page, '/explore', 'explore', 3500)
    page.goto(BASE + '/auth/welcome'); shot(page, 'welcome', 2000)
    sign_in(page, '9000000101')
    nav(page, f"/chat/{DEMO['conversationId']}", 'chat', 3000)
    nav(page, '/account/linked', 'linked', 2000)
    nav(page, '/account/legal', 'legal', 1500)
    c.close()

    # ---- professional ----
    c = ctx(); page = c.new_page()
    sign_in(page, '9000000202')
    nav(page, '/profile')
    page.get_by_text('Switch to professional mode').first.click(); settle(page, 3000)
    nav(page, '/dashboard', 'pro-dashboard', 3000)
    nav(page, '/credentials', 'pro-credentials', 2500)
    nav(page, '/p-profile', 'pro-profile', 2500)
    nav(page, '/p-settings', 'pro-settings', 2000)
    nav(page, '/subscription', 'pro-plan', 2000)
    nav(page, '/onboarding?section=plan', 'pro-onboarding-review', 3000)
    c.close()
    browser.close()
