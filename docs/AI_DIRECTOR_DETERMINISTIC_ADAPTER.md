# AI Director Deterministic Adapter — Phase 6B.1

## Entry points

Implementation: `src/lib/aiDirectorAdapter.ts`

```ts
adaptStructuredScriptToProposal(source, options?)
adaptAIVideoPromptToProposal(prompt, defaults, options?)
```

Both return:

```ts
{
  proposal: DirectorPlanProposal;
  validation: DirectorValidationResult<DirectorPlanProposal>;
}
```

## Structured script path

`adaptStructuredScriptToProposal()` calls the existing
`parseStructuredScript()` implementation. It preserves:

- exact source text;
- scene order and titles;
- scene settings;
- speaker names;
- dialogue/narration text;
- deterministic scene and narration relationships.

It estimates scene duration with the same deterministic word-based baseline
used by the current Director IA planning path. This is a proposal estimate, not
audio alignment. Real narration timing remains a later orchestration concern.

The adapter generates:

- one proposal scene per parsed scene;
- one narration segment per parsed script line;
- phrase-duration subtitle requirements;
- cut/fade transition requirements;
- a deterministic-parser provider capability;
- deterministic provenance with an input hash.

No assets are invented. The proposal may later add explicit requirements from a
reviewed asset catalog.

## Prompt path

`adaptAIVideoPromptToProposal()` calls the existing
`parseAIVideoPrompt()` and then passes its deterministic script result through
the same structured-script conversion. The original prompt is retained in the
creative brief as `sourceText`; the derived narration remains separate.

The provenance origin remains `deterministic`, and the adapter never labels the
result as LLM-generated.

## Determinism

Stable FNV-1a-derived identifiers are calculated from source/options. With the
same input and options, the adapter produces the same proposal ID, scene IDs,
narration IDs, transition IDs, input hash and data structure. A timestamp is
optional; callers that need reproducible output should omit it or provide a
fixed value.

## Safety boundary

The adapter is pure project-authoring logic:

- it does not import or call `useStudioStore`;
- it does not call `localAi.ts`;
- it does not request camera, microphone or screen permissions;
- it does not write localStorage, IndexedDB or files;
- it does not invoke Remotion or a provider;
- it rejects empty input instead of inventing narration.

Applying a validated proposal to a Studio project remains a future transaction
step. This separation protects current Director IA and AI Video Studio behavior.

## Compatibility tests

`src/lib/aiDirectorAdapter.test.ts` verifies:

- structured script conversion and exact dialogue preservation;
- horizontal and square output mapping;
- stable identical output for identical input/options;
- prompt adapter behavior and deterministic provenance;
- explicit rejection of empty input.
