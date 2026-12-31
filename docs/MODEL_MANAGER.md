# Model Manager — v0.3.3

El Model Manager presenta dos entradas de producto:

| Modelo | Proveedor | Voces evaluadas | Licencia declarada | Estado inicial |
| --- | --- | --- | --- | --- |
| Kokoro-82M ONNX v1.0 | `local-kokoro` | `ef_dora`, `em_alex`, `em_santa` | Apache-2.0 del modelo; revisar dependencias | Bloqueado con Python 3.14 |
| Piper voz española local | `local-piper` | depende del modelo instalado | GPL-3.0 del motor + licencia individual | No instalado |

El tamaño de descarga y el espacio en disco aparecen como `no verificado` cuando no existe una manifest local. No se inventan cifras ni se descargan archivos desde el navegador. La acción de instalación está protegida por autorización explícita y, en esta entrega, devuelve instrucciones para una instalación manual.

## Estados

- `No instalado`: falta el runtime o el ejecutable.
- `Requiere modelo`: el runtime existe, pero falta la voz/modelo local.
- `Instalado`: el modelo está localizado.
- `Activo`: el proveedor está seleccionado para generación.
- `Bloqueado`: hay una incompatibilidad conocida, como Python 3.14 para Kokoro Python.
- `Error`: la verificación produjo un fallo.

Fuentes oficiales para revisión de licencias y voces:

- [Kokoro](https://github.com/hexgrad/kokoro)
- [Kokoro-82M model card](https://huggingface.co/hexgrad/Kokoro-82M)
- [Piper](https://github.com/OHF-Voice/piper1-gpl)
- [Piper voice documentation](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/VOICES.md)
- [Piper licensing](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md)

No se afirma que `ef_dora`, `em_alex`, `em_santa` o una voz Piper tengan acento colombiano sin una prueba auditiva y documentación de la voz correspondiente.
