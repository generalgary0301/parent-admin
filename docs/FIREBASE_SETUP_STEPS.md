# 小吉要在 Firebase 控制台完成的步驟

專案：`david-s-school-education`  
做完這三件事之後，才能真正登入、寫入資料。我這邊沒有你的主控台權限，沒辦法代貼規則或加網域。

請依序做完（建議用電腦的瀏覽器）：

---

## 步驟 1：授權網域（否則管理網站 Google 登入會失敗）

1. 打開 [Firebase 控制台](https://console.firebase.google.com/)，選專案 **david-s-school-education**。
2. 左側點 **Authentication**（驗證）。
3. 上方分頁點 **設定**（Settings）。
4. 找到 **授權網域**（Authorized domains）。
5. 點 **新增網域**（Add domain），輸入：

```
generalgary0301.github.io
```

6. 儲存。`localhost` 通常已經在名單裡，請保留。

---

## 步驟 2：貼上並發布 Firestore 規則（否則無法讀寫進度）

1. 左側點 **Firestore Database**。
2. 上方分頁點 **規則**（Rules）。
3. 把下面這個檔案的**全部內容**複製貼上，取代原本的規則：

`/workspace/zhuyin-tools/firestore.rules`（也已放在管理網站倉庫：https://github.com/generalgary0301/parent-admin/blob/main/docs/firestore.rules ）

（檔案全文也附在本文件最下面，可直接複製。）

4. 點 **發布**（Publish）。請確認發布成功。

這些規則的意思是：

- 第一次用 Google 登入管理網站的人，會成為「爸爸」（owner），之後只有這個帳號能改設定、看全部紀錄。
- 「律恩」帳號只能讀自己的設定、寫自己的練習紀錄。
- 其他人什麼都不能讀寫。

---

## 步驟 3：啟用「電子郵件／密碼」登入（否則無法設定律恩的密碼）

1. 左側 **Authentication** → 分頁 **登入方式**（Sign-in method）。
2. 在「原生提供者」裡點 **電子郵件/密碼**（Email/Password）。
3. 把第一個開關 **電子郵件/密碼** 打開（啟用）。
4. **不必**開啟「電子郵件連結（無需密碼登入）」。
5. 點 **儲存**。

（「Google」登入你已經啟用過了，請維持開啟。）

---

## 步驟 4：爸爸先登入，完成綁定

1. 用你平常的 Google 帳號打開：  
   https://generalgary0301.github.io/parent-admin/
2. 點「用 Google 帳號登入」。
3. **請用小吉自己的 Google 帳號**。第一次成功寫入的那個帳號會綁成「爸爸」，之後別的 Google 帳號進不去。
4. 若出現「雲端暫時拒絕寫入」或「未授權的網域」，請回到步驟 1、2 再檢查一次。

---

## 步驟 5：設定律恩的 6 位登入密碼

1. 登入管理網站後，依畫面提示「設定律恩的登入密碼」，輸入兩次 6 位數字。
2. 不要用 `1205` 或生日，也不要告訴小朋友家長密碼。
3. 若提示尚未啟用電子郵件／密碼，請回步驟 3。

若之後忘記律恩的密碼：到 Firebase 控制台 → Authentication → Users（使用者）→ 找到 `lvn@david-s-school-education.firebaseapp.com` → 重設密碼，把密碼設成新的 **6 位數字**，再回到管理網站用「變更密碼」或直接讓律恩用新密碼登入。也可以在管理網站輸入舊密碼來改新密碼。

---

## 步驟 6：律恩在學習網站登入

1. 打開 https://generalgary0301.github.io/zhuyin-space/ （互動區在同一個網站的首頁「🎮 互動區」）。
2. 點右上角 **👦 登入**，再點頭像，輸入 6 位數字。
3. 第一次在「已經練過、有存檔」的裝置登入時：
   - 若帳號還是空的：會把這台的星星和闖關一次匯入帳號，不會清掉。
   - 若帳號裡已有進度，且和這台不一樣：會請爸爸輸入家長密碼後選擇要用哪一份，**不會自動覆蓋**。你也可以到管理網站處理同一個提示。
4. 沒登入時，網站跟以前完全一樣，進度只存在那台裝置。
5. 爸爸測試模式（1205）的作答永遠不會上傳。

---

## Firestore 規則全文（與 firestore.rules 相同）

請整段貼上後點「發布」：

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null;
    }
    function familyPath() {
      return /databases/$(database)/documents/families/main;
    }
    function familyExists() {
      return exists(familyPath());
    }
    function family() {
      return get(familyPath()).data;
    }
    function isParent() {
      return signedIn() && familyExists() && request.auth.uid == family().parentUid;
    }
    function isKid() {
      return signedIn() && familyExists()
        && family().kidUid is string
        && request.auth.uid == family().kidUid;
    }

    match /families/main {
      allow create: if signedIn()
        && !familyExists()
        && request.resource.data.parentUid == request.auth.uid
        && request.resource.data.childName is string
        && request.resource.data.kidEmail is string
        && (!('kidUid' in request.resource.data) || request.resource.data.kidUid == null);

      allow read: if isParent() || isKid() || (signedIn() && !familyExists());

      allow update: if isParent()
        && request.resource.data.parentUid == resource.data.parentUid
        && request.resource.data.kidEmail == resource.data.kidEmail;

      allow delete: if false;

      match /meta/{docId} {
        allow read: if isParent() || isKid();
        allow create, delete: if isParent();
        allow update: if isParent()
          || (isKid()
              && docId == 'commands'
              && request.resource.data.diff(resource.data).affectedKeys()
                  .hasOnly(['applied', 'theaterConsumedAt', 'starApplied']));
      }

      match /progress/{docId} {
        allow read: if isParent() || isKid();
        allow write: if (isParent() || isKid())
          && docId == 'current';
      }

      match /sessions/{sid} {
        allow read: if isParent() || isKid();
        allow create: if isKid()
          && request.resource.data.by == '律恩'
          && request.resource.data.keys().hasAny(['t', 'questions']);
        allow update, delete: if isParent();
      }

      match /audit/{aid} {
        allow read: if isParent() || isKid();
        allow create: if isParent() || isKid();
        allow update, delete: if isParent();
      }

      match /conflict/{cid} {
        allow read, write: if isParent() || isKid();
      }
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```
