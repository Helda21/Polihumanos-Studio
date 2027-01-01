"""Local FFmpeg/FFprobe media processing routes for Polihumanos Studio.

The browser sends a Blob over loopback. The service materializes it only in a
private cache directory, invokes FFmpeg with argument arrays (never a shell),
and exposes verified artifacts back to the browser. It is intentionally part of
the existing Local AI Engine process, not a second service.
"""

from __future__ import annotations

import hashlib
import io
import json
import math
import mimetypes
import os
import re
import shutil
import subprocess
import threading
import time
import uuid
from array import array
import wave
from base64 import b64encode
from pathlib import Path
from typing import Any

from fastapi import HTTPException, Query, Request
from fastapi.responses import FileResponse


MEDIA_OPERATIONS = {"thumbnail", "frame", "mosaic", "extract-audio", "convert", "proxy", "normalize-audio"}
MAX_DEFAULT_BYTES = 250 * 1024 * 1024
SAFE_NAME = re.compile(r"[^A-Za-z0-9._()\- áéíóúüñÁÉÍÓÚÜÑ]+")


class MediaJobCancelled(Exception):
    pass


class MediaJob:
    def __init__(self, operation: str, source_path: Path, original_name: str, settings: dict[str, Any]) -> None:
        self.id = uuid.uuid4().hex
        self.operation = operation
        self.source_path = source_path
        self.original_name = original_name
        self.settings = settings
        self.state = "pending"
        self.progress = 0
        self.message = "En cola."
        self.error: str | None = None
        self.artifacts: list[dict[str, Any]] = []
        self.metadata: dict[str, Any] | None = None
        self.cancel_event = threading.Event()
        self.created_at = time.time()

    def payload(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "operation": self.operation,
            "state": self.state,
            "progress": self.progress,
            "message": self.message,
            "error": self.error,
            "metadata": self.metadata,
            "artifacts": [{key: value for key, value in artifact.items() if key != "path"} for artifact in self.artifacts],
        }


def register_media_routes(app: Any, app_root: Path, data_root: Path) -> dict[str, Any]:
    media_root = (data_root / "media-engine").resolve()
    media_root.mkdir(parents=True, exist_ok=True)
    max_upload_bytes = int(os.environ.get("POLIHUMANOS_MEDIA_MAX_BYTES", str(MAX_DEFAULT_BYTES)))
    jobs: dict[str, MediaJob] = {}
    jobs_lock = threading.Lock()
    processing_slots = threading.Semaphore(max(1, int(os.environ.get("POLIHUMANOS_MEDIA_CONCURRENCY", "1"))))

    def safe_name(value: str | None) -> str:
        candidate = Path(value or "resource").name.strip() or "resource"
        candidate = SAFE_NAME.sub("_", candidate)
        return candidate[:180]

    def ffmpeg_binary() -> str | None:
        configured = os.environ.get("POLIHUMANOS_FFMPEG_PATH")
        candidates = [Path(configured).expanduser() if configured else None, app_root / "node_modules" / "@remotion" / "compositor-win32-x64-msvc" / "ffmpeg.exe"]
        for candidate in candidates:
            if candidate and candidate.exists():
                return str(candidate)
        return shutil.which("ffmpeg") or shutil.which("ffmpeg.exe")

    def ffprobe_binary() -> str | None:
        configured = os.environ.get("POLIHUMANOS_FFPROBE_PATH")
        candidates = [Path(configured).expanduser() if configured else None, app_root / "node_modules" / "@remotion" / "compositor-win32-x64-msvc" / "ffprobe.exe"]
        for candidate in candidates:
            if candidate and candidate.exists():
                return str(candidate)
        return shutil.which("ffprobe") or shutil.which("ffprobe.exe")

    def run_capture(command: list[str], timeout: int = 30) -> subprocess.CompletedProcess[str]:
        return subprocess.run(command, capture_output=True, text=True, timeout=timeout, shell=False)

    def binary_version(binary: str | None) -> str | None:
        if not binary:
            return None
        try:
            result = run_capture([binary, "-version"], timeout=10)
            return result.stdout.splitlines()[0] if result.stdout else None
        except (OSError, subprocess.SubprocessError):
            return None

    def file_sha256(path: Path) -> str:
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
        return digest.hexdigest()

    def fraction(value: Any) -> float | None:
        if not value or value in {"0/0", "N/A"}:
            return None
        try:
            if isinstance(value, str) and "/" in value:
                numerator, denominator = value.split("/", 1)
                return float(numerator) / float(denominator) if float(denominator) else None
            return float(value)
        except (TypeError, ValueError, ZeroDivisionError):
            return None

    def rotation(stream: dict[str, Any]) -> int:
        tags = stream.get("tags") or {}
        value = tags.get("rotate")
        if value is None:
            for side_data in stream.get("side_data_list") or []:
                if side_data.get("rotation") is not None:
                    value = side_data.get("rotation")
                    break
        try:
            return int(float(value or 0))
        except (TypeError, ValueError):
            return 0

    def orientation(width: int | None, height: int | None, angle: int = 0) -> str:
        if not width or not height:
            return "unknown"
        if abs(angle) in {90, 270}:
            width, height = height, width
        return "landscape" if width > height else "portrait" if height > width else "square"

    def analyze_audio(path: Path, audio_present: bool) -> dict[str, Any] | None:
        """Decode the audio stream and measure its samples, not just its codec."""
        if not audio_present:
            return None
        binary = ffmpeg_binary()
        if not binary:
            return {"available": False, "silent": None, "reason": "FFmpeg no está disponible."}
        try:
            decoded = subprocess.run(
                [binary, "-hide_banner", "-loglevel", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", "8000", "-f", "wav", "pipe:1"],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=180,
                shell=False,
                check=False,
            )
        except (OSError, subprocess.SubprocessError) as error:
            return {"available": False, "silent": None, "reason": f"No se pudo decodificar el audio: {error}"}
        if decoded.returncode != 0 or not decoded.stdout:
            return {"available": False, "silent": None, "reason": (decoded.stderr or b"No se obtuvieron muestras de audio.").decode("utf-8", "replace")[-500:]}
        try:
            with wave.open(io.BytesIO(decoded.stdout), "rb") as wav:
                sample_rate = wav.getframerate()
                samples = array("h")
                samples.frombytes(wav.readframes(wav.getnframes()))
        except (EOFError, wave.Error) as error:
            return {"available": False, "silent": None, "reason": f"El audio decodificado no es PCM WAV válido: {error}"}
        if os.sys.byteorder != "little":
            samples.byteswap()
        if not samples:
            return {"available": True, "sampleRate": sample_rate, "sampleCount": 0, "rms": 0, "rmsDb": None, "peak": 0, "peakDb": None, "nonSilentRatio": 0, "silent": True, "thresholdDb": -60}
        scale = 32768.0
        silence_threshold = scale * (10 ** (-60 / 20))
        sum_squares = 0.0
        peak = 0
        non_silent = 0
        for sample in samples:
            magnitude = abs(sample)
            sum_squares += magnitude * magnitude
            peak = max(peak, magnitude)
            if magnitude >= silence_threshold:
                non_silent += 1
        count = len(samples)
        rms = math.sqrt(sum_squares / count) / scale
        peak_value = peak / scale
        non_silent_ratio = non_silent / count
        rms_db = 20 * math.log10(rms) if rms > 0 else None
        peak_db = 20 * math.log10(peak_value) if peak_value > 0 else None
        return {
            "available": True,
            "sampleRate": sample_rate,
            "sampleCount": count,
            "duration": count / sample_rate,
            "rms": rms,
            "rmsDb": rms_db,
            "peak": peak_value,
            "peakDb": peak_db,
            "nonSilentRatio": non_silent_ratio,
            "thresholdDb": -60,
            "silent": rms < 0.002 or non_silent_ratio < 0.01,
        }

    def probe(path: Path, name: str | None = None) -> dict[str, Any]:
        binary = ffprobe_binary()
        if not binary:
            raise RuntimeError("FFprobe no está disponible. Remotion no contiene su binario local.")
        result = run_capture([binary, "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)], timeout=90)
        if result.returncode != 0:
            raise RuntimeError(result.stderr.strip() or "FFprobe rechazó el archivo multimedia.")
        raw = json.loads(result.stdout or "{}")
        streams = raw.get("streams") or []
        format_info = raw.get("format") or {}
        video = next((stream for stream in streams if stream.get("codec_type") == "video"), None)
        audio = next((stream for stream in streams if stream.get("codec_type") == "audio"), None)
        angle = rotation(video or {}) if video else 0
        width = int(video["width"]) if video and video.get("width") else None
        height = int(video["height"]) if video and video.get("height") else None
        average_fps = fraction(video.get("avg_frame_rate")) if video else None
        real_fps = fraction(video.get("r_frame_rate")) if video else None
        duration = fraction(format_info.get("duration"))
        if duration is None:
            duration = fraction((video or audio or {}).get("duration"))
        format_name = str(format_info.get("format_name") or "").split(",")[0] or path.suffix.lstrip(".").lower()
        mime_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        image_container = format_name in {"image2", "image2pipe", "png_pipe", "jpeg_pipe", "webp_pipe"} or mime_type.startswith("image/")
        if video and image_container:
            kind = "image"
        elif video:
            kind = "video"
        elif audio:
            kind = "audio"
        else:
            kind = "image" if mime_type.startswith("image/") else "unknown"
        audio_analysis = analyze_audio(path, bool(audio))
        return {
            "name": name or path.name,
            "kind": kind,
            "mimeType": mime_type,
            "containerFormat": format_name,
            "sizeBytes": path.stat().st_size,
            "sha256": file_sha256(path),
            "duration": duration,
            "width": width,
            "height": height,
            "fps": average_fps,
            "variableFrameRate": bool(video and average_fps and real_fps and abs(average_fps - real_fps) > 0.01),
            "videoCodec": video.get("codec_name") if video else None,
            "audioCodec": audio.get("codec_name") if audio else None,
            "bitrate": int(format_info["bit_rate"]) if str(format_info.get("bit_rate", "")).isdigit() else None,
            "aspectRatio": video.get("display_aspect_ratio") if video else None,
            "orientation": orientation(width, height, angle),
            "rotation": angle,
            "hasAudio": bool(audio),
            "sampleRate": int(audio["sample_rate"]) if audio and str(audio.get("sample_rate", "")).isdigit() else None,
            "audioChannels": int(audio["channels"]) if audio and str(audio.get("channels", "")).isdigit() else None,
            "streamCount": len(streams),
            "audioAnalysis": audio_analysis,
            "directlyPlayable": mime_type in {"video/mp4", "video/webm", "audio/wav", "audio/mpeg", "audio/ogg", "audio/mp4"} or kind == "image",
        }

    def diagnostics() -> dict[str, Any]:
        ffmpeg = ffmpeg_binary()
        ffprobe = ffprobe_binary()
        codecs: list[str] = []
        if ffmpeg:
            try:
                result = run_capture([ffmpeg, "-hide_banner", "-codecs"], timeout=20)
                for line in result.stdout.splitlines():
                    if line.startswith(" ") and len(line.split()) > 1:
                        codecs.append(line.split()[-1])
            except (OSError, subprocess.SubprocessError):
                codecs = []
        with jobs_lock:
            active = sum(1 for job in jobs.values() if job.state in {"pending", "processing"})
            total = len(jobs)
        return {"state": "ready" if ffmpeg and ffprobe else "missing", "ffmpeg": {"path": ffmpeg, "version": binary_version(ffmpeg)}, "ffprobe": {"path": ffprobe, "version": binary_version(ffprobe)}, "codecCount": len(codecs), "codecs": codecs[:80], "storageRoot": str(media_root), "maxUploadBytes": max_upload_bytes, "activeJobs": active, "totalJobs": total, "concurrency": max(1, int(os.environ.get("POLIHUMANOS_MEDIA_CONCURRENCY", "1"))), "license": "FFmpeg/FFprobe distribuidos por @remotion/compositor-win32-x64-msvc; revisar LICENSE.md y avisos de FFmpeg antes de redistribuir."}

    def ensure_inside(path: Path) -> Path:
        resolved = path.resolve()
        if resolved != media_root and media_root not in resolved.parents:
            raise HTTPException(status_code=400, detail={"code": "unsafe_path", "message": "La ruta multimedia está fuera del almacén local."})
        return resolved

    async def save_request_body(request: Request, job_id: str, filename: str) -> Path:
        length = request.headers.get("content-length")
        try:
            declared_length = int(length) if length else 0
        except (TypeError, ValueError):
            declared_length = 0
        if declared_length > max_upload_bytes:
            raise HTTPException(status_code=413, detail={"code": "file_too_large", "message": f"El archivo supera el límite local de {max_upload_bytes // (1024 * 1024)} MB."})
        job_dir = ensure_inside(media_root / job_id)
        job_dir.mkdir(parents=True, exist_ok=False)
        target = ensure_inside(job_dir / safe_name(filename))
        total = 0
        with target.open("wb") as output:
            async for chunk in request.stream():
                total += len(chunk)
                if total > max_upload_bytes:
                    shutil.rmtree(job_dir, ignore_errors=True)
                    raise HTTPException(status_code=413, detail={"code": "file_too_large", "message": f"El archivo supera el límite local de {max_upload_bytes // (1024 * 1024)} MB."})
                output.write(chunk)
        if total == 0:
            shutil.rmtree(job_dir, ignore_errors=True)
            raise HTTPException(status_code=400, detail={"code": "empty_file", "message": "El archivo multimedia está vacío."})
        return target

    def run_process(job: MediaJob, arguments: list[str], timeout: int = 900) -> None:
        binary = ffmpeg_binary()
        if not binary:
            raise RuntimeError("FFmpeg no está disponible. Remotion no contiene su binario local.")
        command = [binary, "-y", "-hide_banner", "-loglevel", "error", *arguments]
        process = subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, shell=False)
        started = time.time()
        while process.poll() is None:
            if job.cancel_event.is_set():
                process.terminate()
                try:
                    process.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    process.kill()
                raise MediaJobCancelled()
            if time.time() - started > timeout:
                process.kill()
                raise RuntimeError("FFmpeg superó el tiempo máximo de procesamiento.")
            time.sleep(.15)
        stderr = process.stderr.read() if process.stderr else ""
        if process.returncode != 0:
            raise RuntimeError(stderr.strip() or "FFmpeg terminó con error.")

    def number_setting(settings: dict[str, Any], name: str, default: float, minimum: float, maximum: float) -> float:
        value = settings.get(name, default)
        try:
            value = float(value)
        except (TypeError, ValueError):
            value = default
        return max(minimum, min(maximum, value))

    def output_path(job: MediaJob, filename: str) -> Path:
        return ensure_inside(job.source_path.parent / safe_name(filename))

    def create_operation(job: MediaJob) -> list[Path]:
        source = job.source_path
        settings = job.settings
        operation = job.operation
        if operation in {"thumbnail", "frame"}:
            seconds = number_setting(settings, "time", 0, 0, 86400)
            width = int(number_setting(settings, "width", 640, 64, 1920))
            output = output_path(job, "thumbnail.png" if operation == "thumbnail" else "frame.png")
            run_process(job, ["-ss", f"{seconds:.3f}", "-i", str(source), "-frames:v", "1", "-vf", f"scale={width}:-2", str(output)])
            return [output]
        if operation == "mosaic":
            interval = number_setting(settings, "interval", 2, .25, 30)
            output = output_path(job, "mosaic.svg")
            frame_paths: list[Path] = []
            for index in range(6):
                frame = output_path(job, f"mosaic-frame-{index}.png")
                run_process(job, ["-ss", f"{index * interval:.3f}", "-i", str(source), "-frames:v", "1", "-vf", "scale=320:-2", str(frame)])
                frame_paths.append(frame)
            cells: list[str] = []
            for index, frame in enumerate(frame_paths):
                if not frame.exists() or frame.stat().st_size == 0:
                    continue
                row, column = divmod(index, 3)
                encoded = b64encode(frame.read_bytes()).decode("ascii")
                cells.append(f'<image x="{column * 320}" y="{row * 182}" width="320" height="182" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,{encoded}"/>')
                frame.unlink(missing_ok=True)
            if not cells:
                raise RuntimeError("FFmpeg no produjo frames para el mosaico.")
            output.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="960" height="364" viewBox="0 0 960 364"><rect width="960" height="364" fill="#080b10"/>{"".join(cells)}</svg>', encoding="utf-8")
            return [output]
        if operation == "extract-audio":
            requested = str(settings.get("format", "wav")).lower()
            if requested not in {"wav", "mp3"}:
                raise RuntimeError("El extractor sólo permite WAV o MP3.")
            output = output_path(job, f"audio.{requested}")
            codec_args = ["-c:a", "pcm_s16le"] if requested == "wav" else ["-c:a", "libmp3lame", "-q:a", "2"]
            run_process(job, ["-i", str(source), "-map", "0:a:0", "-vn", *codec_args, str(output)])
            return [output]
        if operation == "normalize-audio":
            output = output_path(job, "normalized.wav")
            run_process(job, ["-i", str(source), "-vn", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:a", "pcm_s16le", str(output)])
            return [output]
        if operation == "proxy":
            height = int(number_setting(settings, "height", 480, 360, 720))
            if height not in {360, 480, 720}:
                height = 480
            output = output_path(job, f"proxy-{height}p.mp4")
            run_process(job, ["-i", str(source), "-map", "0:v:0", "-map", "0:a:0?", "-vf", f"scale=-2:{height}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-c:a", "aac", "-b:a", "128k", str(output)])
            return [output]
        if operation == "convert":
            requested = str(settings.get("format", "mp4")).lower()
            if requested not in {"mp4", "webm", "wav", "mp3"}:
                raise RuntimeError("Formato de conversión no permitido.")
            output = output_path(job, f"converted.{requested}")
            if requested == "mp4":
                args = ["-i", str(source), "-map", "0:v:0?", "-map", "0:a:0?", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", str(output)]
            elif requested == "webm":
                args = ["-i", str(source), "-map", "0:v:0?", "-map", "0:a:0?", "-c:v", "libvpx-vp9", "-c:a", "libopus", str(output)]
            elif requested == "wav":
                args = ["-i", str(source), "-map", "0:a:0", "-vn", "-c:a", "pcm_s16le", str(output)]
            else:
                args = ["-i", str(source), "-map", "0:a:0", "-vn", "-c:a", "libmp3lame", "-q:a", "2", str(output)]
            run_process(job, args)
            return [output]
        raise RuntimeError(f"Operación multimedia no soportada: {operation}")

    def build_artifact(job: MediaJob, path: Path) -> dict[str, Any]:
        path = ensure_inside(path)
        mime_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        metadata = None
        try:
            metadata = probe(path, path.name)
        except Exception:
            metadata = {"name": path.name, "sizeBytes": path.stat().st_size, "sha256": file_sha256(path), "mimeType": mime_type}
        return {"name": path.name, "path": str(path), "mimeType": mime_type, "sizeBytes": path.stat().st_size, "sha256": file_sha256(path), "metadata": metadata, "downloadUrl": f"/media/artifacts/{job.id}/{path.name}"}

    def run_job(job: MediaJob) -> None:
        with processing_slots:
            job.state = "processing"
            job.progress = 5
            job.message = "Validando el recurso con FFprobe."
            try:
                job.metadata = probe(job.source_path, job.original_name)
                job.progress = 20
                if job.cancel_event.is_set():
                    raise MediaJobCancelled()
                job.message = f"Ejecutando FFmpeg: {job.operation}."
                paths = create_operation(job)
                job.progress = 92
                job.artifacts = [build_artifact(job, path) for path in paths if path.exists() and path.stat().st_size > 0]
                if not job.artifacts:
                    raise RuntimeError("FFmpeg no produjo un artefacto verificable.")
                job.progress = 100
                job.state = "completed"
                job.message = "Procesamiento multimedia completado y verificado."
            except MediaJobCancelled:
                job.state = "cancelled"
                job.message = "Procesamiento cancelado."
                job.progress = 0
            except Exception as error:
                job.state = "error"
                job.error = str(error)
                job.message = "El procesamiento multimedia falló."
                job.progress = 0
            finally:
                try:
                    if job.source_path.exists():
                        job.source_path.unlink()
                    if job.source_path.parent.exists() and not any(job.source_path.parent.iterdir()):
                        job.source_path.parent.rmdir()
                except OSError:
                    pass

    @app.get("/media/diagnostics")
    def media_diagnostics() -> dict[str, Any]:
        return diagnostics()

    @app.post("/media/inspect")
    async def media_inspect(request: Request, filename: str = Query(default="resource")) -> dict[str, Any]:
        job_id = f"inspect-{uuid.uuid4().hex}"
        source = await save_request_body(request, job_id, filename)
        try:
            result = probe(source, safe_name(filename))
            result["diagnostics"] = diagnostics()
            return result
        finally:
            shutil.rmtree(source.parent, ignore_errors=True)

    @app.post("/media/jobs")
    async def create_media_job(request: Request, operation: str = Query(...), filename: str = Query(default="resource"), settings: str = Query(default="{}")) -> dict[str, Any]:
        if operation not in MEDIA_OPERATIONS:
            raise HTTPException(status_code=400, detail={"code": "unsupported_operation", "message": "La operación multimedia no está permitida."})
        try:
            parsed_settings = json.loads(settings)
            if not isinstance(parsed_settings, dict):
                raise ValueError()
        except (json.JSONDecodeError, ValueError):
            raise HTTPException(status_code=400, detail={"code": "invalid_settings", "message": "La configuración multimedia no es JSON válido."})
        job_id = uuid.uuid4().hex
        source = await save_request_body(request, job_id, filename)
        job = MediaJob(operation, source, safe_name(filename), parsed_settings)
        with jobs_lock:
            jobs[job.id] = job
            if len(jobs) > 100:
                oldest = sorted(jobs.values(), key=lambda item: item.created_at)[:10]
                for item in oldest:
                    if item.state in {"completed", "error", "cancelled"}:
                        jobs.pop(item.id, None)
        threading.Thread(target=run_job, args=(job,), name=f"polihumanos-media-{job.id[:8]}", daemon=True).start()
        return job.payload()

    @app.get("/media/jobs/{job_id}")
    def get_media_job(job_id: str) -> dict[str, Any]:
        job = jobs.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail={"code": "media_job_not_found", "message": "Operación multimedia no encontrada."})
        return job.payload()

    @app.post("/media/jobs/{job_id}/cancel")
    def cancel_media_job(job_id: str) -> dict[str, Any]:
        job = jobs.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail={"code": "media_job_not_found", "message": "Operación multimedia no encontrada."})
        job.cancel_event.set()
        if job.state == "pending":
            job.state = "cancelled"
            job.message = "Procesamiento cancelado."
        return job.payload()

    @app.get("/media/artifacts/{job_id}/{artifact_name}")
    def get_media_artifact(job_id: str, artifact_name: str) -> FileResponse:
        job = jobs.get(job_id)
        if not job or job.state != "completed":
            raise HTTPException(status_code=404, detail={"code": "media_artifact_not_found", "message": "Artefacto multimedia no disponible."})
        safe_artifact_name = safe_name(artifact_name)
        artifact = next((item for item in job.artifacts if Path(item["path"]).name == safe_artifact_name), None)
        if not artifact:
            raise HTTPException(status_code=404, detail={"code": "media_artifact_not_found", "message": "Artefacto multimedia no disponible."})
        path = ensure_inside(Path(artifact["path"]))
        if not path.exists():
            raise HTTPException(status_code=404, detail={"code": "media_artifact_missing", "message": "El artefacto fue limpiado del caché local."})
        return FileResponse(path, media_type=artifact["mimeType"], filename=safe_artifact_name)

    return diagnostics()
