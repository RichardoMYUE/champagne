# 别碰香槟塔

牌子写着“请勿触摸”，手指就在屏幕上。

抖音小站互动作品，竖屏，单击就能玩。

## 玩法

点哪只杯子，哪只当场碎，塔越来越悬，撑不住就整座垮。垮了会打出赔偿账单，宾客鼓掌，下一场的塔再高一层。

## 本地运行

1. 安装 Node.js 20.11 以上和[抖音小站 CLI](https://creator.douyin.com/doubridge/interact_bridge_cli/install.md)。
2. 补齐官方文件，只需要做一次：

```
node setup.mjs
```

3. 起一个静态服务器，再用浏览器打开 http://localhost:8000 ，把窗口调成竖屏：

```
python -m http.server 8000
```

直接双击 `index.html` 打不开，因为用了 ES 模块。云存档、震动这类功能只在抖音里有效。

## 目录

- `main.js`：入口，管画布、安全区和场景切换
- `core/`：玩法、画面和声音
- `scenes/`：信息流和详情页两个场景
- `assets/`、`fonts/`：图片、声音和字体

## 素材和第三方内容

- 字体：思源宋体、思源黑体的子集，SIL OFL 1.1，见 `licenses/fonts.txt`。
- 玻璃声：BigSoundBank 的录音剪辑，CC0，见 `licenses/sounds.txt`；其余声音是程序合成的。
- three.js：MIT，见 `licenses/three.txt`。
- `douyin-interact-bridge-sdk.js` 等官方文件归抖音所有，没有放进仓库，由 `setup.mjs` 从官方 CLI 的模板里取。
