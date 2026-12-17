# ZiYor 纸样实验室

[打开完整裁片图](https://lzehao63-svg.github.io/ziyor-pattern-lab/)　·　[查看跨款验证](https://lzehao63-svg.github.io/ziyor-pattern-lab/#validation)　·　[查看原始汇总](metrics.json)

网页无需登录，无需安装依赖。也可下载 index.html 在本地打开。所有图形都由浏览器绘制，无需上传衣服照片或纸样。

- 按整款浏览 Simon、Teagan、Brian、Breanna 共 19 个版块。点选任一片可放大查看外接尺寸。净样不含缝份，请勿直接裁剪。
- 在跨款验证中切换五种模型，比较同一袖山的预测与参照。整款轮廓来自开源设计，模型本轮只预测袖山。
- 研究阈值为底宽、袖山高、弧长各自绝对差不超过 5 mm。按制版程序分组，开发集 1,836 例，另取已发布纸样 147 例复测。复测命中 71 / 441 项，三项全中 1 / 147 例。追加试验才使用这 147 例训练。
- 既有工厂样本只给出匿名统计，原版此前已经看过。当前没有新款盲测、实物试缝或返工下降比例的证据。

## 数据出处

整款图基于 [FreeSewing](https://freesewing.eu/designs/) 4.10.2，保留原作者与 [MIT 许可](NOTICE.txt)。图形经提取、采样、分组和中文标注。

训练还使用 [GarmentCode](https://github.com/maria-korosteleva/GarmentCode) 和 [OpenPattern](https://github.com/fmetivier/OpenPattern) 程序生成的纸样。复测从 [GarmentCodeData v2](https://doi.org/10.3929/ethz-b-000690432) 的 [Parquet 镜像](https://huggingface.co/datasets/chibifire/datasource-garmentcodedata-v2-parquet) 中读取 384 份规格，核对文件指纹，展开右袖后得到 147 个可比样本。该数据集由 Maria Korosteleva 等发布，ETH Zurich，2024，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。它和训练集中的 GarmentCode 同源。

这里只发布静态查看器、开源示例和汇总结果。公开页不包含客户图纸、款号、照片、实测尺寸明细或内部文件。

## 追加复测

在 [Dataset of 3D Garments with Sewing Patterns](https://doi.org/10.5281/zenodo.5267549) 的 tee_2300.zip 中按目录顺序取 27 份 T 恤规格，逐项核对校验值并展开右袖。作者 Maria Korosteleva、Sung-Hee Lee，KAIST，2021，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。保持三来源模型不变，弧长命中 27 / 27，底宽与高度各 0 / 27。模板的缝合规则满足等弧长约束。独立文件不等于独立款式，未与其他来源合并计算。
