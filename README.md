# 安心打字

面向老年人的九键与二十六键打字练习应用，支持电脑浏览器和 Android 手机安装。

## 电脑预览

```powershell
npm run serve
```

访问 `http://127.0.0.1:43127`。

本项目禁止使用端口 `4173`，该端口留给“在学闹钟”。

## Android APK

```powershell
npm run android:apk
```

生成的已签名安装包位于 `output/android/anxin-typing-v1.0.0.apk`。

该构建流程直接使用 Android 官方构建工具，不依赖 Gradle 下载。

## 当前功能

- 九键和二十六键两条路线
- 五项基础练习
- 五关能力测试与计时
- 中文语音朗读
- 本地保存测试成绩
- 通过测试后显示能力证明
- 电脑和手机响应式布局
