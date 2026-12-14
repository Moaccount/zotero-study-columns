"""Run in an isolated, disposable Zotero profile. Never use the active profile for QA."""
from pathlib import Path
import json,zipfile,os,sys,subprocess,time,shutil,psutil
root=Path(__file__).resolve().parent
p=Path(os.environ['TEMP'])/'be_plugin_1214'/'test-profile'
ext=p/'extensions'
data=p/'separate-data'
for x in [ext,data]:x.mkdir(exist_ok=True,parents=True)
exe=Path(os.environ.get('ZOTERO_EXE',str(Path(os.environ['ProgramFiles'])/'Zotero'/'zotero.exe')))
if not exe.is_file():raise SystemExit('Set ZOTERO_EXE to the path of zotero.exe')
assert (p.parent.name=='be_plugin_1214' and not p.is_symlink())
for proc in psutil.process_iter(['name','pid','cmdline']):
 if proc.info['name']=='zotero.exe' and str(p) in (proc.info['cmdline'] or []):raise SystemExit('test still running '+str(proc.pid))
prefs={'extensions.zotero.useDataDir':True,'extensions.zotero.dataDir':str(data),'extensions.zotero.firstRun2':False,'extensions.zotero.httpServer.enabled':False,'extensions.zotero.httpServer.port':26379,'extensions.zotero.automaticScraperUpdates':False,'extensions.zotero.sync.autoSync':False,'extensions.zotero.integration.skipInstallation':True,'extensions.zotero.lastVersion':'10.0.10','extensions.autoDisableScopes':0,'extensions.enabledScopes':1,'extensions.update.enabled':False,'app.update.auto':False,'extensions.zotero.debug.log':True,'extensions.zotero.debug.level':3}
(p/'user.js').write_text('\n'.join('user_pref('+json.dumps(k)+', '+json.dumps(v)+');' for k,v in prefs.items()))
xpi=root/'StudyColumns-1.1.0.xpi'
shutil.copyfile(xpi,ext/'study-columns@be.local.xpi')
manifest=json.loads(zipfile.ZipFile(xpi).read('manifest.json'))
manifest['name']='Local temporary UI test'
manifest['applications']['zotero']['id']='be-ui-test@be.local'
manifest['version']='1.0.'+str(int(time.time())%1000000)
with zipfile.ZipFile(ext/'be-ui-test@be.local.xpi','w',zipfile.ZIP_DEFLATED) as z:
 z.writestr('manifest.json',json.dumps(manifest))
 z.writestr('bootstrap.js','const mockUrl='+json.dumps(os.getenv('BE_TEST_API'))+';const sample='+ (root/'src/papers.json').read_text(encoding='utf8')+';\n'+(root/'smoke.js').read_text(encoding='utf8'))
report=p/'qa.json'
if report.is_file():report.unlink()
def app():
 for t in psutil.process_iter(['name','cmdline']):
  if t.info['name']=='zotero.exe' and str(p) in (t.info['cmdline'] or []):return t
 return None
with open(p/'out.log','wb') as log:
 child=subprocess.Popen([str(exe),'-no-remote','-profile',str(p),'-ZoteroDebugText'],stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW)
 print('launcher',child.pid)
 time.sleep(2)
 t=app()
 if t:
  print('test PID',t.pid)
  try:t.wait(timeout=36)
  except psutil.TimeoutExpired:
   if str(p) in t.cmdline():
    import win32gui,win32process,win32con
    win32gui.EnumWindows(lambda h,_:win32gui.PostMessage(h,win32con.WM_CLOSE,0,0) if win32process.GetWindowThreadProcessId(h)[1]==t.pid and win32gui.IsWindowVisible(h) else None,None)
    try:t.wait(timeout=7)
    except psutil.TimeoutExpired:
     kids=t.children(recursive=True)
     for c in [t,*kids]:
      try:c.terminate()
      except psutil.NoSuchProcess:pass
     psutil.wait_procs([t,*kids],5)
 child.wait(timeout=8)
 assert not app()
 print(report.read_text(encoding='utf8')[:3500] if report.exists() else 'no report')
 if not report.exists() or not json.loads(report.read_text(encoding='utf8')).get('ok'):sys.exit(1)
