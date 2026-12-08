(() => {
  const audio = document.getElementById('audio');
  const codeContent = document.getElementById('codeContent');
  const gutter = document.getElementById('gutter');
  const miniLines = document.getElementById('miniLines');
  const playBtn = document.getElementById('playBtn');
  const startBtn = document.getElementById('startBtn');
  const startOverlay = document.getElementById('startOverlay');
  const seekBar = document.getElementById('seekBar');
  const currentTime = document.getElementById('currentTime');
  const duration = document.getElementById('duration');
  const lineStatus = document.getElementById('lineStatus');
  const sessionState = document.getElementById('sessionState');
  const terminalStatus = document.getElementById('terminalStatus');
  const stage = document.getElementById('stage');
  const lines = [];
  let data = [];
  let lastRendered = '';
  let isSeeking = false;

  const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const timeText = t => `${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
  const linePrefix = i => `<span class="kw">const</span> <span class="var">memory_${String(i+1).padStart(2,'0')}</span> <span class="punct">=</span> <span class="str">&quot;`;

  async function init(){
    try {
      const response = await fetch('data/lyrics.json');
      if(!response.ok) throw new Error('Could not load lyrics.json');
      data = await response.json();
      const grouped = new Map();
      data.forEach(item => {
        if(!grouped.has(item.line_index)) grouped.set(item.line_index, []);
        grouped.get(item.line_index).push(item);
      });
      [...grouped.entries()].sort((a,b)=>a[0]-b[0]).forEach(([index,words],i)=>{
        lines.push({index,words,start:words[0].start,end:words[words.length-1].end});
      });
      buildEditor();
      document.getElementById('syncReadout').textContent = `${data.length} TIMED WORDS · ${lines.length} CODE BLOCKS`;
      terminalStatus.textContent = 'lyrics.json loaded · audio engine ready';
    } catch(error){
      terminalStatus.textContent = error.message;
      codeContent.textContent = '// Unable to load data/lyrics.json';
    }
  }

  function buildEditor(){
    codeContent.innerHTML = lines.map((line,i)=>`<div class="code-line" id="line-${i}">${linePrefix(i)}<span class="string-content" id="text-${i}"></span><span class="cursor" id="cursor-${i}"></span><span class="punct" id="end-${i}"></span></div>`).join('') +
      `<div class="code-line" id="outro"><span class="comment">// session complete. some memories keep running.</span></div>`;
    gutter.innerHTML = lines.map((_,i)=>`<div id="num-${i}">${String(i+1).padStart(2,'0')}</div>`).join('') + `<div>··</div>`;
    miniLines.innerHTML = Array.from({length:25},(_,i)=>`<i style="width:${18+(i*17%43)}px"></i>`).join('');
  }

  function getProgress(line,t){
    let visible=''; let activeWord=-1; let complete=false;
    for(let i=0;i<line.words.length;i++){
      const w=line.words[i];
      if(t < w.start) break;
      const span=Math.max(.025,w.end-w.start);
      const p=Math.max(0,Math.min(1,(t-w.start)/span));
      // Uneven character intervals make each word feel typed, not revealed as a block.
      let elapsed=0, chars=0;
      const weights=Array.from(w.word,(_,j)=>{
        const seed=(line.index+1)*97+(i+1)*31+(j+1)*13;
        return .72+((Math.sin(seed*12.9898)*43758.5453)%1+1)%1*.68+(j===0?.16:0);
      });
      const total=weights.reduce((a,b)=>a+b,0);
      for(let j=0;j<weights.length;j++){
        elapsed+=weights[j]/total;
        if(p>=elapsed || p>=.995) chars++; else break;
      }
      visible += w.word.slice(0,chars);
      if(p<1){activeWord=i;break;}
      if(i<line.words.length-1) visible+=' ';
    }
    if(t>=line.end){visible=line.words.map(w=>w.word).join(' ');complete=true;activeWord=-1;}
    return {visible,activeWord,complete};
  }

  function render(t){
    if(!lines.length) return;
    const currentIndex=lines.findIndex(line=>t>=line.start && t<=line.end);
    const activeIndex=currentIndex>=0?currentIndex:(t<lines[0].start?-1:lines.findIndex(line=>t<line.start)-1);
    const stateKey=`${Math.floor(t*30)}:${activeIndex}`;
    if(stateKey===lastRendered) return;
    lastRendered=stateKey;
    lines.forEach((line,i)=>{
      const el=document.getElementById(`line-${i}`);
      const textEl=document.getElementById(`text-${i}`);
      const cursor=document.getElementById(`cursor-${i}`);
      const end=document.getElementById(`end-${i}`);
      const num=document.getElementById(`num-${i}`);
      const p=getProgress(line,t);
      const isActive=i===activeIndex;
      const isPast=t>line.end;
      el.classList.toggle('current',isActive);
      el.classList.toggle('completed',isPast);
      num.classList.toggle('active',isActive);
      textEl.textContent=p.visible;
      cursor.style.display=(isActive || (t>=line.start && t<line.end))?'inline-block':'none';
      cursor.classList.toggle('typing',isActive);
      end.textContent=p.complete?'”;':'';
      if(isActive && p.activeWord>=0){
        const word=line.words[p.activeWord];
        lineStatus.textContent=`Ln ${i+1}, Col ${p.visible.length+1}`;
        terminalStatus.textContent=`typing token: ${word.word.toLowerCase()} · ${(Math.max(0,t-word.start)).toFixed(2)}s`;
      }
    });
    const outro=document.getElementById('outro');
    if(outro) outro.style.opacity=t>=33.56?'1':'.3';
    if(activeIndex>=0){
      const active=document.getElementById(`line-${activeIndex}`);
      const area=document.getElementById('codeArea');
      const target=Math.max(0,active.offsetTop-area.clientHeight*.48);
      codeContent.style.transform=`translateY(${-target}px)`;
      codeContent.style.transition='transform .5s cubic-bezier(.2,.7,.2,1)';
    } else {codeContent.style.transform='translateY(0)';}
  }

  function update(){
    const t=audio.currentTime||0;
    render(t);
    currentTime.textContent=timeText(t);
    if(!isSeeking) seekBar.value=t;
    const pct=audio.duration?100*t/audio.duration:0;
    seekBar.style.background=`linear-gradient(90deg,#90d7ac 0%,#90d7ac ${pct}%,#33434d ${pct}%,#33434d 100%)`;
    if(!audio.paused){sessionState.textContent='RECORDING';stage.classList.add('playing');playBtn.textContent='Ⅱ';}
    else {sessionState.textContent=t>0?'PAUSED':'STANDBY';stage.classList.remove('playing');playBtn.textContent='▶';}
    requestAnimationFrame(update);
  }

  async function play(){
    try{await audio.play();startOverlay.classList.add('hidden');}catch(e){terminalStatus.textContent='Click Start session to allow audio playback';}
  }
  playBtn.addEventListener('click',()=>audio.paused?play():audio.pause());
  startBtn.addEventListener('click',play);
  document.getElementById('restartBtn').addEventListener('click',()=>{audio.currentTime=0;play();});
  document.getElementById('muteBtn').addEventListener('click',()=>{audio.muted=!audio.muted;document.getElementById('volumeLabel').textContent=audio.muted?'MUTED':'100%';});
  seekBar.addEventListener('input',()=>{isSeeking=true;audio.currentTime=Number(seekBar.value);render(audio.currentTime);currentTime.textContent=timeText(audio.currentTime);});
  seekBar.addEventListener('change',()=>{isSeeking=false;});
  audio.addEventListener('loadedmetadata',()=>{seekBar.max=audio.duration;duration.textContent=timeText(audio.duration);});
  audio.addEventListener('ended',()=>{sessionState.textContent='COMPLETED';terminalStatus.textContent='process exited with code 0';});
  window.addEventListener('keydown',e=>{
    if(e.code==='Space' && !['BUTTON','INPUT'].includes(document.activeElement.tagName)){e.preventDefault();audio.paused?play():audio.pause();}
    if(e.code==='ArrowRight')audio.currentTime=Math.min(audio.duration||33.89,audio.currentTime+2);
    if(e.code==='ArrowLeft')audio.currentTime=Math.max(0,audio.currentTime-2);
  });
  init().then(()=>requestAnimationFrame(update));
})();
