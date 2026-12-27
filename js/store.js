/* 真實 Firebase 後端（預覽示範資料已拿掉）。未完成主控台規則前，寫入會失敗並顯示原因。 */
window.Store = (function(){
  var FAMILY='main';
  var KID_EMAIL=(window.ZY_FIREBASE_META&&window.ZY_FIREBASE_META.kidEmail)||'lvn@david-s-school-education.firebaseapp.com';
  var CHILD=(window.ZY_FIREBASE_META&&window.ZY_FIREBASE_META.childName)||'律恩';
  var listeners=[], unsub=[];
  var state=empty();
  var db=null, auth=null, ready=false, errMsg='';

  function empty(){
    return {
      ver:2, authed:false, bootError:'', owner:false,
      parent:{email:'',name:'',uid:''},
      child:{name:CHILD, grade:'小學一年級', kidUid:null, kidReady:false},
      device:{bound:false,id:'',name:'尚未同步',pairedAt:null,lastSeen:null,online:false},
      pairing:null,
      settings:{qsec:6,isec:6,cap:2,cost:5,min:15,pause:{on:false,until:null,schedule:null},unlockAll:false,forceOpen:{}},
      reward:{bal:0,earned:0,hist:[]},
      theater:{active:false,endAt:null,totalMin:0,by:'',startedAt:null},
      lvp:{},
      starLog:[],
      audit:[],
      sessions:[],
      conflict:null
    };
  }
  function now(){return new Date().toISOString();}
  function emit(){listeners.forEach(function(fn){try{fn(state);}catch(e){}});}
  function onChange(fn){listeners.push(fn);}

  function col(){return db.collection('families').doc(FAMILY);}
  function mref(n){return col().collection('meta').doc(n);}
  function pref(){return col().collection('progress').doc('current');}

  function init(){
    if(ready)return;
    if(!(window.firebase&&window.ZY_FIREBASE_CONFIG)){
      state.bootError='找不到 Firebase 設定。'; emit(); return;
    }
    try{
      var app;
      try{app=firebase.app('parent-admin');}catch(e0){app=firebase.initializeApp(window.ZY_FIREBASE_CONFIG,'parent-admin');}
      auth=firebase.auth(app);
      db=firebase.firestore(app);
      ready=true;
      auth.onAuthStateChanged(function(u){onUser(u);});
    }catch(e){state.bootError='Firebase 初始化失敗：'+(e.message||e); emit();}
  }

  function onUser(u){
    unsub.forEach(function(f){try{f();}catch(e){}});unsub=[];
    if(!u){state=empty();emit();return;}
    state.parent={email:u.email||'',name:u.displayName||'',uid:u.uid};
    col().get().then(function(snap){
      if(!snap.exists){
        return col().set({
          parentUid:u.uid,
          parentEmail:u.email||'',
          parentName:u.displayName||'',
          childName:CHILD,
          kidEmail:KID_EMAIL,
          kidUid:null,
          createdAt:now()
        }).then(function(){
          return mref('settings').set({qsec:6,isec:6,cap:2,pause:{on:false,until:null,schedule:null},unlockAll:false,forceOpen:{}},{merge:true});
        }).then(function(){return col().get();});
      }
      return snap;
    }).then(function(snap){
      var fam=snap.data()||{};
      if(fam.parentUid!==u.uid){
        state.authed=false;state.owner=false;
        state.bootError='這個管理網站已經綁定另一個 Google 帳號（'+ (fam.parentEmail||'爸爸') +'）。只有那個帳號可以進入。';
        auth.signOut(); emit(); return;
      }
      state.authed=true;state.owner=true;state.bootError='';
      state.child.kidUid=fam.kidUid||null;
      state.child.kidReady=!!fam.kidUid;
      subscribe();
      emit();
    }).catch(function(e){
      state.authed=false;
      state.bootError=explain(e);
      emit();
    });
  }

  function explain(e){
    var c=e&&e.code||'';
    if(c==='permission-denied'||/permission/i.test(e&&e.message||''))
      return '雲端暫時拒絕寫入。請確認已把規則貼到 Firestore「規則」並發布，而且授權網域已加入 generalgary0301.github.io。';
    if(c==='auth/operation-not-allowed')
      return '請在 Firebase 控制台啟用對應的登入方式。';
    if(c==='auth/unauthorized-domain')
      return '請在 Authentication → 設定 → 授權網域，新增 generalgary0301.github.io。';
    return '連線失敗：'+(e&&e.message||e);
  }

  function subscribe(){
    unsub.push(col().onSnapshot(function(s){
      if(!s.exists)return;
      var fam=s.data()||{};
      state.child.kidUid=fam.kidUid||null;
      state.child.kidReady=!!fam.kidUid;
      emit();
    }));
    unsub.push(mref('settings').onSnapshot(function(s){
      if(!s.exists)return;
      var d=s.data()||{};
      state.settings=Object.assign(state.settings,d);
      emit();
    }));
    unsub.push(mref('commands').onSnapshot(function(s){
      if(!s.exists)return;
      var d=s.data()||{};
      if(d.theater&&d.theater.action==='open'&&d.theater.endAt){
        state.theater={active:true,endAt:d.theater.endAt,totalMin:d.theater.minutes||15,by:'爸爸',startedAt:d.theater.issuedAt};
      }else if(d.theater&&d.theater.action==='end'){
        state.theater={active:false,endAt:null,totalMin:0,by:'',startedAt:null};
      }
      emit();
    }));
    unsub.push(pref().onSnapshot(function(s){
      if(!s.exists){state.device.bound=state.child.kidReady;emit();return;}
      var d=s.data()||{};
      var data=d.data||{};
      state.lvp=data.lvp||{};
      state.money=data.money||null;
      state.reward=Object.assign(state.reward,data.reward||{}, d.preview?{bal:d.preview.bal,earned:d.preview.earned}:{});
      if(data.reward){state.reward.bal=data.reward.bal||0;state.reward.earned=data.reward.earned||0;state.reward.hist=data.reward.hist||[];state.starLog=data.reward.log||[];}
      var dev=data.device||d.device||{};
      state.device={bound:true,id:dev.id||'帳號',name:dev.name||'律恩使用中的裝置',pairedAt:d.importedAt||dev.created,lastSeen:d.updatedAt||d.exported,online:true};
      emit();
    }));
    unsub.push(col().collection('audit').orderBy('t','desc').limit(40).onSnapshot(function(s){
      state.audit=s.docs.map(function(x){return x.data();});
      emit();
    },function(){}));
    unsub.push(col().collection('sessions').orderBy('t','desc').limit(30).onSnapshot(function(s){
      state.sessions=s.docs.map(function(x){var d=x.data();d.id=x.id;return d;});
      emit();
    },function(){}));
    unsub.push(col().collection('conflict').doc('pending').onSnapshot(function(s){
      state.conflict=(s.exists&&s.data()&&s.data().resolved===false)?s.data():null;
      emit();
    },function(){}));
  }

  /* 匯出用：只讀。分頁讀完 sinceIso（ISO 字串，空＝全部）之後的所有 sessions，不受 30 筆限制。 */
  function fetchSessions(sinceIso,onProgress){
    if(!db)return Promise.reject(new Error('尚未連上雲端，請稍後再試。'));
    var PAGE=200, MAX=20000, out=[];
    function page(last){
      var q=col().collection('sessions');
      if(sinceIso)q=q.where('t','>=',sinceIso);
      q=q.orderBy('t','desc');
      if(last)q=q.startAfter(last);
      return q.limit(PAGE).get().then(function(snap){
        snap.docs.forEach(function(x){var d=x.data();d.id=x.id;out.push(d);});
        if(onProgress)try{onProgress(out.length);}catch(e){}
        if(snap.docs.length<PAGE||out.length>=MAX)return out;
        return page(snap.docs[snap.docs.length-1]);
      });
    }
    return page(null).catch(function(e){
      if(e&&e.code==='permission-denied')throw new Error('雲端規則不允許讀取完整練習紀錄（permission-denied）。請告訴暖暖。');
      throw e;
    });
  }

  function audit(text){
    col().collection('audit').add({t:now(),by:'爸爸',text:text}).catch(function(){});
  }
  function writeSettings(){
    return mref('settings').set(state.settings,{merge:true});
  }

  function loginGoogle(){
    var prov=new firebase.auth.GoogleAuthProvider();
    return auth.signInWithPopup(prov).catch(function(e){
      if(e && e.code==='auth/popup-blocked'){
        return auth.signInWithRedirect(prov);
      }
      throw e;
    }).catch(function(e){
      state.bootError=explain(e); emit(); throw e;
    });
  }
  function logout(){return auth.signOut();}

  /* 舊 API 相容：不再用 1205 登入 */
  function login(/*pin*/){return loginGoogle();}

  function addStars(n,reason){
    n=+n; if(!n)return;
    var id='s'+Date.now();
    var item={id:id,t:now(),n:n,reason:reason||(n>0?'爸爸加星':'爸爸扣星')};
    mref('commands').set({
      starAdjustQueue: firebase.firestore.FieldValue.arrayUnion(item)
    },{merge:true}).then(function(){
      audit((n>0?'加':'扣')+Math.abs(n)+' 顆星星'+(reason?'：'+reason:''));
    }).catch(function(e){state.bootError=explain(e);emit();});
    // 樂觀更新顯示（實際餘額等律恩已登入的裝置套用後再上傳）
    state.starLog.unshift({t:item.t,n:n,reason:item.reason,by:'爸爸（待裝置套用）'});
    emit();
  }

  function setTimer(kind,sec){
    if(kind==='qsec')state.settings.qsec=+sec; else state.settings.isec=+sec;
    writeSettings().then(function(){audit((kind==='qsec'?'選擇題':'輸入題')+'作答時間改為 '+(+sec?sec+' 秒':'不計時'));}).catch(function(e){state.bootError=explain(e);emit();});
  }
  function setCap(n){state.settings.cap=Math.max(0,Math.min(10,+n||0));writeSettings().then(function(){audit('每日可兌換次數改為 '+state.settings.cap+' 次');});}

  function pauseNow(){state.settings.pause=state.settings.pause||{};state.settings.pause.on=true;writeSettings().then(function(){audit('已遠端暫停學習網站');});emit();}
  function resume(){state.settings.pause=state.settings.pause||{};state.settings.pause.on=false;writeSettings().then(function(){audit('已恢復學習網站');});emit();}
  function setSchedule(start,end,on){
    state.settings.pause=state.settings.pause||{};
    state.settings.pause.schedule=on?{start:start,end:end}:null;
    writeSettings().then(function(){audit(on?('已設定休息時段 '+start+'–'+end+'（每天，台北時間）'):'已關閉每天休息時段');});
    emit();
  }

  function setUnlockAll(on){state.settings.unlockAll=!!on;writeSettings().then(function(){audit(on?'已遠端全部解鎖關卡':'已恢復依順序解鎖');});emit();}
  function setForce(key,on){
    state.settings.forceOpen=state.settings.forceOpen||{};
    if(on)state.settings.forceOpen[key]=true; else delete state.settings.forceOpen[key];
    writeSettings().then(function(){audit((on?'開放關卡：':'取消指定開放：')+(window.Store.titleOf(key)));});
    emit();
  }
  function titleOf(key){
    var all=[].concat(window.CUR.zy, window.CUR.rad, window.CUR.math, window.CUR.mul||[]);
    for(var i=0;i<all.length;i++) if(all[i].key===key) return all[i].title;
    return key;
  }

  function openTheater(min){
    min=Math.max(1,Math.min(60,+min||15));
    var issued=now();
    var endAt=new Date(Date.now()+min*60000).toISOString();
    mref('commands').set({theater:{action:'open',minutes:min,issuedAt:issued,endAt:endAt}},{merge:true}).then(function(){
      state.theater={active:true,startedAt:issued,endAt:endAt,totalMin:min,by:'爸爸'};
      audit('遠端開放放映室 '+min+' 分鐘');
      emit();
    }).catch(function(e){state.bootError=explain(e);emit();});
  }
  function endTheater(){
    mref('commands').set({theater:{action:'end',issuedAt:now()}},{merge:true}).then(function(){
      state.theater={active:false,endAt:null,totalMin:0,by:'',startedAt:null};
      audit('已立即結束放映室');
      emit();
    }).catch(function(e){state.bootError=explain(e);emit();});
  }
  function theaterLeft(){
    var t=state.theater; if(!t||!t.active||!t.endAt) return 0;
    return Math.max(0, new Date(t.endAt).getTime()-Date.now());
  }

  function setKidPin(pin){
    if(!/^\d{6}$/.test(pin)) return Promise.reject(new Error('請輸入 6 位數字'));
    var kidApp;
    try{kidApp=firebase.app('kid-setup');}catch(e){kidApp=firebase.initializeApp(window.ZY_FIREBASE_CONFIG,'kid-setup');}
    var ka=firebase.auth(kidApp);
    return ka.createUserWithEmailAndPassword(KID_EMAIL,pin).then(function(cred){
      return col().update({kidUid:cred.user.uid,kidSetAt:now()}).then(function(){return ka.signOut();});
    }).then(function(){
      state.child.kidReady=true;
      audit('已設定律恩的登入密碼');
      emit();
    }).catch(function(e){
      if(e&&e.code==='auth/email-already-in-use'){
        return Promise.reject(new Error('律恩的帳號已建立。若要改密碼，請輸入舊密碼後再設新的；若忘記了，請到 Firebase 控制台 Authentication → Users 重設（密碼就填那 6 位數字）。'));
      }
      if(e&&e.code==='auth/operation-not-allowed'){
        return Promise.reject(new Error('請先在 Firebase 控制台 Authentication → 登入方式，啟用「電子郵件／密碼」。'));
      }
      if(e&&e.code==='auth/weak-password'){
        return Promise.reject(new Error('密碼請用 6 位數字。'));
      }
      return Promise.reject(new Error(explain(e)));
    });
  }
  function changeKidPin(oldPin,newPin){
    if(!/^\d{6}$/.test(oldPin)) return Promise.reject(new Error('請輸入目前的 6 位數字密碼'));
    if(!/^\d{6}$/.test(newPin)) return Promise.reject(new Error('新密碼請用 6 位數字'));
    if(oldPin===newPin) return Promise.reject(new Error('新密碼要和目前的不一樣'));
    var kidApp;
    try{kidApp=firebase.app('kid-setup');}catch(e){kidApp=firebase.initializeApp(window.ZY_FIREBASE_CONFIG,'kid-setup');}
    var ka=firebase.auth(kidApp);
    var start=ka.currentUser?ka.signOut():Promise.resolve();
    return start.then(function(){
      return ka.signInWithEmailAndPassword(KID_EMAIL,oldPin);
    }).then(function(){
      return ka.currentUser.updatePassword(newPin);
    }).then(function(){return ka.signOut();}).then(function(){
      audit('已變更律恩的登入密碼');
    }).catch(function(e){
      try{if(ka.currentUser)ka.signOut();}catch(x){}
      var c=e&&e.code||'';
      if(c==='auth/invalid-credential'||c==='auth/wrong-password'||c==='auth/invalid-login-credentials'||c==='auth/user-not-found'||c==='auth/invalid-email'){
        return Promise.reject(new Error('目前的密碼不對。請再試一次；若忘記了，到 Firebase 控制台 Authentication → Users，找到 '+KID_EMAIL+'，把密碼重設成新的 6 位數字。'));
      }
      if(c==='auth/too-many-requests') return Promise.reject(new Error('嘗試太多次，請稍後再試。'));
      if(c==='auth/requires-recent-login') return Promise.reject(new Error('為了安全，請再輸入一次目前的密碼後重試。'));
      return Promise.reject(new Error(explain(e)));
    });
  }

  function resolveConflict(useLocal){
    var ref=col().collection('conflict').doc('pending');
    if(!useLocal){
      return ref.set({resolved:true,resolvedAt:now(),choice:'cloud',by:'爸爸'},{merge:true}).then(function(){
        audit('進度衝突：爸爸選擇用帳號（雲端）的進度');
      });
    }
    return ref.set({resolved:true,resolvedAt:now(),choice:'local',by:'爸爸'},{merge:true}).then(function(){
      audit('進度衝突：爸爸選擇用裝置本機進度覆寫帳號。請律恩在該裝置再開一次學習網站以完成匯入。');
    });
  }

  /* 舊預覽 API 保留空操作，避免畫面報錯 */
  function newPairCode(){return setKidPin;}
  function unpair(){return Promise.resolve();}
  function simulatePair(){return false;}
  function reset(){/* no-op for live data */}
  function today(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}

  document.addEventListener('DOMContentLoaded',init);
  if(document.readyState!=='loading')setTimeout(init,0);

  return {
    PIN:null, get:function(){return state;}, save:function(){}, reset:reset, load:function(){return state;},
    login:login, loginGoogle:loginGoogle, logout:logout,
    addStars:addStars, setTimer:setTimer, setCap:setCap,
    pauseNow:pauseNow, resume:resume, setSchedule:setSchedule,
    setUnlockAll:setUnlockAll, setForce:setForce, titleOf:titleOf,
    openTheater:openTheater, endTheater:endTheater, theaterLeft:theaterLeft,
    newPairCode:newPairCode, unpair:unpair, simulatePair:simulatePair,
    setKidPin:setKidPin, changeKidPin:changeKidPin, resolveConflict:resolveConflict,
    fetchSessions:fetchSessions,
    today:today, onChange:onChange, explain:explain, KID_EMAIL:KID_EMAIL, CHILD:CHILD
  };
})();
