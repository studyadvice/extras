# svg-draw

`<svg-draw>` 把一個 SVG 圖示複製成多個大小與旋轉角度明顯不同的圖示，隨機散佈在指定尺寸的畫面上，再同時下載成 PNG 與 SVG。每按一次「重新產生」就換一組排列。圖示可以用 Bootstrap Icons 名稱、本地 SVG 路徑，或直接把檔案拖到預覽區。元件不使用 Shadow DOM。使用本地檔案或拖放時不需要外部資源；只有 `icon` 會從網路讀取 Bootstrap Icons。

| 檔案 | 標籤 | 用途 |
| --- | --- | --- |
| `svg-draw.js` | `<svg-draw>` | 散佈圖示圖片產生器，輸出 PNG 與 SVG。 |
| `svg-draw-demo-12-02-26.html` | | 範例：本地 SVG、Bootstrap Icons、固定某個圖示的位置、橫幅與自訂數量、只用拖放、屬性速查。 |
| `bomb.svg` | | 範例頁用的圖示，來源是 onlinewebfonts，檔案內保留了來源註記。 |

## 快速開始

```html
<!-- 本地檔案，寬度是 1920 的六分之一 -->
<svg-draw src="bomb.svg" width="1/6" height="1080"
          bg="bg-alternative" color="yellow"></svg-draw>

<!-- Bootstrap Icons -->
<svg-draw icon="bi-star-fill" width="1/5" height="1080" color="key"></svg-draw>

<script src="svg-draw.js"></script>
```

元件上方有三個按鈕：

- 重新產生：換一組隨機排列，按鈕旁會顯示目前的 seed。
- 選擇 SVG：從電腦選一個 SVG 檔案，效果和拖放到預覽區相同。
- 下載 PNG 與 SVG：同時下載兩個原尺寸檔案。瀏覽器第一次可能會詢問是否允許下載多個檔案。

## 屬性

| 屬性 | 預設 | 說明 |
| --- | --- | --- |
| `src` | 無 | 本地 SVG 檔案路徑。和 `icon` 同時寫時以 `src` 為準。 |
| `icon` | 無 | Bootstrap Icons 名稱，例如 `star-fill` 或 `bi-star-fill`。 |
| `icon-base` | jsDelivr 的 bootstrap-icons 1.13.1 | 讀取 Bootstrap Icons 的資料夾網址。 |
| `width` | `320` | 像素，或以 1920 計算的分數，例如 `1/6`。 |
| `height` | `1080` | 像素，或以 1080 計算的分數，例如 `1/2`。 |
| `bg` | `bg-alternative` | 底色：色票名稱或任何 CSS 顏色。 |
| `color` | `yellow` | 圖示色：色票名稱或任何 CSS 顏色。原圖的顏色全部換成這個顏色。 |
| `count` | `6-8` | 圖示數量，可寫範圍或單一數字。 |
| `size` | `0.18-0.5` | 圖示大小範圍，相對畫面寬高中較短的一邊。 |
| `spread` | `0.65` | 整組可佔的高度比例，數字越大越分散。 |
| `gap` | `0.05` | 圖示之間的最小間距，相對畫面較短的一邊。 |
| `pin` | 無 | 固定某個圖示的垂直位置，例如 `smallest 65%`、`largest 30%`、`2 50%`（由大到小第二個）。設了之後整組不再自動移到垂直中央。 |
| `seed` | 隨機 | 亂數種子。把按鈕旁顯示的 seed 填進來，就能重現同一張圖。 |
| `preview` | `500` | 預覽高度（px），只影響畫面上的預覽。 |
| `filename` | `svg-draw` | 下載檔名開頭，後面接上寬、高與 seed。 |

色票名稱和根目錄 README 相同，另外 `background` 與 `base` 同色。

## 注意事項

- `src` 指向本地檔案時，網頁必須透過網址開啟（網站或本機伺服器）。直接雙擊 HTML 檔開啟時瀏覽器會擋下讀檔，請改用「選擇 SVG」或拖放。
- 沒有寫 `seed` 時，修改其他屬性會沿用目前的排列，只有按「重新產生」才會換。
- 圖示放不下時（數量太多、尺寸太大或範圍太小），元件會顯示提示，請調整 `count`、`size` 或 `spread`。

## 授權

MIT License
