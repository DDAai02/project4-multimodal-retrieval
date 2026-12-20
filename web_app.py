"""Local browser interface for the Project 4 retrieval pipeline."""
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path
from typing import Annotated
from urllib.parse import quote

from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field

from test import Test


ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
GALLERY = ROOT / "demo_data" / "images"
EXAMPLE_FILE = "n24_017ea726-ccc3-5ace-840d-11dac408bbea.jpg"
MAX_UPLOAD = 8 * 1024 * 1024
MAX_PIXELS = 20_000_000
TOP_K = Annotated[int, Query(ge=1, le=5)]


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时编码图库，后续查询复用候选向量。
    app.state.retrieval = Test()
    yield


app = FastAPI(title="Project 4 图文检索", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=WEB), name="static")
app.mount("/gallery", StaticFiles(directory=GALLERY), name="gallery")


class TextQuery(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(WEB / "index.html")


@app.get("/api/info")
def info(request: Request):
    return {
        "candidates": len(request.app.state.retrieval.gallery),
        "example_image": f"/gallery/{EXAMPLE_FILE}",
    }


def display_results(results):
    # 接口只返回页面展示所需的字段，图片从演示图库读取。
    return {"results": [
        {
            "image_url": "/gallery/" + quote(Path(item["image"]).name),
            "caption": item["caption"],
            "headline": item["headline"],
            "score": item["score"],
        }
        for item in results
    ]}


@app.post("/api/search/text")
def search_text(query: TextQuery, request: Request, top_k: TOP_K = 3):
    text = query.text.strip()
    if not text:
        raise HTTPException(422, "请输入查询文字。")
    return display_results(request.app.state.retrieval.text_to_image(text, top_k))


@app.post("/api/search/image")
def search_image(request: Request, file: Annotated[UploadFile, File()], top_k: TOP_K = 3):
    payload = file.file.read(MAX_UPLOAD + 1)
    if len(payload) > MAX_UPLOAD:
        raise HTTPException(413, "图片大小请控制在 8 MB 以内。")
    try:
        with Image.open(BytesIO(payload)) as uploaded:
            width, height = uploaded.size
            if uploaded.format not in {"JPEG", "PNG", "WEBP"}:
                raise HTTPException(415, "请选择 JPEG、PNG 或 WebP 图片。")
            if width * height > MAX_PIXELS or max(width, height) > 120 * min(width, height):
                raise HTTPException(413, "图片尺寸过大或过于狭长，请先调整尺寸。")
            uploaded.verify()
        results = request.app.state.retrieval.image_to_text(BytesIO(payload), top_k)
    except Image.DecompressionBombError:
        raise HTTPException(413, "图片尺寸过大，请先调整尺寸。") from None
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError):
        raise HTTPException(415, "这张图片无法读取，请换一张 JPEG、PNG 或 WebP 图片。") from None
    return display_results(results)
