/* 練習紀錄匯出與摘要（只讀、純函式；不碰 Firestore 寫入）。時間一律轉台北時間（UTC+8）。 */
(function(root){
  var TZ_MS=8*3600*1000;
  function toMs(v){
    if(v==null||v==='')return NaN;
    if(typeof v==='number')return v;
    if(typeof v.toMillis==='function')return v.toMillis();
    if(v&&typeof v.seconds==='number')return v.seconds*1000;
    var d=new Date(v);return d.getTime();
  }
  function pad(n){return ('0'+n).slice(-2);}
  /* → 2026-12-11 14:05:09（台北時間） */
  function tpe(v){
    var ms=toMs(v);if(isNaN(ms))return '';
    var d=new Date(ms+TZ_MS);
    return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate())+' '+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+':'+pad(d.getUTCSeconds());
  }
  function tpeDay(ms){return tpe(ms).slice(0,10);}
  function ymd(ms){return tpeDay(ms).replace(/-/g,'');}
  /* 台北日界線：n 天（含今天）的起點，回傳 ISO（UTC）字串；n 為 0 或空代表全部 */
  function rangeStartIso(days,nowMs){
    if(!days)return null;
    nowMs=nowMs==null?Date.now():nowMs;
    var local=nowMs+TZ_MS;
    var midnight=local-(((local%86400000)+86400000)%86400000);
    return new Date(midnight-(days-1)*86400000-TZ_MS).toISOString();
  }

  function cell(v){
    if(v==null)v='';
    v=String(v);
    if(/^[=@]/.test(v))v="'"+v;           // 避免試算表把題目當公式
    if(/[",\r\n]/.test(v))v='"'+v.replace(/"/g,'""')+'"';
    return v;
  }
  var HEAD=['場次ID','場次時間(台北)','科目','練習名稱','練習代碼','場次耗時(秒)','場次過關','題號','答題時間(台北)',
    '題目','正解','律恩的答案','是否答對','是否逾時','耗時(毫秒)','是否重試題','錯誤類型'];
  function qType(q){
    if(q.ok)return '';
    if(q.timeout)return '逾時';
    return q.answer?('把「'+(q.expected||'')+'」選成「'+q.answer+'」'):'答錯';
  }
  function toCSV(sessions){
    var rows=[HEAD.map(cell).join(',')];
    sessions.forEach(function(se){
      var qs=se.questions||[];
      qs.forEach(function(q,i){
        rows.push([
          se.id||'',tpe(se.t),se.area||'',se.title||'',se.key||'',
          se.durationMs!=null?Math.round(se.durationMs/1000):'',
          se.result?(se.result.ok?'是':'否'):'',
          i+1,tpe(q.t||se.t),
          q.prompt,q.expected,q.answer,q.ok?'是':'否',q.timeout?'是':'否',q.ms||0,q.retried?'是':'否',qType(q)
        ].map(cell).join(','));
      });
    });
    return '\uFEFF'+rows.join('\r\n')+'\r\n';
  }
  function norm(v){
    if(v==null)return v;
    if(Array.isArray(v))return v.map(norm);
    if(typeof v==='object'){
      if(typeof v.toMillis==='function')return new Date(v.toMillis()).toISOString();
      var o={};Object.keys(v).forEach(function(k){o[k]=norm(v[k]);});return o;
    }
    return v;
  }
  function toJSON(sessions,meta){
    var out=Object.assign({
      note:'時間欄位為 ISO（UTC）；另附 tTaipei 為台北時間。questions 每筆：prompt/expected/answer/ok/timeout/ms/retried',
      count:sessions.length
    },meta||{});
    out.sessions=sessions.map(function(se){var o=norm(se);o.tTaipei=tpe(se.t);return o;});
    return JSON.stringify(out,null,2);
  }

  /* 摘要：正確率只算「首次作答」（排除自動重出的重試題），逾時算答錯。 */
  function summarize(sessions){
    var areas={},wrong={},totalQ=0,totalOk=0,retryQ=0;
    sessions.forEach(function(se){
      var area=se.area||se.title||'（未分類）';
      var a=areas[area]||(areas[area]={area:area,total:0,ok:0,sessions:0,retried:0});
      a.sessions++;
      (se.questions||[]).forEach(function(q){
        if(q.retried){a.retried++;retryQ++;return;}
        a.total++;totalQ++;
        if(q.ok){a.ok++;totalOk++;return;}
        var key=area+'\u0001'+(q.prompt||'')+'\u0001'+(q.expected||'');
        var w=wrong[key]||(wrong[key]={area:area,prompt:q.prompt||'',expected:q.expected||'',wrong:0,conf:{}});
        w.wrong++;
        var ans=q.timeout?'（逾時）':(q.answer||'（空白）');
        w.conf[ans]=(w.conf[ans]||0)+1;
      });
    });
    var byArea=Object.keys(areas).map(function(k){var a=areas[k];a.rate=a.total?a.ok/a.total:null;return a;})
      .sort(function(x,y){return y.total-x.total;});
    var top=Object.keys(wrong).map(function(k){
      var w=wrong[k];
      w.confusions=Object.keys(w.conf).map(function(c){return {answer:c,n:w.conf[c]};}).sort(function(x,y){return y.n-x.n;});
      delete w.conf;return w;
    }).sort(function(x,y){return y.wrong-x.wrong||(x.prompt<y.prompt?-1:1);}).slice(0,10);
    return {sessions:sessions.length,total:totalQ,ok:totalOk,retried:retryQ,rate:totalQ?totalOk/totalQ:null,byArea:byArea,top:top};
  }
  function pct(r){return r==null?'—':(Math.round(r*1000)/10)+'%';}

  var api={tpe:tpe,ymd:ymd,toMs:toMs,rangeStartIso:rangeStartIso,toCSV:toCSV,toJSON:toJSON,summarize:summarize,pct:pct,HEAD:HEAD};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.ZYExport=api;
})(typeof window!=='undefined'?window:globalThis);
