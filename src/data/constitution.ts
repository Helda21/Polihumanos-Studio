import type { ConstitutionArticle } from '../types/project';

export const article23: ConstitutionArticle = {
  id: 'col-constitution-23',
  articleNumber: 23,
  editorialTitle: 'Derecho de petición',
  literalText: 'Toda persona tiene derecho a presentar peticiones respetuosas a las autoridades por motivos de interés general o particular y a obtener pronta resolución. El legislador podrá reglamentar su ejercicio ante organizaciones privadas para garantizar los derechos fundamentales.',
  selectedFragments: [
    { id: 'fragment-23-1', text: 'Toda persona tiene derecho a presentar peticiones respetuosas a las autoridades', emphasis: ['Toda persona', 'peticiones respetuosas'] },
    { id: 'fragment-23-2', text: 'y a obtener pronta resolución.', emphasis: ['pronta resolución'] },
  ],
  citizenExplanation: 'Puedes presentar una solicitud respetuosa ante una autoridad por un asunto general o personal y tienes derecho a recibir una respuesta pronta. Eso no significa que la respuesta tenga que darte la razón: debe resolver tu petición de fondo.',
  legalContext: 'El derecho de petición es un derecho fundamental de aplicación inmediata. Sus condiciones y procedimientos se desarrollan en la legislación vigente.',
  sourceName: 'Departamento Administrativo de la Función Pública · Gestor Normativo',
  sourceUrl: 'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=4125',
  consultedAt: '2026-11-17',
  verificationStatus: 'verified',
  modificationNote: 'Registro verificado contra la publicación oficial consultada. Revisar vigencia antes de publicar nuevas piezas.',
};

export const constitutionArticles: ConstitutionArticle[] = [article23];

export const constitutionTemplates = [
  { id: 'open-book', name: 'Libro constitucional abierto', description: 'Texto literal dentro de una página editorial.', icon: 'BOOK' },
  { id: 'legal-card', name: 'Tarjeta jurídica editorial', description: 'Artículo, título y fuente en una composición compacta.', icon: 'ART' },
  { id: 'highlighted-fragment', name: 'Fragmento resaltado', description: 'Una oración con palabras clave marcadas.', icon: 'KEY' },
  { id: 'comparison', name: 'Derecho y realidad', description: 'Dos columnas para contrastar norma y experiencia.', icon: 'VS' },
  { id: 'colombiano', name: 'En colombiano', description: 'Paráfrasis ciudadana con etiqueta visible.', icon: 'CLARO' },
  { id: 'question', name: 'Pregunta ciudadana', description: 'Gancho visual para abrir una escena.', icon: '?' },
];
