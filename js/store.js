/* 預覽版本機「假雲端」。正式版會換成 Firebase Firestore。 */
window.Store = (function(){
  var KEY='parentAdmin.demo.v1';
  var PIN='1205';

  function now(){return new Date().toISOString();}
  function today(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
  function ago(ms){return new Date(Date.now()-ms).toISOString();}
  function id(){return Math.random().toString(36).slice(2,8);}

  function seedLevels(){
    var lvp={};
    // 筆順：前 8 個符號各 3 關完成（示範）
    lvp.strokeDone=8;
    // 注音 ㄓ、ㄗ 五關各 1 星
    ['ㄓ','ㄗ'].forEach(function(s){
      for(var i=1;i<=5;i++) lvp['zy:'+s+':'+i]={runs:0,stars:1,tries:3};
    });
    lvp['zy:mix:ㄓㄗ']={runs:2,stars:0,tries:4};
    lvp['zy:ㄔ:1']={runs:0,stars:1,tries:3};
    lvp['zy:ㄔ:2']={runs:0,stars:1,tries:3};
    lvp['zy:ㄔ:3']={runs:1,stars:0,tries:2};
    lvp['L:L_add']={runs:0,stars:1,tries:1,watched:2};
    lvp['L:L_ten']={runs:0,stars:1,tries:1,watched:1};
    lvp['math:m1']={runs:0,stars:1,tries:3};
    lvp['math:m2']={runs:1,stars:0,tries:2};
    return lvp;
  }

  function defaults(){
    return {
      ver:1,
      authed:false,
      child:{name:'律恩', grade:'小學一年級'},
      device:{
        bound:true,
        id:'M4K8-P2W7',
        name:'律恩的 iPad',
        pairedAt:'2026-11-28T20:15:00+08:00',
        lastSeen:ago(2*60*1000),
        online:true
      },
      pairing:null, // {code, exp}
      settings:{
        qsec:6,
        isec:10,
        cap:2,
        cost:5,
        min:15,
        pause:{on:false, until:null, schedule:null}, // schedule: {start:'21:00', end:'07:00'}
        unlockAll:false,
        forceOpen:{} // key -> true
      },
      reward:{
        bal:7, earned:17,
        hist:[
          {t:'2026-11-22T19:40:00+08:00', name:'看哆啦A夢 15 分鐘', cost:5},
          {t:'2026-11-23T18:10:00+08:00', name:'看哆啦A夢 15 分鐘', cost:5}
        ]
      },
      theater:{active:false, endAt:null, totalMin:0, by:'', startedAt:null},
      lvp:seedLevels(),
      starLog:[
        {t:'2026-11-22T16:02:00+08:00', n:2, reason:'闖關「ㄓ 蜘蛛星 第 5 關」', by:'學習網站'},
        {t:'2026-11-22T19:40:00+08:00', n:-5, reason:'兌換看哆啦A夢 15 分鐘', by:'學習網站'},
        {t:'2026-11-23T17:20:00+08:00', n:2, reason:'闖關「ㄗ 自己星 第 5 關」', by:'學習網站'},
        {t:'2026-11-23T18:10:00+08:00', n:-5, reason:'兌換看哆啦A夢 15 分鐘', by:'學習網站'},
        {t:'2026-11-28T20:44:00+08:00', n:1, reason:'心算：十以內的加法 過關 3 次', by:'學習網站'}
      ],
      audit:[
        {t:'2026-11-28T20:15:00+08:00', text:'已綁定「律恩的 iPad」（M4K8-P2W7）', by:'爸爸'}
      ]
    };
  }

  var state=null;
  function load(){
    try{state=JSON.parse(localStorage.getItem(KEY));}catch(e){state=null;}
    if(!state||state.ver!==1) state=defaults();
    // 預覽：每次載入把「2 分鐘前在線」刷新一次（未暫停時）
    if(state.device.bound && !state.settings.pause.on){
      state.device.lastSeen=ago(2*60*1000);
      state.device.online=true;
    }
    return state;
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){} return state;}
  function get(){return state||load();}
  function reset(){state=defaults();state.authed=true;save();return state;}

  function audit(text){state.audit.unshift({t:now(),text:text,by:'爸爸'});if(state.audit.length>80)state.audit=state.audit.slice(0,80);}

  function login(pin){if(pin!==PIN)return false;state.authed=true;save();return true;}
  function logout(){state.authed=false;save();}

  function addStars(n, reason){
    n=+n; if(!n) return;
    state.reward.bal=Math.max(0, state.reward.bal+n);
    if(n>0) state.reward.earned+=n;
    state.starLog.unshift({t:now(), n:n, reason:reason||(n>0?'爸爸加星':'爸爸扣星'), by:'爸爸'});
    audit((n>0?'加':'扣')+Math.abs(n)+' 顆星星'+(reason?'：'+reason:''));
    save();
  }

  function setTimer(kind, sec){
    if(kind==='qsec') state.settings.qsec=+sec;
    else state.settings.isec=+sec;
    audit((kind==='qsec'?'選擇題':'輸入題')+'作答時間改為 '+(+sec?sec+' 秒':'不計時'));
    save();
  }
  function setCap(n){state.settings.cap=Math.max(0,Math.min(10,+n||0));audit('每日可兌換次數改為 '+state.settings.cap+' 次');save();}

  function pauseNow(){state.settings.pause.on=true;state.settings.pause.until=null;state.device.online=false;audit('已遠端暫停學習網站');save();}
  function resume(){state.settings.pause.on=false;state.settings.pause.until=null;state.device.online=true;state.device.lastSeen=now();audit('已恢復學習網站');save();}
  function setSchedule(start,end,on){
    state.settings.pause.schedule=on?{start:start,end:end}:null;
    audit(on?('已設定休息時段 '+start+'–'+end+'（每天）'):'已關閉每天休息時段');
    save();
  }

  function setUnlockAll(on){state.settings.unlockAll=!!on;audit(on?'已遠端全部解鎖關卡':'已恢復依順序解鎖');save();}
  function setForce(key,on){
    if(on) state.settings.forceOpen[key]=true; else delete state.settings.forceOpen[key];
    var title=titleOf(key);
    audit((on?'開放關卡：':'取消指定開放：')+title);
    save();
  }

  function titleOf(key){
    var all=[].concat(window.CUR.zy, window.CUR.rad, window.CUR.math);
    for(var i=0;i<all.length;i++) if(all[i].key===key) return all[i].title;
    return key;
  }

  function openTheater(min, note){
    min=Math.max(1,Math.min(60,+min||15));
    state.theater={active:true, startedAt:now(), endAt:new Date(Date.now()+min*60000).toISOString(), totalMin:min, by:'爸爸', note:note||''};
    audit('遠端開放放映室 '+min+' 分鐘');
    save();
  }
  function endTheater(){
    if(!state.theater.active) return;
    state.theater={active:false, endAt:null, totalMin:0, by:'', startedAt:null};
    audit('已立即結束放映室');
    save();
  }
  function theaterLeft(){
    var t=state.theater; if(!t||!t.active||!t.endAt) return 0;
    return Math.max(0, new Date(t.endAt).getTime()-Date.now());
  }

  function newPairCode(){
    var chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var c=''; for(var i=0;i<6;i++) c+=chars[Math.floor(Math.random()*chars.length)];
    state.pairing={code:c, exp:new Date(Date.now()+10*60000).toISOString()};
    audit('產生 iPad 配對碼（10 分鐘內有效、用一次就失效）');
    save();
    return state.pairing;
  }
  function unpair(){
    state.device={bound:false,id:'',name:'',pairedAt:null,lastSeen:null,online:false};
    state.pairing=null;
    audit('已解除律恩 iPad 的綁定');
    save();
  }
  function simulatePair(){
    // 預覽用：假裝 iPad 輸入了配對碼
    if(!state.pairing) return false;
    state.device={bound:true,id:'M4K8-P2W7',name:'律恩的 iPad',pairedAt:now(),lastSeen:now(),online:true};
    state.pairing=null;
    audit('（預覽）已模擬 iPad 完成配對');
    save();
    return true;
  }

  load();
  return {
    PIN:PIN, get:get, save:save, reset:reset, load:load,
    login:login, logout:logout, addStars:addStars,
    setTimer:setTimer, setCap:setCap,
    pauseNow:pauseNow, resume:resume, setSchedule:setSchedule,
    setUnlockAll:setUnlockAll, setForce:setForce, titleOf:titleOf,
    openTheater:openTheater, endTheater:endTheater, theaterLeft:theaterLeft,
    newPairCode:newPairCode, unpair:unpair, simulatePair:simulatePair,
    today:today
  };
})();
