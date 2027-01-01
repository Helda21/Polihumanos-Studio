import { z } from 'zod';
import {
  directorPlanProposalSchema,
  type DirectorAssetRequirement,
  type DirectorPlanProposal,
  type DirectorValidationIssue,
  type DirectorValidationResult,
  type ProviderCapabilityKind,
} from './aiDirectorContracts';

const EPSILON = 0.000001;

const zodIssues = (error: z.ZodError): DirectorValidationIssue[] => error.issues.map((issue) => ({
  severity: 'error',
  code: 'SCHEMA_INVALID',
  path: issue.path.map((part): string | number => typeof part === 'number' ? part : String(part)),
  message: issue.message,
  action: 'Corrige el campo indicado y vuelve a validar la propuesta.',
}));

const requiredCapabilityFor = (requirement: DirectorAssetRequirement): ProviderCapabilityKind | undefined => {
  if (requirement.role === 'voice' || requirement.kind === 'voice') return 'text-to-speech';
  if (requirement.kind === 'image' || requirement.kind === 'graphic') return 'image-generation';
  if (requirement.kind === 'video') return 'video-generation';
  return undefined;
};

const addIssue = (target: DirectorValidationIssue[], code: string, path: Array<string | number>, message: string, action: string) => {
  target.push({ severity: 'error', code, path, message, action });
};

const addWarning = (target: DirectorValidationIssue[], code: string, path: Array<string | number>, message: string, action: string) => {
  target.push({ severity: 'warning', code, path, message, action });
};

const registerUniqueIds = (proposal: DirectorPlanProposal, errors: DirectorValidationIssue[]) => {
  const seen = new Map<string, string>();
  const collections: Array<[string, Array<{ id: string }>]> = [
    ['scenes', proposal.scenes],
    ['narration', proposal.narration],
    ['assetRequirements', proposal.assetRequirements],
    ['transitions', proposal.transitions],
    ['providers', proposal.providers],
    ['provenance', proposal.provenance],
    ['subtitleRequirement', [proposal.subtitleRequirement]],
  ];
  collections.forEach(([collection, values]) => values.forEach((value, index) => {
    const path = `${collection}.${index}.id`;
    const previous = seen.get(value.id);
    if (previous) addIssue(errors, 'DUPLICATE_IDENTIFIER', [collection, index, 'id'], `El identificador ${value.id} ya fue utilizado en ${previous}.`, 'Asigna identificadores estables y únicos dentro de toda la propuesta.');
    else seen.set(value.id, path);
  }));
};

const validateSceneTimeline = (proposal: DirectorPlanProposal, errors: DirectorValidationIssue[]) => {
  const orderedScenes = [...proposal.scenes].sort((left, right) => left.sequence - right.sequence);
  orderedScenes.forEach((scene, index) => {
    const path: Array<string | number> = ['scenes', proposal.scenes.indexOf(scene)];
    if (scene.sequence !== index + 1) addIssue(errors, 'SCENE_SEQUENCE_INVALID', [...path, 'sequence'], 'Las escenas deben tener una secuencia única y consecutiva.', 'Reordena las escenas comenzando en 1.');
    if (scene.end <= scene.start) addIssue(errors, 'SCENE_DURATION_INVALID', [...path, 'end'], 'El final de una escena debe ser posterior a su inicio.', 'Corrige los límites temporales de la escena.');
    if (index === 0 && Math.abs(scene.start) > EPSILON) addIssue(errors, 'SCENE_START_INVALID', [...path, 'start'], 'La primera escena debe comenzar en 0 segundos.', 'Establece start=0 para la primera escena.');
    const previous = orderedScenes[index - 1];
    if (previous && Math.abs(scene.start - previous.end) > EPSILON) addIssue(errors, 'SCENE_GAP_OR_OVERLAP', [...path, 'start'], 'Las escenas deben ser contiguas y no pueden solaparse en la propuesta base.', 'Ajusta start para que coincida con el end de la escena anterior.');
    if (scene.end > proposal.output.targetDurationSeconds + EPSILON) addIssue(errors, 'SCENE_OUTSIDE_OUTPUT', [...path, 'end'], 'La escena termina después de la duración de salida declarada.', 'Amplía la duración de salida o reduce el rango de la escena.');
  });
};

const validateCrossReferences = (proposal: DirectorPlanProposal, errors: DirectorValidationIssue[]) => {
  const sceneIds = new Set(proposal.scenes.map((scene) => scene.id));
  const narrationById = new Map(proposal.narration.map((segment) => [segment.id, segment]));
  const assetIds = new Set(proposal.assetRequirements.map((asset) => asset.id));
  const scenesById = new Map(proposal.scenes.map((scene) => [scene.id, scene]));
  proposal.narration.forEach((segment, index) => {
    if (!sceneIds.has(segment.sceneId)) addIssue(errors, 'NARRATION_SCENE_REFERENCE_INVALID', ['narration', index, 'sceneId'], `La narración referencia una escena inexistente: ${segment.sceneId}.`, 'Usa el id de una escena presente en la propuesta.');
  });
  proposal.scenes.forEach((scene, sceneIndex) => {
    scene.narrationSegmentIds.forEach((segmentId) => {
      const segment = narrationById.get(segmentId);
      if (!segment) addIssue(errors, 'SCENE_NARRATION_REFERENCE_INVALID', ['scenes', sceneIndex, 'narrationSegmentIds'], `La escena referencia una narración inexistente: ${segmentId}.`, 'Elimina la referencia o añade el segmento correspondiente.');
      else if (segment.sceneId !== scene.id) addIssue(errors, 'NARRATION_SCENE_MISMATCH', ['scenes', sceneIndex, 'narrationSegmentIds'], `El segmento ${segmentId} pertenece a otra escena.`, 'Mantén las referencias de narración dentro de su escena.');
    });
    scene.assetRequirementIds.forEach((assetId) => {
      if (!assetIds.has(assetId)) addIssue(errors, 'SCENE_ASSET_REFERENCE_INVALID', ['scenes', sceneIndex, 'assetRequirementIds'], `La escena referencia un requisito de asset inexistente: ${assetId}.`, 'Añade el requisito o elimina la referencia.');
    });
  });
  proposal.assetRequirements.forEach((asset, assetIndex) => {
    if (!asset.sceneId) return;
    const scene = scenesById.get(asset.sceneId);
    if (!scene) {
      addIssue(errors, 'ASSET_SCENE_REFERENCE_INVALID', ['assetRequirements', assetIndex, 'sceneId'], `El asset ${asset.id} referencia una escena inexistente: ${asset.sceneId}.`, 'Usa el id de una escena presente en la propuesta.');
      return;
    }
    if (!scene.assetRequirementIds.includes(asset.id)) addIssue(errors, 'ASSET_SCENE_MEMBERSHIP_INVALID', ['assetRequirements', assetIndex, 'sceneId'], `El asset ${asset.id} no está incluido en assetRequirementIds de ${scene.id}.`, 'Mantén la asociación bidireccional entre escena y requisito.');
  });
  proposal.subtitleRequirement.sourceNarrationIds.forEach((segmentId, index) => {
    if (!narrationById.has(segmentId)) addIssue(errors, 'SUBTITLE_NARRATION_REFERENCE_INVALID', ['subtitleRequirement', 'sourceNarrationIds', index], `Los subtítulos referencian una narración inexistente: ${segmentId}.`, 'Usa ids de segmentos de narración válidos.');
  });
  proposal.transitions.forEach((transition, index) => {
    if (!sceneIds.has(transition.sceneId)) addIssue(errors, 'TRANSITION_SCENE_REFERENCE_INVALID', ['transitions', index, 'sceneId'], `La transición referencia una escena inexistente: ${transition.sceneId}.`, 'Usa el id de una escena presente en la propuesta.');
  });
};

const validateAssetRequirements = (proposal: DirectorPlanProposal, errors: DirectorValidationIssue[], warnings: DirectorValidationIssue[]) => {
  const providers = new Map(proposal.providers.map((provider) => [provider.id, provider]));
  proposal.assetRequirements.forEach((requirement, index) => {
    const path: Array<string | number> = ['assetRequirements', index];
    const resolved = requirement.status === 'available' || requirement.status === 'ready';
    if (resolved && !requirement.resolvedAssetId) addIssue(errors, 'ASSET_RESOLUTION_MISSING', [...path, 'resolvedAssetId'], `El requisito ${requirement.id} está disponible pero no tiene resolvedAssetId.`, 'Asocia el asset estable que resolvió el requisito.');
    if (requirement.requestedSource === 'existing-local' && !requirement.requestedAssetId && !requirement.resolvedAssetId) {
      if (requirement.required) addIssue(errors, 'ASSET_REQUEST_REFERENCE_MISSING', [...path, 'requestedAssetId'], `El requisito ${requirement.id} solicita un asset local sin referencia.`, 'Indica requestedAssetId o marca el recurso como pendiente de importación.');
      else addWarning(warnings, 'ASSET_REQUEST_REFERENCE_MISSING', [...path, 'requestedAssetId'], `El requisito opcional ${requirement.id} aún no tiene una referencia local.`, 'Puedes resolverlo antes de renderizar o mantener un placeholder.');
    }
    if (requirement.required && requirement.status !== 'available' && requirement.status !== 'ready') {
      addIssue(errors, 'REQUIRED_ASSET_UNAVAILABLE', [...path, 'status'], `El asset requerido ${requirement.id} está en estado ${requirement.status}.`, 'Resuelve el asset o declara la propuesta como bloqueada.');
    } else if (!requirement.required && requirement.status !== 'available' && requirement.status !== 'ready') {
      addWarning(warnings, 'OPTIONAL_ASSET_UNAVAILABLE', [...path, 'status'], `El asset opcional ${requirement.id} está en estado ${requirement.status}.`, 'Puedes continuar con un placeholder o resolver el recurso antes de renderizar.');
    }
    if (requirement.requestedSource === 'provider') {
      if (!requirement.providerId) {
        addIssue(errors, 'ASSET_PROVIDER_MISSING', [...path, 'providerId'], `El requisito ${requirement.id} solicita un proveedor sin providerId.`, 'Declara el proveedor requerido o cambia la fuente del asset.');
        return;
      }
      const provider = providers.get(requirement.providerId);
      if (!provider) {
        addIssue(errors, 'ASSET_PROVIDER_REFERENCE_INVALID', [...path, 'providerId'], `El proveedor ${requirement.providerId} no existe en la propuesta.`, 'Añade la capability del proveedor o corrige el id.');
        return;
      }
      const capability = requiredCapabilityFor(requirement);
      if (capability && !provider.supports.includes(capability)) addIssue(errors, 'PROVIDER_CAPABILITY_INCOMPATIBLE', [...path, 'providerId'], `El proveedor ${provider.id} no ofrece ${capability} para ${requirement.id}.`, 'Selecciona un proveedor compatible o cambia el requisito.');
      if (!provider.installed || provider.status !== 'available') {
        const message = `El proveedor ${provider.id} no está disponible (${provider.status}).`;
        if (requirement.required) addIssue(errors, 'REQUIRED_PROVIDER_UNAVAILABLE', [...path, 'providerId'], message, 'Instala/activa el proveedor autorizado o marca el recurso como pendiente.');
        else addWarning(warnings, 'OPTIONAL_PROVIDER_UNAVAILABLE', [...path, 'providerId'], message, 'Mantén el placeholder o resuelve el proveedor antes de renderizar.');
      }
    }
  });
};

export const validateDirectorProposal = (input: unknown): DirectorValidationResult<DirectorPlanProposal> => {
  const parsed = directorPlanProposalSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: zodIssues(parsed.error), warnings: [] };
  const errors: DirectorValidationIssue[] = [];
  const warnings: DirectorValidationIssue[] = [];
  registerUniqueIds(parsed.data, errors);
  validateSceneTimeline(parsed.data, errors);
  validateCrossReferences(parsed.data, errors);
  validateAssetRequirements(parsed.data, errors, warnings);
  // The parsed value remains available to read-only orchestration layers even when
  // readiness errors exist. Callers that execute or import a proposal must still
  // require `ok`; D6B.3 uses this value only to expose explicit pending resources.
  return { ok: errors.length === 0, errors, warnings, value: parsed.data };
};
