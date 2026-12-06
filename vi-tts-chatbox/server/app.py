"""Server TTS tiếng Việt dùng chung cho mọi chatbox.

API:
  POST /v1/audio/speech        tương thích OpenAI  {input, voice, speed, response_format}
  POST /v1/audio/speech/chunks Tách câu, trả JSON {sentences:[...]} để client phát nối tiếp (stream)
  GET  /v1/voices              danh sách giọng
  GET  /health
  GET  /vi-tts.js              widget JS cho trình duyệt
"""
import hashlib
import os
from collections import OrderedDict
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import BaseModel, Field

from backends import get_backend
from normalize import normalize, split_sentences

BACKEND = get_backend(os.environ.get("TTS_BACKEND", "auto"))  # auto = gtts -> edge -> espeak
API_KEY = os.environ.get("TTS_API_KEY", "")  # để trống = không yêu cầu khoá
ORIGINS = os.environ.get("TTS_CORS", "*").split(",")
MAX_CHARS = int(os.environ.get("TTS_MAX_CHARS", "2000"))
CACHE_SIZE = int(os.environ.get("TTS_CACHE", "128"))

app = FastAPI(title="Vietnamese TTS for any chatbox", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["*"], allow_headers=["*"])

_cache: "OrderedDict[str, tuple[bytes, str, bool]]" = OrderedDict()
CLIENT_DIR = Path(__file__).resolve().parent.parent / "client"


class SpeechReq(BaseModel):
    input: str = Field(..., min_length=1)
    voice: str = "vi-VN-HoaiMyNeural"
    speed: float = Field(1.0, ge=0.5, le=2.0)
    model: str | None = None            # chấp nhận để tương thích OpenAI, bỏ qua
    response_format: str | None = None  # bỏ qua: định dạng do backend quyết định


def _auth(request: Request):
    if not API_KEY:
        return
    tok = request.headers.get("authorization", "").removeprefix("Bearer ").strip()
    if tok != API_KEY:
        raise HTTPException(401, "API key không hợp lệ")


@app.get("/health")
def health():
    return {"ok": True, "backend": BACKEND.name}


@app.get("/v1/voices")
def voices(request: Request):
    _auth(request)
    detail = BACKEND.catalog or [{"id": v, "label": v, "gender": "unknown"} for v in BACKEND.voices]
    return {"backend": BACKEND.name, "voices": BACKEND.voices, "voice_details": detail}


@app.post("/v1/audio/speech")
async def speech(req: SpeechReq, request: Request):
    _auth(request)
    text = normalize(req.input)
    if not text:
        raise HTTPException(400, "Không có nội dung đọc được")
    if len(text) > MAX_CHARS:
        raise HTTPException(413, f"Văn bản quá dài (>{MAX_CHARS} ký tự). Dùng /v1/audio/speech/chunks")
    voice = BACKEND.resolve_voice(req.voice)
    key = hashlib.sha1(f"{BACKEND.name}|{voice}|{req.speed}|{text}".encode()).hexdigest()
    if key in _cache:
        _cache.move_to_end(key)
        audio, mime, applied = _cache[key]
    else:
        try:
            audio, mime, applied = await BACKEND.synth(text, voice, req.speed)
        except Exception as e:  # noqa
            raise HTTPException(502, f"Backend lỗi: {e}")
        _cache[key] = (audio, mime, applied)
        while len(_cache) > CACHE_SIZE:
            _cache.popitem(last=False)
    return Response(audio, media_type=mime, headers={
        "Cache-Control": "public, max-age=3600",
        "X-TTS-Voice": voice,  # giọng thật đã dùng, để client kiểm tra
        "X-TTS-Speed-Applied": "1" if applied else "0",  # 0 = client tự chỉnh playbackRate
        "Access-Control-Expose-Headers": "X-TTS-Voice, X-TTS-Speed-Applied",
    })


@app.post("/v1/audio/speech/chunks")
async def chunks(req: SpeechReq, request: Request):
    _auth(request)
    text = normalize(req.input[: MAX_CHARS * 10])
    return JSONResponse({"sentences": split_sentences(text)})


@app.get("/vi-tts.js")
def widget():
    return FileResponse(CLIENT_DIR / "vi-tts.js", media_type="application/javascript")


@app.get("/demo")
def demo():
    return FileResponse(CLIENT_DIR.parent / "examples" / "demo.html", media_type="text/html")
