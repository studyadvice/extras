# glass-shatter

`<glass-shatter>` 把一張圖片或一段文字當成一片玻璃：撞擊點先裂開、裂痕往外蔓延，接著碎成碎片飛散、落下。可以設定破碎密度、強度與持續時間，支援 openbox 的 `<link-when>`，也可以放在 `<template>` 裡，複製到頁面後才啟動。元件不使用 Shadow DOM，不需要任何外部資源，離線也能用。

| 檔案 | 標籤 | 用途 |
| --- | --- | --- |
| `glass-shatter.js` | `<glass-shatter>` `<glass-under>` | 玻璃破碎動畫。 |
| `glass-shatter-demo-11-29-26.html` | | 範例：點擊碎開、密度、強度、持續時間、撞擊點、玻璃後面的內容、碎完之後。搭配 link-when 與放在 template 裡的寫法見下方說明。圖片借用 `../rw/` 的範例圖。 |

## 快速開始

```html
<glass-shatter src="photo.jpg" width="520"></glass-shatter>
<glass-shatter text="I am agree with you."></glass-shatter>

<script src="glass-shatter.js"></script>
```

預設點一下就碎開，撞擊點是點的位置。也可以直接把 `<img>` 或任何 HTML 放在裡面：

```html
<glass-shatter density="7" intensity="8" duration="2200">
  <img src="photo.jpg" alt="">
</glass-shatter>
```

## 屬性

| 屬性 | 預設 | 說明 |
| --- | --- | --- |
| `density` | `5` | 破碎密度，1 到 10，越大碎片越多、越細。 |
| `intensity` | `5` | 強度，1 到 10，越大飛得越遠、轉得越多，撞擊時震得越大；小的時候玻璃像是鬆脫，碎片多半往下掉。 |
| `duration` | `1800` | 碎片從碎開到全部消失的時間（ms）。 |
| `crack` | `600` | 碎開前裂痕蔓延的時間（ms）；`0` 直接碎開。整段時間是 `crack` 加 `duration`。 |
| `origin` | `center` | 撞擊點：`center`、`random`，或寫成「x y」，例如 `30% 60%`、`120 80`（px）、`left top`。`trigger="click"` 時以點的位置為準。 |
| `seed` | 隨機 | 亂數種子，同一個值每次碎成一樣的形狀，錄影重來也一樣。不寫就每次不同，主控台會印出這次的 seed。同 rect-weave。 |
| `trigger` | `click` | `click` 點一下碎開；`auto` 捲動到畫面中（露出一半以上）自動碎開；`none` 只由 link-when 或程式啟動。同 treasure-chest。 |
| `delay` | `300` | `trigger="auto"` 時，出現在畫面後等多久才開始（ms）。 |
| `replay` | 關 | 碎完後再點一下會復原，可以一直重來。同 treasure-chest。 |
| `after` | `space` | 碎完之後：`space` 留下原本的空間；`collapse` 高度收起後隱藏，下面的內容往上補；`remove` 從頁面刪除。 |
| `crack-color` | `vanilla` | 裂痕與碎片邊緣的顏色，色票名稱或色碼。 |
| `crack-width` | `1.5` | 裂痕粗細（px）；`0` 不畫裂痕與碎片邊緣。 |
| `src` | 無 | 圖片網址，等於在裡面放一張 `<img>`。 |
| `text` | 無 | 一段文字。 |
| `text-color` | `vanilla` | `text` 的文字顏色。 |
| `text-size` | `1.8` | `text` 的字級（rem）。 |
| `text-bg` | `bg-alternative` | `text` 的底色；`none` 為透明，碎片只帶著字飛走。 |
| `width` | 內容的寬度 | 元件寬度，只寫數字為 px，也可以寫任何 CSS 長度；圖片會跟著縮放。 |

`density`、`intensity` 超出 1 到 10 時會改成最接近的值；數字寫錯、`trigger` 或 `after` 的值不在清單裡時改用預設值。兩種情況都會在主控台印出提醒。

## 玻璃後面的內容

放在 `<glass-under>` 裡的內容藏在玻璃後面，碎開時露出來，大小跟玻璃一樣。適合「錯的碎掉、露出對的」：

```html
<glass-shatter text="I am agree with you." text-color="red" intensity="3">
  <glass-under style="display:flex;align-items:center;justify-content:center;color:#71CD76;font-size:1.8rem">
    I agree with you.
  </glass-under>
</glass-shatter>
```

## 搭配 link-when

link-when 是 openbox 的元件，檔案在 openbox 的 `lw/link-when.js`，請依你的網站路徑另外載入。`link-when.js` 與 `glass-shatter.js` 誰先載入都可以，不需要修改 link-when.js。

- 當 source：`event="done"` 對應碎片全部消失的時候。
- 當 target：`do="play"` 碎開、`do="reset"` 復原、`do="replay"` 復原後再碎一次。已經碎掉時 `do="play"` 不作用，要重來請用 `replay`。

```html
<!-- 錯的句子碎完，正確的句子出現在原本的位置 -->
<glass-shatter id="wrong" text="Fewer people is coming." text-color="red"></glass-shatter>
<div id="right" hidden>Fewer people are coming.</div>
<link-when source="#wrong" event="done" target="#right" do="show" in-place exit="remove" enter="pop"></link-when>

<!-- 按鈕讓圖片碎開，每按一次都重來 -->
<button id="go">碎開</button>
<glass-shatter id="pic" trigger="none" src="photo.jpg" width="390"></glass-shatter>
<link-when source="#go" event="click" target="#pic" do="replay" once="false"></link-when>
```

## 放在 template 裡

`<template>` 裡的 glass-shatter 不會啟動，複製到頁面後才開始，圖片會等載入完成才碎。用 link-when 的 `do="feed"` 時，可以把輸入的內容代入 `text="{text}"`：

```html
<input id="say" value="She don't like coffee.">
<div id="slot"></div>
<template id="tpl">
  <glass-shatter text="{text}" trigger="auto" delay="388"></glass-shatter>
</template>
<link-when source="#say" event="change" target="#slot" do="feed" template="#tpl"></link-when>
```

template 裡也可以同時放 glass-shatter、`<glass-under>` 和另一個 link-when，整段一起複製進來後照樣串接。

## 注意

- 每一塊碎片都是玻璃內容的複本，用 `clip-path` 切出形狀，所以文字、圖片或一般 HTML 都可以碎。複本會去掉 `id`，避免重複。
- 玻璃裡放其他會自己播放的元件時，每一塊碎片都會再建立一次，建議只放圖片與文字。
- 碎片只在畫面與外層會裁切內容的容器（`overflow` 不是 `visible`）範圍裡飛，頁面和容器不會因此多出捲軸。
- 元件本身預設是 `inline-block`，寬度跟著內容；要佔滿整行請加 `style="display:block"`。

## 授權

MIT License

Copyright (c) 2026 studyadvice

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
