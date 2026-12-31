import { adaptAIVideoPromptToProposal, adaptStructuredScriptToProposal, type DeterministicAdapterOptions } from './aiDirectorAdapter';
import type { AIVideoPromptDefaults } from './aiVideoPlan';
import { validateDirectorProposal } from './aiDirectorValidation';
import type {
  DirectorPlanProposal,
  DirectorValidationIssue,
  DirectorValidationResult,
  ProviderCapability,
} from './aiDirectorContracts';

export type DirectorPlanningMode = 'structured-script' | 'ai-video-prompt' | 'external-proposal' | 'creative-brief';

export type DirectorPlanningState =
  | 'idle'
  | 'editing'
  | 'validating'
  | 'planning'
  | 'awaiting-provider'
  | 'awaiting-human-review'
  | 'validation-failed'
  | 'cancelled';

export interface DirectorPlanningRequest {
  mode: DirectorPlanningMode;
  sourceText: string;
  adapterOptions?: DeterministicAdapterOptions;
  promptDefaults?: AIVideoPromptDefaults;
  externalProposal?: unknown;
  providers?: ProviderCapability[];
}

export interface DirectorPlanningResult {
  requestId?: number;
  mode: DirectorPlanningMode;
  state: DirectorPlanningState;
  sourceText: string;
  proposal?: DirectorPlanProposal;
  validation: DirectorValidationResult<DirectorPlanProposal>;
  message: string;
}

const emptyValidation = (): DirectorValidationResult<DirectorPlanProposal> => ({ ok: false, errors: [], warnings: [] });

const issue = (severity: 'error' | 'warning', code: string, message: string, action: string): DirectorValidationIssue => ({
  severity,
  code,
  path: ['sourceText'],
  message,
  action,
});

const failedResult = (request: DirectorPlanningRequest, message: string, validation: DirectorValidationResult<DirectorPlanProposal>): DirectorPlanningResult => ({
  mode: request.mode,
  state: 'validation-failed',
  sourceText: request.sourceText,
  validation,
  message,
});

const errorResult = (request: DirectorPlanningRequest, code: string, message: string, action: string): DirectorPlanningResult => failedResult(request, message, {
  ok: false,
  errors: [issue('error', code, message, action)],
  warnings: [],
});

const readyResult = (request: DirectorPlanningRequest, proposal: DirectorPlanProposal, validation: DirectorValidationResult<DirectorPlanProposal>): DirectorPlanningResult => ({
  mode: request.mode,
  state: validation.ok ? 'awaiting-human-review' : 'validation-failed',
  sourceText: request.sourceText,
  proposal,
  validation,
  message: validation.ok
    ? 'Propuesta validada y lista para revisión humana; el proyecto no ha sido modificado.'
    : 'La propuesta requiere correcciones antes de poder revisarse como válida.',
});

const promptOptionsFrom = (options: DeterministicAdapterOptions | undefined): Omit<DeterministicAdapterOptions, 'format' | 'targetDurationSeconds' | 'sourceKind' | 'sourceText' | 'title'> => ({
  topic: options?.topic,
  language: options?.language,
  resolution: options?.resolution,
  fps: options?.fps,
  audience: options?.audience,
  narrativeFormat: options?.narrativeFormat,
  visualDirection: options?.visualDirection,
  createdAt: options?.createdAt,
});

const planExternalProposal = (request: DirectorPlanningRequest): DirectorPlanningResult => {
  let candidate = request.externalProposal;
  if (candidate === undefined) {
    try {
      candidate = JSON.parse(request.sourceText) as unknown;
    } catch {
      return errorResult(request, 'EXTERNAL_PROPOSAL_JSON_INVALID', 'La propuesta externa no contiene JSON válido.', 'Corrige el JSON o importa una propuesta con contractVersion 1.0.0.');
    }
  }
  const validation = validateDirectorProposal(candidate);
  if (validation.value && !validation.ok) return { mode: request.mode, state: 'validation-failed', sourceText: request.sourceText, proposal: validation.value, validation, message: 'La propuesta externa requiere correcciones antes de ejecutarse.' };
  return validation.ok && validation.value ? readyResult(request, validation.value, validation) : failedResult(request, 'La propuesta externa no supera la validación de contratos.', validation);
};

const planCreativeBrief = (request: DirectorPlanningRequest): DirectorPlanningResult => {
  if (!request.sourceText.trim()) return errorResult(request, 'INPUT_EMPTY', 'El brief creativo no puede estar vacío.', 'Escribe un brief o utiliza un guion estructurado.');
  const available = (request.providers ?? []).filter((provider) => provider.supports.includes('script-generation') && provider.installed && provider.status === 'available');
  const providerMessage = available.length > 0
    ? 'Hay un proveedor declarado, pero esta fase no ejecuta proveedores generativos.'
    : 'No hay un proveedor generativo disponible para convertir este brief en guion.';
  const warning = issue('warning', 'GENERATION_PROVIDER_REQUIRED', providerMessage, 'Cambia a Guion estructurado o Prompt local, o espera una fase con un adaptador generativo aprobado.');
  return {
    mode: request.mode,
    state: 'awaiting-provider',
    sourceText: request.sourceText,
    validation: { ok: false, errors: [], warnings: [warning] },
    message: `${providerMessage} No se inventarán escenas, datos, diálogos ni assets.`,
  };
};

export function planDirectorInput(request: DirectorPlanningRequest): DirectorPlanningResult {
  if (!request.sourceText.trim() && request.mode !== 'external-proposal') return errorResult(request, 'INPUT_EMPTY', 'La entrada no puede estar vacía.', 'Escribe contenido antes de planificar.');

  try {
    if (request.mode === 'creative-brief') return planCreativeBrief(request);
    if (request.mode === 'external-proposal') return planExternalProposal(request);
    if (request.mode === 'structured-script') {
      const result = adaptStructuredScriptToProposal(request.sourceText, {
        ...request.adapterOptions,
        sourceKind: 'structured-script',
        sourceText: request.sourceText,
      });
      return readyResult(request, result.proposal, result.validation);
    }

    const format = request.adapterOptions?.format === 'portrait' ? 'vertical' : request.adapterOptions?.format;
    const defaults: AIVideoPromptDefaults = request.promptDefaults ?? {
      characterId: 'poli',
      setting: 'office',
      format: format ?? 'vertical',
      duration: request.adapterOptions?.targetDurationSeconds ?? 15,
    };
    const result = adaptAIVideoPromptToProposal(request.sourceText, defaults, promptOptionsFrom(request.adapterOptions));
    return readyResult(request, result.proposal, result.validation);
  } catch (error) {
    return errorResult(request, 'PLANNING_FAILED', error instanceof Error ? error.message : 'No se pudo planificar la entrada.', 'Corrige la entrada o cambia de modo para revisar una propuesta válida.');
  }
}

export interface DirectorPlanningController {
  plan(request: DirectorPlanningRequest): Promise<DirectorPlanningResult>;
  cancel(): void;
}

export const createDirectorPlanningController = (): DirectorPlanningController => {
  let generation = 0;
  return {
    async plan(request) {
      const requestId = ++generation;
      await Promise.resolve();
      const result = planDirectorInput(request);
      if (requestId !== generation) return {
        requestId,
        mode: request.mode,
        state: 'cancelled' as const,
        sourceText: request.sourceText,
        validation: emptyValidation(),
        message: 'La planificación fue descartada porque llegó una entrada más reciente.',
      };
      return { ...result, requestId };
    },
    cancel() {
      generation += 1;
    },
  };
};
