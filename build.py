"""src/ + vendor/ → index.html (단일 파일). 실행: python3 build.py"""
import base64,hashlib,pathlib
R=pathlib.Path(__file__).parent; rd=lambda p:(R/p).read_text(encoding='utf8')
b=lambda p:base64.b64encode((R/p).read_bytes()).decode()
app=f"const TPL={{e:'{b('src/form-elementary.hwpx')}',k:'{b('src/form-kindergarten.hwpx')}'}};\n"+rd('src/app.js')
libs=[rd('vendor/jszip.min.js'),rd('vendor/exceljs.min.js')]
for s in libs+[app]: assert '</script' not in s.lower()
h=lambda s:"'sha256-"+base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()+"'"
csp="default-src 'none'; script-src "+' '.join(map(h,libs+[app]))+"; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"
t=rd('src/app.html').replace('<!--CSP-->',f'<meta http-equiv="Content-Security-Policy" content="{csp}">')
t=t.replace('<!--LIBS-->',''.join(f'<script>{s}</script>\n' for s in libs)).replace('/*APP*/',app)
(R/'index.html').write_text(t,encoding='utf8',newline='\n'); print(len(t)//1024,'KB')
