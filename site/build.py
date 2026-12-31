"""Makes the site from src/.  python3 -I build.py trial OUT   or   python3 -I build.py public OUT
trial: for the few people who have the link, hidden from search engines.  public: needs OWNER filled in in src/pages.js."""
import hashlib,pathlib,re,shutil,sys
kind,out=sys.argv[1],pathlib.Path(sys.argv[2]);src=pathlib.Path(__file__).parent/'src'
if kind not in('trial','public'):sys.exit('trial or public?')
owner=re.search(r"const OWNER=\{name:'(.*?)',email:'(.*?)',date:'(.*?)'\}",(src/'pages.js').read_text('utf8'))
if kind=='public' and not all(owner.groups()):sys.exit('Fill in OWNER (name, email, date) in src/pages.js first.')
if out.exists():sys.exit(f'{out} already exists')
shutil.copytree(src,out)
h=(out/'index.html').read_text('utf8')
head="""<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'">"""
if kind=='trial':head+='\n<meta name="robots" content="noindex, nofollow">'
h=h.replace('<!--HEAD-->',head)
# a new version is never mixed with old files a phone still holds
h=re.sub(r'(src|href)="([\w-]+\.(?:js|css))"',lambda m:f'{m[1]}="{m[2]}?v={hashlib.sha256((out/m[2]).read_bytes()).hexdigest()[:8]}"',h)
(out/'index.html').write_text(h,'utf8');
# the files sw.js keeps for opening without a connection. Its version changes whenever any of them does
core=re.findall(r'(?:src|href)="([\w-]+\.(?:js|css)\?v=\w+)"',h)+['manifest.webmanifest','icon.png','hero.jpg']+sorted(p.relative_to(out).as_posix() for p in (out/'f').glob('*.woff2'))
ver=hashlib.sha256(h.encode()+b''.join((out/f.split('?')[0]).read_bytes() for f in core)).hexdigest()[:10]
sw=(out/'sw.js').read_text('utf8');assert "VERSION='dev',CORE=[]" in sw
(out/'sw.js').write_text(sw.replace("VERSION='dev',CORE=[]",f"VERSION='{ver}',CORE={core!r}"),'utf8')
(out/'.nojekyll').touch();print(kind,out)
