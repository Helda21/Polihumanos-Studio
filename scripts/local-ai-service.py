"""Local Artificial Intelligence service for Polihumanos Studio.

The service binds to loopback only and never downloads models automatically.
Providers are usable only when their runtime and model are already local.
"""

from __future__ import annotations

import hashlib
import importlib.metadata
import importlib.util
import json
import os
import platform
import shutil
import subprocess
import sys
import threading
import uuid
import wave
from array import array
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from media_engine import register_media_routes

SERVICE_VERSION = "0.4.1"
HOST = "127.0.0.1"
PORT = int(os.environ.get("POLIHUMANOS_AI_PORT", "8765"))
APP_ROOT = Path(__file__).resolve().parent.parent
LOCAL_DATA_ROOT = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "PolihumanosStudio"
MODEL_ROOT = Path(os.environ.get("POLIHUMANOS_MODELS_DIR", LOCAL_DATA_ROOT / "models")).expanduser().resolve()
CACHE_ROOT = Path(os.environ.get("POLIHUMANOS_AUDIO_CACHE_DIR", LOCAL_DATA_ROOT / "audio-cache")).expanduser().resolve()
STATE_FILE = LOCAL_DATA_ROOT / "local-ai-state.json"
MODEL_ROOT.mkdir(parents=True, exist_ok=True)
CACHE_ROOT.mkdir(parents=True, exist_ok=True)
LOCAL_DATA_ROOT.mkdir(parents=True, exist_ok=True)

KOKORO_PROVIDER_VERSION = "0.6.1"
KOKORO_MODEL_RELEASE = "model-files-v1.1"
KOKORO_MODEL_FILENAME = "kokoro-v1.0.fp16.onnx"
KOKORO_VOICES_FILENAME = "voices-v1.0.bin"
KOKORO_MODEL_DIR = Path(os.environ.get("POLIHUMANOS_KOKORO_MODEL_DIR", MODEL_ROOT / "kokoro-82m-onnx-v1.1")).expanduser().resolve()
KOKORO_MODEL_PATH = KOKORO_MODEL_DIR / KOKORO_MODEL_FILENAME
KOKORO_VOICES_PATH = KOKORO_MODEL_DIR / KOKORO_VOICES_FILENAME
KOKORO_ARTIFACTS = {
    "kokoro-v1.0.fp16.onnx": {
        "sizeBytes": 163527961,
        "sha256": "f3a290d384fbb27966d462905c71a46cef9e5fd00516b40df32a0b4afe77ac96",
        "license": "Apache-2.0",
        "sourceUrl": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/kokoro-v1.0.fp16.onnx",
    },
    "voices-v1.0.bin": {
        "sizeBytes": 28214398,
        "sha256": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
        "license": "Apache-2.0 (Kokoro voice pack; review source notices before redistribution)",
        "sourceUrl": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/voices-v1.0.bin",
    },
}
KOKORO_MODEL_DIR.mkdir(parents=True, exist_ok=True)


class GenerateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
    provider: Literal["local-kokoro", "local-piper"]
    voice: str = Field(min_length=1, max_length=80)
    speed: float = Field(default=1, ge=0.5, le=2)
    pronunciation: dict[str, str] = Field(default_factory=dict)
    cacheKey: str | None = None


class InstallRequest(BaseModel):
    authorized: bool = False


class LocalJob:
    def __init__(self, request: GenerateRequest) -> None:
        self.id = uuid.uuid4().hex
        self.request = request
        self.state = "queued"
        self.progress = 0
        self.message = "En cola."
        self.output_path: Path | None = None
        self.duration: float | None = None
        self.sample_rate: int | None = None
        self.size_bytes: int | None = None
        self.peak: float | None = None
        self.silent: bool | None = None
        self.cache_hit = False
        self.cancel_event = threading.Event()

    def payload(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "state": self.state,
            "progress": self.progress,
            "provider": self.request.provider,
            "voice": self.request.voice,
            "text": self.request.text,
            "message": self.message,
            "outputUrl": f"/audio/{self.id}" if self.output_path and self.state == "completed" else None,
            "duration": self.duration,
            "sampleRate": self.sample_rate,
            "sizeBytes": self.size_bytes,
            "peak": self.peak,
            "silent": self.silent,
            "cacheHit": self.cache_hit,
        }


jobs: dict[str, LocalJob] = {}
jobs_lock = threading.Lock()
kokoro_engine_lock = threading.Lock()
kokoro_artifact_lock = threading.Lock()
kokoro_engine: Any | None = None
kokoro_artifact_cache: dict[str, Any] | None = None

MODEL_CATALOG = [
    {
        "id": "kokoro-82m-onnx",
        "name": "Kokoro-82M ONNX FP16",
        "version": f"{KOKORO_MODEL_RELEASE} · kokoro-onnx {KOKORO_PROVIDER_VERSION}",
        "provider": "local-kokoro",
        "license": "MIT (runtime) + Apache-2.0 (modelo y voces; revisar avisos antes de distribuir)",
        "downloadSizeBytes": 191742359,
        "diskSpaceBytes": 191742359,
        "languages": ["es", "en", "fr", "it", "pt", "ja", "zh"],
        "device": "cpu",
        "voices": ["ef_dora", "em_alex", "em_santa"],
    },
    {
        "id": "piper-es-latam",
        "name": "Piper · voz española local",
        "version": "voice-managed",
        "provider": "local-piper",
        "license": "GPL-3.0 para el motor; la licencia del modelo se verifica por voz",
        "downloadSizeBytes": None,
        "diskSpaceBytes": None,
        "languages": ["es"],
        "device": "cpu",
        "voices": [],
    },
]


def _state() -> dict[str, Any]:
    try:
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {"active": {}}


def _save_state(value: dict[str, Any]) -> None:
    STATE_FILE.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")


def _has_module(name: str) -> bool:
    return importlib.util.find_spec(name) is not None


def _package_version(name: str) -> str | None:
    try:
        return importlib.metadata.version(name)
    except importlib.metadata.PackageNotFoundError:
        return None


def _file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _validate_kokoro_artifacts(force: bool = False) -> dict[str, Any]:
    """Validate the pinned official files once per file signature."""
    global kokoro_artifact_cache
    signature = tuple(
        (name, path.exists(), path.stat().st_size if path.exists() else None, path.stat().st_mtime_ns if path.exists() else None)
        for name, path in ((KOKORO_MODEL_FILENAME, KOKORO_MODEL_PATH), (KOKORO_VOICES_FILENAME, KOKORO_VOICES_PATH))
    )
    with kokoro_artifact_lock:
        if not force and kokoro_artifact_cache and kokoro_artifact_cache.get("signature") == signature:
            return kokoro_artifact_cache["result"]
        files: list[dict[str, Any]] = []
        all_present = True
        all_valid = True
        for name, path in ((KOKORO_MODEL_FILENAME, KOKORO_MODEL_PATH), (KOKORO_VOICES_FILENAME, KOKORO_VOICES_PATH)):
            expected = KOKORO_ARTIFACTS[name]
            if not path.exists():
                all_present = False
                all_valid = False
                files.append({"name": name, "path": str(path), "present": False, "verified": False, **expected})
                continue
            actual_size = path.stat().st_size
            actual_hash = _file_sha256(path)
            verified = actual_size == expected["sizeBytes"] and actual_hash == expected["sha256"]
            all_valid = all_valid and verified
            files.append({"name": name, "path": str(path), "present": True, "sizeBytes": actual_size, "sha256": actual_hash, "expectedSizeBytes": expected["sizeBytes"], "expectedSha256": expected["sha256"], "license": expected["license"], "sourceUrl": expected["sourceUrl"], "verified": verified})
        result = {"release": KOKORO_MODEL_RELEASE, "directory": str(KOKORO_MODEL_DIR), "files": files, "verified": all_valid, "state": "verified" if all_valid else "missing" if not all_present else "integrity-error"}
        kokoro_artifact_cache = {"signature": signature, "result": result}
        return result


def _piper_model_path() -> Path | None:
    value = os.environ.get("PIPER_MODEL_PATH")
    return Path(value).expanduser().resolve() if value else None


def _provider_status(provider_id: str) -> dict[str, Any]:
    if provider_id == "local-kokoro":
        voices = ["ef_dora", "em_alex", "em_santa"]
        package_version = _package_version("kokoro-onnx")
        base = {"id": provider_id, "name": "Kokoro ONNX", "modelId": "kokoro-82m-onnx", "voices": voices, "device": "cpu", "license": "MIT (runtime) + Apache-2.0 (modelo y voces)", "providerVersion": package_version, "expectedProviderVersion": KOKORO_PROVIDER_VERSION, "runtime": sys.executable, "pythonVersion": platform.python_version(), "modelRelease": KOKORO_MODEL_RELEASE}
        if sys.version_info >= (3, 14):
            return {**base, "state": "blocked", "message": "Este servicio está usando Python 3.14 o superior; inicia npm.cmd run ai:service para usar .venv-ai con Python 3.12."}
        missing = [name for name in ("kokoro_onnx", "soundfile", "numpy") if not _has_module(name)]
        if missing:
            return {**base, "state": "not-installed", "message": f"Faltan dependencias locales: {', '.join(missing)}."}
        if package_version != KOKORO_PROVIDER_VERSION:
            return {**base, "state": "blocked", "message": f"Se requiere kokoro-onnx=={KOKORO_PROVIDER_VERSION}; se encontró {package_version or 'ninguno'}."}
        artifacts = _validate_kokoro_artifacts()
        if artifacts["state"] == "missing":
            return {**base, "state": "requires-model", "message": f"Faltan archivos oficiales en {KOKORO_MODEL_DIR}.", "artifacts": artifacts}
        if not artifacts["verified"]:
            return {**base, "state": "blocked", "message": "La integridad SHA-256 del modelo o las voces no coincide con el release oficial.", "artifacts": artifacts}
        return {**base, "state": "ready", "message": "Runtime Python 3.12, modelo ONNX y voces oficiales verificados.", "artifacts": artifacts}

    binary = shutil.which("piper") or shutil.which("piper.exe")
    model = _piper_model_path()
    if not binary:
        return {"id": provider_id, "name": "Piper", "state": "not-installed", "message": "No se encontró el ejecutable local de Piper.", "modelId": "piper-es-latam", "voices": [], "device": "cpu", "license": "GPL-3.0 + licencia individual del modelo"}
    if not model or not model.exists():
        return {"id": provider_id, "name": "Piper", "state": "requires-model", "message": "Ejecutable encontrado, pero falta PIPER_MODEL_PATH con un modelo español verificado.", "modelId": "piper-es-latam", "voices": [], "device": "cpu", "license": "GPL-3.0 + licencia individual del modelo"}
    return {"id": provider_id, "name": "Piper", "state": "ready", "message": "Ejecutable y modelo local detectados.", "modelId": "piper-es-latam", "voices": [model.stem], "device": "cpu", "license": "GPL-3.0 + licencia individual del modelo"}


def _model_status(entry: dict[str, Any]) -> dict[str, Any]:
    provider = _provider_status(entry["provider"])
    active = _state().get("active", {}).get(entry["provider"]) == entry["id"]
    state = "active" if active and provider["state"] == "ready" else "installed" if provider["state"] == "ready" else provider["state"]
    compatibility = "compatible" if provider["state"] == "ready" else "blocked" if provider["state"] == "blocked" else "unknown"
    return {**entry, "state": state, "compatibility": compatibility, "message": provider["message"], "providerVersion": provider.get("providerVersion"), "artifacts": provider.get("artifacts")}


def _hardware() -> dict[str, Any]:
    gpus = [item for item in os.environ.get("POLIHUMANOS_GPU", "").split(";") if item]
    if not gpus and os.name == "nt":
        try:
            result = subprocess.run(["powershell.exe", "-NoProfile", "-Command", "(Get-CimInstance Win32_VideoController).Name"], capture_output=True, text=True, timeout=5)
            gpus = [line.strip() for line in result.stdout.splitlines() if line.strip()]
        except (OSError, subprocess.SubprocessError):
            gpus = []
    return {"platform": platform.platform(), "pythonVersion": platform.python_version(), "cpu": platform.processor() or platform.machine(), "gpus": gpus}


def _apply_pronunciation(text: str, pronunciation: dict[str, str]) -> str:
    result = text
    for source, target in sorted(pronunciation.items(), key=lambda item: len(item[0]), reverse=True):
        if source:
            result = result.replace(source, target)
    return result


def _inspect_wav(path: Path) -> tuple[float, int, int, float, bool]:
    with wave.open(str(path), "rb") as audio:
        frames = audio.getnframes()
        rate = audio.getframerate()
        sample_width = audio.getsampwidth()
        raw = audio.readframes(frames)
    if sample_width == 2:
        samples = array("h")
        samples.frombytes(raw)
        peak = max((abs(value) / 32768 for value in samples), default=0.0)
    elif sample_width == 1:
        peak = max((abs(value - 128) / 128 for value in raw), default=0.0)
    else:
        peak = 0.0
    return (frames / rate if rate else 0.0, rate, path.stat().st_size, float(peak), peak <= 0.001)


def _ffmpeg_binary() -> str | None:
    configured = os.environ.get("POLIHUMANOS_FFMPEG_PATH")
    candidates = [Path(configured).expanduser() if configured else None, APP_ROOT / "node_modules" / "@remotion" / "compositor-win32-x64-msvc" / "ffmpeg.exe"]
    for candidate in candidates:
        if candidate and candidate.exists():
            return str(candidate)
    return shutil.which("ffmpeg") or shutil.which("ffmpeg.exe")


def _mp3_path(job: LocalJob) -> Path:
    if not job.output_path:
        raise RuntimeError("El WAV de origen no está disponible para exportar MP3.")
    binary = _ffmpeg_binary()
    if not binary:
        raise RuntimeError("No se encontró FFmpeg local para exportar MP3.")
    target = job.output_path.with_suffix(".mp3")
    if not target.exists() or target.stat().st_mtime_ns < job.output_path.stat().st_mtime_ns:
        result = subprocess.run([binary, "-y", "-hide_banner", "-loglevel", "error", "-i", str(job.output_path), "-codec:a", "libmp3lame", "-q:a", "2", str(target)], capture_output=True, text=True, timeout=120)
        if result.returncode != 0 or not target.exists() or target.stat().st_size == 0:
            raise RuntimeError(result.stderr.strip() or "FFmpeg no pudo crear el MP3.")
    return target


class GenerationCancelled(Exception):
    pass


def _kokoro_engine() -> Any:
    global kokoro_engine
    if kokoro_engine is None:
        with kokoro_engine_lock:
            if kokoro_engine is None:
                os.environ.setdefault("ORT_LOG_SEVERITY_LEVEL", "3")
                from kokoro_onnx import Kokoro  # type: ignore

                kokoro_engine = Kokoro(str(KOKORO_MODEL_PATH), str(KOKORO_VOICES_PATH))
    return kokoro_engine


def _run_kokoro(job: LocalJob, output: Path) -> None:
    import numpy as np  # type: ignore
    import soundfile as sf  # type: ignore

    if job.cancel_event.is_set():
        raise GenerationCancelled()
    text = _apply_pronunciation(job.request.text, job.request.pronunciation)
    job.progress = 20
    engine = _kokoro_engine()
    with kokoro_engine_lock:
        audio, sample_rate = engine.create(text, voice=job.request.voice, speed=job.request.speed, lang="es")
    if job.cancel_event.is_set():
        raise GenerationCancelled()
    result = np.asarray(audio, dtype=np.float32)
    peak = float(np.max(np.abs(result))) if result.size else 0.0
    if result.size == 0 or peak <= 0.001:
        raise RuntimeError("La salida de Kokoro está silenciosa.")
    sf.write(str(output), result, sample_rate, subtype="PCM_16")
    job.progress = 92


def _run_piper(job: LocalJob, output: Path) -> None:
    binary = shutil.which("piper") or shutil.which("piper.exe")
    model = _piper_model_path()
    if not binary or not model or not model.exists():
        raise RuntimeError("Piper no tiene ejecutable y modelo local verificados.")
    text = _apply_pronunciation(job.request.text, job.request.pronunciation)
    result = subprocess.run([binary, "--model", str(model), "--output_file", str(output), "--length_scale", str(max(.2, min(3, 1 / job.request.speed)))], input=text, text=True, capture_output=True, timeout=300)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or "Piper terminó con error.")


def _run_job(job: LocalJob) -> None:
    job.state = "processing"
    job.message = "Generando audio local…"
    job.progress = 5
    cache_key = job.request.cacheKey or hashlib.sha256(json.dumps({"text": job.request.text, "provider": job.request.provider, "voice": job.request.voice, "speed": job.request.speed, "pronunciation": job.request.pronunciation}, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()
    output = CACHE_ROOT / f"{cache_key}.wav"
    try:
        if output.exists():
            job.cache_hit = True
        elif job.request.provider == "local-kokoro":
            _run_kokoro(job, output)
        else:
            _run_piper(job, output)
        if job.cancel_event.is_set():
            raise GenerationCancelled()
        job.duration, job.sample_rate, job.size_bytes, job.peak, job.silent = _inspect_wav(output)
        if job.silent:
            raise RuntimeError("El archivo generado no contiene una señal audible.")
        job.output_path = output
        job.progress = 100
        job.state = "completed"
        job.message = "Audio WAV generado y verificado localmente."
    except GenerationCancelled:
        job.state = "cancelled"
        job.message = "Generación cancelada."
    except Exception as error:
        job.state = "error"
        job.message = str(error)
        job.progress = 0


app = FastAPI(title="Polihumanos Local AI Engine", version=SERVICE_VERSION)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_methods=["GET", "POST"], allow_headers=["*"])
MEDIA_ENGINE_INFO = register_media_routes(app, APP_ROOT, LOCAL_DATA_ROOT)


@app.get("/health")
def health() -> dict[str, Any]:
    return {"service": "polihumanos-local-ai", "version": SERVICE_VERSION, "host": HOST, "port": PORT, "pythonExecutable": sys.executable, "pythonPrefix": sys.prefix, "modelRoot": str(MODEL_ROOT), "cacheRoot": str(CACHE_ROOT), "hardware": _hardware(), "providerCount": 2, "mediaEngine": {"state": MEDIA_ENGINE_INFO.get("state"), "ffmpegVersion": MEDIA_ENGINE_INFO.get("ffmpeg", {}).get("version"), "ffprobeVersion": MEDIA_ENGINE_INFO.get("ffprobe", {}).get("version")}}


@app.get("/providers")
def providers() -> dict[str, Any]:
    return {"providers": [_provider_status("local-kokoro"), _provider_status("local-piper")]}


@app.get("/models")
def models() -> dict[str, Any]:
    return {"models": [_model_status(entry) for entry in MODEL_CATALOG]}


def _catalog_entry(model_id: str) -> dict[str, Any]:
    for entry in MODEL_CATALOG:
        if entry["id"] == model_id:
            return entry
    raise HTTPException(status_code=404, detail={"code": "model_not_found", "message": f"Modelo desconocido: {model_id}"})


@app.post("/models/{model_id}/verify")
def verify_model(model_id: str) -> dict[str, Any]:
    return _model_status(_catalog_entry(model_id))


@app.post("/models/{model_id}/activate")
def activate_model(model_id: str) -> dict[str, Any]:
    entry = _catalog_entry(model_id)
    status = _model_status(entry)
    if status["state"] not in {"installed", "active"}:
        raise HTTPException(status_code=409, detail={"code": "model_not_ready", "message": status["message"]})
    state = _state()
    state.setdefault("active", {})[entry["provider"]] = model_id
    _save_state(state)
    return _model_status(entry)


@app.post("/models/{model_id}/deactivate")
def deactivate_model(model_id: str) -> dict[str, Any]:
    entry = _catalog_entry(model_id)
    state = _state()
    state.setdefault("active", {}).pop(entry["provider"], None)
    _save_state(state)
    return _model_status(entry)


@app.post("/models/{model_id}/install")
def install_model(model_id: str, request: InstallRequest) -> dict[str, Any]:
    entry = _catalog_entry(model_id)
    requirements = ["Descargar el modelo desde su fuente oficial.", "Confirmar tamaño y espacio antes de continuar.", "Colocar los archivos fuera del repositorio Git."]
    if os.environ.get("POLIHUMANOS_ALLOW_MODEL_DOWNLOAD") != "1" or not request.authorized:
        raise HTTPException(status_code=403, detail={"code": "authorization_required", "message": "La descarga está bloqueada. Requiere autorización explícita y POLIHUMANOS_ALLOW_MODEL_DOWNLOAD=1.", "requirements": requirements, "model": entry})
    current = _model_status(entry)
    if current["state"] in {"installed", "active"}:
        return current
    raise HTTPException(status_code=501, detail={"code": "manual_install_required", "message": "El instalador automático no está habilitado en esta entrega; instala el runtime/modelo manualmente y usa Verificar.", "requirements": requirements, "model": entry})


@app.post("/generate")
def generate(request: GenerateRequest) -> dict[str, Any]:
    status = _provider_status(request.provider)
    if status["state"] != "ready":
        raise HTTPException(status_code=409, detail={"code": "provider_not_ready", "message": status["message"], "provider": status})
    job = LocalJob(request)
    with jobs_lock:
        jobs[job.id] = job
    threading.Thread(target=_run_job, args=(job,), name=f"polihumanos-ai-{job.id[:8]}", daemon=True).start()
    return job.payload()


@app.get("/jobs/{job_id}")
def get_job(job_id: str) -> dict[str, Any]:
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail={"code": "job_not_found", "message": "Operación no encontrada."})
    return job.payload()


@app.post("/jobs/{job_id}/cancel")
def cancel_job(job_id: str) -> dict[str, Any]:
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail={"code": "job_not_found", "message": "Operación no encontrada."})
    job.cancel_event.set()
    if job.state == "queued":
        job.state = "cancelled"
        job.message = "Generación cancelada."
    return job.payload()


@app.get("/audio/{job_id}")
def get_audio(job_id: str, format: Literal["wav", "mp3"] = Query(default="wav")) -> FileResponse:
    job = jobs.get(job_id)
    if not job or job.state != "completed" or not job.output_path or not job.output_path.exists():
        raise HTTPException(status_code=404, detail={"code": "audio_not_found", "message": "El audio no está disponible."})
    if format == "mp3":
        output = _mp3_path(job)
        return FileResponse(output, media_type="audio/mpeg", filename=f"polihumanos-{job_id}.mp3")
    return FileResponse(job.output_path, media_type="audio/wav", filename=f"polihumanos-{job_id}.wav")


if __name__ == "__main__":
    import uvicorn

    print(f"Polihumanos Local AI Engine {SERVICE_VERSION} escuchando únicamente en http://{HOST}:{PORT}")
    print(f"Modelos: {MODEL_ROOT}")
    print("No se descargarán modelos automáticamente.")
    uvicorn.run(app, host=HOST, port=PORT, log_level="info")
