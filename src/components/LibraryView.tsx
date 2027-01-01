import { useState } from 'react';
import { Box, HardDrive, Image, Users } from 'lucide-react';
import { characterLibrary, objectLibrary, sceneSettings, seriesTemplates } from '../data/library';
import { CharacterSvg } from './CharacterSvg';
import { MediaVault } from './MediaVault';
import { useStudioStore } from '../store/useStudioStore';

type LibraryTab = 'characters' | 'scenes' | 'objects' | 'series' | 'multimedia';

export function LibraryView() {
  const [tab, setTab] = useState<LibraryTab>('characters');
  const { setView, showNotice } = useStudioStore();
  return <div className="library-page">
    <div className="page-header"><div><div className="eyebrow">Sistema reusable</div><h1>Biblioteca creativa<span className="accent-dot">.</span></h1><p className="page-description">Personajes, escenarios, objetos y multimedia local para construir una identidad visual consistente entre episodios.</p></div><div className="button-row"><button className="btn btn-secondary" onClick={() => setTab('multimedia')}>Importar recurso</button><button className="btn btn-primary" onClick={() => { setView('editor'); showNotice('Usa Personajes en la Biblioteca del editor para añadir un personaje.'); }}>Crear personaje</button></div></div>
    <div className="library-tabs">{([['characters', 'Personajes', Users], ['scenes', 'Escenarios', Image], ['objects', 'Objetos', Box], ['series', 'Series', Image], ['multimedia', 'Multimedia', HardDrive]] as const).map(([id, label, Icon]) => <button className={`library-tab ${tab === id ? 'active' : ''}`} key={id} onClick={() => setTab(id)}><Icon size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />{label}</button>)}</div>
    {tab === 'multimedia' && <MediaVault />}
    {tab === 'characters' && <div className="library-grid">{characterLibrary.map((character) => <article className="library-asset" key={character.id}><div className="library-asset-visual"><svg viewBox="0 0 120 180"><CharacterSvg character={character} motion="breathe" /></svg></div><h3>{character.name}</h3><p>{character.description}</p><div className="library-tags">{character.tags.map((tag) => <span className="library-tag" key={tag}>{tag}</span>)}</div></article>)}</div>}
    {tab === 'scenes' && <div className="library-grid">{sceneSettings.map((setting) => <article className="library-asset" key={setting.id}><div className="library-asset-visual"><div className="scene-swatch" style={{ background: `linear-gradient(155deg, ${setting.color}, #10171d)` }}><span>{setting.name.split(' ').map((word) => word[0]).join('').slice(0, 3)}</span></div></div><h3>{setting.name}</h3><p>{setting.detail}</p><div className="library-tags"><span className="library-tag">SVG editable</span><span className="library-tag">MVP</span></div></article>)}</div>}
    {tab === 'objects' && <div className="library-grid">{objectLibrary.map((object) => <article className="library-asset" key={object.id}><div className="library-asset-visual"><div className="object-large" style={{ borderColor: object.accent, color: object.accent }}><span>{object.name.slice(0, 2).toUpperCase()}</span></div></div><h3>{object.name}</h3><p>{object.description}</p><div className="library-tags"><span className="library-tag">{object.category}</span><span className="library-tag">Animable</span></div></article>)}</div>}
    {tab === 'series' && <div className="series-library-grid">{seriesTemplates.map((series) => <article className="series-library-card" key={series.id} style={{ '--series-color': series.color } as React.CSSProperties}><span className="series-marker" /><div><span className="series-card-title">{series.name}</span><p>{series.description}</p><div className="series-library-meta"><span>{series.tone}</span><span>{series.episodes ? `${series.episodes} episodios` : 'Flexible'}</span></div></div></article>)}</div>}
  </div>;
}
