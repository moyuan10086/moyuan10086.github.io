import {skyState,skyStops,ease,pulse,clamp,copy,stageAt,proseChapterAt,worldProgress,projectAt,projectTimeline,nextReadingStop,scrollPosition,storyProgress} from './story-state.js?v=20261212-studio';
import {updateBuild} from './build-motion.js?v=20261212-studio';
const intro=document.querySelector('#intro'),host=document.querySelector('#scene');
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const q=s=>intro.querySelector(s),portal=q('#my-project-window'),nextButton=q('.my-scroll'),replay=q('#my-replay');
let narrativeRequested=false;
let wasBuilding,progress=0,language=window.MoyuanI18n?.language==='en'?'en':'zh';
const text=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value;};
function prose(el,value){
  if(!el||el.dataset.prose===value)return;
  el.dataset.prose=value;
  el.hidden=!value;
  el.replaceChildren(...value.split('\n').map(line=>{
    const span=document.createElement('span');span.className='my-prose-line';
    span.textContent=line;return span;
  }));
}
// Land inside the readable part of each scene, past its entrance fade.
const projects=JSON.parse(portal.dataset.projects), frames=projectTimeline(projects.length);
const extra=reduced?0:160*projects.length;
intro.style.setProperty('--work-scroll',extra+'px');
const sky=q('.my-sky'),marble=q('.my-marble');
q('[data-works]').dataset.target=String(frames[0].stop);
marble.addEventListener('click',()=>jump(skyStops[2]));
let skyScroll=0,skyReady=false;
function sizePassage(){
  skyScroll=reduced?0:Math.round(q('.my-stage').clientHeight*2.6);
  intro.style.setProperty('--sky-scroll',skyScroll+'px');
}
sizePassage();
const baseScroll=()=>Math.max(1,intro.offsetHeight-innerHeight-extra-skyScroll);
const stops=[0,...skyStops,.29,.45,.553,.60,.635,.71,.77,.83,...frames.map(f=>f.stop),.985];
function showSky(t){
  const {opacity}=skyState(t);
  const mist=q('.my-lake-mist');
  mist.hidden=t>.034;
  if(!mist.hidden)mist.style.opacity=String(1-ease(.012,.034,t));
  sky.style.opacity=String(opacity);
  sky.style.setProperty('--study-shade',String(pulse(.029,.05,.228,.254,t)));
  sky.hidden=!skyReady || opacity<.001;
  marble.hidden=sky.hidden || !((t>=.065 && t<=.106) || (t>=.204 && t<=.229));
  marble.setAttribute('aria-label',language==='zh'?'进入弹珠里的星河':'Explore the galaxy inside the marble');
  intro.classList.toggle('in-sky',skyReady && t>.033 && t<.245);
  intro.classList.toggle('sky-cover',skyReady && opacity>=.999);
}
let activeWork='';
let covers;
function prepareCovers(){
  if(covers)return;
  const template=portal.querySelector('img');
  covers=projects.map(project=>{
    const image=template.cloneNode(false);
    image.src=project.cover;
    return image;
  });
}
const processSteps=[...portal.querySelectorAll('.my-project-process li')];
const documentLines=[...portal.querySelectorAll('.my-document i')];
function showProject(p){
  const project=projects[p];
  const frame=frames[p];
  const step=Math.min(3,Math.floor(4*clamp((progress-frame.start)/(2*(frame.stop-frame.start)))));
  if(activeWork!==language+p || portal.dataset.step!==String(step)){
    portal.dataset.step=String(step);
    portal.style.setProperty('--step',step);
    processSteps.forEach((el,i)=>el.classList.toggle('is-current',i===step));
    documentLines.forEach((el,i)=>el.classList.toggle('is-current',i===2*step+1));
  }
  if(activeWork===language+p)return;
  activeWork=language+p;
  portal.dataset.project=String(p);
  portal.dataset.visual=project.visual;
  portal.href=project.url;
  const labels=project.process?.[language];
  portal.querySelector('.my-project-process').hidden=!labels;
  processSteps.forEach((el,i)=>text(el,labels?.[i]||''));
  const number=n=>String(n).padStart(2,'0');
  text(portal.querySelector('small'),number(p+1)+' / '+project.label[language]);
  text(portal.querySelector('strong'),project.name[language]);
  text(portal.querySelector('.my-project-thesis'),project.thesis[language]);
  portal.querySelector('.my-project-description').hidden=true;
  text(portal.querySelector('em'),(language==='zh'?'查看项目':'View project')+' ↗');
  const image=portal.querySelector('img');
  // A reused img can keep painting the previous project until the new file decodes.
  if(image!==covers[p])image.replaceWith(covers[p]);
}
function read(){
  progress=reduced?1:storyProgress(scrollY-intro.offsetTop,baseScroll(),extra,skyScroll);
  const c=copy[language],stage=stageAt(progress),chapter=skyReady && progress>.05 && progress<.23?1:proseChapterAt(progress);
  intro.dataset.chapter=String(chapter);
  intro.dataset.language=language;intro.dataset.stage=String(stage);intro.dataset.progress=progress.toFixed(4);
  if(!reduced && !narrativeRequested && progress>=.16){
    narrativeRequested=true;
    import('/intro-assets/narrative-scene.js').then(m=>m.mountNarrative(intro,()=>progress,()=>language))
      .catch(e=>console.error('Narrative scene failed',e));
  }
  const inBuild=progress>=.65&&progress<.84;
  if(inBuild || wasBuilding!==inBuild)updateBuild(intro,progress,language);
  wasBuilding=inBuild;
  text(q('#my-kicker'),c.stages[chapter][0]);
  prose(q('#my-title'),c.stages[chapter][1]);prose(q('#my-copy'),c.stages[chapter][2]);
  text(q('#my-writing'),language==='zh'?'文章':'Writing');
  text(q('#my-skip'),c.skip);text(q('#my-replay'),c.replay);text(nextButton,c.scroll+' ↓');
  nextButton.hidden=reduced||progress>=.98;
  replay.hidden=reduced||progress<.01;
  text(q('#my-language'),language==='zh'?'EN':'CN');q('#my-language').setAttribute('aria-label',language==='zh'?'Switch to English':'切换为中文');
  ['#my-enter','#my-stars','#my-build'].forEach((s,j)=>text(q(s),c.paths[j]));text(q('#my-terminal'),c.terminal);
  if(progress>=.74&&progress<=.925)prepareCovers();
  if(progress>=.79&&progress<=.925)showProject(projectAt(progress,frames));
  const show=pulse(.84,.855,.906,.92,progress),enabled=chapter===9&&show>.8;
  portal.style.opacity=String(show);portal.style.transform='translate(-50%,-50%) perspective(1400px) rotateY('+((1-ease(.65,.68,progress))*-22)+'deg) scale('+(.88+.12*show)+')';
  portal.style.pointerEvents=enabled?'auto':'none';portal.tabIndex=enabled?0:-1;portal.setAttribute('aria-hidden',String(!enabled));
  const w=worldProgress(progress);
  // Build scenes own their headings; the work chapter has a separate text column.
  showSky(progress);
  // Change the title while it is dimmed, at the same point in either direction.
  const fade=skyReady
    ? 1-ease(.012,.033,progress)+pulse(.055,.072,.098,.113,progress)+ease(.258,.279,progress)
    : 1-pulse(.102,.123,.13,.145,progress)-pulse(.203,.222,.23,.244,progress);
  const captionOpacity=chapter===9?ease(.84,.85,progress)*(1-ease(.904,.91,progress)):
    (1-pulse(.645,.65,.921,.94,progress))*fade;
  q('.my-caption').style.opacity=String(captionOpacity);
  q('.my-caption').setAttribute('aria-hidden',String(captionOpacity<.1));
  const closing=reduced?1:ease(.93,.963,progress);q('.my-exits').style.opacity=String(closing);q('.my-exits').style.pointerEvents=closing>.7?'auto':'none';
  q('.my-exits').setAttribute('aria-hidden',String(closing<.7));q('.my-exits').querySelectorAll('a').forEach(el=>el.tabIndex=closing>.7?0:-1);
  q('.my-finale').style.opacity=String(reduced?.75:ease(.935,.97,progress)*.78);
  q('.my-dock-logo').style.opacity=String(ease(.91,.935,progress));
  q('.my-final-brand').style.opacity=String(ease(.93,.965,progress));
  q('.my-final-clouds').style.opacity=String(ease(.91,.97,progress));
  q('.my-final-note').hidden=true;
  text(q('.my-final-name b'),language==='zh'?'墨鵷':'MOYUAN');
  text(q('.my-final-name span'),language==='zh'?'MOYUAN':'');
  q('.my-stage').style.clipPath='none';
  const progressBar=q('#my-progress-bar');if(progressBar)progressBar.style.transform='scaleX('+progress.toFixed(4)+')';
  const chapterNav=q('.my-chapter-nav');
  if(chapterNav){
    const dots=[...chapterNav.querySelectorAll('button')];
    const activeIdx=[0,1,2,4,7,9,10].filter(n=>chapter>=n).length-1;
    chapterNav.setAttribute('aria-label',language==='en'?'Prologue chapters':'序章章节导航');
    dots.forEach((btn,idx)=>{
      const label=btn.dataset[language]||btn.dataset.zh||'';
      const span=btn.querySelector('span');if(span&&span.textContent!==label)span.textContent=label;
      if(btn.getAttribute('aria-label')!==label)btn.setAttribute('aria-label',label);
      btn.classList.toggle('is-active',idx===activeIdx);
      btn.setAttribute('aria-current',idx===activeIdx?'step':'false');
    });
  }
  host.dataset.worldProgress=w.toFixed(4);
  window.dispatchEvent(new Event('moyuan:intro-progress'));
}
q('#my-replay').addEventListener('click',()=>{scrollTo({top:0,behavior:reduced?'instant':'smooth'});window.dispatchEvent(new Event('moyuan:replay'));});
function jump(target){
  const top=intro.offsetTop+scrollPosition(target,baseScroll(),extra,skyScroll);
  scrollTo({top,behavior:reduced?'instant':'smooth'});
}
nextButton.addEventListener('click',()=>jump(nextReadingStop(progress,stops,frames)));
q('.my-chapter-nav')?.addEventListener('click',event=>{
  const button=event.target.closest('button[data-target]');
  if(button)jump(clamp(Number(button.dataset.target)));
});
q('#my-language').addEventListener('click',()=>{language=language==='zh'?'en':'zh';window.MoyuanI18n?.setLanguage(language);read();});
window.addEventListener('moyuan:language',e=>{language=e.detail==='en'?'en':'zh';read();});
let scrollFrame=0;
function scheduleRead(){if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;read();});}
window.addEventListener('scroll',scheduleRead,{passive:true});window.addEventListener('resize',()=>{sizePassage();scheduleRead();});
read();
if(!reduced){
  import('./armillary.js?v=20261212-mark').then(async ({mountSky})=>{
    await mountSky(sky,()=>progress,marble);
    skyReady=true;
    function locateStudy(){
      if(location.hash==='#study')scrollTo({top:scrollPosition(skyStops[0],baseScroll(),extra,skyScroll),behavior:'instant'});
    }
    if(scrollY<1)locateStudy();
    window.addEventListener('hashchange',locateStudy);
    read();
  }).catch(error=>console.warn('Armillary unavailable',error));
  let switched=false;
  async function useCanvas(){
    if(switched)return;
    switched=true;
    try{
      const {mountInkCanvas}=await import('./ink-canvas.js?v=20261212-contact');
      mountInkCanvas(host,()=>progress);
    }catch(error){
      q('#fallback').classList.add('visible');
      console.error(error);
    }
  }
  host.addEventListener('ink-renderer-unavailable',useCanvas,{once:true});
  import('./spatial-scene.js?v=20261212-contact').then(m=>m.mount(host,()=>worldProgress(progress))).catch(useCanvas);
}
