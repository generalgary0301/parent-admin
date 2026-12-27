/* 與學習網站目前課程結構對齊（只讀對照，不修改學習網站） */
window.CUR = (function(){
  var planets = [
    ['ㄓ','蜘蛛星','🕷️'],['ㄗ','自己星','🙋'],['ㄔ','吃飯星','🍚'],['ㄘ','刺蝟星','🦔'],
    ['ㄕ','獅子星','🦁'],['ㄙ','松鼠星','🐿️'],['ㄣ','大門星','🚪'],['ㄥ','燈籠星','🏮'],
    ['ㄢ','雞蛋星','🥚'],['ㄤ','糖果星','🍬'],['ㄟ','飛機星','✈️'],['ㄝ','蝴蝶星','🦋'],
    ['ㄡ','狗狗星','🐶'],['ㄛ','菠蘿星','🍍']
  ];
  var mixes = [
    ['ㄓㄗ','ㄓ VS ㄗ 雙子星','🪐'],['ㄔㄘ','ㄔ VS ㄘ 雙子星','🪐'],['ㄕㄙ','ㄕ VS ㄙ 雙子星','🪐'],
    ['ㄣㄥ','ㄣ VS ㄥ 雙子星','🪐'],['ㄢㄤ','ㄢ VS ㄤ 雙子星','🪐'],['ㄟㄝ','ㄟ VS ㄝ 雙子星','🪐'],
    ['ㄡㄛ','ㄡ VS ㄛ 雙子星','🪐']
  ];
  var zyLevels = [];
  planets.forEach(function(p){
    for(var i=0;i<5;i++) zyLevels.push({key:'zy:'+p[0]+':'+i, title:p[0]+' '+p[1]+' 第 '+(i+1)+' 關', icon:p[2], planet:p[0]}); // 學習網站的關卡 key 從 0 開始
  });
  mixes.forEach(function(m){ zyLevels.push({key:'zy:mix:'+m[0], title:m[1], icon:m[2]}); });
  zyLevels.push({key:'zy:boss', title:'最終測試：聽音寫注音', icon:'👾'});
  // 加碼：國三進階 ㄌㄖㄋ 辨音（學習網站最終測試之後；不計入學習網站首頁的「完成 x / y」）
  var lrn = [];
  for(var j=0;j<5;j++){ var it={key:'zy:lrn:'+j, title:'國三進階 ㄌㄖㄋ 第 '+(j+1)+' 關', icon:'🌀', lrn:true}; lrn.push(it); zyLevels.push(it); }

  var rads = [
    {key:'rad:body', title:'🧒 身體星球挑戰', icon:'🧒'},
    {key:'rad:nature', title:'🌿 大自然星球挑戰', icon:'🌿'},
    {key:'rad:animal', title:'🐾 動物星球挑戰', icon:'🐾'},
    {key:'rad:life', title:'🏠 生活星球挑戰', icon:'🏠'},
    {key:'rad:test', title:'部首大考驗', icon:'🏆'}
  ];

  var lessons = [
    ['L_add','加法是「合起來」','🎬'],['L_ten','合十：幾和幾是 10','🎬'],
    ['L_make10','湊十法（進位加法）','🎬'],['L_blkadd','位值積木：二位數加法（進位）','🎬'],
    ['L_coladd','直式加法（二次進位）','🎬'],['L_sub','減法是「拿走」','🎬'],
    ['L_break10','破十法（退位減法）','🎬'],['L_blksub','位值積木：二位數減法（退位）','🎬'],
    ['L_colsub','直式減法（退位）','🎬']
  ].map(function(x){return {key:'L:'+x[0], title:x[1], icon:x[2], kind:'lesson'};});

  var camps = [
    ['c1','湊十進位（20 以內）'],['c2','二位數加法進位（積木）'],['c3','直式加法：二次進位'],
    ['c4','破十退位（20 以內）'],['c5','二位數減法退位（積木）'],['c6','直式減法：一次退位']
  ].map(function(x){return {key:'camp:'+x[0], title:'特訓：'+x[1], icon:'🏋️'};});

  var mental = [
    ['m1','十以內的加法'],['m2','合十：幾和幾是 10'],['m3','十以內的減法'],
    ['m4','加 10、減 10、十幾'],['m5','進位加法（湊十法）'],['m6','退位減法（破十法）'],
    ['m7','整十數加減'],['m8','二位數加減一位數（進位、退位）'],['m9','二位數加法（進位）'],
    ['m10','二位數減法（退位）'],['m11','直式加法（三位數、二次進位）'],
    ['m12','直式減法（三位數、一次退位）'],['m13','進位退位大挑戰（混合）']
  ].map(function(x){return {key:'math:'+x[0], title:'心算：'+x[1], icon:'🧠'};});

  // ✖️ 九九乘法（學習網站 js/mul.js；不需解鎖，三個等級可直接選）key＝mul:<等級>:<段>
  var mul = [];
  [['e','簡單','🟢',[1,2,5],false],['m','有點難','🟡',[3,4,6],false],['h','挑戰','🔴',[7,8,9],true]].forEach(function(l){
    mul.push({key:'mul:'+l[0]+':all', title:'九九乘法 '+l[1]+'：'+l[3].join('、')+' 的乘法一起練', icon:l[2]});
    l[3].forEach(function(n){ mul.push({key:'mul:'+l[0]+':'+n, title:'九九乘法 '+l[1]+'：只練 '+n+' 的乘法', icon:l[2]}); });
    if(l[4]) mul.push({key:'mul:'+l[0]+':mix', title:'九九乘法 '+l[1]+'：全表混合 1～9', icon:l[2]});
  });

  // 🧑‍🚀 測試太空人（學習網站 js/astro.js；數學星系裡的分區練習）key＝astro:<分區>:<模式>
  var astro = [];
  [['sub10','10以內的減法','➖']].forEach(function(u){
    [['write','手寫算式','✍️'],['match','連連看','🔗'],['check','勾選','☑️'],['shoot','射氣球','🎈'],['mix','大挑戰','🌟']].forEach(function(m){
      astro.push({key:'astro:'+u[0]+':'+m[0], title:u[1]+'・'+m[1], icon:m[2]});
    });
  });

  // 🧩 文字拼字部首（學習網站 js/pz.js；11 個單元）key＝pz:<單元>
  var pz = [
    {key:'pz:u01', title:'1. 左右拼字', icon:'↔️'},
    {key:'pz:u02', title:'2. 四方拼字', icon:'🧭'},
    {key:'pz:u03', title:'3. 對對拼字', icon:'👯'},
    {key:'pz:u04', title:'4. 金字塔拼字', icon:'🔺'},
    {key:'pz:u05', title:'5. 多步拼字', icon:'🪜'},
    {key:'pz:u06', title:'6. 對稱的字', icon:'🪞'},
    {key:'pz:u07', title:'7. 顛倒的字', icon:'🔃'},
    {key:'pz:u08', title:'8. 差一橫的字', icon:'➖'},
    {key:'pz:u09', title:'9. 差一豎的字', icon:'｜'},
    {key:'pz:u10', title:'10. 差一撇的字', icon:'丿'},
    {key:'pz:u11', title:'11. 差一鉤的字', icon:'🪝'}
  ];

  return {
    strokeTotal:37,
    pz:pz,
    astro:astro,
    mul:mul,
    planets:planets,
    zy:zyLevels,
    lrn:lrn,
    rad:rads,
    math:lessons.concat(camps, mental),
    lessons:lessons, camps:camps, mental:mental
  };
})();
