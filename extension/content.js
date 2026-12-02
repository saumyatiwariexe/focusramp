/* Isolated-world, top-frame only. Never reads text, inputs, page titles or URLs.
 * Coordinates and DOM references are transient; only scroll-burst counts leave this script. */
(()=>{
  let preferences={},active=false,scrolls=0,host=null,shadow=null,style=null,gesture=null;
  let pendingTimer=0,pendingScroll=null,lastInput=0,lastScroll=0,burstOpen=false,burstTimer=0,refreshTimer=0;
  const DELAY=350,SCALE=.6;
  async function send(type){try{const result=await chrome.runtime.sendMessage({type});if(!result?.ok)throw new Error(result?.error||'Unavailable');return result;}catch{disableLocally();return null;}}
  function own(event){return event.composedPath().includes(host);}
  function exempt(target){return !(target instanceof Element)||Boolean(target.closest('input,textarea,select,option,form,[contenteditable]:not([contenteditable="false"]),video,audio,canvas,iframe,[role="textbox"],[role="slider"],[role="combobox"],[role="spinbutton"],[data-focusramp-pill]'));}
  function cancelPending(){clearTimeout(pendingTimer);pendingTimer=0;pendingScroll=null;gesture=null;}
  function disableLocally(){active=false;preferences={};cancelPending();document.documentElement?.removeAttribute('data-focusramp-gray');host?.remove();host=null;shadow=null;}
  function mount(){
    if(!document.documentElement)return;
    if(!style){style=document.createElement('style');style.textContent='html[data-focusramp-gray="1"]{filter:grayscale(1)!important}';document.documentElement.append(style);}
    document.documentElement.toggleAttribute('data-focusramp-gray',Boolean(active&&preferences.grayscale));
    if(active&&preferences.grayscale)document.documentElement.setAttribute('data-focusramp-gray','1');
    const show=active&&Object.values(preferences).some(Boolean);
    if(!show){host?.remove();host=null;shadow=null;return;}
    if(!host){
      host=document.createElement('div');host.setAttribute('data-focusramp-pill','');host.style.cssText='all:initial!important;position:fixed!important;right:16px!important;bottom:16px!important;z-index:2147483647!important;display:block!important;max-width:calc(100vw - 32px)!important;';
      shadow=host.attachShadow({mode:'open'});
      const css=document.createElement('style');css.textContent=':host{color-scheme:light}*{box-sizing:border-box}.pill{font:14px/1.4 "Segoe UI",Arial,sans-serif;display:flex;align-items:center;gap:12px;background:#192d27;color:#fff;border:1px solid #53665c;border-radius:12px;padding:8px 10px 8px 16px;box-shadow:0 6px 24px #0003;max-width:calc(100vw - 32px)}.info{min-width:0}.name{font-weight:700;font-size:14px}.detail{font-size:12px;color:#d4e3da;max-width:190px}button{font:600 13px "Segoe UI",Arial,sans-serif;min-height:44px;border:1px solid #82988b;background:transparent;color:white;border-radius:7px;padding:8px;cursor:pointer;white-space:nowrap}button:hover{background:#385346}button:focus-visible{outline:3px solid #ddf2ae;outline-offset:2px}@media(max-width:420px){.pill{gap:8px;padding-left:10px}.detail{max-width:105px}}';
      const pill=document.createElement('div');pill.className='pill';pill.setAttribute('role','region');pill.setAttribute('aria-label','FocusRamp page controls');
      const info=document.createElement('div');info.className='info';const name=document.createElement('div');name.className='name';name.textContent='FocusRamp';const detail=document.createElement('div');detail.className='detail';detail.id='detail';info.append(name,detail);
      const off=document.createElement('button');off.textContent='Effects off';off.addEventListener('click',()=>{disableLocally();void send('effects-off');});
      const leave=document.createElement('button');leave.textContent='Leave';leave.addEventListener('click',()=>void send('leave-site'));
      pill.append(info,off,leave);shadow.append(css,pill);document.documentElement.append(host);
    }
    const bits=[];if(preferences.scrollCounting)bits.push(`${scrolls} scrolls`);if(preferences.touchDelay)bits.push('350 ms delay');if(preferences.slowScroll)bits.push('slower swipes');if(preferences.grayscale)bits.push('grayscale');shadow.getElementById('detail').textContent=bits.join(' · ');
  }
  async function refresh(){const state=await send('content-config');if(!state)return;active=state.active;preferences=state.preferences;scrolls=state.scrolls;cancelPending();mount();}
  function countScroll(){
    if(!active||!preferences.scrollCounting||Date.now()-lastInput>900)return;
    lastScroll=Date.now();clearTimeout(burstTimer);burstTimer=setTimeout(()=>{burstOpen=false;},800);
    if(burstOpen)return;burstOpen=true;
    void send('scroll-burst').then(result=>{if(result?.counted){scrolls=result.scrolls;mount();}});
  }
  function container(target){
    for(let node=target instanceof Element?target:null;node&&node!==document.documentElement;node=node.parentElement){
      const css=getComputedStyle(node);if(/auto|scroll/.test(css.overflowY)&&node.scrollHeight>node.clientHeight+2)return node;
    }
    return document.scrollingElement||document.documentElement;
  }
  function scheduleScroll(target,x,y){
    const element=container(target);
    if(pendingScroll&&pendingScroll.element===element){pendingScroll.x+=x;pendingScroll.y+=y;return;}
    clearTimeout(pendingTimer);pendingScroll={element,x,y};
    pendingTimer=setTimeout(()=>{const move=pendingScroll;pendingScroll=null;pendingTimer=0;if(!active||!preferences.slowScroll||!move?.element.isConnected)return;lastInput=Date.now();move.element.scrollBy({left:move.x,top:move.y,behavior:'instant'});},DELAY);
  }
  document.addEventListener('scroll',countScroll,{capture:true,passive:true});
  document.addEventListener('wheel',event=>{
    if(!active||!event.isTrusted||own(event))return;lastInput=Date.now();
    if(!preferences.slowScroll||event.ctrlKey||event.metaKey||exempt(event.target)||!event.cancelable)return;
    event.preventDefault();event.stopImmediatePropagation();const units=event.deltaMode===1?16:event.deltaMode===2?innerHeight:1;
    scheduleScroll(event.target,event.deltaX*units*SCALE,event.deltaY*units*SCALE);
  },{capture:true,passive:false});
  // Keyboard activation remains native. Mouse/touch clicks on editable, form and
  // media elements remain native; sites may reject synthetic replays elsewhere.
  document.addEventListener('click',event=>{
    if(!active||!preferences.touchDelay||!event.isTrusted||event.detail===0||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||own(event)||exempt(event.target))return;
    const target=event.target instanceof Element?event.target.closest('a,button,[role="button"],[role="link"]'):null;
    if(!target||exempt(target)||typeof target.click!=='function')return;
    event.preventDefault();event.stopImmediatePropagation();
    setTimeout(()=>{if(active&&preferences.touchDelay&&target.isConnected&&!exempt(target))target.click();},DELAY);
  },true);
  document.addEventListener('touchstart',event=>{
    if(!active||own(event))return;lastInput=Date.now();
    if(event.touches.length!==1){gesture=null;return;}
    if(!preferences.slowScroll||exempt(event.target)||!event.cancelable)return;
    const touch=event.touches[0];gesture={target:event.target,x:touch.clientX,y:touch.clientY,lastX:touch.clientX,lastY:touch.clientY};
  },{capture:true,passive:false});
  document.addEventListener('touchmove',event=>{
    if(!active)return;lastInput=Date.now();if(!gesture)return;
    if(event.touches.length!==1||!event.cancelable){gesture=null;return;}
    gesture.lastX=event.touches[0].clientX;gesture.lastY=event.touches[0].clientY;
    if(Math.hypot(gesture.x-gesture.lastX,gesture.y-gesture.lastY)>8){gesture.moved=true;event.preventDefault();event.stopImmediatePropagation();}
  },{capture:true,passive:false});
  document.addEventListener('touchend',event=>{
    if(!gesture)return;const current=gesture;gesture=null;if(!current.moved)return;if(event.cancelable)event.preventDefault();event.stopImmediatePropagation();
    const x=current.x-current.lastX,y=current.y-current.lastY;
    if(Math.hypot(x,y)>8)scheduleScroll(current.target,x*SCALE,y*SCALE);
  },{capture:true,passive:false});
  document.addEventListener('touchcancel',()=>{gesture=null;},{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelPending();});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;if(changes.config){void refresh();}else if(changes.days){clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>void refresh(),100);}});
  if(document.documentElement)void refresh();else document.addEventListener('DOMContentLoaded',()=>void refresh(),{once:true});
})();
