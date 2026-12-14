// Local classification. No item or attachment is modified.
const FIELDS = [
  ['cn','中文标题',2.2,120], ['domain','研究领域',1.1,84],
  ['keywords','核心关键词',1.8,104], ['method','研究方法',1.3,85],
  ['level','阅读难度',.72,75], ['status','阅读状态',.72,75]
];
const LEVELS = ['入门','经典','进阶','前沿'];
const STATUS = ['待读','在读','已读','待复习','已精读'];
const INDEX = new Map();
const normalize = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function doi(s) {
  return String(s || '').trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi\s*[:：]\s*)/i,'').toLowerCase();
}
for (const paper of PAPERS) {
  INDEX.set('d:'+doi(paper.doi), paper);
  INDEX.set('t:'+normalize(paper.title), paper);
}
const TOPICS = [
  ['风险决策','前景理论',/prospect theor|前景理论|展望理论/i],
  ['风险决策','损失厌恶',/loss[- ]avers|损失厌恶|损失规避/i],
  ['风险决策','风险偏好',/risk[- ](?:avers|taking|attitude|prefer)|风险偏好|风险厌恶/i],
  ['风险决策','概率加权',/probability weighting|decision weights|概率加权|决策权重/i],
  ['行为微观经济学','参照依赖',/reference[- ]dependen|reference points?|参照点|参照依赖/i],
  ['行为微观经济学','禀赋效应',/endowment effect|禀赋效应/i],
  ['判断与决策','框架效应',/\bframing\b|框架效应/i],
  ['判断与决策','启发式判断',/judg(?:e)?ment under uncertainty|heuristics and biases|启发式判断/i],
  ['判断与决策','过度自信',/overconfiden|过度自信/i],
  ['判断与决策','锚定效应',/\banchoring\b|锚定效应/i],
  ['判断与决策','认知偏差',/cognitive bias|认知偏差/i],
  ['消费者行为','心理账户',/mental account|心理账[户本]|心理帐户/i],
  ['消费者行为','沉没成本',/sunk costs?|沉没成本/i],
  ['跨期决策','当下偏好',/present[- ]bias|当下偏好|现在偏差/i],
  ['跨期决策','自我控制',/self[- ]control|自我控制/i],
  ['跨期决策','时间偏好',/time (?:preference|discount)|intertemporal choice|hyperbolic discount|跨期选择|时间偏好/i],
  ['跨期决策','时间不一致',/(?:time|dynamic)[ -]inconsisten|时间不一致|动态不一致/i],
  ['跨期决策','拖延',/procrastinat|拖延/i],
  ['行为金融','承诺储蓄',/commitment savings?|承诺储蓄/i],
  ['行为金融','退休储蓄',/401\s*\(?k\)?|retirement sav|pension plan|养老储蓄|退休储蓄/i],
  ['行为金融','投资者行为',/investor (?:sentiment|behavior)|行为金融|投资者情绪|behavioral finance/i],
  ['行为金融','处置效应',/disposition effect|处置效应/i],
  ['社会偏好','最后通牒博弈',/ultimatum (?:game|bargain)|最后通牒/i],
  ['社会偏好','不平等厌恶',/ineq(?:uity|uality) aversion|不平等厌恶/i],
  ['社会偏好','社会偏好',/social preferences?|社会偏好/i],
  ['社会偏好','公共品',/public goods? game|公共品博弈/i],
  ['社会偏好','互惠',/reciprocity|互惠/i],
  ['社会偏好','社会规范',/social norms?|社会规范/i],
  ['社会偏好','利他主义',/altruism|利他主义/i],
  ['行为公共经济学','慈善捐赠',/charitable giving|charitable donation|慈善捐赠/i],
  ['行为公共经济学','税收显著性',/tax salience|salience and taxation|税收显著性/i],
  ['行为公共政策','默认选项',/default (?:option|choice|effect)|automatic enrol|默认选项|自动加入/i],
  ['行为公共政策','助推',/\bnudg(?:e|es|ing)\b|choice architecture|助推|选择架构/i],
  ['行为环境经济学','绿色消费',/green nudg|green consum|pro-environmental|绿色消费|绿色助推/i],
  ['行为环境经济学','节能',/energy conservation|energy saving|节能行为/i],
  ['发展经济学','贫困',/\bpoverty\b|贫困/i],
  ['劳动经济学','劳动供给',/labou?r supply|劳动供给/i],
  ['行为经济学','有限注意',/limited attention|inattention|有限注意/i],
  ['行为经济学','行为经济学',/behaviou?ral economics|行为经济学/i],
  ['计量经济学','因果推断',/causal inference|因果推断/i],
  ['认知科学','认知模型',/cognitive (?:model|science)|认知科学|认知模型/i],
  ['人工智能','大语言模型',/large language models?|\bllms?\b|大语言模型/i],
  ['人工智能','智能体',/\b(?:ai|llm|autonomous) agents?\b|智能体/i],
  ['机器学习','深度学习',/deep learning|神经网络|neural network|深度学习/i],
  ['机器学习','强化学习',/reinforcement learning|强化学习/i],
  ['机器学习','机器学习',/machine learning|机器学习/i],
  ['时间序列分析','时间序列预测',/time.series forecast|时序预测|时间序列预测/i]
];
const METHODS = [
  ['随机对照试验',/\brcts?\b|randomi[zs]ed (?:controlled? |control )?(?:trial|experiment)|随机对照试验|随机对照实验/i],
  ['现场实验',/field experiments?|田野实验|现场实验/i],
  ['实验室实验',/lab(?:oratory)? experiments?|实验室实验/i],
  ['准实验',/quasi.experiment|准实验/i],['自然实验',/natural experiment|自然实验/i],
  ['双重差分',/differences?[- ]in[- ]differences?|双重差分|双差法/i],
  ['断点回归',/regression discontinuity|断点回归/i],
  ['工具变量法',/instrumental variables?|工具变量/i],
  ['元分析',/meta.analysis|meta.analytic|元分析|荟萃分析/i],
  ['文献综述',/\b(?:survey of|literature review|systematic review|review of the literature)\b|文献综述|系统综述/i],
  ['问卷调查',/questionnaire|survey data|问卷调查/i],
  ['结构估计',/structur(?:al estimation|ally estimate)|结构估计/i],
  ['理论建模',/theoretical model|we (?:develop|propose) a (?:new )?model|理论建模|理论模型/i],
  ['博弈论',/game.theoretic|game theory|博弈论/i],
  ['面板数据',/panel data|面板数据/i],
  ['机器学习',/machine learning|机器学习/i]
];
function extraValue(text,names) {
  for (const line of (text||'').split(/\r?\n/)) {
    const parts=line.match(/^\s*([^:：]+)[:：]\s*(.+)$/);
    if (parts && names.includes(parts[1].trim().toLowerCase())) return parts[2].trim();
  }
  return '';
}
function classify(m) {
  const title=m.title||'', extra=m.extra||'', id=doi(m.doi||extraValue(extra,['doi']));
  const known=(id && INDEX.get('d:'+id)) || INDEX.get('t:'+normalize(title));
  const translated=extraValue(extra,['中文题名','中文标题','译名','title translation','titletranslation','translated title']);
  const cn=translated || known?.cn || (/\p{Script=Han}/u.test(title) ? title : '');
  const tags=m.tags||[];
  const tagValue=k=>extraValue(tags.join('\n'),[k]);
  const status=tagValue('阅读状态')||tags.find(s=>STATUS.includes(s))||STATUS[0];
  const explicit={cn:translated||(/\p{Script=Han}/u.test(title)?title:'')};
  for(const [k,name] of FIELDS.slice(1,5)) explicit[k]=extraValue(extra,[name])||tagValue(name);
  let domain,keywords,method,level;
  if (known) {
    ({domain,keywords,method,level}=known);
  } else {
    const source=title+' '+cn, summary=(m.abstract||'').slice(0,9000);
    const cleaned=tags.filter(s=>!/^行为经济学研一阅读$|^(主读|选读|中英对照|仅摘要|阅读状态|阅读难度|研究领域|研究方法|核心关键词)|^#/.test(s) && !STATUS.includes(s));
    const corpus=source+' '+cleaned.join(' ')+' '+summary;
    const matches=TOPICS.map(([d,w,re])=>({d,w,score:(re.test(source)?8:0)+(cleaned.some(t=>re.test(t))?4:0)+(re.test(summary)?1:0)}))
      .filter(r=>r.score).sort((a,b)=>b.score-a.score);
    const domains=new Map();
    for(const {d,score} of matches) domains.set(d,(domains.get(d)||0)+score);
    const ranked=[...domains].sort((a,b)=>b[1]-a[1]);
    domain=ranked.filter(([,s])=>s>=ranked[0][1]*.5).slice(0,2).map(([d])=>d).join('、');
    keywords=[...new Set([...matches.map(r=>r.w),...cleaned.filter(t=>t.length<=34)])].slice(0,5).join('、');
    method=METHODS.filter(([,re])=>re.test(corpus)).slice(0,3).map(([s])=>s).join('、');
    level=/结构估计|断点回归|理论建模|博弈论/.test(method)?'进阶':method==='文献综述'?'入门':'';
  }
  return {cn,domain:explicit.domain||domain,keywords:explicit.keywords||keywords,
    method:explicit.method||method,level:explicit.level||level,status,explicit,source:known?'书目预设':'本地识别'};
}
