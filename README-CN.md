<p align="right"><a href="https://github.com/BingyanStudio/LapisCV/blob/main/README.md">English</a> / 简体中文</p>

<h1 align="center">
    LapisCV
</h1>
<p align="center">
    📄 通过 Markdown 轻松打造简历
</p>
<div align="center">
    <a href="https://atomgit.com/BingyanStudio/LapisCV/releases">
        <img alt="Release" src="https://img.shields.io/github/v/release/BingyanStudio/LapisCV?style=flat-square&color=1694b6">
    </a>
    &nbsp;
    <img alt="Stars" src="https://img.shields.io/github/stars/BingyanStudio/LapisCV?style=flat-square&color=2f86d2">
    &nbsp;
    <img alt="Downloads" src="https://img.shields.io/github/downloads/BingyanStudio/LapisCV/total?style=flat-square&color=5e76c3">
    &nbsp;
    <a href="https://atomgit.com/BingyanStudio/LapisCV">
        <img alt="AtomGit Mirror" src="https://atomgit.com/BingyanStudio/LapisCV/star/badge.svg">
    </a>
</div><br>

基于 Markdown，易于编辑，支持 **VSCode** / **Typora** / **Obsidian** 多平台。风格简洁正式，适用于大部分场景。

## 预览

<div align="center">
    <img src="docs/assets/426570167-0ce9e9f2-8a75-4fd0-a6e1-4bf981c2c735.png" />
    <p>LapisCV Serif （v2.0.0 新增）</p>
    <img src="docs/assets/426571037-38f43bdc-47df-4401-9e3d-0a02da4d034d.png" />
    <p>LapisCV</p>
    <img width="80%" src="docs/assets/426572165-86ff88ca-e473-4d1d-9b92-717339bdaee4.png" />
    <p>Typora 编辑页</p>
</div>

## 快速上手

### 网页编辑器

仓库内提供简历工作台。先在资料库中维护基本信息、头像和教育经历，保存工作、项目、科研成果、技能、奖项及其他经历，再为具体简历选择资料和模板。每份简历独立保存目标岗位、选材、章节顺序、描述调整和人工编辑稿。

在项目根目录运行以下命令，需要 Node.js 22.12 或更高版本。

```powershell
npm install
npm run dev
```

Windows PowerShell 如果阻止执行 `npm.ps1`，可以改用 `npm.cmd install` 和 `npm.cmd run dev`。

打开终端显示的本地地址，默认是 [http://127.0.0.1:5173](http://127.0.0.1:5173)。

1. 在“资料库”中填写基本信息，添加各类经历并上传头像。
2. 在“简历工作台”新建简历，选择目标岗位、模板和需要展示的条目，按需调整章节顺序。

3. 点击“从选中资料生成”，再通过条目旁的“调整”单独修改此简历的描述，或直接编辑 Markdown。资料库保留原文。复制简历可以制作其他岗位版本。
4. “AI 润色”支持全文或单条经历润色。生成建议后可以对照原文、人工修改，再决定是否采用。重新生成和采用 AI 建议前会保留编辑历史。
5. 保存 Markdown，或点击“导出 PDF”。在浏览器打印窗口选择“另存为 PDF”，使用 A4 纸张、100% 比例，并关闭页眉和页脚。内容过长时会自动分页，单独一行的 `---` 可以手动分页。

左侧工作区通过“选材与设置”和“源码编辑”两个页签切换，右侧实时预览共用。切换会保留编辑内容、光标和滚动位置。教育经历按博士、硕士、本科排列，学历放在学校与专业之前；同济大学使用本地校标，其他学校可以在教育条目中上传 Logo。荣誉奖项与证书共用一个分类，奖项名称与颁发单位同行，证书支持 CET-4、CET-6 等徽章简称及自定义附注或分数。

科研成果的进度通过下拉菜单选择，包括准备中、已投稿、审稿中、大修、小修、已接收、已发表、邀稿等状态。已发表状态保留在资料库中，生成的简历和 PDF 不显示 Published，等级与署名信息继续显示。每条成果可单独勾选“期刊 / 会议名称加粗”；保存后重新生成简历即可应用。

基本信息支持 GitHub 主页、累计 Token 消耗量、统计周期与 Codex 订阅级别。GitHub 在顶部显示完整链接，打印后也能读出主页地址。Token 消耗量使用 B（十亿）为单位，与订阅级别一起显示为紧凑标签；未填统计周期时不会自动补充。简介位于顶部信息下方，不显示标题，可单独调整字号。每份简历可分别控制联系方式、GitHub、AI 使用信息与介绍段落是否显示。

荣誉奖项可选择文字行或金色文字荣誉徽章。徽章显示名称与获奖时间，与证书采用相同尺寸，可并排展示；颁发单位保存在资料库中，仅在文字行模式显示。Codex 与 Claude 订阅标签带本地图标，Claude 订阅信息可在基本信息中编辑。徽章采用本地 HTML/CSS 绘制，可随简历打印与导出，无需外部图片服务。

在工作台点击“调整头像”或预览中的头像，可拖动照片、缩放或用方向键调整显示区域。保存后立即更新当前简历与导出照片，不必重新生成正文。每份简历独立保留原图和裁剪位置，刷新、复制与备份后可继续调整；资料库头像仍可供其他简历使用。

预览默认整页显示，也可选择适应宽度或固定倍率。在右侧纸张或灰色背景上按住 Ctrl 滚动滚轮，只缩放简历预览，不改变浏览器页面、简历字号或 PDF 尺寸。缩放和排版控件悬浮在预览上方，模板切换收进排版菜单，预览区域可使用完整高度。

左侧条目可拖动手柄或用上下箭头排序，勾选与取消勾选不会改变位置。每份简历独立保存顺序，复制与备份会保留；新增资料追加到末尾。教育经历保持博士、硕士、本科的顺序。标准生成稿会立即同步排序，保留已有文字；无法识别的自定义源码保留原稿，生成时采用新顺序。科研成果、项目经验等长段落在预览与 PDF 中两端对齐。

预览区的“排版”菜单支持分别设置姓名、联系方式，以及各部分的正文、章节标题和条目标题字号。“跟随默认”使用模板与全局字号；每份简历独立保存设置，刷新、复制和资料备份都会保留。顶部默认将姓名与联系方式放在左侧、头像放在右侧，联系方式自动换行。项目职责和业绩默认与内容同行显示，菜单中可以切回分行布局。这些设置应用于网页预览和 PDF，Markdown 导出保留文字源码。

上传头像后可以拖动照片、缩放或用方向键选择区域。在资料库的基本信息中点击“调整区域”可以再次裁剪，原图和裁剪位置会一起保存。保存资料库头像后，点击“从选中资料生成”更新简历；编辑区的头像按钮也支持裁剪后直接插入或替换当前简历头像。

通过 `npm run dev`、`npm run preview` 或 `npm run serve` 运行时，资料库、头像、简历版本和编辑历史统一保存到本机项目目录的 `.local/workspace.json`。不同浏览器访问同一项目服务会读取同一份资料，`localhost` 和 `127.0.0.1` 也能共用。文件在服务重启后仍保留；保存时会原子替换文件，并将上一版保留在 `.local/workspace.json.bak`。页面会显示实际保存位置。

旧版 IndexedDB 资料在本机文件为空时自动迁移。浏览器缓存继续作为辅助副本，纯静态网站则使用当前浏览器的 IndexedDB，并显示“暂不跨浏览器共享”。浏览器切换、地址切换或清除站点数据不会删除已写入本机文件的资料。通过资料库页面的“导出资料备份”和“导入备份”可以迁移整份资料到其他电脑。“保存 .md”导出的是当前简历。

两个浏览器同时编辑时，旧页面的保存会被版本检查阻止，避免覆盖另一页面的更新。出现冲突可以先导出当前稿，再刷新加载最新资料；刷新后也可以通过“未同步稿备份”导出保留的编辑稿。旧版 Markdown 草稿会作为“已有编辑稿”保留。头像会嵌入生成的 Markdown；模板中的远程头像需要网络连接。预览支持模板中的 HTML 布局，会过滤脚本和事件属性。

在选材面板底部的“AI 设置”中填写兼容 OpenAI 的基础接口地址、模型名称和密钥，例如基础地址以 `/v1` 结尾。接口使用 `POST /chat/completions`。本地模型可以不填写密钥。配置保存在本地服务端的 `.local/ai-settings.json`，不会返回密钥，也不会包含在资料备份中。也可以参考 `.env.example`，通过 `.env.local` 配置 `AI_BASE_URL`、`AI_MODEL` 和 `AI_API_KEY`，重启服务后生效。环境变量配置优先，界面会显示配置来源。润色请求会发送所选正文和目标岗位，不会发送头像图片数据。

运行 `npm run build` 生成 `dist`。`npm run preview` 可以检查构建结果；`npm run serve` 启动包含资料存储和 AI 接口的本地生产服务，默认地址仍为 `http://127.0.0.1:5173`，可通过 `PORT` 环境变量修改端口。纯静态服务器可以使用资料库、选材、编辑和导出功能；跨浏览器的文件存储和 AI 润色需要 Node 服务提供接口。当前版本面向本机使用。原有 Typora、VSCode 和 Obsidian 模板仍可独立使用。

开发验证使用 `npm test`，默认使用本机 Microsoft Edge。其他环境可以先运行 `npx playwright install chromium`，再设置 `PLAYWRIGHT_CHANNEL=chromium` 运行测试。`npm run test:domain` 检查资料模型和兼容 AI 协议，`npm run test:fonts` 检查网页字体的映射与校验和。启动和构建时会自动生成网页专用字体，修正 PDF 复制文字时的部首映射，源字体文件保持原样。

扩展资料分类可以修改 `web/domain.js` 中的 `SECTIONS`。增加模板可以在 `web/templates.js` 中注册名称、样式和 `render(library, resume)` 函数。资料存储、简历选材和模板渲染各自独立，后续导出器可以读取同一份结构化资料和简历配置。

### 安装

> 对于位于中国大陆的用户，我们推荐前往 [AtomGit Release](https://atomgit.com/BingyanStudio/LapisCV/releases) 镜像下载文件，以获得更快的下载速度。

<details>

<summary>Typora</summary>

1. 下载 [Release](https://github.com/BingyanStudio/LapisCV/releases/latest) 并解压，设置主题：

   1. 打开 Typora 主题文件夹：`设置 > 外观 > 打开主题文件夹`
   2. 复制文件至主题文件夹：`lapis-cv.css`, `lapis-cv-serif.css`, `lapis-cv` 目录
   3. 重启 Typora，从主题菜单中选择 `Lapis Cv` / `Lapis Cv Serif`。

2. 打开 template 文件进行编辑。
3. `文件 > 导出 > PDF` 即可导出 PDF 文件。

   导出前需在 `设置 > 导出 > PDF` 中设置页面大小为 A4，页边距为自定义，上下边距为 13mm，左右边距为 15mm:

   <img width="60%" src="docs/assets/426167338-fb084dde-3071-465e-b35c-237044ac3c3b.png" />
   
</details>

<details>

<summary>VSCode</summary>

1. 下载 [Release](https://github.com/BingyanStudio/LapisCV/releases/latest) 并解压，在 VSCode 中打开该文件夹。
2. 安装插件 [Markdown PDF](https://marketplace.visualstudio.com/items?itemName=yzane.markdown-pdf)。
3. 打开 template 文件，点击右上角预览图标实时查看效果：

   <img width="70%" src="docs/assets/426199301-95e0644d-ec50-4442-b9ef-b09f4d5117fc.png" />


   右键选择 Markdown PDF - Export (pdf) 即可导出 PDF 文件。

4. 切换主题：
   
   修改 `.vscode/settings.json` 中的样式路径：

   ```
   "markdown.styles": [
       "./lapis-cv/styles/main.css",
       "./lapis-cv/styles/lapis-cv.css", // lapis-cv-serif.css 对应 Serif
   ],
   ```

> VSCode 其他插件可能会影响样式，若效果不一致，请检查是否有插件影响。

</details>

<details>

<summary>Obsidian</summary>

<br>

下载并解压 [Release](https://github.com/BingyanStudio/LapisCV/releases/latest)，将 `lapis-cv-obsidian` 目录作为 Vault 在 Obsidian 打开，编辑 template 并导出 PDF 文件即可。

<img width="70%" src="docs/assets/a9e3ec75-d062-4144-9fc8-c95831e60e4f.png" />

在 `设置 > 外观 > CSS 代码片段` 中切换主题

<img width="60%" src="docs/assets/426167923-ac850412-0738-47c3-9983-d07b5993b7c7.png" />

</details>

### 格式与样式

<details>

<summary>头像</summary>

<br>

```html
<img alt="avatar" src="...">
```

编辑头像时替换 src 图片路径即可，不带头像可删除该行

> Obsidian 无法识别 html 格式的本地图片插入，因此推荐将图片上传为链接再插入

</details>

<details>

<summary>Icons</summary>

<br>

目前支持的 Icon 列表，复制粘贴对应的转义 Unicode 至编辑器即可:


| Icon | Escaped Unicode | Icon | Escaped Unicode |
|------|-----------------|------|-----------------|
| <img src="docs/assets/426659674-3e7e6713-dcf2-4fac-b84c-f40887ae0c76.png" width="32"/> | `&#xe60f;` | <img src="docs/assets/426659731-9acae420-7016-4e6b-a0ab-cef418bcb33c.png" width="32"/> | `&#xe7ca;` |
| <img src="docs/assets/426659765-3bd39547-2e08-4f44-992f-9da011ee9b7d.png" width="32"/> | `&#xe600;` | <img src="docs/assets/426659808-71a468d2-96e2-48df-8aea-fe91c67f7650.png" width="32"/> | `&#xe618;` |
| <img src="docs/assets/426659845-65e6b2ed-5639-4928-a366-6251297368fa.png" width="32"/> | `&#xe80c;` | <img src="docs/assets/426659871-ad9c952c-96cd-4492-bcbc-9d4f9465e131.png" width="32"/> | `&#xecfa;` |
| <img src="docs/assets/426659896-88de89a8-887d-4aa1-aefe-69841ef1cfdb.png" width="32"/> | `&#xe69c;` | <img src="docs/assets/426659925-11a913c4-bf4e-441d-8c51-a33cfdcea9f4.png" width="32"/> | `&#xe6b3;` |
| <img src="docs/assets/426659953-a150e7e7-8024-4e4c-a693-2c0ee3d67fba.png" width="32"/> | `&#xe8ae;` | <img src="docs/assets/426659979-433fb4bf-a79a-4274-877b-d8c8fa281f8b.png" width="32"/> | `&#xe782;` |
| <img src="docs/assets/426660010-0260e833-0461-483d-94af-595e76385645.png" width="32"/> | `&#xe8b4;` | <img src="docs/assets/426660041-8a59848f-db0a-494b-8966-13625e2a7d72.png" width="32"/> | `&#xe603;` |
| <img src="docs/assets/426660098-2c7b7f72-ed79-43cc-b238-c9ed2b6bcbc4.png" width="32"/> | `&#xe8b5;` | <img src="docs/assets/426660142-2349f66c-962b-4351-89dc-2d8e2e123c6e.png" width="32"/> | `&#xe638;` |
| <img src="docs/assets/426660178-7f4d80ce-cc50-4683-aa74-b5aca8b9da6e.png" width="32"/> | `&#xe635;` | <img src="docs/assets/426660228-70b78f69-09be-4a44-b6ed-97be9420c2d1.png" width="32"/> | `&#xe673;` |

</details>

<details>

<summary>分页与页码</summary>

<br>

**分页**

在需要分页的位置插入 `---` 分隔线

**页码**

**Typora**

在 `设置 > 导出 > PDF` 中设置页脚，例如 `${pageNo} / ${totalPages}`

**VSCode**

修改 `.vscode/settings.json`：

```
"markdown-pdf.displayHeaderFooter": true,
"markdown-pdf.headerTemplate": "<div></div>",
"markdown-pdf.footerTemplate": "<div style=\"font-size: 9px; margin: 0 auto;\"> <span class='pageNumber'></span> / <span class='totalPages'></span></div>",
```

**Obsidian**

软件自身不支持直接添加页码，可自行安装插件

</details>

<details>

<summary>页边距</summary>

<br>

**Typora**

`设置 > 导出 > PDF > 页边距`

**VSCode**

- 直接修改 `.vscode/settings.json` 文件中的 `markdown-pdf.margin` 相关项。

- 另外的，还可以通过 GUI 进行修改：

  1. 打开 VSCode 设置，选中 Workspace 标签页。
  2. 搜索 Markdown-pdf › Margin，并修改四边边距。

**Obsidian**

修改样式文件中的 `--file-margins`，见下面的自定义样式

</details>

<details>

<summary>自定义样式</summary>

<br>

通过自定义样式，可以适配不同体量的内容 & 根据喜好调整细节。

在对应编辑器的样式文件 `lapis-cv.css` / `lapis-cv-serif.css` 中修改变量：

##### 样式文件位置

- Typora: `设置 > 外观 > 打开主题文件夹`
- VSCode: 文件夹内 `lapis-cv/styles`
- Obsidian: `设置 > 外观 > CSS 代码片段 > 右侧按钮 - 打开代码片段文件夹`

##### 部分自定义变量含义

```css

/* Custom Configs */

/* 基础配置 */
--text-size: 10pt;                      /* 文本字体大小 */
--line-height: 1.8;                     /* 文本行高 */
--avatar-width: 29mm;                   /* 头像宽度 */

/* 字体配置 */
--h1-size: 16pt;                        /* 一级标题字体大小 */
--h2-size: 12pt;                        /* 二级标题字体大小 */
--h3-size: 10.5pt;                      /* 三级标题字体大小 */
--blockquote-size: 9.3pt;               /* 信息栏字体大小 */

--text-font: 'SourceHanSansCN';         /* 文本字体 */
--title-font: 'SourceHanSerifCN';       /* 标题字体 */
--link-font: 'JetBrainsMono';           /* 链接字体 */
--code-font: 'JetBrainsMono';           /* 代码字体 */

/* 色彩 */
--color-accent: #4870ac;                /* 主题色 */
--text-normal: #353a42;                 /* 文本颜色，若需打印请改为纯黑 */
--link-color: #0563c1;                  /* 链接颜色 */

```

> Note: 部分样式需要重启应用才能生效

</details>

## 参与贡献

欢迎通过 [Issues](https://github.com/BingyanStudio/LapisCV/issues) 提交建议或通过 [Pull Request](https://github.com/BingyanStudio/LapisCV/pulls) 参与开发！

## 开源协议

本项目采用 [MIT License](https://github.com/BingyanStudio/LapisCV/blob/main/LICENSE) 授权

## Star History

[![Stargazers over time](https://starchart.cc/BingyanStudio/LapisCV.svg?background=%23ffffff00&axis=%23808080&line=%234870ad)](https://starchart.cc/BingyanStudio/LapisCV)
