"""Các backend TTS. synth() trả về (bytes âm thanh, mime, speed_applied).

speed_applied=False nghĩa là backend không tự đổi tốc độ -> client sẽ chỉnh playbackRate.
"""
import asyncio
import io
import math
import os
import shlex
import shutil
import struct
import tempfile
import time
import wave


def _key(s: str) -> str:
    return "".join(ch for ch in (s or "").lower() if ch.isalnum())


class Backend:
    name = "base"
    voices: list = []                 # id giọng
    catalog: list = []                # [{"id","label"}]
    aliases: dict = {}                # khoá đã chuẩn hoá -> id
    default_voice: str = ""

    def resolve_voice(self, voice: str) -> str:
        """Resolve a requested voice or alias to a backend voice ID."""
        k = _key(voice)
        for v in self.voices:
            if _key(v) == k:
                return v
        return self.aliases.get(k, self.default_voice or (self.voices[0] if self.voices else ""))

    async def synth(self, text: str, voice: str, speed: float) -> tuple[bytes, str, bool]:
        raise NotImplementedError


class DummyBackend(Backend):
    """Phát tiếng bíp theo độ dài văn bản. Dùng để test giao diện/CI, không cần model."""
    name = "dummy"
    voices = ["dummy"]

    async def synth(self, text, voice, speed):
        sr = 16000
        dur = max(0.3, len(text) / 15 / max(speed, 0.25))
        n = int(sr * dur)
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(sr)
            frames = bytearray()
            for i in range(n):
                env = min(1, i / 800, (n - i) / 800)
                v = int(8000 * env * math.sin(2 * math.pi * 440 * i / sr))
                frames += struct.pack("<h", v)
            w.writeframes(bytes(frames))
        return buf.getvalue(), "audio/wav", True


class GTTSBackend(Backend):
    """Giọng robot kiểu Google Translate (pip install gTTS). Cần internet, không cần khoá API."""
    name = "gtts"
    voices = ["robot"]
    catalog = [{"id": "robot", "label": "Giọng AI robot"}]
    default_voice = "robot"

    async def synth(self, text, voice, speed):
        from gtts import gTTS  # noqa

        def run():
            buf = io.BytesIO()
            gTTS(text=text, lang="vi", slow=False).write_to_fp(buf)
            return buf.getvalue()

        data = await asyncio.to_thread(run)
        if not data:
            raise RuntimeError("Google TTS không trả về âm thanh")
        return data, "audio/mpeg", False   # tốc độ do client chỉnh


class EspeakBackend(Backend):
    """Giọng robot offline bằng eSpeak NG (Ubuntu: sudo apt install espeak-ng; Windows: cài eSpeak NG)."""
    name = "espeak"
    voices = ["robot"]
    catalog = [{"id": "robot", "label": "Giọng AI robot (offline)"}]
    default_voice = "robot"

    async def synth(self, text, voice, speed):
        exe = shutil.which("espeak-ng") or shutil.which("espeak")
        if not exe:
            raise RuntimeError("Không tìm thấy espeak-ng")
        wpm = str(int(max(80, min(450, 160 * speed))))
        proc = await asyncio.create_subprocess_exec(
            exe, "-v", "vi", "-s", wpm, "--stdout", text,
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
        )
        out, err = await proc.communicate()
        if proc.returncode != 0 or not out:
            raise RuntimeError(f"espeak lỗi: {err.decode(errors='ignore')[-200:]}")
        return out, "audio/wav", True


class EdgeBackend(Backend):
    """Microsoft Edge neural TTS using one fixed Vietnamese voice."""
    name = "edge"
    voices = ["vi-VN-HoaiMyNeural"]
    catalog = [
        {"id": "vi-VN-HoaiMyNeural", "label": "Giọng AI thuần (Microsoft Edge)"},
    ]
    default_voice = "vi-VN-HoaiMyNeural"

    def __init__(self):
        self._synthesis_lock = asyncio.Lock()

    async def synth(self, text, voice, speed):
        import edge_tts  # noqa
        voice = self.resolve_voice(voice)
        rate = f"{int((speed - 1) * 100):+d}%"
        async with self._synthesis_lock:
            for attempt in range(3):
                try:
                    comm = edge_tts.Communicate(text, voice, rate=rate)
                    chunks = bytearray()
                    async for ch in comm.stream():
                        if ch["type"] == "audio":
                            chunks += ch["data"]
                    if chunks:
                        return bytes(chunks), "audio/mpeg", True
                    raise RuntimeError("Edge TTS returned no audio")
                except Exception as error:
                    if attempt == 2:
                        raise RuntimeError(f"Edge TTS failed after 3 attempts: {error}") from error
                    await asyncio.sleep(1.0 * (attempt + 1))


class CommandBackend(Backend):
    """Gọi model cục bộ của bạn qua dòng lệnh -> bất kỳ model nào (VITS/Valtec, FastSpeech2, Piper...).

    Đặt biến môi trường TTS_CMD, ví dụ:
        TTS_CMD='python infer.py --model_dir ./pretrained --text {text} --speaker {voice} --out {out}'
    Lệnh phải ghi file .wav vào {out}. Placeholder: {text} {voice} {speed} {out} (đã được quote an toàn).
    TTS_VOICES='speaker1,speaker2' liệt kê giọng.
    """
    name = "command"

    def __init__(self):
        self.template = os.environ.get("TTS_CMD", "")
        self.voices = [v for v in os.environ.get("TTS_VOICES", "default").split(",") if v]
        self.cwd = os.environ.get("TTS_CWD") or None
        if not self.template:
            raise RuntimeError("Thiếu biến môi trường TTS_CMD cho backend 'command'")

    async def synth(self, text, voice, speed):
        voice = self.resolve_voice(voice)
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "out.wav")
            cmd = self.template.format(
                text=shlex.quote(text), voice=shlex.quote(voice),
                speed=shlex.quote(str(speed)), out=shlex.quote(out),
            )
            proc = await asyncio.create_subprocess_shell(
                cmd, cwd=self.cwd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE
            )
            _, err = await proc.communicate()
            if proc.returncode != 0 or not os.path.exists(out):
                raise RuntimeError(f"TTS_CMD lỗi: {err.decode(errors='ignore')[-400:]}")
            with open(out, "rb") as f:
                return f.read(), "audio/wav", False


class AutoBackend(Backend):
    """Thử lần lượt nhiều backend, backend nào lỗi sẽ tạm bị bỏ qua 60 giây để không làm chậm."""
    name = "auto"
    voices = ["robot"]
    catalog = [{"id": "robot", "label": "Giọng AI robot"}]
    default_voice = "robot"
    COOLDOWN = 60

    def __init__(self, names=("gtts", "edge", "espeak")):
        self.chain = [get_backend(n) for n in names]
        self.down_until = {}

    async def synth(self, text, voice, speed):
        errors = []
        now = time.time()
        # backend đang "nghỉ" được thử sau cùng
        ordered = sorted(self.chain, key=lambda b: self.down_until.get(b.name, 0) > now)
        for b in ordered:
            try:
                res = await b.synth(text, b.resolve_voice(voice), speed)
                self.down_until.pop(b.name, None)
                return res
            except Exception as e:  # noqa
                self.down_until[b.name] = time.time() + self.COOLDOWN
                errors.append(f"{b.name}: {str(e)[:160]}")
        raise RuntimeError(" | ".join(errors))


def get_backend(name: str) -> Backend:
    name = (name or "auto").lower()
    if name == "auto":
        return AutoBackend()
    if name == "gtts":
        return GTTSBackend()
    if name == "espeak":
        return EspeakBackend()
    if name == "edge":
        return EdgeBackend()
    if name == "command":
        return CommandBackend()
    return DummyBackend()
