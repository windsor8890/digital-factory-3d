# DF-01 数字工厂 2.0 · Model 3 纯电工厂

[简体中文](README.md) · [English](README.en.md)

单文件、离线可开的 3D 数字工厂数字孪生：产品升级为 **Model 3 级纯电轿车**，工厂内部按纯电专属工艺整体重排为 **7 个生产分区、25 个模拟工位**——电芯与材料立库 → 一体化压铸与冲压 → 车身焊装 → 涂装 → 结构电池包与电驱 → Model 3 总装 → EOL/超充/发运。默认打开 2.0 剖切总览；完整厂房外壳、**升级前 2.0 视频与页面**全部保留。

**▶ 打开 [`digital-factory-3d.html`](digital-factory-3d.html)** 双击即可（Chrome / Edge，无需联网）。

> **当前 2.0 截图（1080p，本次导出）**：[总览](exports/DF-01-2.0-overview.png) · [一体化压铸](exports/DF-01-2.0-giga-casting.png) · [电池与电驱](exports/DF-01-2.0-battery-drive.png) · [总装线](exports/DF-01-2.0-assembly.png) · [检测超充发运](exports/DF-01-2.0-eol-charging.png) · [Model 3 近景](exports/DF-01-2.0-model3-closeup.png) · [车头](exports/DF-01-2.0-model3-front.png) · [车尾](exports/DF-01-2.0-model3-rear.png) · [侧面](exports/DF-01-2.0-model3-side.png) · [前后细化对比](exports/DF-01-2.0-model3-refine-before-after.png) · [CHG 充电车对比](exports/DF-01-2.0-chg-refine-before-after.png) · [完整厂区](exports/DF-01-2.0-full-shell.png)

> **升级前 2.0 视频/归档（原样保留，未被覆盖）**
> 说明：以下为升级前通用 EV 工厂版本的 2.0 演示视频/页面；当前 2.0 已升级为 Model 3 纯电工厂（主文件、截图与 `MODEL-2.0.md`）。旧版 2.0 构建记录已从仓库移除，历史可在 Git 提交中查看。
> - 视频（本地保留，未入库）：`exports/DF-01-2.0-overview-cutaway-tour-1080p60.mp4`（1920×1080 / 60fps / 1:39，148 MB；超过 GitHub 单文件限制，故仅保留在本地；sha256 `be2b10e00c6cc87c8c4b8a7c0bdb275e3c67852f399b49987ff3d377cbb14426`）
> - 升级前 2.0 单文件页面：[`exports/DF-01-2.0-digital-factory.html`](exports/DF-01-2.0-digital-factory.html)
> - 海报/巡游帧：[`DF-01-2.0-overview-cutaway-tour-poster.jpg`](exports/DF-01-2.0-overview-cutaway-tour-poster.jpg)、[`DF-01-2.0-overview-cutaway-tour-tour.jpg`](exports/DF-01-2.0-overview-cutaway-tour-tour.jpg)、[`.sha256`](exports/DF-01-2.0-overview-cutaway-tour-1080p60.sha256)

## 当前 2.0 升级内容（Model 3 纯电工厂）

### 产品：Model 3 级纯电轿车

- 新车身从零建模，4.72 × 1.85 × 1.44 m，轴距 2.875 m；封闭无格栅前脸、细长灯组、连续黑色玻璃车顶、溜背尾部、贯穿式尾灯、低风阻 19" 轮毂、左后翼子板充电口。
- **车头/车尾细化（第二轮）**：圆润封闭前脸与曲面机盖（中脊 + 翼子板隆起）、后掠包角烟熏头灯（白 DRL + 投射透镜）、宽扁下进气 + 水平叶片 + 细黑气帘；圆润溜背尾 + 短鸭尾 + 曲面尾门、加厚贯穿红条 + 回勾 C 形尾灯包到后翼子板、圆角后保/扩散器/牌照凹位/反光条；成车新增深色侧窗玻璃（stage5 起），open-door 车与早期阶段仍展示内饰。
- 纯电硬件可见：结构电池包（电芯到包）、后驱总成、橙色高压线束、充电口与 SOC 灯条、极简座舱与 15.4" 中控屏。
- 两条总装线共 16 台在线车 + 7 台静态车；每台车保持 2 个 mesh（车漆 + 深色件），阶段几何预合并共享。
- 仅作设计参考，不使用 Tesla 官方图形 logo；车身/标牌使用 `MODEL 3` / `GIGA FACTORY` / `M3` 字样。

### 工艺与布局：7 个生产分区

| 分区 | 名称 | 工艺 / 工位 |
| --- | --- | --- |
| Z01 | 电芯与材料立库 · CELL & MATERIAL STORE | 电芯模组 A 巷、压铸件 B 巷、冲压件 C 巷；ASRS-01..03、DOCK-IN、AGV-01；电芯 stillage 与 Z05 电芯套件跨车道输送 |
| Z02 | 一体化压铸与冲压 · GIGA CASTING & STAMPING | GP-01 后地板压铸、GP-02 前端压铸、ST-01 紧凑冲压线、XF-01 铸件搬运/去毛刺；旧 PR-01..04 冲压线退役 |
| Z03 | 车身焊装 · BODY-IN-WHITE | WB-01..04；保留升级前 2.0 圆角焊装机器人，新增随动压铸件、casting locator、FRONT/REAR/STAMP 标牌 |
| Z04 | 涂装车间 · PAINT SHOP | PT-01、OV-01；保留升级前 2.0 涂装房/机器人/烘房，标识升级为 Model 3 涂装 |
| Z05 | 电池与电驱 · BATTERY & DRIVE UNIT（新增中心区） | BP-01 电芯堆叠、BP-02 结构电池包、BP-03 电池包测试、DU-01 电驱总成；电池/电驱台车向东侧总装交接 |
| Z06 | 总装线 · FINAL ASSEMBLY | AS-01 / AS-02 两条 Model 3 总装线、OC-01 空中输送；13 类工位沿两条 skillet line 布置 |
| Z07 | 检测超充发运 · EOL, CHARGE & DISPATCH | EOL-01 下线检测光廊、CHG-01 超充测试（3×250 kW DC 桩 + 2 台充电车 + 光伏雨棚）、DOCK-OUT 发运月台 |
| Z08 | 辅助区 · SUPPORT（隐藏） | 控制室 / 电气 / 维护间；不进 HUD 分区栏、能耗柱与生产统计，仅保留建筑与近景 |

- 25 个模拟工位、26 个语义模型（25 工位 + `BUILDING`）、34 个近景细节组。
- 工艺链：电芯/材料 → 一体化压铸 + 冲压 → BIW → 涂装 → 结构电池包/电驱 → 总装 → EOL/超充 → 发运。
- 室外东侧员工停车场在光伏雨棚下新增 4 个超充/交付车位与 `MODEL 3` 产品牌，和室内 CHG-01 呼应。

### Model 3 总装：14 个渐进阶段

`BIW SHELL → STRUCTURAL PACK → DRIVE UNIT → TORQUE → CLOSURES → GLASS ROOF → INTERIOR → FLUID FILL → WHEELS → TRIM → TORQUE → INSPECT → CHARGE → COMPLETE`

每阶段对应一个工位格；16 台在线车按阈值逐级装配。成车 stage5 起装深色侧窗与黑色玻璃 canopy；open-door 展车（四窗全开）与 stage0–4 仍展示极简座舱与空舱。

### HUD、视角与默认入口

- **默认打开 2.0 剖切总览**：第一眼直接看到新布局、Z05 电池/电驱线与 Model 3 总装；`S`、底部“完整”或 `?shell=full` 查看完整厂房外壳，`?shell=cutaway` 强制车间视图。
- **标签层改为按需开启**：默认关闭，保持干净画面；按 `L` / 底部“标签”或 `?labels=1` 打开。数据层默认开启。
- 左侧 7 行分区栏、右侧 7 根能耗柱、底部 8 个视角（总览 + Z01..Z07）、`1–7` 快捷键全部按当前 2.0 分区重排。
- 完整厂房/塔楼/锯齿屋面/运营中心/前场与升级前 2.0 设备主体保留；外墙、内墙、地面大字、产品牌与室外超充标识更新到当前 2.0。
- 当前 2.0 巡游重写为 10 段连续长镜头，约 98 秒无缝循环（总览 → Z01 → Z02 → Z03 → Z04 → Z05 → Z06 → Z07 → 升空 → 总览）。

## 保留的能力

- **实时数字孪生**：OEE / 产量 / WIP / 能耗 / 告警、分区轮廓、投影标签、能量与物料流、工位状态信标、可点击设备巡检。
- **完整厂区与剖切双视图**：`FACTORY_SHELL` 7 键 API 保留；完整模式下数据层/标签/分区栏/拾取停用，切回恢复相机与状态。
- **离线单文件**：three.js r160 内联，模型、纹理、图表全部程序化，零外部请求。
- **近景细节**：34 个近景组在总览隐藏、进入分区或聚焦工位后按距离显示；全部 25 个工位有 `anchors.focus`。

## 操作

- 拖拽旋转 · 滚轮缩放 · 点击地面分区或设备巡检
- 键盘：`1–7` 分区、`0` 总览、`D` 数据层、`L` 标签、`S` 切换完整/剖切、`Space` 巡游、`B` 遮幅、`F` 全屏、`H` 隐藏 UI、`Esc` 退出完整模式或关闭面板
- 近景检查：进入分区后点击检查器中的设备，或直接打开 `?station=AS-01` / `?station=GP-01` / `?station=BP-02` / `?station=CHG-01`
- 录屏/巡游：`?film=1`；带 HUD 巡游：`?tour=1`；定格检查：`?tourat=25`；强制完整外壳：`?shell=full`；强制剖切：`?shell=cutaway`；默认剖切无标签
- 标签：`?labels=1`；数据层：`?nodata=1` 关闭

## 构建

```bash
node build-df.js
```

`src-df/` 分片合并并内联 three.js，输出 `digital-factory-3d.html`；当前 2.0 新增 `src-df/47-ev.js`（Z05 电池/电驱 + CHG-01），并更新 `10-util` / `30-building` / `40-process` / `45-logistics` / `50-assembly` / `60-data` / `90-boot` / `shell.html`。

## 验证

```bash
node qa-df/model3-check.mjs --gpu=1 --screens=1
```

当前 2.0 集成检查（1440×900，Chrome headless；`--gpu=1` 用硬件 ANGLE 加速，默认 SwiftShader，离线；`--screens=0` 只跑断言）：

- **37 / 37 项检查通过**
- 7 个生产分区、25 个工位、26 个语义模型、34 个近景组；`GP-01/02`、`ST-01`、`XF-01`、`BP-01..03`、`DU-01`、`CHG-01` 均在正确分区，旧 `PR-01..04` 已移除
- 16 台在线车、**每车 2 mesh**、14 个 Model 3 阶段；全部 25 个工位有 `anchors.focus`
- 默认入口为 2.0 剖切总览、标签关闭、数据开启；`?shell=full`、`S` 切换与恢复、`?labels=1`、`?station=AS-01` 深链正常
- 无 console error、无 NaN 几何警告、无未捕获异常、无外部请求
- 参考指标（1440×900 / 离线 / 硬件 ANGLE）：剖切总览约 399 draw calls / 0.97M triangles / 86 programs / 60 fps；完整厂区约 431 draw calls / 1.01M triangles / 81 programs；完整车 stage13 约 11.75k tris；单文件约 1.76 MB
- 截图/报告：`qa-df/model3-overview.png`、`model3-full-shell.png`、`model3-landing.png`、`model3-labels.png`、`model3-assembly.png`、`model3-close-as01.png` 与 `qa-df/model3-report.json`；车头/车尾细化另见 `exports/DF-01-2.0-model3-refine-before-after.png`

升级前 2.0 的历史检查脚本保留在 `qa-df/model2-check.mjs`，默认指向归档的 `exports/DF-01-2.0-digital-factory.html`；当前 2.0 使用 `qa-df/model3-check.mjs`（文件名中的 model3 指车型 Model 3）。

> 数据为示意（DEMO TELEMETRY）；当前 2.0 保持离线与程序化约束。Model 3 为设计参考，非 Tesla 官方产品页。

## 仓库结构

- [`digital-factory-3d.html`](digital-factory-3d.html) — 单文件成品，双击离线打开
- [`src-df/`](src-df/) — 可维护源码分片（构建输入）
- [`docs/`](docs/) — 构建/QA 记录、制作契约、可复现提示词；见 [`docs/README.md`](docs/README.md)
- [`exports/`](exports/) — 当前 2.0 截图 + 升级前 2.0 归档；见 [`exports/README.md`](exports/README.md)
- [`qa-df/`](qa-df/) — 自动检查与录屏脚本（QA 报告/截图/临时构建为本地产物，不入库）
- [`vendor/`](vendor/) — 内联 Three.js r160

## 文档

- 文档索引：[`docs/README.md`](docs/README.md)
- 当前 2.0 制作规格与 QA 记录：[`docs/MODEL-2.0.md`](docs/MODEL-2.0.md)
- 制作契约（含 2.0 Model 3 说明）：[`docs/CONTRACT.md`](docs/CONTRACT.md)
- 1.0 可复现提示词（含当前 2.0 注记）：[`docs/PROMPT-数字工厂.md`](docs/PROMPT-数字工厂.md)
