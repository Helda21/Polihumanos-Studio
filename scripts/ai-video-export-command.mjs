const typescriptLoader = 'tsx/esm';

export const buildRenderProjectArgs = (renderProjectPath, snapshotPath, outputPath) => [
  '--import',
  typescriptLoader,
  renderProjectPath,
  snapshotPath,
  outputPath,
];
