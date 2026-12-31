# Integración de IA

## Estado actual

Director IA funciona en modo **demo local y determinista**. Divide un guion en frases, asigna escenarios y crea elementos de texto/subtítulos. No envía el guion a Internet y no requiere API key.

El usuario puede importar un JSON generado por otro sistema; el archivo se valida y, si es `0.1.0`, se migra a `0.2.0` antes de entrar al store.

## Constitution Engine

`src/data/constitution.ts` separa:

- `literalText`: texto constitucional;
- `selectedFragments`: fragmentos usados en pantalla;
- `citizenExplanation`: explicación editorial en lenguaje claro;
- `sourceUrl`, `sourceName`, `consultedAt` y `status`.

El demo usa el Artículo 23 de la Constitución Política de Colombia como fuente verificada. El texto literal no se genera con IA ni se mezcla con la explicación. Las plantillas visuales son datos editoriales (`open-book`, `legal-card`, `highlighted-fragment`, `comparison`, `colombian`, `question`).

## Arquitectura prevista

```text
DirectorView / Constitution Engine
             ↓
       AIProviderAdapter
        ├── DemoProvider
        ├── OpenAIProvider
        ├── GeminiProvider
        └── LocalModelProvider
             ↓ respuesta JSON no confiable
        ProjectSchema (Zod)
             ↓
        Project / Editor / Remotion
```

## Contrato de adaptador

```ts
interface AiDirectorProvider {
  id: string;
  label: string;
  generatePlan(input: {
    script: string;
    series: string;
    constraints: { duration: number; format: string; language: string };
  }): Promise<unknown>;
}
```

El proveedor debe devolver datos sin confianza. El servidor debe validar assets, acotar duraciones, normalizar expresiones y registrar proveedor, versión de prompt y fecha.

## Seguridad y responsabilidad

- Las claves van en variables de entorno del servidor, nunca en `VITE_*` ni en el bundle.
- No se generan voces que suplanten a personas reales sin autorización.
- Para memoria, violencia histórica y asuntos legales se requiere revisión humana y conservación de fuentes/contexto.
- La explicación editorial no debe presentarse como cita literal.

## TTS local v0.3.3

`scripts/local-ai-service.py` separa el frontend de los proveedores Kokoro/Piper, produce un job y entrega WAV o MP3 sólo después de comprobar duración, tamaño, pico y silencio. El cliente lo asocia a `audioAssets` y `audioTracks`; Remotion mezcla fuentes reales. El parser de Director es determinista y la cola procesa líneas una a una con reintentos. OpenAI TTS, ElevenLabs y Google siguen deshabilitados sin configuración explícita y claves server-side.
