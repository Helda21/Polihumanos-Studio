import type { CharacterAsset, ObjectAsset, SceneSetting, SeriesTemplate, VoiceProfile } from '../types/project';

const standingAnchors = [
  { id: 'floor', label: 'Pies / suelo', kind: 'floor' as const, x: 0, y: 0 },
  { id: 'hand-left', label: 'Mano izquierda', kind: 'hand' as const, x: -7, y: -18 },
  { id: 'hand-right', label: 'Mano derecha', kind: 'hand' as const, x: 7, y: -18 },
];
const objectAnchors = [
  { id: 'desk', label: 'Superficie', kind: 'desk' as const, x: 0, y: 0 },
  { id: 'center', label: 'Centro', kind: 'table' as const, x: 0, y: 0 },
];

export const seriesTemplates: SeriesTemplate[] = [
  { id: 'constitution', name: 'Si la Constitución se viviera', description: 'Derechos y ciudadanía en escenas cotidianas.', color: '#10b981', episodes: 8, tone: 'Cercano y pedagógico' },
  { id: 'words', name: 'Palabras que despiertan', description: 'Conceptos que nos ayudan a pensar mejor.', color: '#2563eb', episodes: 4, tone: 'Reflexivo y directo' },
  { id: 'philosophy', name: 'Filosofía para Colombia', description: 'Ideas grandes para conversaciones de hoy.', color: '#eab308', episodes: 6, tone: 'Ensayístico y humano' },
  { id: 'bible', name: 'La Biblia en colombiano', description: 'Lecturas culturales sin dogmatismos.', color: '#f97316', episodes: 3, tone: 'Conversado y respetuoso' },
  { id: 'history', name: 'Historia con IA', description: 'Memoria, contexto y pensamiento histórico.', color: '#8b5cf6', episodes: 5, tone: 'Documental' },
  { id: 'nineties', name: 'Los 90', description: 'Memoria social y cultura de una década.', color: '#ec4899', episodes: 7, tone: 'Nostálgico y crítico' },
  { id: 'economy', name: 'Economía en colombiano', description: 'Economía explicada con ejemplos cercanos.', color: '#14b8a6', episodes: 4, tone: 'Práctico y claro' },
  { id: 'facts', name: '10 datos de Colombia', description: 'Datos que abren nuevas preguntas.', color: '#06b6d4', episodes: 10, tone: 'Ágil y sorprendente' },
  { id: 'presidents', name: 'Presidentes de Colombia', description: 'Historia política con contexto ciudadano.', color: '#6366f1', episodes: 9, tone: 'Analítico' },
  { id: 'memory', name: 'Masacres de Colombia', description: 'Memoria histórica con cuidado, contexto y dignidad.', color: '#ef4444', episodes: 6, tone: 'Documental respetuoso' },
  { id: 'anniversaries', name: 'Efemérides de Colombia', description: 'Fechas para recordar y conversar.', color: '#84cc16', episodes: 12, tone: 'Conmemorativo' },
  { id: 'custom', name: 'Contenido personalizado', description: 'Una plantilla flexible para nuevas ideas.', color: '#94a3b8', episodes: 0, tone: 'A definir' },
];

export const characterLibrary: CharacterAsset[] = [
  { id: 'citizen', name: 'El ciudadano', role: 'Ciudadanía cotidiana', description: 'Joven colombiano, curioso y persistente.', accent: '#10b981', skin: '#a96f4d', clothing: '#237b67', defaultExpression: 'concerned', defaultMotion: 'breathe', tags: ['derechos', 'calle', 'comunidad'], anchors: standingAnchors },
  { id: 'politician', name: 'El político', role: 'Instituciones y poder', description: 'Funcionario formal, sin filiación partidista.', accent: '#2563eb', skin: '#d29a71', clothing: '#1e2c48', defaultExpression: 'neutral', defaultMotion: 'breathe', tags: ['instituciones', 'debate', 'gobierno'], anchors: standingAnchors },
  { id: 'student', name: 'La estudiante', role: 'Educación y juventud', description: 'Aprendiz activa, con libros y preguntas.', accent: '#eab308', skin: '#8e5c43', clothing: '#f2b84b', defaultExpression: 'happy', defaultMotion: 'read', tags: ['educación', 'juventud', 'curiosidad'], anchors: standingAnchors },
  { id: 'entrepreneur', name: 'El empresario', role: 'Trabajo y organizaciones', description: 'Constructor de soluciones y equipos.', accent: '#14b8a6', skin: '#bc7b55', clothing: '#dce6f2', defaultExpression: 'neutral', defaultMotion: 'point', tags: ['economía', 'trabajo', 'empresas'], anchors: standingAnchors },
  { id: 'philosopher', name: 'El filósofo', role: 'Pensamiento crítico', description: 'Mayor, observador y preguntón.', accent: '#8b5cf6', skin: '#c79370', clothing: '#6d4c69', defaultExpression: 'confused', defaultMotion: 'think', tags: ['ideas', 'reflexión', 'historia'], anchors: standingAnchors },
  { id: 'poli', name: 'Poli Pro', role: 'Guardián del conocimiento', description: 'Robot humanoide articulado con circuitos, núcleo energético y gestos de acompañamiento.', accent: '#174DA4', skin: '#F8F7F2', clothing: '#F8F7F2', defaultExpression: 'happy', defaultMotion: 'breathe', tags: ['mascota', 'conocimiento', 'presentación'], variant: 'pro', visualBounds: { x: 13, y: -17, width: 94, height: 194 }, pivot: { x: 60, y: 169 }, renderScale: .24, anchors: standingAnchors },
  { id: 'poli-mini', name: 'Poli Mini', role: 'Iconografía y reacciones', description: 'Versión compacta de Poli 2.0 para etiquetas, tarjetas y respuestas rápidas.', accent: '#174DA4', skin: '#F8F7F2', clothing: '#F8F7F2', defaultExpression: 'happy', defaultMotion: 'breathe', tags: ['mascota', 'mini', 'reacción'], variant: 'mini', visualBounds: { x: 28, y: 44, width: 64, height: 130 }, pivot: { x: 60, y: 169 }, renderScale: .24, anchors: standingAnchors },
];

export const objectLibrary: ObjectAsset[] = [
  { id: 'papers', name: 'Documentos', category: 'Utilería', description: 'Pila de solicitudes y expedientes.', accent: '#f8fafc', anchors: objectAnchors },
  { id: 'clock', name: 'Reloj', category: 'Tiempo', description: 'Reloj de pared para marcar espera.', accent: '#eab308', anchors: objectAnchors },
  { id: 'calendar', name: 'Calendario', category: 'Tiempo', description: 'Calendario que avanza en la escena.', accent: '#ef4444', anchors: objectAnchors },
  { id: 'constitution', name: 'Constitución', category: 'Educación', description: 'Libro visual de la Constitución Política.', accent: '#2563eb', anchors: objectAnchors },
  { id: 'desk', name: 'Escritorio', category: 'Mobiliario', description: 'Superficie para oficina o estudio.', accent: '#8b5e3c', anchors: objectAnchors },
  { id: 'book', name: 'Libro', category: 'Educación', description: 'Libro abierto para escenas educativas.', accent: '#8b5cf6', anchors: objectAnchors },
  { id: 'laptop', name: 'Computador', category: 'Tecnología', description: 'Portátil para trabajar o investigar.', accent: '#64748b', anchors: objectAnchors },
  { id: 'chart', name: 'Gráfico', category: 'Datos', description: 'Gráfico de barras animado.', accent: '#10b981', anchors: objectAnchors },
  { id: 'flag', name: 'Bandera', category: 'Identidad', description: 'Bandera colombiana estilizada.', accent: '#eab308', anchors: objectAnchors },
  { id: 'speech', name: 'Globo de diálogo', category: 'Narrativa', description: 'Burbuja para diálogo de personaje.', accent: '#f8fafc', anchors: objectAnchors },
  { id: 'power', name: 'Organizaci\u00f3n del poder', category: 'Educaci\u00f3n', description: 'Diagrama esquem\u00e1tico de tres ramas: Ejecutivo, Judicial y Legislativo.', accent: '#10b981', anchors: objectAnchors },
];

export const voiceProfileLibrary: VoiceProfile[] = [
  { id: 'voice-poli-local', name: 'Poli · voz local', provider: 'local-kokoro', voiceId: 'em_alex', language: 'es', accent: 'Latinoamericano por verificar', speed: 1, volume: 1, license: 'kokoro-onnx 0.6.1 MIT; modelo y voces Kokoro-82M Apache-2.0; verificado localmente.', characterId: 'poli' },
  { id: 'voice-narrator-local', name: 'Narrador · voz local', provider: 'local-kokoro', voiceId: 'ef_dora', language: 'es', accent: 'Acento por verificar', speed: 1, volume: 1, license: 'kokoro-onnx 0.6.1 MIT; modelo y voces Kokoro-82M Apache-2.0; verificado localmente.', characterId: 'citizen' },
  { id: 'voice-narradora-local', name: 'Narradora · voz local', provider: 'local-kokoro', voiceId: 'ef_dora', language: 'es', accent: 'Acento por verificar', speed: 1, volume: 1, license: 'kokoro-onnx 0.6.1 MIT; modelo y voces Kokoro-82M Apache-2.0; verificado localmente.' },
  { id: 'voice-ciudadano-local', name: 'Ciudadano · voz local', provider: 'local-kokoro', voiceId: 'em_santa', language: 'es', accent: 'Acento por verificar', speed: 1, volume: 1, license: 'kokoro-onnx 0.6.1 MIT; modelo y voces Kokoro-82M Apache-2.0; verificado localmente.', characterId: 'citizen' },
  { id: 'voice-funcionario-local', name: 'Funcionario · voz local', provider: 'local-kokoro', voiceId: 'em_alex', language: 'es', accent: 'Acento por verificar', speed: .96, volume: 1, license: 'kokoro-onnx 0.6.1 MIT; modelo y voces Kokoro-82M Apache-2.0; verificado localmente.' },
  { id: 'voice-estudiante-local', name: 'Estudiante · voz local', provider: 'local-kokoro', voiceId: 'ef_dora', language: 'es', accent: 'Acento por verificar', speed: 1.04, volume: 1, license: 'kokoro-onnx 0.6.1 MIT; modelo y voces Kokoro-82M Apache-2.0; verificado localmente.', characterId: 'student' },
  { id: 'voice-empresario-local', name: 'Empresario · voz local', provider: 'local-kokoro', voiceId: 'em_santa', language: 'es', accent: 'Acento por verificar', speed: 1, volume: 1, license: 'kokoro-onnx 0.6.1 MIT; modelo y voces Kokoro-82M Apache-2.0; verificado localmente.', characterId: 'entrepreneur' },
  { id: 'voice-filosofo-local', name: 'Filósofo · voz local', provider: 'local-kokoro', voiceId: 'em_alex', language: 'es', accent: 'Acento por verificar', speed: .92, volume: 1, license: 'kokoro-onnx 0.6.1 MIT; modelo y voces Kokoro-82M Apache-2.0; verificado localmente.', characterId: 'philosopher' },
  { id: 'voice-personal', name: 'Mi propia voz', provider: 'custom', voiceId: 'microphone', language: 'es', accent: 'Grabación personal', speed: 1, volume: 1, license: 'Grabación personal; requiere consentimiento y archivo local.' },
];

export const sceneSettings: Array<{ id: SceneSetting; name: string; detail: string; color: string }> = [
  { id: 'office', name: 'Oficina pública', detail: 'Mostrador, archivo y atención ciudadana.', color: '#203642' },
  { id: 'congress', name: 'Congreso', detail: 'Institución y debate democrático.', color: '#342f4e' },
  { id: 'street', name: 'Calle colombiana', detail: 'Ciudad, tránsito y conversación.', color: '#334155' },
  { id: 'home', name: 'Casa', detail: 'Espacio íntimo para explicar ideas.', color: '#5c4636' },
  { id: 'university', name: 'Universidad', detail: 'Aula, estudiantes y pensamiento.', color: '#324b44' },
  { id: 'park', name: 'Parque', detail: 'Ciudadanía en el espacio común.', color: '#315446' },
  { id: 'tribunal', name: 'Tribunal de justicia', detail: 'Columnas, justicia y derechos.', color: '#403c48' },
  { id: 'newsroom', name: 'Estudio de noticias', detail: 'Datos, titulares y contexto.', color: '#1b334c' },
];
