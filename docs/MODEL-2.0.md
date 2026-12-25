# DF-01 数字工厂 2.0 · Model 3 纯电工厂改造记录

本文件记录当前 2.0（Model 3 版）的产品、工艺、布局与验收。当前对外版本号为 **2.0**；升级前（通用 EV 工厂）版本同为 2.0，其展示视频与归档页面保存在 `exports/`（详见 [`exports/README.md`](../exports/README.md)）：

- `exports/DF-01-2.0-overview-cutaway-tour-1080p60.mp4`（升级前 2.0 视频，本地保留）
- `exports/DF-01-2.0-digital-factory.html`（升级前 2.0 归档页面）
- `exports/DF-01-2.0-overview-cutaway-tour-poster.jpg`

## 1. 产品切换

- 产品从通用“新能源整车”切换为 **Model 3 级纯电轿车**：长轴距快背轿车、封闭前脸、细长灯组、连续玻璃车顶、低风阻轮毂、无格栅前保、C 形/贯穿尾灯、极简内饰。造型与工艺参考 Tesla Model 3；本项目为非官方演示，不使用 Tesla 官方标识。
- 车身尺寸约 4.72 × 1.85 × 1.44 m，轴距约 2.875 m；车漆采用 Model 3 风格色板（珍珠白、深海蓝、冷银、暗红、石墨黑等）。
- 总装线所有 16 台在线车、库存车和 EOL 车统一使用新车型；2 个 mesh / 车、14 个渐进阶段与升级前 2.0 的共享阶段几何策略保留。
- 车头/车尾造型（见 §8）：圆润封闭前脸、曲面机盖、后掠包角烟熏头灯 + 白 DRL、宽扁下进气/气帘；溜背短鸭尾、曲面尾门、加厚贯穿红条 + 回勾 C 尾灯、圆角后保/扩散器；成车 stage5 起装深色侧窗玻璃，open-door 车与 stage0–4 仍露内饰。

## 2. 新工艺与分区布局

当前 2.0 把升级前 2.0 的“冲压 → 焊装 → 涂装 → 总装 → 检测”通用流程改成 Model 3 的纯电工艺链，并重排 7 个生产分区（辅助区从 Z07 变为隐藏的 Z08）：

| 新区 | 名称 | 工艺 / 内容 | 物理范围（m） | 工位 ID |
| --- | --- | --- | --- | --- |
| Z01 | 电芯与材料立库 / CELL & MATERIAL STORE | 电芯、铸件、冲压件与零件立库；入库月台、AGV 车队 | x −76..−50，z −34..34（保留） | ASRS-01..03, DOCK-IN, AGV-01 |
| Z02 | 一体化压铸与冲压 / GIGA CASTING & STAMPING | 2 台大型一体化压铸机、1 条紧凑冲压线、铸件搬运/去毛刺 | x −47..−14，z −34..−6（原冲压区改造） | GP-01, GP-02, ST-01, XF-01 |
| Z03 | 车身焊装 / BODY-IN-WHITE | 8 台焊装机器人把前后铸件、冲压件与车身合装 | x −47..−14，z 6..34（保留） | WB-01..04 |
| Z04 | 涂装车间 / PAINT SHOP | Model 3 车漆、喷房、烘房 | x −9..13，z −33..−4（保留） | PT-01, OV-01 |
| Z05 | 电池与电驱 / BATTERY & DRIVE UNIT | 电芯堆叠、结构电池包、电池测试、电驱总成 | x −8..14，z 4..34（新增，占原中央空区） | BP-01, BP-02, BP-03, DU-01 |
| Z06 | 总装线 / FINAL ASSEMBLY | 结构电池包/电驱合装、车门、玻璃车顶、内饰、车轮、饰件 | x 17..62，z 6..34（原 Z05 总装区） | AS-01, AS-02, OC-01 |
| Z07 | 检测、超充与发运 / EOL, CHARGE & DISPATCH | EOL 光廊、超充测试、发运月台 | x 62..76，z 4..36（原 Z06 检测发运区） | EOL-01, CHG-01, DOCK-OUT |
| Z08 | 辅助区 / SUPPORT | 控制室、配电、维修、公用动力 | x 16..60，z −40..−24（原 Z07，隐藏于生产分区外） | — |

生产分区为 Z01–Z07；Z08 不在 HUD 分区栏和生产统计中显示，但保留建筑与数据层的辅助区。

### 物料与工艺流

1. **Z01** 电芯、压铸合金锭/铸件与冲压板料入库；AGV/立库向 Z02、Z05 供料；
2. **Z02** 后地板与前端一体压铸 → 去毛刺/检测 → 冲压件（车门、机盖、翼子板等）送往 Z03；
3. **Z03** 压铸件 + 冲压件合装为 Model 3 白车身，送往 Z04；
4. **Z04** 涂装/烘干；
5. **Z05** 电芯堆叠 → 结构电池包 → 电池包测试；并行的电驱总成线；
6. **Z06** 涂装车身进入总装：结构电池包合装 → 电驱合装 → 扭矩 → 车门/机盖/尾门 → 玻璃车顶 → 内饰 → 加注 → 车轮 → 饰件 → 终检；
7. **Z07** EOL 检测 → 超充测试 → 发运月台装车。

### 与升级前 2.0 布局的差异

- Z02 的 4 台冲压机/搬运线换成 2 台一体化压铸机 + 紧凑冲压线 + 铸件搬运；
- 原中央空区改造成 Z05 电池与电驱线；
- 原 Z05 总装线变为 Z06，原 Z06 检测发运变为 Z07；
- 原辅助区 Z07 变成隐藏 Z08；
- AGV/物料流从“原材料→冲压→总装”改为“电芯与材料→压铸/冲压→焊装→涂装；电芯→电池/电驱→总装→超充发运”；
- HUD 分区栏从 6 个生产分区变为 7 个；顶栏、分区 logo、舱内地面标线、巡检镜头与内置巡游全部改成新工艺。

## 3. 总装车辆的新渐进阶段

14 个阶段、13 个阈值，改成 Model 3 的合装顺序：

`BIW SHELL → STRUCTURAL PACK → DRIVE UNIT → TORQUE → CLOSURES → GLASS ROOF → INTERIOR → FLUID FILL → WHEELS → TRIM → TORQUE → INSPECT → CHARGE → COMPLETE`

- 阶段 0：涂装车身/BIW 与 skid（无电池、无电驱、无车门/玻璃/车轮/内饰）；
- 阶段 1：结构电池包从车底合装；
- 阶段 2：后电驱总成合装；
- 阶段 3：电池/电驱螺栓扭矩；
- 阶段 4：车门、机盖、尾门；
- 阶段 5：前挡、玻璃车顶、后挡与深色侧窗玻璃（`sideGlass`；open-door 车不装侧窗，保留全开内饰）；
- 阶段 6：座椅、仪表、中控屏；
- 阶段 7：冷却液/制动液/冷媒加注；
- 阶段 8：低风阻轮毂与轮胎；
- 阶段 9：前后保险杠、灯组、后视镜、字标；
- 阶段 10：终扭矩；阶段 11：检测；阶段 12：充电测试/充电口点亮；阶段 13：COMPLETE。
- 13 类总装工位主题相应改为：BODY DROP、STRUCTURAL PACK、DRIVE UNIT、TORQUE、CLOSURES、GLASS ROOF、INTERIOR、FLUIDS、WHEELS、TRIM、ALIGN、INSPECT、TRANSFER。

## 4. 工位与设备

- Z01：升级前 2.0 的电动牵引车/挂车、堆垛机、AGV 保留；货架内容改为电芯模组、压铸件、冲压件；入库月台/AGV 车队重新命名；发运月台归入 Z07。
- Z02：两台一体化压铸机（合模框架、四拉杆、压射/熔炉、取件机器人、去毛刺/检测）、冲压线、铸件搬运；不再保留升级前 2.0 的四台玻璃盒压力机。
- Z03：保留升级前 2.0 圆角机器人/焊枪/dress-pack，更新为压铸件+冲压件车身合装主题。
- Z04：保留升级前 2.0 涂装线/机器人/烘房。
- Z05：新增电芯堆叠、结构电池包（cell-to-pack）、电池包测试、电驱总成四条工位/设备；包含电池托盘、电芯阵列、涂胶/密封、冷却板、BMS、测试探针、电驱总成与输送。
- Z06：新 Model 3 车体、14 阶段、电池/电驱合装设备、玻璃车顶与内饰工位；EOL 区更新到 Z07。
- Z07：EOL 光廊 + 新增 CHG-01 超充测试（3×250 kW 直流快充桩、测试控制台、2 个充电车位与 2 台 Model 3 级充电车、光伏雨棚与充电测试指示）；发运月台。
- Z08：原辅助区房间保留，仅从生产分区和 HUD 分区栏移除。
- 室外东侧员工停车场在既有光伏雨棚下新增 4 个超充/交付车位与 `MODEL 3` / `超充交付` 标牌（仅外观视觉，不注册工位），与室内 CHG-01 呼应。

## 5. HUD / 数据层 / 巡游

- 顶栏：`DF-01 数字工厂 2.0`，副标 `MODEL 3 纯电轿车 · GIGA FACTORY / MODEL 2.0`。
- 分区栏 7 行、ZONES / 07；底部 dock 增加第 7 分区视图；键盘 `1–7`；能耗图 7 根柱。
- 分区覆盖层、地面区域框/标线/铭牌、投影标签、能量/物料流、故障文案、WIP/能耗权重全部改为 7 区新工艺。
- 内置巡游改为 10 段：整体 → Z01 电芯材料 → Z02 一体化压铸 → Z03 焊装 → Z04 涂装 → Z05 电池电驱 → Z06 总装 → Z07 检测超充 → 升空 → 总览；约 98.5 秒无缝循环。
- 当前 2.0 默认打开**剖切总览**，首屏直接看到新布局、Z05 电池/电驱线与 Model 3 总装线；完整厂房外壳仍可随时按 `S`、点击底部“完整”或 `?shell=full` 查看，保留 `FACTORY_SHELL` API、完整厂区与升级前 2.0 外壳。
- 标签层默认关闭（保持干净展示；按 `L`/点击“标签”或 `?labels=1` 可打开），数据层默认开启，HUD 与现有开关逻辑保留。

## 6. 旧版本与保留项

- 升级前 2.0 的 `exports/DF-01-2.0-overview-cutaway-tour-1080p60.mp4` 及 poster、`DF-01-2.0-digital-factory.html` 归档保留，不修改；
- 升级前 2.0 的离线单文件、three.js r160 内联、全程序化模型/贴图、无后端约束继续保持；
- 升级前 2.0 的全厂房外壳、玻璃高架库塔楼、锯齿屋面、运营中心、前场、near-close LOD 与设备（机器人/车辆/堆垛机）在当前 2.0 中继续使用或复用；
- `qa-df/model2-check.mjs` 保留为升级前 2.0 历史检查脚本，默认指向归档页面；当前 2.0 使用 `qa-df/model3-check.mjs`（文件名中的 model3 指车型 Model 3）。

## 7. 验收记录（2026-12-21）

### 构建与检查

```bash
node build-df.js
node qa-df/model3-check.mjs --gpu=1 --screens=1
```

- 主产物：`digital-factory-3d.html`（1,766,868 B / 约 1.76 MB，单文件离线；three.js r160 内联）。
- 集成检查：**37 / 37 通过**（1440×900，Chrome headless + 硬件 ANGLE；报告 `qa-df/model3-report.json`）。
- 7 个生产分区、25 个模拟工位、26 个语义模型（25 工位 + BUILDING）、34 个近景组；`GP-01/02`、`ST-01`、`XF-01`、`BP-01..03`、`DU-01`、`CHG-01` 分区正确，旧 `PR-01..04` 已移除。
- 16 台在线车、2 mesh/车（新增断言）、14 个阶段全部命中；25/25 工位有 `anchors.focus`；近景组总览隐藏、Z06 视图显示。
- 默认入口为当前 2.0 剖切总览、标签关闭、数据开启；`?shell=full`、`S` 切换恢复、`?labels=1`、`?station=AS-01` 深链均通过。
- 无 console error、无 NaN 几何警告、无未捕获异常、无外部网络请求。
- 版本标识：顶栏标题/徽标、title block、veil、3D 建筑/工艺/物流/EV/总装标牌、地面大字统一为 `2.0`（`DF-01 2.0` / `MODEL 2.0` / `GIGA FACTORY 2.0`）；`qa-df/model3-check.mjs` 标题与品牌断言同步校验 `2.0`。

### 参考指标

| 视图 / 项 | 当前 2.0 | 升级前 2.0 参考 |
| --- | --- | --- |
| 剖切总览 draw calls | ≈ 399 | 286 |
| 剖切总览 triangles | ≈ 0.97 M | 0.607 M |
| 完整厂区 draw calls / triangles | ≈ 431 / 1.01 M | 317 / 0.645 M |
| Shader programs（剖切 / 完整） | 86 / 81 | 86 / 81 |
| 1440×900 硬件 ANGLE 帧率 | 60 fps | 60 fps |
| 工位 / 语义模型 / 近景组 | 25 / 26 / 34 | 21 / 22 / 30 |
| 在线车 / 静态车 / 车辆网格 | 16 / 7 / 2 mesh 每车 | 16 / 7 / 2 mesh 每车 |
| 单文件 | ≈ 1.76 MB | ≈ 1.5 MB |

> 指标来自 headless Chrome + Metal 硬件 ANGLE 的 `__METRICS__` 采样；不同机器、DPR 与巡游/近景状态会有波动。

### 截图与报告

- `qa-df/model3-overview.png`：当前 2.0 默认剖切总览（标签关闭）。
- `qa-df/model3-full-shell.png`：完整厂区外壳（新机位，含室外超充排）。
- `qa-df/model3-landing.png`：默认入口（2.0 剖切、标签关闭、数据开启）。
- `qa-df/model3-labels.png`：`?labels=1` 标签层按需开启。
- `qa-df/model3-assembly.png`、`qa-df/model3-close-as01.png`：AS-01 / Z06 总装近景与深链。
- `exports/DF-01-2.0-model3-front.png`、`-rear.png`、`-side.png`：细化后的车头/车尾/侧面（无 HUD）。
- `exports/DF-01-2.0-model3-refine-before-after.png`：车头/车尾/侧面 before-after 对比。
- `qa-df/model3-report.json`：完整断言、状态与指标。
- 1080p 入口截图（1920×1080）：`exports/DF-01-2.0-overview.png`、`DF-01-2.0-giga-casting.png`、`DF-01-2.0-battery-drive.png`、`DF-01-2.0-assembly.png`、`DF-01-2.0-eol-charging.png`、`DF-01-2.0-model3-closeup.png`、`DF-01-2.0-full-shell.png`。

### 已知限制

- Model 3 为设计参考，不使用 Tesla 官方 logo。
- CHG-01 两台充电车复用主车 stage13 几何/材质（`window.DF_CAR`），与总装/EOL 造型一致；EV 模块自建几何保留为无主车时的 fallback。
- 成车 stage5 起为不透明深色侧窗，stage6+ 从车外基本看不到内饰；内饰由 open-door 展车和 stage0–4 展示。
- 车头/车尾细化为局部迭代：头灯灯腔/DRL 为深色顶点色 + instanced 光条组合，近看仍偏风格化；后视镜、门把手为低多边形简化件。
- 升级前 2.0 的 Z02 北侧 service run/drop、bollards 与 PR-04 东侧旧基座仍留在建筑层（不参与新工艺）；30-building 的 Z05 地面大字位于 BP 输送线下方，被设备遮挡（EV 有独立通道地面字与招牌）。
- 室外超充交付区为建筑层外观视觉，不注册工位/SIM 模型。
- 升级前 2.0 视频原样保留、未重新录制；当前 2.0 巡游可用 `qa-df/make-tour-video.mjs` 录制（默认输出 `exports/DF-01-2.0-model3-overview-cutaway-tour-1080p60.mp4`，不覆盖升级前视频）。

## 8. 车头/车尾细化

初版车头是 extrude 平板楔形 + 外凸黑横条 + 方块灯，车尾是竖直平板 + 直条尾灯 + 方盒 C 柱，且侧窗全开。后续细化保留原有尺寸、14 阶段、2 mesh/车与所有工位/近景结构，重做前/后围与灯组。

### 改动

- **车身底层**：`extrudeProfile` 端面增加细分步数 + 解析 warp（前/后平面收圆、前后收窄、肩线/下裙内收、barrel 侧围、平滑法线），并加入解析顶面（冠面 + 机盖中脊 + 翼子板/后肩隆起）。机盖/尾门改用曲面 `topPanelGeo`，直接落在翼子板曲面上，消除平板与黑色大缝；壳体顶面做浅凹槽 + 暗色前/后备箱 bay。修复 `patchGeo` 绕序反转（bay、进气、扩散器、气帘、SOC 等贴片此前被背面剔除）。
- **车头**：烟熏深灰头灯腔（贴面、后掠、包角、外端上挑）+ 亮白 DRL 灯带/短竖勾 + 2 个投射透镜 + 深色 bezel；删除穿出前保的散热器竖条格栅，改为宽扁深色下进气（超椭圆圆角）+ 水平叶片 + 两侧细长黑气帘 + 细前唇；前牌照上移贴面 + 小凹框；M3 徽标移至前脸上部并修正镜像。
- **车尾**：贯穿灯腔加厚至 10.4 cm、红色 LED 条加厚至 4.6 cm 并提亮；C 回勾后移并包到后翼子板，左右对称、与充电口错开；后保圆角 + 扩散器/反光条/牌照凹位；短鸭尾/曲面尾门；C 帆板顺入后肩，原“白三角 + 黑洞”修正；M3/EV 徽标缩小可读；instanced 尾灯条同步 5 段。
- **侧围与侧窗**：新深色 `sideGlass`（stage5 与 `glass` 一起加入）；A/B/C 柱顺接；前后门缝 9→6 cm、B 柱加宽；门把手加大并随曲面；后视镜改扁长椭球；轮距 0.765→0.748，轮胎/空动罩收进圆拱；去掉厚黑轮拱圈，改车身色圆拱唇 + 深色内衬；充电口按侧曲面法线贴合（绿环/触点/开启漆盖/3 格 SOC 可见）。
- **CHG-01 充电车**：改为复用主车 stage13 几何与 `carDarkMat`（`window.DF_CAR`），与总装/EOL 完全同款；车/枪/线缆按主车左后充电口实测坐标对齐（接线口约 `(63.622,0.884,34.046)` / `(68.922,0.884,34.046)`）。EV 自建几何保留为 fallback。
- **EV 顶点色 bug 修复**：`pushBox/pushCyl/pushTube` 此前 push 了未着色的原始 geometry，导致 Z05 设备/近景与 EV 车深色件缺 `color` 属性而发黑；改为 push `colorize()` 返回值后，Z05 电芯/机器人/电池包/电驱/机架颜色恢复正常，CHG 车深色件/尾灯/充电口/线缆也正确显色。
- **构建顺序**：`buildAssembly → buildEV`，由 `50-assembly.js` 暴露 `window.DF_CAR = { stage: ASSET.car, darkMat }` 供 CHG 复用。

### 细化验收

- 完整车 stage13：**约 11.75k tris**（paint 约 2.5k + dark 9,208；旧版 10,708），open-door 约 11.76k；每车仍 2 mesh。
- 全场景：约 969k tris / 399 draw calls；完整厂区约 1.01M tris / 431 draw calls；1440×900 硬件 ANGLE 60 fps。
- `qa-df/model3-check.mjs`：**37 / 37 PASS**（新增“每车 2 mesh”断言；console 0 errors、0 warnings、0 external）。
- 对比图：`exports/DF-01-2.0-model3-refine-before-after.png`；before/after 原图在 `qa-df/refine-before-*.png`、`refine-after-*.png`；细化的车头/车尾/侧面图：`exports/DF-01-2.0-model3-front.png`、`-rear.png`、`-side.png`。
- CHG 充电车 before/after：`exports/DF-01-2.0-chg-refine-before-after.png`。
