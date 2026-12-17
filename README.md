# ZiYor AI 制版工作台

[进入工作台](https://lzehao63-svg.github.io/ziyor-pattern-lab/?v=24#patterns)　·　[完整实验报告](https://lzehao63-svg.github.io/ziyor-pattern-lab/validation.html#validation)　·　[数据摘要](metrics.json)

公开示例，无需登录。文件在浏览器中解析。请用独立浏览器配置处理敏感资料，任务名称、文件名、尺寸、参照和经验会保存在本机当前站点。图片只在当前页面保留。清除站点数据会删除未导出的历史记录。

## 从一次改尺开始

1. 打开长袖衬衫示例。在输入框发送“袖长缩短 2 cm，胸围增加 6 cm”，看前后片与袖片的变化。支持四种原型、19 个版块，原型由用户根据款式图选择。指令采用本地规则解析。
2. 也可新建任务，选择原型，上传一张款式图和一份单码尺寸表。支持带文字层的 PDF、Excel、CSV、TSV、TXT、JSON。核对胸围、衣长、袖长、全肩宽。输入上限与下限为原型尺寸的 120% 与 80%。缺少的项目请手工核实。
3. 生成整套净样。切换叠图、并排、滑动或单独输出。通过基准菜单选择首稿、历史版本、改尺前首稿或可连接的参照袖山。图中按外接框水平居中、底部对齐，未做排料。可导出 DXF、逐版 CSV、尺寸、复核表和 JSON。
4. 打开五种方法，对照同一输入的袖山底宽、高和弧长。归一均值、岭回归使用公开数据的训练折系数计算。其余三种方法从封存的留出预测出发，按当前袖窿总长联动。整款其余部分采用参数化原型。
5. 在版师复核里输入三个净尺寸，或导入复核表、带开放折线的毫米制 DXF。只读取 ZIYOR_CAP 或 SLEEVE_CAP 图层。没有人工参照时，示例使用开源原型，改尺后使用联动模板。
6. 运行 ECX，从首稿开始逐轮比较候选。保留均差降低且最大偏差不增的轮廓。查看进化记录、切换 V1 至 V5。点击检验复用，在另外 8 个人台上比较全量、限幅和相似轮廓规则。通过后可以保存、试用或停用。同款同方法的新单还会再校验。所有运算在浏览器中完成，支持离线复核，未接云端训练服务。

7. 在袖山曲线中比较每轮的 65 个等弧点。在工时返工中按版本记录两种流程的工时、返工次数和首样验收结果，可导出 CSV。未测项目保持空白。

## 评估范围

- 当前只校正袖山三项。首屏为有参照的定向回放。样板无缝份，未验证配缝、面料、放码及工艺。尚不能直接裁剪。
- 保守规则在另外 13 个设计的 140 条公开记录上回放，Simon 经验将 ±5 mm 内的命中数从 114 提高到 134，共 420 项。3 条记录退步。该批记录此前参与过开发。四组结果见 [回放汇总](engine-test.hold.json)。
- 按制版程序分组，开发集 1,836 例，另取已发布纸样 147 例复测。复测命中 71 / 441 项，三项全中 1 / 147 例。追加试验才使用这 147 例训练。
- 既有工厂样本只给出匿名统计，原版此前已经看过。当前没有新款盲测、实物试缝或返工下降比例的证据。

## 本地复现

仓库已包含构建产物。用静态服务器提供整个目录即可。修改源码后用 pnpm install 和 pnpm build 重新构建。用 node engine-test.mjs 运行公开几何回归。组件许可见 [UI-LICENSES](UI-LICENSES.txt)，按需加载的 PDF.js 见 [来源说明](vendor/PDFJS-NOTICE.txt) 与 [许可](vendor/PDFJS-LICENSE.txt)。

## 数据出处

整款图基于 [FreeSewing](https://freesewing.eu/designs/) 4.10.2，保留原作者与 [MIT 许可](NOTICE.txt)。图形经提取、采样、分组和中文标注。

训练还使用 [GarmentCode](https://github.com/maria-korosteleva/GarmentCode) 和 [OpenPattern](https://github.com/fmetivier/OpenPattern) 程序生成的纸样。复测从 [GarmentCodeData v2](https://doi.org/10.3929/ethz-b-000690432) 的 [Parquet 镜像](https://huggingface.co/datasets/chibifire/datasource-garmentcodedata-v2-parquet) 中读取 384 份规格，核对文件指纹，展开右袖后得到 147 个可比样本。该数据集由 Maria Korosteleva 等发布，ETH Zurich，2024，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。它和训练集中的 GarmentCode 同源。

这里只发布浏览器工作台、开源示例和汇总结果。公开页不包含客户图纸、款号、照片、实测尺寸明细或内部文件。

## 追加复测

在 [Dataset of 3D Garments with Sewing Patterns](https://doi.org/10.5281/zenodo.5267549) 的 tee_2300.zip 中按目录顺序取 27 份 T 恤规格，逐项核对校验值并展开右袖。作者 Maria Korosteleva、Sung-Hee Lee，KAIST，2021，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。保持三来源模型不变，弧长命中 27 / 27，底宽与高度各 0 / 27。模板的缝合规则满足等弧长约束。独立文件不等于独立款式，未与其他来源合并计算。
