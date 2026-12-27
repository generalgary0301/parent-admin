(function(){
  var $ = function(s,el){return (el||document).querySelector(s);};
  var app = $('#app');
  var tab = 'home';
  var pin='';
  var toastT=0;

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function S(){return Store.get();}

  function fmt(iso){
    if(!iso) return '—';
    var d=new Date(iso); if(isNaN(d)) return iso;
    var now=new Date();
    var pad=function(n){return ('0'+n).slice(-2);};
    var t=d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes());
    var diff=now-d;
    if(diff>=0 && diff<60*1000) return '剛剛';
    if(diff>=0 && diff<60*60*1000) return Math.floor(diff/60000)+' 分鐘前';
    if(diff>=0 && diff<24*60*60*1000 && d.getDate()===now.getDate()) return '今天 '+pad(d.getHours())+':'+pad(d.getMinutes());
    return t+'（台北時間）';
  }
  function fmtClock(iso){
    var d=new Date(iso); if(isNaN(d)) return '';
    var pad=function(n){return ('0'+n).slice(-2);};
    return pad(d.getHours())+':'+pad(d.getMinutes());
  }
  function mmss(ms){
    var s=Math.max(0,Math.ceil(ms/1000));
    var m=Math.floor(s/60); s=s%60;
    return ('0'+m).slice(-2)+':'+('0'+s).slice(-2);
  }

  function toast(msg){
    var t=$('#toast'); if(!t){t=document.createElement('div');t.id='toast';t.className='toast';document.body.appendChild(t);}
    t.textContent=msg; t.classList.add('show');
    clearTimeout(toastT); toastT=setTimeout(function(){t.classList.remove('show');},2200);
  }

  function modal(title, body, buttons){
    closeModal();
    var d=document.createElement('div'); d.className='modal'; d.id='modal';
    d.innerHTML='<div class="box"><h2>'+title+'</h2>'+body+'<div class="btn-row" style="margin-top:12px">'+buttons+'</div></div>';
    document.body.appendChild(d);
    d.addEventListener('click',function(e){if(e.target===d) closeModal();});
    return d;
  }
  function closeModal(){var m=$('#modal'); if(m)m.remove();}

  /* ---------- progress helpers ---------- */
  function peek(key){return S().lvp[key]||{runs:0,stars:0,tries:0};}
  function done(key){return peek(key).stars>0;}
  function forced(key){return !!S().settings.forceOpen[key];}
  function zyDoneCount(){
    return CUR.zy.filter(function(x){return done(x.key);}).length;
  }
  function mathDoneCount(){
    return CUR.math.filter(function(x){return done(x.key);}).length;
  }
  function statusOf(key, prevDone){
    if(done(key)) return 'done';
    if(forced(key) || S().settings.unlockAll) return 'open';
    if(prevDone) return 'next';
    return 'locked';
  }
  function tagOf(st){
    return {done:'已過關',open:'已開放',next:'進行中',locked:'未解鎖'}[st]||st;
  }

  /* ---------- views ---------- */
  function shell(inner, hideNav){
    var s=S();
    var pause=s.settings.pause.on;
    var th=s.theater.active;
    var kidReady=s.child&&s.child.kidReady;
    var status = !kidReady ? '<span class="pill">律恩帳號未設定</span>'
      : pause ? '<span class="pill off"><i class="dot"></i>已暫停</span>'
      : th ? '<span class="pill" style="color:var(--gold);background:rgba(255,209,102,.14)"><i class="dot"></i>放映中</span>'
      : '<span class="pill on"><i class="dot"></i>律恩帳號已設定</span>';
    return '<div class="demo-banner">爸爸遠端管理・連到真實雲端（不是練習網站）</div>'+
      '<header class="top"><div class="brand"><div class="logo">👨‍👦</div><div><h1>爸爸遠端管理</h1><p>律恩的太空學習基地</p></div></div>'+status+'</header>'+
      '<div class="wrap">'+inner+'</div>'+
      (hideNav?'':'<nav class="nav">'+
        navBtn('home','🏠','總覽')+navBtn('progress','🗺️','進度')+navBtn('stars','⭐','星星')+
        navBtn('theater','📺','放映')+navBtn('more','⚙️','更多')+
      '</nav>');
  }
  function navBtn(id,e,l){return '<button data-tab="'+id+'" class="'+(tab===id?'on':'')+'"><span class="e">'+e+'</span>'+l+'</button>';}


  function viewLogin(){
    app.className='app login-mode';
    var err=S().bootError||'';
    app.innerHTML='<div class="login">'+
      '<div class="demo-banner">獨立的爸爸管理網站・請用小吉的 Google 帳號登入</div>'+
      '<div class="hero"><div class="logo">👨‍👦</div><h1>爸爸遠端管理</h1>'+
      '<p class="sub">用 Google 登入後，可以查看律恩的練習紀錄，並遠端調整設定。<br>第一次成功登入的 Google 帳號會綁定為「爸爸」，之後只有這個帳號能進來。</p></div>'+
      (err?'<div class="warnbox">'+esc(err)+'</div>':'')+
      '<button class="btn gold" id="btn-google" style="max-width:320px;margin:16px auto;display:flex">用 Google 帳號登入</button>'+
      '<p class="muted" style="text-align:center;margin-top:28px">學習網站仍是原本網址（含首頁互動區）。<br>這裡只管理、不練習。</p></div>';
    document.getElementById('btn-google').onclick=function(){
      var b=document.getElementById('btn-google');b.disabled=true;b.textContent='正在登入…';
      Store.loginGoogle().then(function(){ /* onChange will re-render */ }).catch(function(){
        b.disabled=false;b.textContent='用 Google 帳號登入';
        go('login');
      });
    };
  }


  function viewHome(){
    var s=S();
    var usedToday=s.reward.hist.filter(function(h){return h.t.slice(0,10)===Store.today() || (new Date(h.t).toDateString()===new Date().toDateString());}).length;
    // usedToday based on local date
    usedToday = s.reward.hist.filter(function(h){
      var d=new Date(h.t); var n=new Date();
      return d.getFullYear()===n.getFullYear()&&d.getMonth()===n.getMonth()&&d.getDate()===n.getDate();
    }).length;
    var left=Math.max(0,s.settings.cap-usedToday);
    var pause=s.settings.pause.on;
    var sch=s.settings.pause.schedule;
    var thLeft=Store.theaterLeft();
    var inner='';

    if(s.bootError){inner+='<div class="card warnbox"><b>連線提醒</b><p class="muted" style="margin:6px 0 0">'+esc(s.bootError)+'</p></div>';}
    if(s.conflict){inner+='<div class="card warnbox"><b>⚠️ 進度不一致，請爸爸選擇</b><p class="muted">這台裝置 ⭐'+(s.conflict.local&&s.conflict.local.bal)+'，帳號 ⭐'+(s.conflict.cloud&&s.conflict.cloud.bal)+'。請選要用哪一份，不要讓系統自己覆蓋。</p>'+
      '<div class="btn-row"><button class="btn gold" id="cf-local">用裝置的進度</button><button class="btn teal" id="cf-cloud">用帳號的進度</button></div></div>';}
    if(!s.child||!s.child.kidReady){inner+='<div class="card warnbox"><b>還沒設定律恩的登入密碼</b><p class="muted" style="margin:6px 0 0">律恩要在學習網站點頭像、輸入 6 位數字才能把紀錄傳到這裡。請先設定。</p><button class="btn gold" id="go-pin">設定律恩的登入密碼</button></div>';}



    if(pause){
      inner+='<div class="card warnbox"><b>🌙 學習網站目前已暫停</b><p class="muted" style="margin:6px 0 0">律恩已登入的裝置連上網後會看到休息畫面，無法繼續練習或放映。</p>'+
        '<button class="btn teal" id="resume">恢復學習</button></div>';
    }
    if(s.theater.active && thLeft>0){
      inner+='<div class="card" style="background:rgba(255,209,102,.1)"><b>📺 放映室進行中</b>'+
        '<div class="timer-big" id="th-left">'+mmss(thLeft)+'</div>'+
        '<p class="muted" style="text-align:center;margin:0">將於 '+esc(fmtClock(s.theater.endAt))+' 結束（台北時間）</p>'+
        '<button class="btn danger" id="end-th">立即結束放映</button></div>';
    }

    inner+='<div class="card hero-stars"><div class="muted">律恩的星星存摺</div>'+
      '<div class="n">⭐ '+s.reward.bal+'</div>'+
      '<div class="u">累計存了 '+s.reward.earned+' 顆・已兌換 '+s.reward.hist.length+' 次</div>'+
      '<div class="stats"><div class="stat"><b>'+(s.lvp.strokeDone||0)+' / '+CUR.strokeTotal+'</b><span>筆順符號</span></div>'+
      '<div class="stat"><b>'+zyDoneCount()+' / '+CUR.zy.length+'</b><span>注音關卡</span></div>'+
      '<div class="stat"><b>'+mathDoneCount()+' / '+CUR.math.length+'</b><span>數學關卡</span></div></div></div>';

    inner+='<div class="card"><h2>律恩的帳號</h2>';
    if(!s.child||!s.child.kidReady){
      inner+='<p class="muted" style="margin:0">律恩帳號未設定。請先設 6 位登入密碼。</p>';
    }else if(s.device.lastSeen){
      inner+='<div class="okbox" style="margin:0"><b>律恩帳號已設定</b><div class="muted">最後同步 '+esc(fmt(s.device.lastSeen))+(s.device.name?'・'+esc(s.device.name):'')+'</div></div>';
    }else{
      inner+='<div class="okbox" style="margin:0"><b>律恩帳號已設定</b><div class="muted">還沒有從學習網站同步進度。請律恩在學習網站點頭像登入後練習。</div></div>';
    }
    if(sch) inner+='<p class="muted" style="margin:8px 0 0">每天休息時段：'+esc(sch.start)+'–'+esc(sch.end)+'（台北時間）</p>';
    inner+='<p class="muted" style="margin:8px 0 0">今天還可兌換 <b>'+left+'</b> 次（上限 '+s.settings.cap+'）・選擇題 '+ (s.settings.qsec||'不計時') +(s.settings.qsec?' 秒':'')+'・輸入題 '+(s.settings.isec||'不計時')+(s.settings.isec?' 秒':'')+'</p></div>';

    inner+='<div class="quick">'+
      '<button class="qbtn gold" data-go="stars"><span class="e">⭐</span><b>加減星星</b><span>會留下紀錄</span></button>'+
      '<button class="qbtn" data-go="theater"><span class="e">📺</span><b>開放放映室</b><span>遠端給 N 分鐘</span></button>'+
      (pause
        ? '<button class="qbtn ok" id="q-resume"><span class="e">☀️</span><b>恢復學習</b><span>取消暫停</span></button>'
        : '<button class="qbtn warn" id="q-pause"><span class="e">🌙</span><b>暫停網站</b><span>例如睡覺時間</span></button>')+
      '<button class="qbtn" data-go="progress"><span class="e">🔓</span><b>開關關卡</b><span>指定開放或解鎖</span></button>'+
      '</div>';

    inner+='<div class="card" style="margin-top:12px"><h2>最近紀錄</h2>';
    if(!s.audit.length) inner+='<div class="empty">還沒有操作紀錄</div>';
    else s.audit.slice(0,5).forEach(function(a){
      inner+='<div class="log"><div style="flex:1">'+esc(a.text)+'<div class="when">'+esc(fmt(a.t))+'</div></div></div>';
    });
    inner+='</div>';

    app.className='app';
    app.innerHTML=shell(inner);
    bindNav();
    var gp=$('#go-pair'); if(gp) gp.onclick=function(){go('pair');};
    var rs=$('#resume'); if(rs) rs.onclick=function(){Store.resume();toast('已恢復學習網站');go('home');};
    var qr=$('#q-resume'); if(qr) qr.onclick=function(){Store.resume();toast('已恢復學習網站');go('home');};
    var qp=$('#q-pause'); if(qp) qp.onclick=confirmPause;
    var et=$('#end-th'); if(et) et.onclick=function(){Store.endTheater();toast('已結束放映室');go('home');};
    app.querySelectorAll('[data-go]').forEach(function(b){b.onclick=function(){go(b.getAttribute('data-go'));};});
    if(s.theater.active) tickTheater();

    var gp2=$('#go-pin'); if(gp2) gp2.onclick=function(){go('pair');};
    var cl=$('#cf-local'); if(cl) cl.onclick=function(){Store.resolveConflict(true).then(function(){toast('已選擇用裝置進度；請律恩再開一次學習網站');go('home');});};
    var cc=$('#cf-cloud'); if(cc) cc.onclick=function(){Store.resolveConflict(false).then(function(){toast('已選擇用帳號進度');go('home');});};
  }

  function tickTheater(){
    var el=$('#th-left'); if(!el) return;
    var left=Store.theaterLeft();
    if(left<=0){Store.endTheater();toast('放映時間到了');go(tab);return;}
    el.textContent=mmss(left);
    setTimeout(function(){ if(tab==='home'||tab==='theater') tickTheater(); },500);
  }

  function confirmPause(){
    modal('暫停學習網站','<p>律恩已登入的裝置連上網後會立刻進入休息畫面，不能練習也不能看放映室。離線時要等下次上網才會生效。</p>',
      '<button class="btn danger" id="m-ok">確定暫停</button><button class="btn ghost" id="m-no">取消</button>');
    $('#m-ok').onclick=function(){closeModal();Store.pauseNow();toast('已暫停學習網站');go(tab);};
    $('#m-no').onclick=closeModal;
  }

  function viewProgress(){
    var s=S();
    var inner='<div class="card"><h2>關卡與解鎖</h2><p class="muted" style="margin:0 0 8px">學習網站預設仍是由下往上按順序解鎖。你可以「全部解鎖」，或只開放指定關卡給律恩先試。</p>'+
      '<label class="row"><div><b>全部解鎖</b><div class="muted">與學習網站家長專區的「全部解鎖」相同</div></div>'+
      '<span class="toggle"><input type="checkbox" id="unlock-all"'+(s.settings.unlockAll?' checked':'')+'></span></label></div>';

    inner+=galaxy('✍️ 筆順訓練基地', '完成 '+ (s.lvp.strokeDone||0)+' / '+CUR.strokeTotal+' 個符號（一個符號 3 關都過才算）', null);
    inner+=zyBlock();
    inner+=listGalaxy('📚 部首星系', CUR.rad, 'rad');
    if(CUR.pz)inner+=pzBlock();
    inner+=listGalaxy('🔢 數學星系', CUR.math, 'math');
    if(CUR.mul)inner+=mulBlock();
    if(CUR.astro)inner+=astroBlock();
    inner+=moneyBlock();
    inner+='<div class="card galaxy"><div class="ghead"><b>🎮 互動區</b></div><p class="muted" style="margin:0">會做在學習網站首頁，不另開網址。關卡定案後，這裡會一起顯示進度；上傳時與國語、數學同一份律恩帳號。</p></div>';

    app.className='app';
    app.innerHTML=shell(inner);
    bindNav();
    $('#unlock-all').onchange=function(){Store.setUnlockAll(this.checked);toast(this.checked?'已全部解鎖':'已恢復依順序解鎖');go('progress');};
    app.querySelectorAll('[data-force]').forEach(function(inp){
      inp.onchange=function(){Store.setForce(inp.getAttribute('data-force'), inp.checked); toast(inp.checked?'已開放此關':'已取消指定開放'); go('progress');};
    });
  }

  function galaxy(title, sub){
    return '<div class="card galaxy"><div class="ghead"><b>'+title+'</b></div><p class="muted" style="margin:0">'+sub+'</p></div>';
  }
  function moneyBlock(){
    var m=S().money;
    var html='<div class="card galaxy"><div class="ghead"><b>💰 律恩理財王國</b><span class="muted">只讀</span></div>';
    if(!m){return html+'<p class="muted" style="margin:0">還沒有理財紀錄。律恩在學習網站用過「💰 律恩理財王國」並同步後，這裡會顯示。</p></div>';}
    var j=m.jars||{}, c=m.cfg||{};
    var n=function(v){return (+v||0);};
    html+='<p style="margin:0 0 6px">🛍️ 花用罐 <b>'+n(j.spend)+'</b> 元　🐷 存錢罐 <b>'+n(j.save)+'</b> 元　🎁 分享罐 <b>'+n(j.share)+'</b> 元　一共 <b>'+(n(j.spend)+n(j.save)+n(j.share))+'</b> 元</p>';
    html+='<p class="muted" style="margin:0 0 6px">設定：每週零用錢 '+n(c.weekly)+' 元・花用 '+n(c.pSpend)+'%／存錢 '+n(c.pSave)+'%／分享 '+n(c.pShare)+'%・爸爸利息 '+n(c.rate)+'%・等待挑戰 '+n(c.waitWeeks)+' 週送 '+n(c.waitBonus)+' 元（在學習網站的家長專區修改）</p>';
    var apps=(m.apps||[]).slice().reverse().slice(0,8);
    html+='<p style="margin:6px 0 2px"><b>📒 零用錢申請</b></p>'+(apps.length?'<ul class="list">'+apps.map(function(a){return '<li><span>'+esc(a.week)+' 那週・記帳 '+n(a.entries)+' 筆</span><b>'+(a.status==='approved'?'✅ 已發 '+n(a.amount)+' 元'+(a.interest?'＋利息 '+n(a.interest)+' 元':''):a.status==='pending'?'⏳ 等爸爸確認':'退回')+'</b></li>';}).join('')+'</ul>':'<p class="muted">還沒有申請</p>');
    var pc=(m.chores||[]).filter(function(x){return x.status==='pending';}).length;
    if(pc)html+='<p>🧹 幫忙做事：⏳ '+pc+' 件等爸爸確認</p>';
    if(m.goal)html+='<p>🚀 存錢目標：'+esc((m.goal.emoji||'')+' '+(m.goal.name||''))+' '+n(m.goal.price)+' 元'+(m.goal.bought?'（已買到）':'（存錢罐 '+n(j.save)+' 元）')+'</p>';
    var lvp=S().lvp||{};
    html+='<p style="margin:6px 0 2px"><b>🛒 文具店購物挑戰</b></p><div class="muted">'+[['e','🟢 簡單'],['m','🟡 有點難'],['h','🔴 挑戰']].map(function(l){var x=lvp['money:shop:'+l[0]]||{};return l[1]+'：'+(x.stars?'🌟×'+x.stars+' ':'')+'闖關 '+(x.runs||0)+'/3';}).join('<br>')+'</div>';
    var tx=(m.tx||[]).slice().reverse().slice(0,10);
    var KN={out:'花錢',in:'收入',none:'這週沒花錢',allowance:'零用錢',interest:'爸爸利息',withdraw:'從存錢罐領錢',chore:'幫忙做事',bonus:'等待獎勵',buy:'買下目標',adjust:'爸爸調整',move:'搬到別的罐子'};
    html+='<p style="margin:6px 0 2px"><b>📖 最近帳本</b></p>'+(tx.length?'<ul class="list">'+tx.map(function(x){return '<li><span>'+esc(x.date)+'　'+esc(x.item||KN[x.kind]||x.kind)+' <span class="muted">'+esc(KN[x.kind]||'')+'</span></span><b>'+(x.kind==='none'?'—':n(x.amount)+' 元')+'</b></li>';}).join('')+'</ul>':'<p class="muted">還沒有紀錄</p>');
    return html+'</div>';
  }
  function pzBlock(){
    var p=S().pz||{};var seen=p.seen||{};
    var html='<div class="card galaxy"><div class="ghead"><b>🧩 文字拼字部首紀錄</b><span class="muted">'+CUR.pz.filter(function(x){return done(x.key);}).length+' / '+CUR.pz.length+' 有星星</span></div><p class="muted" style="margin:0 0 6px">11 個拼字單元（教育部標準），每單元 5,000 題學習量；每回 10 題，第一次答對 8 成算過關，過關 3 次拿 1 顆星；每一題作答紀錄在「練習題紀錄」，標題開頭是「文字拼字部首」。</p>';
    CUR.pz.forEach(function(it){var x=peek(it.key);var uid=it.key.split(':')[1];var sc=Object.keys(seen[uid]||{}).length;
      var sub=(x.stars>0?('🌟×'+x.stars+(x.runs?'・本輪 '+x.runs+'/3':'')):(x.runs?('闖關 '+x.runs+'/3'):'尚未過關'))+'・已練 '+sc+' / 5,000 題';
      html+='<div class="lv"><div class="ic">'+it.icon+'</div><div class="meta"><b>'+esc(it.title)+'</b><div class="muted">'+sub+'</div></div></div>';});
    return html+'</div>';
  }
  function astroBlock(){
    var html='<div class="card galaxy"><div class="ghead"><b>🧑‍🚀 測試太空人紀錄</b><span class="muted">'+CUR.astro.filter(function(x){return done(x.key);}).length+' / '+CUR.astro.length+' 有星星</span></div><p class="muted" style="margin:0 0 6px">數學星系裡的分區練習。每回約 10 題（連連看 3 組），第一次就答對 8 成算過關，過關 3 次拿 1 顆星；每一題的作答在「練習題紀錄」，標題開頭是「測試太空人」。</p>';
    CUR.astro.forEach(function(it){var x=peek(it.key);
      var sub=x.stars>0?('🌟×'+x.stars+(x.runs?'・本輪 '+x.runs+'/3':'')):(x.runs?('闖關 '+x.runs+'/3'):'尚未過關');
      html+='<div class="lv"><div class="ic">'+it.icon+'</div><div class="meta"><b>'+esc(it.title)+'</b><div class="muted">'+sub+'</div></div></div>';});
    return html+'</div>';
  }
  function mulBlock(){
    var html='<div class="card galaxy"><div class="ghead"><b>✖️ 九九乘法</b><span class="muted">'+CUR.mul.filter(function(x){return done(x.key);}).length+' / '+CUR.mul.length+' 有星星</span></div><p class="muted" style="margin:0 0 6px">不需解鎖，律恩可以直接選等級。每回 9～10 題，第一次就打中 8 成算過關，過關 3 次拿 1 顆星；練習紀錄在「練習題紀錄」。</p>';
    CUR.mul.forEach(function(it){var x=peek(it.key);
      var sub=x.stars>0?('🌟×'+x.stars+(x.runs?'・本輪 '+x.runs+'/3':'')):(x.runs?('闖關 '+x.runs+'/3'):'尚未過關');
      html+='<div class="lv"><div class="ic">'+it.icon+'</div><div class="meta"><b>'+esc(it.title)+'</b><div class="muted">'+sub+'</div></div></div>';});
    return html+'</div>';
  }
  function listGalaxy(title, items, group){
    var html='<div class="card galaxy"><div class="ghead"><b>'+title+'</b></div>';
    var prevDone=true;
    items.forEach(function(it){
      var st=statusOf(it.key, prevDone);
      if(!done(it.key) && !forced(it.key) && !S().settings.unlockAll) prevDone=false;
      else if(!done(it.key)) { /* force/open doesn't complete the chain unless unlock all or done */ if(!S().settings.unlockAll) prevDone=false; }
      var x=peek(it.key);
      var sub=x.stars>0?('🌟×'+x.stars+(x.runs?'・本輪 '+x.runs+'/3':'')):(x.runs?('闖關 '+x.runs+'/3'):'尚未過關');
      html+='<div class="lv"><div class="ic">'+it.icon+'</div><div class="meta"><b>'+esc(it.title)+' <span class="tag '+st+'">'+tagOf(st)+'</span></b>'+
        '<div class="muted">'+sub+'</div></div>'+
        (done(it.key)?'':'<span class="toggle" title="指定開放"><input type="checkbox" data-force="'+esc(it.key)+'"'+(forced(it.key)?' checked':'')+'></span>')+
        '</div>';
    });
    return html+'</div>';
  }
  function zyBlock(){
    var html='<div class="card galaxy"><div class="ghead"><b>🔤 注音符號練習</b><span class="muted">'+zyDoneCount()+' / '+CUR.zy.length+' 關</span></div>';
    var prevDone=true;
    // group planets 5 levels
    var i=0;
    CUR.planets.forEach(function(p){
      var doneN=0;
      for(var lv=0;lv<5;lv++){ if(done('zy:'+p[0]+':'+lv)) doneN++; }
      var key0='zy:'+p[0]+':0';
      var anyForced=false;
      for(var lv=0;lv<5;lv++) if(forced('zy:'+p[0]+':'+lv)) anyForced=true;
      var st;
      if(doneN===5) st='done';
      else if(S().settings.unlockAll||anyForced||prevDone) st=(doneN>0?'next':'open');
      else st='locked';
      if(doneN<5 && !S().settings.unlockAll) prevDone=false;
      var levels='';
      for(var lv=0;lv<5;lv++){
        var k='zy:'+p[0]+':'+lv;
        var x=peek(k);
        var lst=statusOf(k, true);
        levels+='<div class="lv" style="padding:6px 0 6px 8px"><div class="meta"><b>第 '+(lv+1)+' 關 <span class="tag '+(done(k)?'done':(forced(k)?'open':(x.runs?'next':'locked')))+'">'+(done(k)?'🌟×'+x.stars:(x.runs?x.runs+'/3':tagOf(statusOf(k,true))))+'</span></b></div>'+
          (done(k)?'':'<span class="toggle"><input type="checkbox" data-force="'+k+'"'+(forced(k)?' checked':'')+'></span>')+'</div>';
      }
      html+='<details class="planet-fold"'+(doneN>0&&doneN<5?' open':'')+'><summary class="lv" style="list-style:none"><div class="ic">'+p[2]+'</div><div class="meta"><b>'+p[0]+' '+p[1]+' <span class="tag '+st+'">'+tagOf(st)+'</span></b>'+
        '<div class="bar"><i style="width:'+(doneN/5*100)+'%"></i></div><div class="muted">完成 '+doneN+' / 5 關</div></div></summary>'+levels+'</details>';
    });
    // mixes + boss
    CUR.zy.filter(function(x){return x.key.indexOf('mix')>=0||x.key==='zy:boss';}).forEach(function(it){
      var x=peek(it.key);
      var st=statusOf(it.key, prevDone);
      if(!done(it.key) && !S().settings.unlockAll && !forced(it.key)) prevDone=false;
      html+='<div class="lv"><div class="ic">'+it.icon+'</div><div class="meta"><b>'+esc(it.title)+' <span class="tag '+st+'">'+tagOf(st)+'</span></b>'+
        '<div class="muted">'+(x.stars?'🌟×'+x.stars: (x.runs?'闖關 '+x.runs+'/3':'尚未過關'))+'</div></div>'+
        (done(it.key)?'':'<span class="toggle"><input type="checkbox" data-force="'+it.key+'"'+(forced(it.key)?' checked':'')+'></span>')+'</div>';
    });
    // 加碼：國三進階 ㄌㄖㄋ（學習網站「最終測試」之後的關卡，5 關）
    (function(){
      var doneN=CUR.lrn.filter(function(it){return done(it.key);}).length;
      var anyForced=CUR.lrn.some(function(it){return forced(it.key);});
      var st;
      if(doneN===CUR.lrn.length) st='done';
      else if(S().settings.unlockAll||anyForced||prevDone) st=(doneN>0?'next':'open');
      else st='locked';
      var levels=CUR.lrn.map(function(it,idx){
        var x=peek(it.key);
        return '<div class="lv" style="padding:6px 0 6px 8px"><div class="meta"><b>第 '+(idx+1)+' 關 <span class="tag '+(done(it.key)?'done':(forced(it.key)?'open':(x.runs?'next':'locked')))+'">'+(done(it.key)?'🌟×'+x.stars:(x.runs?x.runs+'/3':tagOf(statusOf(it.key,true))))+'</span></b></div>'+
          (done(it.key)?'':'<span class="toggle"><input type="checkbox" data-force="'+it.key+'"'+(forced(it.key)?' checked':'')+'></span>')+'</div>';
      }).join('');
      html+='<details class="planet-fold"'+(doneN>0&&doneN<CUR.lrn.length?' open':'')+'><summary class="lv" style="list-style:none"><div class="ic">🌀</div><div class="meta"><b>國三進階：ㄌ ㄖ ㄋ（加碼） <span class="tag '+st+'">'+tagOf(st)+'</span></b>'+
        '<div class="bar"><i style="width:'+(doneN/CUR.lrn.length*100)+'%"></i></div><div class="muted">完成 '+doneN+' / '+CUR.lrn.length+' 關</div></div></summary>'+levels+'</details>';
    })();
    return html+'</div>';
  }

  function viewStars(){
    var s=S();
    var inner='<div class="card hero-stars"><div class="muted">存摺餘額</div><div class="n" id="bal">⭐ '+s.reward.bal+'</div>'+
      '<div class="u">累計 '+s.reward.earned+' 顆・已兌換 '+s.reward.hist.length+' 次</div></div>'+
      '<div class="card"><h2>加減星星</h2><p class="muted">每一次加減都會留下紀錄，律恩已登入的裝置上網後會同步到存摺。</p>'+
      '<div class="stepper"><button id="m5">−5</button><button id="m1">−</button><div class="val" id="adj">+1</div><button id="p1">＋</button><button id="p5">+5</button></div>'+
      '<label class="field"><span>原因（會寫進紀錄）</span><input type="text" id="reason" placeholder="例如：週末獎勵、作業提早寫完"></label>'+
      '<button class="btn gold" id="apply">寫入存摺</button></div>'+
      '<div class="card"><h2>星星紀錄</h2>';
    if(!s.starLog.length) inner+='<div class="empty">還沒有紀錄</div>';
    else s.starLog.forEach(function(x){
      inner+='<div class="log"><div class="delta '+(x.n>=0?'plus':'minus')+'">'+(x.n>=0?'+':'')+x.n+'</div>'+
        '<div style="flex:1">'+esc(x.reason)+'<div class="when">'+esc(fmt(x.t))+'・'+esc(x.by)+'</div></div></div>';
    });
    inner+='</div>';
    app.className='app';
    app.innerHTML=shell(inner);
    bindNav();
    var adj=1;
    function show(){ $('#adj').textContent=(adj>=0?'+':'')+adj; }
    $('#m5').onclick=function(){adj-=5; if(adj===0)adj=-1; show();};
    $('#m1').onclick=function(){adj-=1; if(adj===0)adj=-1; show();};
    $('#p1').onclick=function(){adj+=1; if(adj===0)adj=1; show();};
    $('#p5').onclick=function(){adj+=5; if(adj===0)adj=1; show();};
    $('#apply').onclick=function(){
      var reason=$('#reason').value.trim();
      if(adj<0 && s.reward.bal+adj<0){toast('星星不能扣成負的');return;}
      Store.addStars(adj, reason|| (adj>0?'爸爸加星':'爸爸扣星'));
      toast((adj>0?'已加上 ':'已扣除 ')+Math.abs(adj)+' 顆星星');
      go('stars');
    };
  }

  function viewTheater(){
    var s=S();
    var inner='';
    var left=Store.theaterLeft();
    if(s.theater.active && left>0){
      inner+='<div class="card" style="text-align:center"><h2>📺 放映室進行中</h2>'+
        '<div class="timer-big" id="th-left">'+mmss(left)+'</div>'+
        '<p class="muted">共 '+s.theater.totalMin+' 分鐘・將於 '+esc(fmtClock(s.theater.endAt))+' 結束（台北時間）</p>'+
        '<button class="btn danger" id="end-th">立即結束放映</button></div>';
    } else {
      inner+='<div class="card"><h2>📺 遠端開放放映室</h2><p class="muted">不必等存滿星星。開放後，律恩已登入的裝置連上網就會進入放映室並開始計時。時間到一樣會跳出提醒。</p>'+
        '<div class="seg" id="mins">'+[10,15,20,30].map(function(n){return '<button data-m="'+n+'" class="'+(n===15?'on':'')+'">'+n+' 分</button>';}).join('')+'</div>'+
        '<label class="field"><span>或輸入分鐘數（1–60）</span><input type="number" id="custom" min="1" max="60" placeholder="例如 15"></label>'+
        '<button class="btn gold" id="open">開放放映室</button></div>';
    }
    inner+='<div class="card"><h2>說明</h2><ul class="muted" style="margin:0;padding-left:20px">'+
      '<li>這不會改學習網站原本的星星兌換規則，只是爸爸可以另外遠端開啟或關閉。</li>'+
      '<li>若網站正被暫停，要先恢復學習，放映室才會啟動。</li>'+
      '<li>離線時，指令會在下次連線後才生效。</li></ul></div>';
    app.className='app';
    app.innerHTML=shell(inner);
    bindNav();
    var et=$('#end-th'); if(et) et.onclick=function(){Store.endTheater();toast('已結束放映室');go('theater');};
    var mins=15;
    app.querySelectorAll('#mins [data-m]').forEach(function(b){
      b.onclick=function(){mins=+b.getAttribute('data-m'); $('#custom').value='';
        app.querySelectorAll('#mins [data-m]').forEach(function(x){x.classList.toggle('on',x===b);});};
    });
    var op=$('#open');
    if(op) op.onclick=function(){
      if(S().settings.pause.on){toast('請先恢復學習網站');return;}
      var c=$('#custom').value; var m=c?+c:mins;
      if(!m||m<1||m>60){toast('請輸入 1 到 60 分鐘');return;}
      Store.openTheater(m); toast('已開放放映室 '+m+' 分鐘'); go('theater');
    };
    if(s.theater.active) tickTheater();
  }

  function viewMore(){
    var s=S();
    var sch=s.settings.pause.schedule;
    var inner='<div class="card"><h2>⏱ 每題作答時間</h2><p class="muted" style="margin:0 0 8px">與學習網站家長專區相同：題目唸完才開始算。輸入題（直式、聽寫）可以單獨加長。</p>'+
      '<label class="field"><span>選擇題</span><select id="qsec">'+secOpts(s.settings.qsec)+'</select></label>'+
      '<label class="field"><span>輸入題（數學、聽寫拼注音）</span><select id="isec">'+secOpts(s.settings.isec)+'</select></label></div>';

    inner+='<div class="card"><h2>🎁 每日可兌換次數</h2>'+
      '<label class="field"><span>每天最多兌換幾次（含哆啦A夢與其他獎勵）</span>'+
      '<select id="cap">'+[0,1,2,3,4,5].map(function(n){return '<option value="'+n+'"'+(n===s.settings.cap?' selected':'')+'>'+(n===0?'不可兌換':n+' 次')+'</option>';}).join('')+'</select></label></div>';

    inner+='<div class="card"><h2>🌙 休息時間</h2>'+
      (s.settings.pause.on
        ? '<div class="warnbox">目前已暫停。<button class="btn teal" id="resume">恢復學習</button></div>'
        : '<button class="btn danger" id="pause">立即暫停學習網站</button>')+
      '<h3>每天自動休息（台北時間）</h3>'+
      '<div class="row" style="margin:8px 0"><div><b>每天固定時段暫停</b><div class="muted">例如 21:00 到隔天 07:00</div></div>'+
      '<span class="toggle"><input type="checkbox" id="sch-on"'+(sch?' checked':'')+'></span></div>'+
      '<div class="btn-row"><label class="field" style="flex:1"><span>開始</span><input type="text" id="sch-s" value="'+(sch?sch.start:'21:00')+'" placeholder="21:00"></label>'+
      '<label class="field" style="flex:1"><span>結束</span><input type="text" id="sch-e" value="'+(sch?sch.end:'07:00')+'" placeholder="07:00"></label></div>'+
      '<button class="btn ghost" id="sch-save">儲存休息時段</button></div>';

    inner+='<div class="card"><h2>👦 律恩的登入</h2><p class="muted">設 6 位數字密碼。未登入的裝置仍只把進度存在本機，不會寫進律恩帳號。</p>'+
      '<button class="btn" data-go="pair">管理律恩的登入密碼</button></div>';

    inner+='<div class="card"><h2>🛡 整台 iPad 權限</h2><p class="muted">App 使用時間、安裝限制、遠端鎖定，要用蘋果內建的「家人共享＋螢幕使用時間」，這不是網頁做得到的。</p>'+
      '<button class="btn ghost" data-go="guide">查看設定步驟</button></div>';

    inner+='<div class="card"><h2>練習與操作紀錄</h2><div class="btn-row"><button class="btn" data-go="sessions">練習題紀錄</button><button class="btn ghost" data-go="log">爸爸的操作紀錄</button></div></div>';

    inner+='<div class="card"><h2>帳號</h2><p class="muted">這裡顯示的是雲端真實資料。登出不會刪除律恩的紀錄。</p>'+
      '<div class="btn-row"><button class="btn ghost" id="logout">登出</button></div></div>';

    app.className='app';
    app.innerHTML=shell(inner);
    bindNav();
    $('#qsec').onchange=function(){Store.setTimer('qsec', this.value);toast('選擇題已更新');};
    $('#isec').onchange=function(){Store.setTimer('isec', this.value);toast('輸入題已更新');};
    $('#cap').onchange=function(){Store.setCap(this.value);toast('每日兌換次數已更新');};
    var p=$('#pause'); if(p) p.onclick=confirmPause;
    var r=$('#resume'); if(r) r.onclick=function(){Store.resume();toast('已恢復學習網站');go('more');};
    $('#sch-save').onclick=function(){
      var on=$('#sch-on').checked;
      var a=$('#sch-s').value.trim(), b=$('#sch-e').value.trim();
      if(on && (!/^\d{1,2}:\d{2}$/.test(a) || !/^\d{1,2}:\d{2}$/.test(b))){toast('請用 21:00 這種格式');return;}
      Store.setSchedule(a,b,on); toast(on?'已儲存每天休息時段':'已關閉每天休息時段'); go('more');
    };
    app.querySelectorAll('[data-go]').forEach(function(b){b.onclick=function(){go(b.getAttribute('data-go'));};});
    var _rs=$('#reset'); if(_rs)_rs.onclick=function(){
      modal('還原示範資料','<p>會清掉你在這個預覽網站裡做的測試操作，回到一開始的示範進度。學習網站和律恩的真實存檔都不會被碰到。</p>',
        '<button class="btn danger" id="m-ok">確定還原</button><button class="btn ghost" id="m-no">取消</button>');
      $('#m-ok').onclick=function(){closeModal();Store.reset();toast('已還原示範資料');go('home');};
      $('#m-no').onclick=closeModal;
    };
    $('#logout').onclick=function(){Store.logout();pin='';go('login');};
  }

  function secOpts(v){
    v=+v; return [0,4,5,6,8,10,12,15,20,30].map(function(n){
      return '<option value="'+n+'"'+(n===v?' selected':'')+'>'+(n?n+' 秒':'不計時')+'</option>';
    }).join('');
  }


  function viewPair(){
    var s=S();
    var inner='<div class="card"><h2>👦 律恩的登入帳號</h2>'+
      '<p class="muted">管理者是「爸爸」（這個 Google 帳號），使用者是「律恩」。律恩在學習網站點自己的頭像，輸入 6 位數字密碼即可登入。任何裝置都能用這個帳號，不必限定某一台裝置。未登入時，學習網站照舊只存在該裝置。</p>';
    if(s.child&&s.child.kidReady){
      inner+='<div class="okbox"><b>律恩的登入已設定</b><div class="muted">學習網站右上角會出現「👦 登入」。第一次在某台裝置登入時，若那台已有進度，會一次匯入帳號；若和雲端不一樣，會請你選擇，不會默默覆蓋。</div></div>';
      inner+='<h3>變更密碼</h3><label class="field"><span>目前的 6 位密碼</span><input type="password" id="old-pin" inputmode="numeric" maxlength="6"></label>'+
        '<label class="field"><span>新的 6 位密碼</span><input type="password" id="new-pin" inputmode="numeric" maxlength="6"></label>'+
        '<button class="btn" id="chg-pin">更新密碼</button>';
    }else{
      inner+='<div class="warnbox">還沒設定律恩的登入密碼。請先在 Firebase 控制台啟用「電子郵件／密碼」，再在這裡設定。</div>'+
        '<label class="field"><span>6 位數字密碼（不要用 1205 或生日）</span><input type="password" id="new-pin" inputmode="numeric" maxlength="6" placeholder="例如 583147"></label>'+
        '<label class="field"><span>再輸入一次</span><input type="password" id="new-pin2" inputmode="numeric" maxlength="6"></label>'+
        '<button class="btn gold" id="set-pin">設定律恩的登入密碼</button>';
    }
    inner+='<p class="muted" id="pin-fb"></p></div>';
    inner+='<div class="card"><h2>律恩要怎麼登入</h2><ol class="muted" style="padding-left:20px">'+
      '<li>打開學習網站（原來的網址，首頁也有互動區）。</li>'+
      '<li>點右上角「👦 登入」，再點頭像，輸入你設的 6 位數字。</li>'+
      '<li>登入後，國語、數學、互動區的練習都會傳到這裡。沒網路時照常練，有網路再同步。</li>'+
      '<li>沒登入的裝置（例如你自己的手機）仍然只把進度存在那台，不會寫進律恩的帳號。</li></ol></div>';
    app.className='app';
    app.innerHTML=shell(inner);
    bindNav();
    var fb=$('#pin-fb');
    var set=$('#set-pin');
    if(set)set.onclick=function(){
      var a=$('#new-pin').value.trim(), b=$('#new-pin2').value.trim();
      if(a!==b){toast('兩次輸入不一樣');return;}
      set.disabled=true;
      Store.setKidPin(a).then(function(){toast('已設定律恩的登入密碼');go('pair');})
        .catch(function(e){set.disabled=false;toast(e.message||'設定失敗');if(fb)fb.textContent=e.message||'';});
    };
    var ch=$('#chg-pin');
    if(ch)ch.onclick=function(){
      ch.disabled=true;
      Store.changeKidPin($('#old-pin').value.trim(),$('#new-pin').value.trim()).then(function(){toast('密碼已更新');go('pair');})
        .catch(function(e){ch.disabled=false;toast(e.message||'更新失敗');if(fb)fb.textContent=e.message||'';});
    };
  }

  /* ---------- 匯出練習紀錄（只讀） ---------- */
  var exp={days:7,loading:false,count:0,err:'',data:null};
  function expFiles(){
    var E=window.ZYExport, d=exp.data; if(!d)return null;
    var tag='lvn-'+(d.sinceMs?E.ymd(d.sinceMs):'all')+'-'+E.ymd(d.at);
    var sessions=d.sessions;
    var pr=(S().lvp)||{};
    var csv=E.toCSV(sessions);
    var json=E.toJSON(sessions,{child:S().child.name,exportedAt:new Date(d.at).toISOString(),exportedAtTaipei:E.tpe(d.at),
      range:{label:d.label,sinceTaipei:d.sinceMs?E.tpe(d.sinceMs):null},progress:{lvp:pr,stars:{bal:S().reward.bal,earned:S().reward.earned}}});
    return {csv:{name:tag+'.csv',type:'text/csv;charset=utf-8',text:csv},json:{name:tag+'.json',type:'application/json;charset=utf-8',text:json}};
  }
  function saveBlob(f){
    var blob=new Blob([f.text],{type:f.type});
    var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=f.name;
    document.body.appendChild(a); a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},4000);
  }
  function shareFile(f){
    var file=new File([f.text],f.name,{type:f.type.split(';')[0]});
    if(!(navigator.canShare&&navigator.canShare({files:[file]}))){toast('這個瀏覽器不能直接分享，請改用下載');return;}
    navigator.share({files:[file],title:'律恩練習紀錄',text:'律恩練習紀錄 '+f.name}).catch(function(e){if(e&&e.name!=='AbortError')toast('分享失敗：'+(e.message||e));});
  }
  function expSummaryHtml(){
    var E=window.ZYExport, d=exp.data; if(!d)return '';
    var sm=E.summarize(d.sessions);
    var h='<div class="card" style="background:var(--card2)"><b>已讀取 '+sm.sessions+' 場練習</b><div class="muted">'+esc(d.label)+'・首次作答 '+sm.total+' 題，答對 '+sm.ok+' 題（'+E.pct(sm.rate)+'）'+(sm.retried?'・另有 '+sm.retried+' 題是答錯後重出的重試題（不計入正確率）':'')+'</div>';
    if(!sm.sessions){h+='<div class="empty">這段期間沒有練習紀錄</div></div>';return h;}
    h+='<h3>各科目</h3>';
    sm.byArea.forEach(function(a){
      h+='<div class="log"><div style="flex:1"><b>'+esc(a.area)+'</b><div class="when">'+a.sessions+' 場・'+a.total+' 題・答對 '+a.ok+'</div></div><div class="delta '+(a.rate!=null&&a.rate<0.8?'minus':'plus')+'">'+E.pct(a.rate)+'</div></div>';
    });
    h+='<h3>最常錯的 10 題</h3>';
    if(!sm.top.length)h+='<div class="empty">沒有答錯的題目 🎉</div>';
    sm.top.forEach(function(w,i){
      h+='<div class="log"><div class="delta minus">'+w.wrong+'</div><div style="flex:1">'+(i+1)+'. '+esc(w.prompt)+'（正解 '+esc(w.expected||'—')+'）'+
        '<div class="when">'+esc(w.area)+'・'+w.confusions.map(function(c){return c.answer==='（逾時）'?'逾時 ×'+c.n:'把「'+esc(w.expected||'?')+'」選成「'+esc(c.answer)+'」×'+c.n;}).join('；')+'</div></div></div>';
    });
    return h+'</div>';
  }
  function expCardHtml(){
    var can=!!(navigator.canShare&&typeof File==='function');
    var h='<div class="card"><h2>📤 匯出練習紀錄</h2><p class="muted">把律恩的練習題目下載成檔案，再傳給暖暖分析錯題。只讀取，不會改動任何雲端資料。</p>'+
      '<label class="field"><span>日期範圍（台北時間）</span><select id="exp-range">'+
      [[7,'最近 7 天'],[30,'最近 30 天'],[0,'全部']].map(function(o){return '<option value="'+o[0]+'"'+(exp.days===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>'+
      '<button class="btn gold" id="exp-load"'+(exp.loading?' disabled':'')+'>'+(exp.loading?'讀取中…已讀 '+exp.count+' 場':'讀取紀錄')+'</button>'+
      (exp.err?'<div class="warnbox" style="margin-top:10px">'+esc(exp.err)+'</div>':'');
    if(exp.data){
      h+='<div class="btn-row" style="margin-top:12px"><button class="btn teal" id="exp-csv">⬇ 下載 CSV（Excel）</button><button class="btn teal" id="exp-json">⬇ 下載 JSON</button></div>';
      if(can)h+='<div class="btn-row" style="margin-top:8px"><button class="btn ghost" id="exp-sh-csv">📲 分享 CSV</button><button class="btn ghost" id="exp-sh-json">📲 分享 JSON</button></div>';
      h+='<p class="muted" style="margin-top:8px">CSV 每題一列、時間為台北時間，用 Excel 開啟中文不會亂碼。</p>';
      h+=expSummaryHtml();
    }
    return h+'</div>';
  }
  function bindExport(){
    var sel=$('#exp-range'),ld=$('#exp-load');
    if(sel)sel.onchange=function(){exp.days=parseInt(sel.value,10)||0;};
    if(ld)ld.onclick=function(){
      if(exp.loading)return;
      var E=window.ZYExport, at=Date.now(), since=E.rangeStartIso(exp.days,at);
      exp.loading=true;exp.count=0;exp.err='';exp.data=null;viewSessions();
      Store.fetchSessions(since,function(n){exp.count=n;var b=$('#exp-load');if(b)b.textContent='讀取中…已讀 '+n+' 場';})
        .then(function(list){
          exp.data={sessions:list,at:at,sinceMs:since?Date.parse(since):null,label:exp.days?('最近 '+exp.days+' 天（'+E.tpe(Date.parse(since)).slice(0,10)+' 起）'):'全部紀錄'};
        })
        .catch(function(e){exp.err=(e&&e.message)||'讀取失敗';})
        .then(function(){exp.loading=false;viewSessions();});
    };
    var bind=function(id,fn){var b=$(id);if(b)b.onclick=fn;};
    bind('#exp-csv',function(){var f=expFiles();if(f)saveBlob(f.csv);});
    bind('#exp-json',function(){var f=expFiles();if(f)saveBlob(f.json);});
    bind('#exp-sh-csv',function(){var f=expFiles();if(f)shareFile(f.csv);});
    bind('#exp-sh-json',function(){var f=expFiles();if(f)shareFile(f.json);});
  }

  function viewSessions(){
    var s=S();
    var inner=expCardHtml();
    inner+='<div class="card"><h2>練習紀錄</h2><p class="muted">律恩登入後，每次練習的時間、每一題對錯與耗時會出現在這裡（這裡只顯示最新 30 場；要全部請用上面的匯出）。</p>';
    if(!s.sessions||!s.sessions.length) inner+='<div class="empty">還沒有上傳的練習紀錄</div>';
    else s.sessions.forEach(function(se){
      var n=(se.questions||[]).length, ok=(se.questions||[]).filter(function(q){return q.ok;}).length;
      var dur=se.durationMs?Math.round(se.durationMs/1000)+' 秒':'';
      inner+='<div class="card" style="background:var(--card2)"><b>'+esc(se.title||se.area||'練習')+'</b>'+
        '<div class="muted">'+esc(fmt(se.t))+(se.area?'・'+esc(se.area):'')+(dur?'・'+dur:'')+'・答對 '+ok+' / '+n+'</div>';
      (se.questions||[]).slice(0,20).forEach(function(q){
        inner+='<div class="log"><div class="delta '+(q.ok?'plus':'minus')+'">'+(q.timeout?'⏰':(q.ok?'✓':'✗'))+'</div>'+
          '<div style="flex:1">'+esc(q.prompt||'')+' → '+esc(q.answer||'')+(q.expected?'（正解 '+esc(q.expected)+'）':'')+
          '<div class="when">'+(q.ms?q.ms+' 毫秒':'')+(q.retried?'・再試':'')+'</div></div></div>';
      });
      inner+='</div>';
    });
    inner+='</div>';
    app.className='app';
    app.innerHTML=shell(inner);
    bindNav();
    bindExport();
  }

  function viewLog(){
    var s=S();
    var inner='<div class="card"><h2>操作紀錄</h2><p class="muted">爸爸在管理網站做的變更都會列在這裡。</p>';
    if(!s.audit.length) inner+='<div class="empty">尚無紀錄</div>';
    else s.audit.forEach(function(a){
      inner+='<div class="log"><div style="flex:1">'+esc(a.text)+'<div class="when">'+esc(fmt(a.t))+'・'+esc(a.by)+'</div></div></div>';
    });
    inner+='</div>';
    app.className='app';
    app.innerHTML=shell(inner);
    bindNav();
  }

  function viewGuide(){
    var inner='<div class="card guide"><h2>🛡 整台 iPad 的權限（蘋果內建）</h2>'+
      '<p>這個管理網站只能管學習網站裡的練習、互動區、星星和放映室。若要限制安裝 App、YouTube 使用時間、或在睡覺時鎖住整台平板，請用蘋果的「家人共享」＋「螢幕使用時間」。以下依 <a href="https://support.apple.com/zh-tw/108806" target="_blank" rel="noopener">Apple 支援（2026 年 10 月更新，適用 iPadOS 27）</a> 整理。</p>'+
      '<h3>一、先設定家人共享</h3>'+
      '<ol><li>在你自己的 iPhone 打開「設定」，點你的名字，再點「家人共享」。</li>'+
      '<li>為律恩建立「兒童帳號」（他自己的 Apple 帳號，不要共用你的）。</li>'+
      '<li>用這個兒童帳號登入他的 iPad。全家人裝置盡量更新到最新系統，設定才會同步。</li></ol>'+
      '<h3>二、在你的 iPhone 遠端管理</h3>'+
      '<ol><li>設定 → 家人共享 → 點律恩的名字 →「螢幕使用時間」，依指示開啟分級保護控制。</li>'+
      '<li>「密碼與管理」→「鎖定螢幕使用時間設定」，設定一組 4 位數密碼。建議<b>不要跟練習網站家長密碼 1205 用同一組</b>，以免被猜到。</li>'+
      '<li>「螢幕使用時間排程」：可設睡覺時段（例如 21:00 後只能用允許的 App）。</li>'+
      '<li>「使用時限」：可限制娛樂、影片類 App 每天能用多久。</li>'+
      '<li>「App 與網站」：可開啟「購買前詢問」，律恩要下載 App 會先問你；也可封鎖特定 App 或網站。</li></ol>'+
      '<h3>三、若暫時還沒做家人共享</h3>'+
      '<p class="muted">也可以直接在律恩的 iPad：設定 → 螢幕使用時間，開啟後設定密碼。這樣能在平板上限制，但你就無法用自己的 iPhone 遠端改設定，密碼也比較容易被看到。建議還是走家人共享。</p>'+
      '<p class="muted">詳細步驟以蘋果頁面為準：<br><a href="https://support.apple.com/zh-tw/108806" target="_blank" rel="noopener">管理孩子的 iPhone 或 iPad</a><br>'+
      '<a href="https://support.apple.com/zh-tw/126533" target="_blank" rel="noopener">設定螢幕使用時間密碼</a></p>'+
      '</div>';
    app.className='app';
    app.innerHTML=shell(inner);
    bindNav();
  }

  function bindNav(){
    document.querySelectorAll('.nav [data-tab]').forEach(function(b){
      b.onclick=function(){go(b.getAttribute('data-tab'));};
    });
  }

  function go(name){
    tab=name||'home';
    closeModal();
    if(tab==='login' || !S().authed){ viewLogin(); history.replaceState(null,'', location.pathname + location.search + '#login'); return; }
    var map={home:viewHome,progress:viewProgress,stars:viewStars,theater:viewTheater,more:viewMore,pair:viewPair,log:viewLog,guide:viewGuide,sessions:viewSessions};
    (map[tab]||viewHome)();
    history.replaceState(null,'', location.pathname + location.search + '#'+tab);
    window.scrollTo(0,0);
  }

  function boot(){
    var h=(location.hash||'').replace('#','')||'home';
    if(h==='login') h='home';
    tab=h;
    go(S().authed?tab:'login');
    if(Store.onChange)Store.onChange(function(){
      var ae=document.activeElement;
      if(ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'||ae.tagName==='SELECT'))return;
      if(S().authed){ if(tab==='login') tab='home'; go(tab); }
      else go('login');
    });
  }

  window.AdminApp={go:go,toast:toast};
  document.addEventListener('DOMContentLoaded', boot);
})();
