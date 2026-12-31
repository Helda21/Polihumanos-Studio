"""Verify the pinned local Kokoro ONNX runtime and official artifacts."""

from __future__ import annotations

import hashlib
import importlib.metadata
import json
import os
import platform
import sys
from pathlib import Path

os.environ.setdefault("ORT_LOG_SEVERITY_LEVEL", "3")

EXPECTED_PROVIDER_VERSION = "0.6.1"
MODEL_RELEASE = "model-files-v1.1"
MODEL_DIR = Path(os.environ.get("POLIHUMANOS_KOKORO_MODEL_DIR", Path(os.environ.get("LOCALAPPDATA", Path.home())) / "PolihumanosStudio" / "models" / "kokoro-82m-onnx-v1.1")).expanduser().resolve()
ARTIFACTS = {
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


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def main() -> int:
    provider_version = importlib.metadata.version("kokoro-onnx")
    if provider_version != EXPECTED_PROVIDER_VERSION:
        raise RuntimeError(f"Se esperaba kokoro-onnx=={EXPECTED_PROVIDER_VERSION}, se encontró {provider_version}.")

    artifact_report = []
    for name, expected in ARTIFACTS.items():
        path = MODEL_DIR / name
        if not path.exists():
            raise FileNotFoundError(path)
        actual = {"name": name, "path": str(path), "sizeBytes": path.stat().st_size, "sha256": sha256(path), "license": expected["license"], "sourceUrl": expected["sourceUrl"]}
        actual["verified"] = actual["sizeBytes"] == expected["sizeBytes"] and actual["sha256"] == expected["sha256"]
        if not actual["verified"]:
            raise RuntimeError(f"Integridad inválida para {name}: {actual}")
        artifact_report.append(actual)

    import onnxruntime as ort  # type: ignore
    from kokoro_onnx import Kokoro  # type: ignore

    ort.set_default_logger_severity(3)
    engine = Kokoro(str(MODEL_DIR / "kokoro-v1.0.fp16.onnx"), str(MODEL_DIR / "voices-v1.0.bin"))
    voices = engine.get_voices()
    spanish_voices = [voice for voice in ("ef_dora", "em_alex", "em_santa") if voice in voices]
    if len(spanish_voices) != 3:
        raise RuntimeError(f"Faltan voces españolas oficiales: {spanish_voices}")

    manifest = {
        "provider": "kokoro-onnx",
        "providerVersion": provider_version,
        "pythonVersion": platform.python_version(),
        "pythonExecutable": sys.executable,
        "onnxruntimeVersion": ort.__version__,
        "modelRelease": MODEL_RELEASE,
        "modelDirectory": str(MODEL_DIR),
        "modelLicense": "Apache-2.0",
        "runtimeLicense": "MIT",
        "voices": spanish_voices,
        "voiceCount": len(voices),
        "artifacts": artifact_report,
        "verified": True,
    }
    (MODEL_DIR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(json.dumps({"verified": False, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise
