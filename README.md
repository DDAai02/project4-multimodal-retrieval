# Project 4：NumPy 图文编码与双向检索

用 NumPy 补全 OpenCLIP ViT-B-32 的图像编码、文本编码、余弦相似度和双向对比损失。共完成 TODO-01 至 TODO-09 的 45 个步骤。

## 复现流程

1. 解压教师的 `project4-学生版.zip`，用本仓库的 `image_encoder.py`、`text_encoder.py` 和 `clip.py` 覆盖教师目录 `project4-multimodal-student` 下的同名文件。
2. 在该目录打开终端，运行：

   ```bash
   python -B test.py --check
   python -B test.py --text "a panda"
   python -B test.py --image "demo_data/images/n24_017ea726-ccc3-5ace-840d-11dac408bbea.jpg"
   ```

## 预期结果

- `--check` 对齐教师 FP32 图文向量，输出双向对比损失，最后显示 `Passed 10/10 curated examples`。
- 文搜图返回熊猫图片路径，图搜文返回描述成都大熊猫繁育研究基地的 caption 和对应新闻标题。

## 网页演示

1. 将本仓库的 web_app.py、requirements-web.txt 和整个 web/ 目录也放到教师目录根目录，结构与 test.py 平级。
2. 在教师目录执行：

   ```bash
   python -m pip install -r requirements-web.txt
   python -B -m uvicorn web_app:app --host 127.0.0.1 --port 8764
   ```

3. 等终端出现 Application startup complete 后，打开 [本地检索页](http://127.0.0.1:8764)。
   - **文搜图**：点击 a panda 示例，开始检索，熊猫图应排在第一。
   - **图搜文**：切换到图搜文，点击熊猫示例图，开始检索，熊猫描述应排在第一。也可以选择本地图片。

启动时用教师提供的 10 对图文构建候选向量。页面显示降序排列的候选图片、描述、标题和余弦相似度。
