export const clamp = x => Math.max(0, Math.min(1, x));
export const ease = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const pulse = (a,b,c,d,t) => ease(a,b,t) * (1-ease(c,d,t));
export const beats = [0,.13,.23,.37,.49,.57,.65,.91];
export function worldProgress(t){const a=[0,.13,.23,.37,.49,.57,.65,.90,.96,1],b=[0,.18,.28,.45,.65,.73,.81,.87,.94,1];let i=0;while(i<a.length-2&&t>a[i+1])i++;return b[i]+(b[i+1]-b[i])*clamp((t-a[i])/(a[i+1]-a[i]));}
// Share chapter boundaries between the text, chapter navigation and sound.
const workStart=.852, workSpan=.054;
// Give the star passage and works independent travel. Keep the remaining
// scroll distances (and therefore the original camera and audio beats) intact.
const skyStart=.012, skySpan=.258;
export const skyStops=[.076,.114,.159,.188,.219];
export function skyState(t){
  const enter=ease(skyStart,.024,t),leave=ease(.253,skyStart+skySpan,t);
  return {opacity:enter*(1-leave),enter,leave,index:t<.094?0:t<.135?1:t<.174?2:t<.205?3:4};
}
export function scrollPosition(t,base,extra,sky=0){
  return t*base+sky*clamp((t-skyStart)/skySpan)+extra*clamp((t-workStart)/workSpan);
}
export function storyProgress(y,base,extra,sky=0){
  const space=clamp((y-skyStart*base)/(skySpan*base+sky));
  const afterSky=y-space*sky;
  const through=clamp((afterSky-workStart*base)/(workSpan*base+extra));
  return clamp((afterSky-through*extra)/base);
}
export function projectTimeline(count){
  const step=workSpan/count;
  return Array.from({length:count},(_,i)=>({start:workStart+i*step,stop:workStart+(i+.5)*step}));
}
export function projectAt(t,frames){
  let i=0;
  while(i+1<frames.length && frames[i+1].start<=t)i++;
  return i;
}
export function nextReadingStop(t,stops,frames){
  // A card is already visible before the centre of its interval.
  // A press should always turn to the next work, even after manual scrolling.
  if(t>=frames[0].start && t<workStart+workSpan)
    return frames[projectAt(t,frames)+1]?.stop ?? stops.at(-1);
  return stops.find(p=>p>t+.001)??1;
}
export function stageAt(t) { let i=0; while(i<beats.length-1 && t>=beats[i+1])i++; return i; }
// Copy can turn a page within an animation without changing its scene timing.
const proseBeats = [0,.13,.23,.37,.49,.57,.61,.65,.78,.84,.91];
export function proseChapterAt(t) { let i=0; while(i<proseBeats.length-1 && t>=proseBeats[i+1])i++; return i; }
export function cameraAt(t, aspect=1.778) {
  const fit=Math.max(1,1.25/aspect), close=pulse(.23,.29,.32,.40,t), feather=pulse(.41,.47,.50,.55,t);
  const travel=pulse(.59,.70,.78,.88,t);
  return {x:-.42*close+.25*feather+.08*travel,y:.2*close+.12*feather,
    z:(1.62-.97*close-.68*feather-.12*travel)*fit, targetZ:-.12*travel};
}
export const copy = {
  zh: {
    signal:['词元','上下文','路由','推理'],network:['大模型系统','长上下文','推理加速','昇腾 NPU'],security:['模型','工具','证据','风险'],
    detail:['Qwen3-235B','HSP Compression','Ascend 910C','AIGC'],
    skip:'进入主页',stars:'探索星场',terminal:'打开终端',replay:'重播序章',scroll:'继续',
    risk:'提示词注入',
  },
  en: {
    signal:['TOKENS','CONTEXT','ROUTING','INFERENCE'],network:['LLM SYSTEMS','LONG CONTEXT','INFERENCE','ASCEND NPU'],security:['MODEL','TOOL','EVIDENCE','RISK'],
    detail:['Qwen3-235B','HSP Compression','Ascend 910C','AIGC'],
    skip:'Enter home',stars:'Explore stars',terminal:'Open terminal',replay:'Replay intro',scroll:'Continue',
    risk:'Prompt injection',
  },
};
// Brand narrative and chapter titles share one language boundary.
copy.zh.stages=[
  ['00 / 水境','择善而栖\n向远而生','我是墨鵷。\n这里有我的代码、实验和随笔。'],
  ['01 / 好奇','一颗弹珠里\n装得下星河吗？',''],
  ['02 / 探索','循迹而行',''],
  ['03 / 结构','在复杂中\n看见结构',''],
  ['04 / 技能','枝叶渐长',''],
  ['05 / 证据','模型看到了什么？',''],
  ['06 / 边界','留给人的判断',''],
  ['07 / 构建','我的工具箱',''],
  ['08 / 问题','还记得开头\n那幅山水吗？',''],
  ['09 / 作品','我做的项目',''],
  ['10 / 墨鵷','记录世界\n也构建一点世界','']
];
copy.en.stages=[
  ['00 / WATER','Choose where to belong\nGrow toward wider skies','I’m Moyuan.\nI write about code and what I learn from experiments.'],
  ['01 / CURIOSITY','A galaxy in a marble?',''],
  ['02 / EXPLORE','Follow the traces',''],
  ['03 / STRUCTURE','Find structure\nin complexity',''],
  ['04 / SKILLS','Branching out',''],
  ['05 / EVIDENCE','What does the model see?',''],
  ['06 / BOUNDARY','A human eye',''],
  ['07 / BUILD','My toolkit',''],
  ['08 / QUESTION','Remember that landscape?',''],
  ['09 / WORK','Selected work',''],
  ['10 / MOYUAN','Observe the world\nleave something built behind','']
];
copy.zh.paths=['记录','探索','构建'];copy.en.paths=['RECORD','EXPLORE','BUILD'];
copy.zh.signal=['上下文','推理','智能体','工具','模型'];copy.en.signal=['CONTEXT','INFERENCE','AGENT','TOOL','MODEL'];
copy.zh.evidence=['原文','日志','图像','模型输出','工具调用'];copy.en.evidence=['SOURCE','LOG','IMAGE','MODEL OUTPUT','TOOL CALL'];
export const topology=[{role:'model',p:[.48,.3,-.15],r:.10},{role:'evidence',p:[.18,.03,.05],r:.032},{role:'risk',p:[.85,.02,-.14],r:.036},{role:'tool',p:[.35,.49,-.45],r:.018},{role:'agent',p:[.94,.39,-.65],r:.022},{role:'data',p:[.06,.38,-.8],r:.013},{role:'archive',p:[.62,-.13,-.75],r:.015}];
export const relations=[[1,0,1],[0,2,1],[3,0,.25],[4,2,.25],[5,1,.07],[1,6,.07]];
