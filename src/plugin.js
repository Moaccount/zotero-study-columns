const PLUGIN_ID = 'study-columns@be.local';
const PREFIX='extensions.zotero.beStudyColumns.overrides.';
const state={keys:[],cache:new Map(),dialogs:new Set(),menu:null,obs:null};
const HTML='http://www.w3.org/1999/xhtml';
const regular=item=>!!item?.isRegularItem?.() && !item.isFeedItem && !!item.key;
const keyOf=item=>item.libraryID+'.'+item.key;
const prefOf=item=>PREFIX+keyOf(item);
function original(item){
  const get=k=>item.getField(k)||'';
  return classify({title:get('title'),doi:get('DOI'),extra:get('extra'),abstract:get('abstractNote'),
    tags:item.getTags().map(t=>t.tag)});
}
function overrides(item) {
  const raw=Services.prefs.getStringPref(prefOf(item),'{}');
  try {return JSON.parse(raw)||{};}catch(e){Zotero.logError(e);return {};}
}
function values(item){
  const key=keyOf(item);
  if(!state.cache.has(key)){
    const data=withModel(item);
    state.cache.set(key,{...data,...overrides(item)});
  }
  return state.cache.get(key);
}
function storeChanges(items,changes,reset=false) {
  for(const item of items) {
    if(reset) clearModel(item);
    const data=reset?{}:overrides(item);
    const defaults=withModel(item);
    for(const [k,v] of Object.entries(changes)){
      if(!v || v===defaults[k]) delete data[k];
      else data[k]=v;
    }
    if(Object.keys(data).length) Services.prefs.setStringPref(prefOf(item),JSON.stringify(data));
    else if(Services.prefs.prefHasUserValue(prefOf(item))) Services.prefs.clearUserPref(prefOf(item));
    state.cache.delete(keyOf(item));
  }
  refresh(items);
}
function refresh(items){
  for(const w of Zotero.getMainWindows()) w.ZoteroPane?.itemsView?.invalidateRowCache?.(items.map(i=>i.id));
  Zotero.ItemTreeManager.refreshColumns();
}
function columnValue(item,k) {
  if(!regular(item)) return '';
  const v=values(item)[k]||'';
  const index=(k==='level'?LEVELS:k==='status'?STATUS:[]).indexOf(v);
  return index<0?v:(index+1)+' · '+v;
}
function render(k,doc,column,data) {
  const cell=doc.createElementNS(HTML,'span');
  cell.className='cell '+column.className;
  const label=doc.createElementNS(HTML,'span');
  label.className='cell-text';
  const raw=String(data||'');
  const text=(k==='level'||k==='status')?raw.replace(/^\d · /,''):raw;
  label.textContent=text;
  cell.title=text;
  label.style.cssText='white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;';
  if(k==='status'&&text){
    const shade=['#89929d','#417ecc','#169370','#c47718','#8663bd'][STATUS.indexOf(text)]||'#89929d';
    const dot=doc.createElementNS(HTML,'span');
    dot.style.cssText='display:inline-block;flex:0 0 7px;height:7px;width:7px;border-radius:50%;margin-right:6px;align-self:center;background:'+shade;
    cell.appendChild(dot);
  }
  cell.appendChild(label);
  return cell;
}
function makeDialog(win,id,title) {
  const doc=win.document;
  function el(parent,name,txt) {
    const node=doc.createElementNS(HTML,name);
    if(txt!=null)node.textContent=txt;
    parent.appendChild(node);return node;
  }
  const dlg=el(doc.documentElement,'dialog');
  dlg.id=id;
  dlg.setAttribute('aria-label',title);
  dlg.style.cssText='color-scheme:light dark;box-sizing:border-box;width:min(570px,94vw);max-height:91vh;overflow:auto;border:1px solid color-mix(in srgb,CanvasText 18%,transparent);border-radius:14px;padding:0;background:Canvas;color:CanvasText;box-shadow:0 18px 65px #0004;margin:auto;';
  state.dialogs.add(dlg);
  dlg.addEventListener('close',()=>{state.dialogs.delete(dlg);dlg.remove();},{once:true});
  const host=el(dlg,'div').attachShadow({mode:'open'});
  el(host,'style',[
    ':host{display:block;font:14px/1.55 system-ui,"Microsoft YaHei",sans-serif;padding:23px 26px;color:CanvasText}',
    'h2{font-size:20px;line-height:1.3;margin:0 0 7px}p{margin:4px 0 16px;opacity:.78;font-size:13px;overflow-wrap:anywhere}',
    'label{display:grid;grid-template-columns:90px 1fr;align-items:center;margin:10px 0}input,select,textarea,button{box-sizing:border-box;font:inherit;color:inherit;border:1px solid color-mix(in srgb,CanvasText 25%,transparent);border-radius:6px;padding:6px 9px;background:Canvas}',
    'input,select,textarea{width:100%;min-width:0}textarea{resize:vertical;line-height:1.4}button{cursor:pointer;padding:6px 15px}button:hover{filter:brightness(.93)}button.primary{color:white;background:#08675d;border-color:#08675d}',
    'footer{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:20px}button.reset{margin-right:auto;border-color:transparent;color:LinkText;padding-inline:0}small{font-size:12px;opacity:.8}*:focus-visible{outline:2px solid #229b8a;outline-offset:2px}'
  ].join('\n'));
  return {dlg,host,el};
}
function editor(win,items) {
  if(!items.length||win.document.getElementById('be-study-editor'))return;
  const {dlg,host,el}=makeDialog(win,'be-study-editor','研读助手');
  const single=items.length===1, item=items[0], data=values(item);
  el(host,'h2',single?'研读助手':'批量修改阅读状态');
  el(host,'p',single?item.getField('title'):'已选择 '+items.length+' 篇文献。只会更新阅读状态。');
  const inputs={};
  let reset=false;
  function set(input,v){
    if(input.localName==='select' && !Array.from(input.options).some(o=>o.value===v))el(input,'option',v).value=v;
    input.value=v;
  }
  for(const [k,name] of FIELDS) {
    if(!single && k!=='status')continue;
    const row=el(host,'label');
    el(row,'span',name);
    const choices=k==='level'?LEVELS:k==='status'?STATUS:null;
    const input=el(row,choices?'select':k==='cn'||k==='keywords'?'textarea':'input');
    input.id='be-'+k;
    input.setAttribute('aria-label',name);
    if(choices){
      el(input,'option',single?'自动识别':'请选择').value='';
      for(const v of choices)el(input,'option',v).value=v;
    }else{
      input.maxLength=1000;
      input.placeholder=k==='cn'?'填写中文标题':'可填写多项，用顿号分隔';
      if(input.localName==='textarea')input.rows=2;
    }
    set(input,single?data[k]:'');inputs[k]=input;
  }
  el(host,'small',single?data.source+' · 仅存本机。清空单项可取消手动修改。恢复默认值会清除本篇的模型结果和手动修改（含状态）。':'所选文献的分类和标题保持不变。');
  const footer=el(host,'footer');
  if(single){
    const restore=el(footer,'button','恢复默认值');
    restore.className='reset';
    restore.onclick=()=>{reset=true;const auto=original(item);for(const [k,input] of Object.entries(inputs))set(input,auto[k]);};
  }
  el(footer,'button','取消').onclick=()=>dlg.close();
  const save=el(footer,'button','保存');save.className='primary';
  save.onclick=()=>{
    if(!single&&!inputs.status.value){inputs.status.focus();return;}
    const changes={};
    for(const [k,input] of Object.entries(inputs)){
      const v=input.value.trim();
      if(reset||!single||v!==data[k])changes[k]=v;
    }
    if(Object.keys(changes).length)storeChanges(items,changes,reset);
    dlg.close();
  };
  dlg.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();dlg.close();}
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();save.click();}
    e.stopPropagation();
  });
  dlg.showModal();
  (inputs.cn||inputs.status).focus();
}
function install(){}
function uninstall(){}
function onMainWindowLoad(){}
function onMainWindowUnload({window}){
  for(const dlg of state.dialogs)if(dlg.ownerDocument===window.document){dlg.cancelRequests?.();state.dialogs.delete(dlg);}
}
function startup(){
  if(state.keys.length)return;
  try{
    for(const [k,label,flex,minWidth] of FIELDS){
      const key=Zotero.ItemTreeManager.registerColumn({
        pluginID:PLUGIN_ID,dataKey:k,label,flex,minWidth,enabledTreeIDs:['main'],defaultIn:['*'],
        zoteroPersist:['width','hidden','sortDirection','ordinal'],
        dataProvider:item=>columnValue(item,k),
        renderCell:(index,data,column,first,doc)=>render(k,doc,column,data)
      });
      if(!key)throw new Error('无法注册列 '+k);
      state.keys.push(key);
    }
    state.menu=Zotero.MenuManager.registerMenu({pluginID:PLUGIN_ID,menuID:'study-edit',target:'main/library/item',
      menus:[{menuType:'menuitem',
        onShowing:(event,ctx)=>{
          const n=(ctx.items||[]).filter(regular).length;
          ctx.setVisible(n>0);
          ctx.menuElem.setAttribute('label',n>1?'研读助手 · 批量修改阅读状态…':'研读助手 · 编辑分类与阅读状态…');
        },
        onCommand:(event,ctx)=>{
          const win=ctx.menuElem.ownerDocument.defaultView;
          const items=ctx.items.filter(regular);
          win.setTimeout(()=>editor(win,items),0);
        }
      },{menuType:'menuitem',
        onShowing:(event,ctx)=>{
          ctx.setVisible((ctx.items||[]).some(regular));
          ctx.menuElem.setAttribute('label','研读助手 · 大模型分类与配置…');
        },
        onCommand:(event,ctx)=>{
          const win=ctx.menuElem.ownerDocument.defaultView;
          const items=ctx.items.filter(regular);
          win.setTimeout(()=>modelDialog(win,items),0);
        }
      }]});
    if(!state.menu)throw new Error('无法注册研读助手菜单');
    state.obs=Zotero.Notifier.registerObserver({notify(){state.cache.clear();}},['item','item-tag'],'beStudyColumns',1);
  } catch(err){shutdown();Zotero.logError(err);throw err;}
}
function shutdown(){
  if(state.obs)Zotero.Notifier.unregisterObserver(state.obs);
  if(state.menu)Zotero.MenuManager.unregisterMenu(state.menu);
  for(const key of state.keys)Zotero.ItemTreeManager.unregisterColumn(key);
  for(const dlg of state.dialogs){dlg.cancelRequests?.();dlg.remove();}
  state.dialogs.clear();state.cache.clear();state.menu=null;state.obs=null;state.keys=[];
}
