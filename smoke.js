function startup(){
  Zotero.uiReadyPromise.then(()=>setTimeout(test,1700));
}
async function test(){
 const out={};
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const location=PathUtils.join(Zotero.Profile.dir,'qa.json');
 async function dump(){await IOUtils.writeUTF8(location,JSON.stringify(out));}
 try{
  out.testpath=Zotero.DataDirectory.dir;
  if(!out.testpath.endsWith('test-profile\\separate-data'))throw Error('wrong test database');
  let w=Zotero.getMainWindow(),zp=w.ZoteroPane,doc=w.document,v=zp.itemsView;
  const manager=Zotero.ItemTreeManager;
  const cols=manager.getCustomColumns('main').filter(c=>c.pluginID==='study-columns@be.local');
  out.columns=cols.map(c=>c.label);
  out.visible=v._getColumns().filter(c=>!c.hidden).map(c=>c.label);
  const cell=(item,c)=>manager.getCustomCellData(item,cols[c].dataKey);
  const check=(ok,descr)=>{if(!ok)throw Error(descr);};
  await dump();check(cols.length===6,'missing columns');
  const flag='be.test.selected';
  const prev=Services.prefs.getStringPref(flag,'');
  let item;
  if(!prev){
    for (const s of sample){
      let a=(await Zotero.Items.getAll(Zotero.Libraries.userLibraryID,true)).find(x=>x.getField('title')===s.title)||new Zotero.Item('journalArticle');
      a.setField('title',s.title);a.setField('DOI',s.doi);await a.saveTx();
      if(!item)item=a;
      check(cell(a,0)===s.cn && cell(a,1)===s.domain && cell(a,2)===s.keywords && cell(a,3)===s.method && cell(a,4).endsWith(s.level),'mismatch '+s.title);
    }
    out.matched=24;
    const tmp=(await Zotero.Items.getAll(Zotero.Libraries.userLibraryID,true)).find(x=>String(x.getField('title')).startsWith('A randomized controlled'))||new Zotero.Item('journalArticle');
    tmp.setField('title','A randomized controlled trial on default options and retirement savings');await tmp.saveTx();
    out.predict=cols.map((c,i)=>cell(tmp,i));check(cell(tmp,3).includes('随机'),'predict failed');
  }else{
    item=Zotero.Items.getByLibraryAndKey(Zotero.Libraries.userLibraryID,prev);
    out.restarted=cols.map((c,i)=>cell(item,i));
    check(cell(item,5).endsWith('在读') && cell(item,1)==='重启测试','restart');
  }
  await wait(650);await zp.selectItem(item.id);await wait(300);await dump();
  const index=v._getColumns().findIndex(c=>c.dataKey===cols[0].dataKey);
  v._getColumnPrefs()[cols[0].dataKey]={hidden:false};await v._handleColumnSort(index,1);await wait(450);
  const list=()=>Array.from({length:v.getRowCount()},(_,k)=>cell(v.getRow(k).ref,0));
  const up=list();await v._handleColumnSort(index,-1);await wait(400);
  const down=list();out.order=[up.slice(0,3),down.slice(0,3)];out.sorted=up.filter(Boolean).reverse().join('|')===down.filter(Boolean).join('|');
  await zp.selectItem(item.id);await wait(250);
  out.html=Array.from(doc.querySelectorAll('.cell')).filter(c=>c.getAttribute('title')===sample[0].cn).length;
  await zp.buildItemContextMenu();
  const menu=doc.getElementById('zotero-itemmenu');
  menu.dispatchEvent(new w.Event('popupshowing',{bubbles:false}));await wait(70);const entry=Array.from(menu.querySelectorAll('menuitem')).find(a=>a.label?.includes('研读助手'));
  out.entry=entry?.label;out.tail=Array.from(menu.children).slice(-5).map(a=>a.label);await dump();
  check(entry,'menu missing');entry.doCommand();await wait(350);
  const modal=doc.getElementById('be-study-editor'),shadow=modal?.firstElementChild?.shadowRoot;
  out.dialog=[modal?.open,shadow?.querySelectorAll('label').length,modal?.getBoundingClientRect().height];
  check(out.dialog[0] && out.dialog[1]===6,'dialog');
  shadow.getElementById('be-domain').value='重启测试';
  shadow.getElementById('be-status').value='在读';
  shadow.querySelector('.primary').click();await wait(300);
  out.edited=cols.map((c,i)=>cell(item,i));
  check(cell(item,5).endsWith('在读'),'status');
    Services.prefs.setStringPref(flag,item.key);
  const second=(await Zotero.Items.getAll(Zotero.Libraries.userLibraryID,true)).find(a=>a.getField('title')===sample[1].title);
  if(mockUrl&&!item.getAttachments().length){
    await Zotero.Attachments.importFromFile({file:PathUtils.join(Zotero.Profile.dir,'snippet.pdf'),parentItemID:item.id});
    await wait(360);
  }
  await zp.selectItems([item.id,second.id]);await wait(400);
  await zp.buildItemContextMenu();menu.dispatchEvent(new w.Event('popupshowing',{bubbles:false}));await wait(60);
  const multi=Array.from(menu.querySelectorAll('menuitem')).find(a=>a.label?.includes('批量修改阅读状态'));
  check(multi,'batch menu');multi.doCommand();await wait(300);
  const edit=doc.getElementById('be-study-editor').firstElementChild.shadowRoot;
  check(edit.querySelectorAll('label').length===1,'batch dialog');
  edit.getElementById('be-status').value='在读';edit.querySelector('.primary').click();await wait(300);
  out.batch=[cell(item,5),cell(second,5)];check(cell(second,5).endsWith('在读')&&cell(second,1)===sample[1].domain,'batch status');
  if(mockUrl){
    const openModel=async()=>{
      await zp.buildItemContextMenu();menu.dispatchEvent(new w.Event('popupshowing',{bubbles:false}));await wait(80);
      const ai=Array.from(menu.querySelectorAll('menuitem')).find(a=>a.label?.includes('大模型'));
      check(ai,'missing model menu');ai.doCommand();await wait(240);
      const root=doc.getElementById('be-llm')?.firstElementChild?.shadowRoot;
      check(root,'missing model dialog');return id=>root.getElementById(id);
    };
    let ui=await openModel();
    async function action(id){
      ui(id).click();await wait(140);
      for(let t=0;t<35&&ui('save').disabled;t++)await wait(100);
      out[id]=ui('message').textContent;await dump();
    }
    if(!ui('remove').hidden){
      const pref='extensions.zotero.beStudyColumns.ai.result.';
      for(const cur of [item,second])Services.prefs.clearUserPref(pref+cur.libraryID+'.'+cur.key);
    }
    ui('url').value=mockUrl;ui('url').dispatchEvent(new w.Event('input'));
    ui('key').value='test-secret';ui('remember').checked=true;
    ui('model').value='mock';ui('rules').value='仅用于测试';
    await action('save');check(out.save.includes('配置和密钥'),'save failed');
    check(!Services.prefs.getStringPref('extensions.zotero.beStudyColumns.ai.config').includes('test-secret'),'key in pref');
    ui('close').click();await wait(180);ui=await openModel();
    check(!ui('key').value&&ui('remember').checked&&ui('model').value==='mock','reload config');
    await action('test');out.good=out.test;check(out.good.includes('连接成功'),'test failed');
    ui('url').value='https://example.invalid/v1';ui('url').dispatchEvent(new w.Event('input'));
    check(!ui('remember').checked&&!ui('key').value,'key address binding');
    await action('test');check(out.test.includes('请输入该地址'),'must require different key');
    ui('url').value=mockUrl;ui('url').dispatchEvent(new w.Event('input'));
    ui('model').value='unauthorized';await action('test');check(out.test.includes('401'),'401');
    ui('model').value='slow';ui('run').click();await wait(220);ui('stop').click();await wait(300);
    out.stop=ui('message').textContent;check(out.stop.includes('已停止')&&ui('apply').disabled,'stop');
    check(!ui('pdf').checked,'PDF must default to off');
    ui('pdf').click();ui('model').value='mock';await action('run');
    check(ui('results').children.length===2&&!ui('apply').disabled,'preview missing');
    check(cell(second,1)===sample[1].domain,'changed before apply');
    await action('forget');
    check(!Services.logins.findLogins('chrome://be-study-columns',null,'Study Columns Chat Completions').length,'forget');
    ui('apply').click();await wait(300);
    out.applied=[item,second].map(it=>cols.map((c,i)=>cell(it,i)));
    check(cell(item,1)==='重启测试'&&cell(second,1)==='模拟领域'&&cell(item,5).endsWith('在读')&&cell(item,2).includes('模拟关键词'),'protection');
    ui=await openModel();check(!ui('remove').hidden,'missing clear');
    const confirm=w.confirm;try{w.confirm=()=>true;ui('remove').click();}finally{w.confirm=confirm;}
    await wait(240);
    check(cell(second,1)===sample[1].domain&&cell(item,1)==='重启测试'&&cell(item,5).endsWith('在读'),'clear');
    out.cleared=true;
  }
  out.ok=out.sorted && out.visible.includes('核心关键词');
 }catch(e){out.error=String(e);out.stack=e.stack}
 finally{await dump();setTimeout(()=>Zotero.Utilities.Internal.quit(),250);}
}
function shutdown(){}
function install(){}
function uninstall(){}
function onMainWindowLoad(){}
function onMainWindowUnload(){}
