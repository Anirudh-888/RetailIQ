import asyncio
import hashlib
import io
import os
from collections import OrderedDict
from typing import List
from fastapi import APIRouter, HTTPException, Request, Query
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel
import edge_tts
import speech_recognition as sr

router = APIRouter(prefix="/api/voice", tags=["Voice AI (Kannada & English)"])

# Persistent disk + in-memory LRU cache for instant audio playback
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DISK_CACHE_DIR = os.path.join(BASE_DIR, "tts_cache")
os.makedirs(DISK_CACHE_DIR, exist_ok=True)

_TTS_CACHE: OrderedDict[tuple[str, str], bytes] = OrderedDict()
_MAX_CACHE_ITEMS = 250
_INFLIGHT_TASKS: dict[tuple[str, str], asyncio.Task] = {}
_PREWARM_SEM = asyncio.Semaphore(3)


class TTSRequest(BaseModel):
    text: str
    lang: str = "kn"  # "kn" or "en"
    rate: str = "-2%"


class PrewarmRequest(BaseModel):
    texts: List[str]
    lang: str = "kn"
    rate: str = "-2%"


def _get_voices(lang_key: str) -> tuple[str, str]:
    if lang_key == "kn":
        return ("kn-IN-GaganNeural", "kn-IN-SapnaNeural")
    return ("en-IN-PrabhatNeural", "en-IN-NeerjaNeural")


def _disk_cache_path(lang_key: str, text: str) -> str:
    digest = hashlib.sha256(f"{lang_key}:{text}".encode("utf-8")).hexdigest()[:24]
    return os.path.join(DISK_CACHE_DIR, f"{lang_key}_{digest}.mp3")


def _get_cached(lang_key: str, text: str) -> bytes | None:
    cache_key = (lang_key, text)
    if cache_key in _TTS_CACHE:
        _TTS_CACHE.move_to_end(cache_key)
        return _TTS_CACHE[cache_key]

    path = _disk_cache_path(lang_key, text)
    if os.path.exists(path):
        try:
            with open(path, "rb") as f:
                data = f.read()
            if data:
                _TTS_CACHE[cache_key] = data
                _TTS_CACHE.move_to_end(cache_key)
                return data
        except Exception:
            pass
    return None


def _put_cache(lang_key: str, text: str, audio_bytes: bytes) -> None:
    if not audio_bytes:
        return
    cache_key = (lang_key, text)
    _TTS_CACHE[cache_key] = audio_bytes
    _TTS_CACHE.move_to_end(cache_key)
    while len(_TTS_CACHE) > _MAX_CACHE_ITEMS:
        _TTS_CACHE.popitem(last=False)

    path = _disk_cache_path(lang_key, text)
    try:
        with open(path, "wb") as f:
            f.write(audio_bytes)
    except Exception:
        pass


async def _synthesize_full(text: str, lang_key: str, rate: str) -> bytes:
    cached = _get_cached(lang_key, text)
    if cached:
        return cached

    primary_voice, fallback_voice = _get_voices(lang_key)
    for voice_name in (primary_voice, fallback_voice):
        try:
            communicate = edge_tts.Communicate(text, voice=voice_name, rate=rate)
            buf = io.BytesIO()
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    buf.write(chunk["data"])
            audio_bytes = buf.getvalue()
            if audio_bytes:
                _put_cache(lang_key, text, audio_bytes)
                return audio_bytes
        except Exception:
            continue
    return b""


async def _get_or_join_synthesis(text: str, lang_key: str, rate: str, use_sem: bool = False) -> bytes:
    cached = _get_cached(lang_key, text)
    if cached:
        return cached

    key = (lang_key, text)
    existing = _INFLIGHT_TASKS.get(key)
    if existing:
        try:
            return await existing
        except Exception:
            pass

    async def runner():
        if use_sem:
            async with _PREWARM_SEM:
                return await _synthesize_full(text, lang_key, rate)
        return await _synthesize_full(text, lang_key, rate)

    task = asyncio.create_task(runner())
    _INFLIGHT_TASKS[key] = task
    try:
        return await task
    finally:
        _INFLIGHT_TASKS.pop(key, None)


async def _stream_tts_chunks(text: str, lang_key: str, rate: str):
    """
    Yields cached/in-flight MP3 audio immediately if available, or streams
    live MP3 chunks from edge-tts while persisting to memory + disk cache.
    """
    cached = _get_cached(lang_key, text)
    if cached:
        yield cached
        return

    key = (lang_key, text)
    inflight = _INFLIGHT_TASKS.get(key)
    if inflight:
        try:
            data = await inflight
            if data:
                yield data
                return
        except Exception:
            pass

    primary_voice, fallback_voice = _get_voices(lang_key)
    for voice_name in (primary_voice, fallback_voice):
        collected = bytearray()
        yielded_any = False
        try:
            communicate = edge_tts.Communicate(text, voice=voice_name, rate=rate)
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    data = chunk["data"]
                    if data:
                        collected.extend(data)
                        yielded_any = True
                        yield data
            if yielded_any:
                _put_cache(lang_key, text, bytes(collected))
                return
        except Exception:
            if yielded_any:
                return
            continue


async def warm_startup_phrases():
    """Pre-warms core Kannada & English shopkeeper greetings and lead-ins on server startup."""
    startup_kn = [
        "ನಮಸ್ಕಾರ, ನಾನು ನಿಮ್ಮ ಡಿಜಿಟಲ್ ಮುನೀಮ್.",
        "ವ್ಯಾಪಾರ, ಖಾತಾ ಬಾಕಿ ಅಥವಾ ಸ್ಟಾಕ್ ಬಗ್ಗೆ ಮೈಕ್ ಒತ್ತಿ ನೇರವಾಗಿ ಕೇಳಿ.",
        "ದಾಖಲಿಸಲಾಗಿದೆ.",
        "ಇವತ್ತಿನ ವ್ಯಾಪಾರದ ವಿವರ:",
        "ಖಾತಾ ಪಾವತಿ ಜಮಾ ಆಗಿದೆ.",
        "ಹೊಸ ಸ್ಟಾಕ್ ಸೇರಿಸಲಾಗಿದೆ.",
    ]
    startup_en = [
        "ನಮಸ್ಕಾರ. I am your Digital Munim.",
        "Tap the mic and tell me a sale, udhaar or new stock, or ask me any question about your shop.",
        "Recorded.",
        "Here is your shop update:",
    ]
    await asyncio.gather(
        *(_get_or_join_synthesis(t, "kn", "-2%", use_sem=True) for t in startup_kn),
        *(_get_or_join_synthesis(t, "en", "-2%", use_sem=True) for t in startup_en),
        return_exceptions=True,
    )


@router.get("/health")
def voice_health():
    disk_files = len([f for f in os.listdir(DISK_CACHE_DIR) if f.endswith(".mp3")]) if os.path.exists(DISK_CACHE_DIR) else 0
    return {
        "tts_provider": "edge-tts (Disk Cache + In-Flight Dedup + Streaming)",
        "kannada_voice": "kn-IN-GaganNeural",
        "english_voice": "en-IN-PrabhatNeural",
        "memory_cached_clips": len(_TTS_CACHE),
        "disk_cached_clips": disk_files,
        "stt_provider": "SpeechRecognition (WAV PCM)",
    }


@router.get("/tts")
async def stream_speech_get(
    text: str = Query(..., min_length=1),
    lang: str = Query("kn"),
    rate: str = Query("-2%"),
):
    clean_text = text.strip()
    if not clean_text:
        raise HTTPException(status_code=400, detail="Text is required.")

    lang_key = "kn" if lang == "kn" else "en"
    cached = _get_cached(lang_key, clean_text)
    if cached:
        return Response(
            content=cached,
            media_type="audio/mpeg",
            headers={"Cache-Control": "public, max-age=86400", "X-TTS-Cache": "HIT"},
        )

    return StreamingResponse(
        _stream_tts_chunks(clean_text, lang_key, rate),
        media_type="audio/mpeg",
        headers={"Cache-Control": "public, max-age=86400", "X-TTS-Cache": "STREAM"},
    )


@router.post("/tts")
async def synthesize_speech_post(payload: TTSRequest):
    clean_text = (payload.text or "").strip()
    if not clean_text:
        raise HTTPException(status_code=400, detail="Text is required.")

    lang_key = "kn" if payload.lang == "kn" else "en"
    cached = _get_cached(lang_key, clean_text)
    if cached:
        return Response(
            content=cached,
            media_type="audio/mpeg",
            headers={"X-TTS-Cache": "HIT"},
        )

    return StreamingResponse(
        _stream_tts_chunks(clean_text, lang_key, payload.rate),
        media_type="audio/mpeg",
        headers={"X-TTS-Cache": "STREAM"},
    )


@router.post("/prewarm")
async def prewarm_tts_cache(payload: PrewarmRequest):
    lang_key = "kn" if payload.lang == "kn" else "en"
    unique_texts = []
    seen = set()
    for raw in payload.texts[:32]:
        clean = (raw or "").strip()
        if clean and clean not in seen and not _get_cached(lang_key, clean):
            seen.add(clean)
            unique_texts.append(clean)

    if not unique_texts:
        return {"warmed": 0, "cached_total": len(_TTS_CACHE)}

    await asyncio.gather(
        *(_get_or_join_synthesis(t_str, lang_key, payload.rate, use_sem=True) for t_str in unique_texts),
        return_exceptions=True,
    )
    return {"warmed": len(unique_texts), "cached_total": len(_TTS_CACHE)}


@router.post("/stt")
async def transcribe_audio(
    request: Request,
    lang: str = Query("kn", description="Primary recognition language: kn or en"),
):
    wav_bytes = await request.body()
    if not wav_bytes or len(wav_bytes) < 512:
        raise HTTPException(status_code=400, detail="Audio payload too short or empty.")

    recognizer = sr.Recognizer()
    try:
        with sr.AudioFile(io.BytesIO(wav_bytes)) as source:
            audio_data = recognizer.record(source)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid WAV audio: {exc}")

    primary_locale = "kn-IN" if lang == "kn" else "en-IN"
    secondary_locale = "en-IN" if lang == "kn" else "kn-IN"

    for locale in (primary_locale, secondary_locale):
        try:
            transcript = recognizer.recognize_google(audio_data, language=locale)
            if transcript and transcript.strip():
                return {
                    "transcript": transcript.strip(),
                    "locale": locale,
                }
        except sr.UnknownValueError:
            continue
        except sr.RequestError as exc:
            raise HTTPException(status_code=503, detail=f"Speech recognition service unavailable: {exc}")

    return {"transcript": "", "locale": primary_locale}
