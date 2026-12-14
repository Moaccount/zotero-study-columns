from pathlib import Path
import json,zipfile,subprocess
root=Path(__file__).resolve().parent
src=root/'src'
manifest={'manifest_version':2,'name':'研读助手 · 文献分类与阅读进度','version':'1.1.0','description':'中文标题、研究领域、核心关键词、研究方法、阅读难度与阅读状态。本地识别，可选自定义大模型分类与手动校正。','applications':{'zotero':{'id':'study-columns@be.local','update_url':'https://updates.invalid/be-study-columns/update.json','strict_min_version':'10.0','strict_max_version':'10.0.*'}}}
js='const PAPERS = '+(src/'papers.json').read_text(encoding='utf8')+';\n'+(src/'classify.js').read_text(encoding='utf8')+'\n'+(src/'llm.js').read_text(encoding='utf8')+'\n'+(src/'plugin.js').read_text(encoding='utf8')
subprocess.run(['node','--check','-'],input=js.encode(),check=True,timeout=20)
xpi=root/'StudyColumns-1.1.0.xpi'
with zipfile.ZipFile(xpi,'w',zipfile.ZIP_DEFLATED) as z:
 z.writestr('manifest.json',json.dumps(manifest,ensure_ascii=False,indent=2))
 z.writestr('bootstrap.js',js)
print(xpi,xpi.stat().st_size)
