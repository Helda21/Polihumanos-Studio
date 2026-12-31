# Lip Sync — estado de implementación

La versión 0.3.3 implementa lip-sync 2.0 inicial por amplitud suavizada: `characterId`, `instanceId` y waveform se resuelven por pista, y preview/Remotion comparten funciones deterministas que abren la boca en tres estados sólo durante el clip asociado. El comportamiento añade parpadeo, leve inclinación de cabeza y gesto durante habla; los personajes no asignados permanecen quietos. No es sincronización exacta por fonemas ni visemas.

El siguiente paso C.5 debe:

1. calibrar sensibilidad y detección de silencios por material;
2. suavizar transiciones en clips con waveform irregular;
3. conservar la asociación por `characterId` o `instanceId`;
4. mantener la misma función durante preview y Remotion;
5. separar explícitamente amplitud de futuros visemas fonéticos.

Un asset sin amplitud inspeccionable no anima personajes. La UI debe describir esta capacidad como lip-sync inicial por amplitud, nunca como sincronización fonética.
