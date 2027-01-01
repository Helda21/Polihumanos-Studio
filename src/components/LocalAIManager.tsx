import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Cpu, Download, RefreshCw, ShieldCheck, WifiOff } from 'lucide-react';
import { formatBytes } from '../lib/audio';
import { activateLocalAIModel, deactivateLocalAIModel, getLocalAIHealth, getLocalAIModels, getLocalAIProviders, requestLocalAIModelInstall, verifyLocalAIModel } from '../lib/localAi';
import type { LocalAIModel, LocalAIProvider, LocalAIStatus } from '../types/localAi';

const providerStateLabel: Record<LocalAIProvider['state'], string> = {
  'not-installed': 'No instalado',
  'requires-model': 'Requiere modelo',
  ready: 'Listo',
  blocked: 'Bloqueado',
  error: 'Error',
};

const modelStateLabel: Record<LocalAIModel['state'], string> = {
  'not-installed': 'No instalado',
  'requires-model': 'Requiere modelo',
  installed: 'Instalado',
  active: 'Activo',
  blocked: 'Bloqueado',
  error: 'Error',
};

export function useLocalAIStatus() {
  const [status, setStatus] = useState<LocalAIStatus>({ connection: 'checking', models: [], providers: [] });
  const [busyModel, setBusyModel] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | undefined>();

  const refresh = useCallback(async () => {
    setStatus((current) => ({ ...current, connection: 'checking', error: undefined }));
    try {
      const [health, modelResponse, providerResponse] = await Promise.all([getLocalAIHealth(), getLocalAIModels(), getLocalAIProviders()]);
      setStatus({ connection: 'online', health, models: modelResponse.models, providers: providerResponse.providers });
    } catch (error) {
      setStatus({ connection: 'offline', models: [], providers: [], error: error instanceof Error ? error.message : 'No se pudo conectar con el motor local.' });
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const modelAction = useCallback(async (model: LocalAIModel, action: 'verify' | 'activate' | 'deactivate' | 'install') => {
    setBusyModel(model.id);
    try {
      setActionMessage(undefined);
      if (action === 'verify') await verifyLocalAIModel(model.id);
      if (action === 'activate') await activateLocalAIModel(model.id);
      if (action === 'deactivate') await deactivateLocalAIModel(model.id);
      if (action === 'install') await requestLocalAIModelInstall(model.id);
      await refresh();
      return undefined;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'La acción del modelo no se completó.';
      setActionMessage(message);
      return message;
    } finally {
      setBusyModel(null);
    }
  }, [refresh]);

  return { status, refresh, modelAction, busyModel, actionMessage };
}

export function LocalAIManager({ status, refresh, modelAction, busyModel, actionMessage }: ReturnType<typeof useLocalAIStatus>) {
  const installedCount = status.models.filter((model) => model.state === 'installed' || model.state === 'active').length;
  return <section className="voice-card local-ai-manager" aria-label="Administrador de inteligencia artificial local">
    <div className="voice-card-header">
      <div><span className="eyebrow">C.1 · motor local</span><h2>Local AI Engine</h2></div>
      <button className="small-icon-btn" title="Actualizar estado del motor" aria-label="Actualizar estado del motor" onClick={() => void refresh()} disabled={status.connection === 'checking'}><RefreshCw size={14} className={status.connection === 'checking' ? 'spin' : undefined} /></button>
    </div>
    <div className="local-ai-health-row">
      <span className={`local-ai-status-dot ${status.connection}`} />
      <strong>{status.connection === 'online' ? 'Motor conectado' : status.connection === 'checking' ? 'Comprobando motor…' : 'Motor desconectado'}</strong>
      <span className="voice-muted">{status.health ? `localhost:${status.health.port} · ${installedCount} modelos locales` : status.error ?? 'Inicia npm.cmd run ai:service para habilitarlo.'}</span>
    </div>
    {status.connection === 'offline' && <div className="local-ai-offline"><WifiOff size={14} /><span>El editor sigue funcionando sin TTS. La generación no se simula mientras el servicio local está apagado.</span></div>}
    {actionMessage && <div className="local-ai-offline"><AlertTriangle size={14} /><span>{actionMessage}</span></div>}
    {status.health && <div className="local-ai-runtime-meta"><span><Cpu size={12} /> {status.health.hardware.cpu || 'CPU no informada'}</span><span><ShieldCheck size={12} /> Solo loopback</span><span>Python {status.health.hardware.pythonVersion}</span></div>}
    {status.models.length > 0 && <div className="local-ai-model-list">{status.models.map((model) => {
      const busy = busyModel === model.id;
      const provider = status.providers.find((item) => item.id === model.provider);
      return <article className="local-ai-model" key={model.id}>
        <div className="local-ai-model-main"><div><strong>{model.name}</strong><small>{model.provider} · {model.version} · {model.license}</small></div><span className={`local-ai-badge ${model.state}`}>{modelStateLabel[model.state]}</span></div>
        <p>{model.message}</p>
        <div className="local-ai-model-meta"><span>{model.languages.join(', ')}</span><span>{formatBytes(model.downloadSizeBytes)} descarga</span><span>{formatBytes(model.diskSpaceBytes)} disco</span><span>{provider ? providerStateLabel[provider.state] : 'Proveedor sin estado'}</span></div>
        <div className="button-row local-ai-model-actions"><button className="btn btn-quiet" disabled={busy || status.connection !== 'online'} onClick={() => void modelAction(model, 'verify')}><CheckCircle2 size={12} /> Verificar</button>{model.state === 'active' ? <button className="btn btn-quiet" disabled={busy} onClick={() => void modelAction(model, 'deactivate')}>Desactivar</button> : <button className="btn btn-quiet" disabled={busy || model.state === 'blocked' || status.connection !== 'online'} onClick={() => void modelAction(model, model.state === 'not-installed' || model.state === 'requires-model' ? 'install' : 'activate')}>{model.state === 'not-installed' || model.state === 'requires-model' ? <><Download size={12} /> Solicitar instalación</> : 'Activar'}</button>}</div>
      </article>;
    })}</div>}
    {status.connection === 'online' && status.models.length === 0 && <div className="voice-empty">El motor respondió, pero no entregó catálogo de modelos.</div>}
    <div className="voice-honest-note"><AlertTriangle size={12} /> Las descargas permanecen bloqueadas hasta recibir autorización explícita; los tamaños aparecen como no verificados cuando la fuente no está local.</div>
  </section>;
}
