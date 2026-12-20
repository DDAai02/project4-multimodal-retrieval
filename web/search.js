"use strict";

const form = document.querySelector("#search-form");
const modes = [...document.querySelectorAll(".mode")];
const queryText = document.querySelector("#query-text");
const queryImage = document.querySelector("#query-image");
const searchButton = document.querySelector("#search-button");
const exampleImage = document.querySelector("#example-image");
const results = document.querySelector("#result-list");
const prompt = document.querySelector("#prompt");
const status = document.querySelector("#status");

let activeMode = "text";
let imageFile = null;
let imagePreviewUrl = "";
let exampleImageUrl = "";
let running = false;

function setStatus(message, error = false) {
  status.textContent = message;
  status.dataset.error = String(error);
}

function selectMode(mode) {
  activeMode = mode;
  for (const button of modes) {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  }
  document.querySelector("#text-fields").hidden = mode !== "text";
  document.querySelector("#image-fields").hidden = mode !== "image";
}

function selectImage(file, name) {
  if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
  imageFile = file;
  imagePreviewUrl = file ? URL.createObjectURL(file) : "";
  const preview = document.querySelector("#query-preview");
  if (file) preview.src = imagePreviewUrl;
  else preview.removeAttribute("src");
  document.querySelector("#image-name").textContent = name;
  document.querySelector("#image-selection").hidden = !file;
}

function resultCard(item, rank) {
  const card = document.createElement("li");
  card.className = "result-card";
  const image = document.createElement("img");
  image.src = item.image_url;
  image.alt = "候选图片 " + rank;
  image.loading = "lazy";
  const details = document.createElement("div");
  const meta = document.createElement("div");
  meta.className = "result-meta";
  const heading = document.createElement("b");
  heading.textContent = "第 " + rank + " 名";
  const score = document.createElement("span");
  score.className = "score";
  score.textContent = item.score.toFixed(4);
  score.setAttribute("aria-label", "余弦相似度 " + score.textContent);
  meta.append(heading, score);
  const caption = document.createElement("p");
  caption.className = "caption";
  caption.textContent = item.caption;
  const headline = document.createElement("p");
  headline.className = "headline";
  headline.textContent = item.headline;
  details.append(meta, caption, headline);
  card.append(image, details);
  return card;
}

for (const button of modes) {
  button.addEventListener("click", () => selectMode(button.dataset.mode));
}

document.querySelector("#example-text").addEventListener("click", () => {
  queryText.value = "a panda";
  queryText.focus();
});

queryImage.addEventListener("change", () => {
  const file = queryImage.files[0];
  selectImage(file, file ? file.name : "");
});

exampleImage.addEventListener("click", async () => {
  exampleImage.disabled = true;
  searchButton.disabled = true;
  try {
    const response = await fetch(exampleImageUrl);
    if (!response.ok) throw new Error();
    const blob = await response.blob();
    queryImage.value = "";
    selectImage(blob, "熊猫示例图");
    setStatus("已选中熊猫示例图，点击开始检索。");
  } catch {
    setStatus("加载示例图失败，请选择本地图片。", true);
  } finally {
    exampleImage.disabled = false;
    searchButton.disabled = false;
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (running) return;
  const mode = activeMode;
  const text = queryText.value.trim();
  const topK = document.querySelector("#top-k").value;
  if (mode === "text" && !text) {
    setStatus("请输入查询文字。", true);
    queryText.focus();
    return;
  }
  if (mode === "image" && !imageFile) {
    setStatus("请上传图片或使用熊猫示例图。", true);
    queryImage.focus();
    return;
  }
  if (mode === "image" && imageFile.size > 8 * 1024 * 1024) {
    setStatus("图片大小请控制在 8 MB 以内。", true);
    return;
  }

  running = true;
  searchButton.disabled = true;
  exampleImage.disabled = true;
  for (const button of modes) button.disabled = true;
  results.hidden = true;
  setStatus("正在编码查询并计算相似度…");
  let payload;
  let headers;
  if (mode === "text") {
    payload = JSON.stringify({text});
    headers = {"Content-Type": "application/json"};
  } else {
    payload = new FormData();
    payload.append("file", imageFile, "query-image");
  }
  try {
    const response = await fetch("/api/search/" + mode + "?top_k=" + topK, {
      method: "POST",
      headers,
      body: payload
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(typeof data.detail === "string" ? data.detail : "查询失败，请检查输入后重试。");
    }
    results.replaceChildren(...data.results.map((item, index) => resultCard(item, index + 1)));
    prompt.hidden = true;
    results.hidden = false;
    const label = mode === "text" ? "文搜图 · " + text : "图搜文";
    setStatus(label + " · 返回 " + data.results.length + " 条结果");
  } catch (error) {
    setStatus(error.message || "无法连接检索服务。", true);
  } finally {
    running = false;
    searchButton.disabled = false;
    exampleImage.disabled = !exampleImageUrl;
    for (const button of modes) button.disabled = false;
  }
});

fetch("/api/info").then((response) => {
  if (!response.ok) throw new Error();
  return response.json();
}).then((info) => {
  exampleImageUrl = info.example_image;
  exampleImage.disabled = false;
  document.querySelector("#gallery-count").textContent = "本地图库 · " + info.candidates + " 对图文";
}).catch(() => {
  document.querySelector("#gallery-count").textContent = "本地服务连接失败";
});
