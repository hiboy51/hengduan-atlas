// Ordered reading lists. Keep sample routes distinct from side trips. See docs/audit-west/.
const travelTrails=[
  ['川西大环线','大环线',[
    ['沿线','kangding honghaizi yuzixi xinduqiao yajiang letong litang-monastery shangrila-town xinlong garze-town seda-town daofu moshi danba jiaju shuangqiao'],
    ['其他走法','barkam zheduo-pass luhuo'],['沿线延伸','daocheng yading-village seda jianziwan-pass siguniang-town']]],
  ['川西小环线','小环线',[
    ['沿线','wenchuan maobiliang shuangqiao zhonglu danba jiaju bamei tagong balang-shengdu zheduo-pass kangding moxi hailuo'],
    ['其他走法','moshi xinduqiao muge luding-bridge'],['沿线延伸','siguniang-town yala balang-pass yajiageng']]],
  ['赏秋','赏秋名胜 秋景 彩林 红叶',[
    ['','jiuzhai-shuzheng jiuzhai-rhinoceros jiuzhai-mirror arrow-bamboo jiuzhai-panda five-flower-lake long-lake jiuzhai-five-color zoige-flower-lake longwang-hai panyang-lake qisehai muge hulu-hai pearl luorong shuangqiao huanglong-five-color jiaju zhonglu xinduqiao jiagenba hailuo sangdui-wetland']]],
  ['雪山名胜','川西雪山',[
    ['','gongga siguniang genie yang xian xianuo yala chola xuebaoding zhongshan edgar riwuqie reddomain daddomain xiaogongga jiazi longshan siguniang-da siguniang-er siguniang-san']]],
  ['观雪山','观雪山点位 看雪山',[
    ['望贡嘎','juli-platform zimei-pass yaha-pass minor-rock lengga zesangla'],
    ['望雅拉','yunrao-yala balang-shengdu yuzixi ge-di-la-mu'],['望幺妹峰','maobiliang'],
    ['看山区域','pearl chonggu-temple luorong siguniang-changping tagong yala-youcuo genie-eye']]],
  ['高原草甸','草甸 草原',[
    ['谷底草甸','luorong siguniang-changping chonggu zhangde-grassland maoya-grassland'],['高地草场','genie-eye tagong zesangla']]],
  ['海子','川西海子',[
    ['','jiuzhai-shuzheng jiuzhai-rhinoceros jiuzhai-mirror arrow-bamboo jiuzhai-panda five-flower-lake long-lake jiuzhai-five-color diexi dagu-tear-lake zoige-flower-lake longwang-hai panyang-lake longzhucuo yulongcuo honghaizi qisehai muge lenggacuo yala-youcuo hulu-hai cuopu-lake cuopu-sisters xingyicuo genie-eye milk yading-five-color pearl']]]
].map(([title,aliases,parts])=>{
  const stops=new Map();
  for(const [caption,ids] of parts) for(const id of ids.split(' ')) stops.set(id,{caption,index:stops.size});
  return {title,terms:[title,...aliases.split(' ')],stops};
});
function findTrail(query){
  return query&&travelTrails.find(trail=>trail.terms.some(term=>atlasTermRank(term,query)===0));
}
