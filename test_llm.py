import json,threading,runpy,os,socket
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import pymupdf
fixture=Path(os.environ['TEMP'])/'be_plugin_1214'/'test-profile'/'snippet.pdf'
fixture.parent.mkdir(parents=True,exist_ok=True)
with pymupdf.open() as pdf:
 for text in ['FirstSample','SecondSample','ThirdPrivate']:
  pdf.new_page().insert_text((56,88),text)
 pdf.save(str(fixture))
calls=[]
excerpts=[]
class Mock(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_POST(self):
  body=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
  article=json.loads(body['messages'][1]['content'])
  assert set(article)<=set(('title','abstract','journal','year','excerpt')) and 'title' in article
  assert 'test-secret' not in str(body) and self.path=='/v1/chat/completions'
  assert self.headers['Authorization']=='Bearer test-secret'
  if 'excerpt' in article:
   section=article['excerpt']
   assert 'FirstSample' in section and 'SecondSample' in section and 'ThirdPrivate' not in section
   assert body['model']=='mock' and len(calls)>=3
   excerpts.append(1)
  calls.append(body['model'])
  if body['model']=='unauthorized':return self.send_error(401)
  if body['model']=='slow':threading.Event().wait(1)
  fields={'cn':'测试译文','domain':['模拟领域'],'keywords':['模拟关键词','模拟术语'],'method':'模拟方法','level':'进阶','status':'已精读'}
  data=json.dumps({'choices':[{'message':{'content':json.dumps(fields)}}]}).encode()
  self.send_response(200)
  self.send_header('Content-Type','application/json')
  self.send_header('Content-Length',str(len(data)))
  self.end_headers()
  try:self.wfile.write(data)
  except OSError:pass
with ThreadingHTTPServer(('127.0.0.1',0),Mock) as server:
 server.timeout=3
 addr=server.server_address
 os.environ['BE_TEST_API']='http://127.0.0.1:'+str(addr[1])+'/v1'
 thread=threading.Thread(target=server.serve_forever,daemon=True)
 thread.start()
 try:runpy.run_path(str(Path(__file__).with_name('smoke.py')))
 finally:
  server.shutdown();server.server_close();thread.join(3)
  with socket.socket() as s:
   s.settimeout(1)
   assert s.connect_ex(addr)!=0
  print('Mock closed',addr,'requests',calls)
assert calls==['mock','unauthorized','slow','mock','mock']

assert excerpts==[1]
print('PDF check passed: only pages 1 and 2, only with opt-in')
