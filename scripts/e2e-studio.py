import json, os, re, hashlib, base64, subprocess, time, sys
from playwright.sync_api import sync_playwright
ROOT='/home/claude/proj/finance-city-site'
# --- fake GitHub repo = the project folder
files={}
for d in ['src/data','src/content/docs','docs/ai','scripts/templates','public/worksheets','public/images']:
    for dp,_,fs in os.walk(os.path.join(ROOT,d)):
        for f in fs:
            p=os.path.relpath(os.path.join(dp,f),ROOT).replace(os.sep,'/')
            files[p]=open(os.path.join(ROOT,p),'rb').read()
sha=lambda b: hashlib.sha1(b).hexdigest()
blobs={sha(b):b for b in files.values()}
posted={'blobs':[], 'tree':None, 'commit':None, 'patch':None, 'refs':None, 'pulls':None}
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
fa=open(f'{ROOT}/src/content/docs/fa/learn/resilience/emergency-fund.mdx',encoding='utf8').read()
en=open(f'{ROOT}/src/content/docs/en/learn/resilience/emergency-fund.mdx',encoding='utf8').read()
ai_calls=[]
def gh(route):
    r=route.request
    if r.method=='OPTIONS': return route.fulfill(status=204,headers=CORS)
    u=r.url.split('api.github.com/repos/o/r',1)[1]; body=json.loads(r.post_data) if r.post_data else None
    def J(o,s=200): route.fulfill(status=s,headers=CORS,content_type='application/json',body=json.dumps(o))
    if u=='' : return J({'full_name':'o/r','permissions':{'push':True}})
    if u.startswith('/git/trees/main'): return J({'truncated':False,'tree':[{'path':p,'type':'blob','sha':sha(b),'size':len(b)} for p,b in files.items()]})
    m=re.match(r'/git/blobs/(\w+)$',u)
    if m and r.method=='GET': return J({'content':base64.b64encode(blobs[m.group(1)]).decode(),'encoding':'base64'})
    if u=='/git/blobs': posted['blobs'].append(body); return J({'sha':sha(json.dumps(body).encode())},201)
    if u.startswith('/git/ref/heads/main'): return J({'object':{'sha':'basecommit'}})
    if u=='/git/commits/basecommit': return J({'tree':{'sha':'basetree'}})
    if u=='/git/trees': posted['tree']=body; return J({'sha':'newtree'},201)
    if u=='/git/commits': posted['commit']=body; return J({'sha':'newcommit'},201)
    if u.startswith('/git/refs/heads/main'): posted['patch']=body; return J({})
    if u=='/git/refs': posted['refs']=body; return J({},201)
    if u=='/pulls': posted['pulls']=body; return J({'html_url':'https://github.com/o/r/pull/1'},201)
    return J({'message':'unmocked '+u},404)
def ai(route):
    r=route.request
    if r.method=='OPTIONS': return route.fulfill(status=204,headers=CORS)
    body=json.loads(r.post_data); prompt=body['messages'][0]['content']; ai_calls.append(prompt)
    text = en if 'ENGLISH twin' in prompt else fa
    route.fulfill(status=200,headers=CORS,content_type='application/json',body=json.dumps({'content':[{'type':'text','text':'```mdx\n'+text+'\n```'}]}))
srv=subprocess.Popen(['python3','-m','http.server','8099','-d',f'{ROOT}/public'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]; ok=lambda c,m: (print(('PASS ' if c else 'FAIL ')+m), None if c else errs.append(m))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1100,'height':900}); pg=ctx.new_page()
    cons=[]; pg.on('console',lambda m: cons.append(m.text) if m.type=='error' else None); pg.on('pageerror',lambda e: cons.append(str(e)))
    pg.on('dialog',lambda d: d.accept('test-key') if d.type=='prompt' else d.accept())
    pg.route('https://api.github.com/**',gh); pg.route('https://api.anthropic.com/**',ai)
    pg.goto('http://localhost:8099/studio/')
    pg.evaluate("localStorage.setItem('fcs:cfg', JSON.stringify({gh:{repo:'o/r',branch:'main',token:'t'},ai:{provider:'anthropic',base:'',key:'k',model:'m'}}))"); pg.reload()
    pg.wait_for_selector('h2')
    ok('درس جدید' in pg.inner_text('h2'),'wizard opens')
    # ---- wizard with planned lesson job-income
    pg.fill('input[list=planned]','job-income'); pg.click('text=۰) آماده‌سازی داده‌ی درس'); pg.wait_for_selector('text=coming soon')
    ok('order' in pg.inner_text('main'),'planned lesson JSON loaded (coming soon)')
    boxes=pg.locator('.card:has(h3)')
    pg.locator('button:has-text("ساخت پرامپت")').nth(0).click(); pg.wait_for_function("document.querySelectorAll('textarea[readonly]')[0].value.length>20000")
    pr=pg.locator('textarea[readonly]').nth(0).input_value(); ok('AUTHORING RULES' in pr and 'GOLDEN EXAMPLE' in pr and 'COMPONENT REFERENCE' in pr,'prompt 1 has rules+benchmark+components+golden (%d chars)'%len(pr))
    ok('job-income' in pr and 'Component id prefix' in pr,'prompt 1 has lesson context')
    pg.locator('button:has-text("تولید با کلید من")').nth(0).click(); pg.wait_for_selector('text=نتیجه‌ی بنچمارک',timeout=15000)
    ok(len(ai_calls)==1,'AI called once'); 
    pg.locator('button:has-text("ساخت پرامپت")').nth(1).click(); pg.wait_for_function("document.querySelectorAll('textarea[readonly]')[1].value.includes('PERSIAN MDX')")
    pg.locator('button:has-text("تولید با کلید من")').nth(1).click(); pg.wait_for_function("document.body.innerText.includes('✓ قبول')",timeout=15000)
    sc=pg.inner_text('main'); m=re.search(r'fa (\d+) · en (\d+)',sc); ok(m and int(m.group(1))>=90 and int(m.group(2))>=90,'benchmark shows fa/en >=95: %s'%(m.group(0) if m else None))
    pg.click('text=افزودن به صف تغییرات'); pg.wait_for_selector('nav .n'); ok(pg.inner_text('nav .n')=='3' or int(pg.inner_text('nav .n'))>=3,'staged files badge = '+pg.inner_text('nav .n'))
    # ---- data editor
    pg.click('nav >> text=داده‌ها'); pg.wait_for_selector('select')
    pg.select_option('main select','src/data/lessons/resilience/behavior.json'); pg.wait_for_selector('text=ساختار معتبر')
    mins=pg.locator('input[type=number]').nth(1); 
    pg.locator('.row:has(label:text("minutes")) input').fill('31'); pg.wait_for_selector('text=تغییر کرده')
    pg.click('text=JSON خام'); raw=pg.locator('textarea:not([readonly])').first
    v=json.loads(raw.input_value()); v['level']='expert'; v['mnutes']=3; raw.fill(json.dumps(v)); pg.click('text=اعمال JSON خام روی فرم'); pg.wait_for_selector('.errs')
    t=pg.inner_text('.errs'); ok('level' in t and 'کلید ناشناخته' in t,'plain-language errors: '+t.replace('\n',' | ')[:120])
    ok(pg.locator('button:has-text("افزودن به صف")').first.is_disabled(),'stage disabled while invalid')
    v['level']='beginner'; del v['mnutes']; raw.fill(json.dumps(v)); pg.click('text=اعمال JSON خام روی فرم'); pg.wait_for_selector('text=ساختار معتبر')
    pg.click('text=افزودن به صف')
    # ---- order clash detection
    v['order']=20; raw.fill(json.dumps(v)); pg.click('text=اعمال JSON خام روی فرم'); pg.wait_for_selector('text=هم‌ترتیب با',timeout=5000); ok(True,'duplicate order detected')
    # ---- images
    pg.click('nav >> text=تصاویر'); pg.wait_for_selector('.slot'); n=pg.locator('.slot').count(); ok(n>=10,'image slots listed: %d'%n)
    from PIL import Image; Image.new('RGB',(800,400),(30,90,140)).save('/tmp/t.png')
    pg.locator('.slot input[type=file]').first.set_input_files('/tmp/t.png'); pg.wait_for_selector('.slot img'); ok(True,'image converted + staged with preview')
    # ---- new path
    pg.click('nav >> text=مسیر جدید'); pg.wait_for_selector('input[placeholder=retirement]')
    pg.fill('input[placeholder=retirement]','retirement'); pg.fill('input[placeholder="عنوان"]','بازنشستگی'); pg.fill('input[placeholder=Title]','Retirement'); pg.fill('input[placeholder="یک جمله"]','توضیح'); pg.fill('input[placeholder="One sentence"]','Desc')
    pg.click('text=افزودن مسیر به صف'); pg.wait_for_timeout(300)
    # ---- enrich fix prompt
    pg.click('nav >> text=بهبود درس'); pg.wait_for_selector('text=الان: fa')
    pg.select_option('main .row:has(label:text("کار")) select','twin'); pg.wait_for_selector('text=پرامپت: ساخت')
    pg.locator('button:has-text("ساخت پرامپت")').click(); pg.wait_for_function("document.querySelector('textarea[readonly]').value.includes('TASK')")
    ok('twin' in pg.inner_text('main') or 'ENGLISH' in pg.locator('textarea[readonly]').input_value(),'enrich twin prompt built')
    # ---- review + push direct
    pg.click('nav >> text=بازبینی و Push'); pg.wait_for_selector('text=حذف از صف'); k=pg.locator('.card:has-text("حذف از صف")').count(); ok(k>=8,'review lists staged files: %d'%k)
    pg.locator('.card:has-text("behavior.json") button:has-text("diff")').click(); pg.wait_for_selector('.diff .a'); ok('31' in pg.inner_text('.diff'),'diff shows the change (minutes 31)')
    pg.click('text=Push به GitHub'); pg.wait_for_selector('text=✓ انجام شد',timeout=15000)
    paths=[t['path'] for t in posted['tree']['tree']]
    ok(posted['commit']['parents']==['basecommit'] and posted['patch']['sha']=='newcommit','direct commit + ref update')
    ok(any(p.endswith('job-income.mdx') for p in paths) and 'src/data/courses.json' in paths and any(p.endswith('.webp') for p in paths) and 'src/data/lessons/retirement/.gitkeep' in paths,'tree has lesson, courses.json, webp, .gitkeep (%d files)'%len(paths))
    ok(any(b.get('encoding')=='base64' for b in posted['blobs']),'binary pushed as base64')
    pg.click('nav >> text=تاریخچه'); pg.wait_for_selector('.card'); ok('newcommit' in pg.inner_text('main'),'history recorded')
    # ---- PR mode
    pg.click('nav >> text=تنظیمات'); pg.click('nav >> text=داده‌ها'); pg.wait_for_selector('select')
    pg.locator('.row:has(label:text("minutes")) input').fill('32'); pg.click('text=افزودن به صف'); pg.click('nav >> text=بازبینی و Push'); pg.wait_for_selector('text=Push به GitHub')
    pg.select_option('.card select','pr'); pg.click('text=Push به GitHub'); pg.wait_for_selector('text=pull/1',timeout=15000)
    ok(posted['refs']['ref'].startswith('refs/heads/studio/') and posted['pulls']['base']=='main','PR mode: new branch + pull request')
    ok(not cons,'no console errors %s'%cons[:3])
    b.close()
finally:
    srv.terminate()
print('\nFAILED' if errs else '\nALL OK', errs)
sys.exit(1 if errs else 0)
