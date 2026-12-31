import { Composition, registerRoot } from 'remotion';
import { PolihumanosCleanComposition, PolihumanosComposition } from './PolihumanosComposition';
import { MediaEngineDemoComposition, type MediaEngineDemoProps } from './MediaEngineDemoComposition';
import { demoProject } from '../data/demoProject';
import { poli20PresentationProject } from '../data/poli20Project';
import type { Project } from '../types/project';

const calculateProjectMetadata = ({ props }: { props: Record<string, unknown> }) => {
  const project = props.project as Project;
  return {
    durationInFrames: Math.ceil(project.duration * project.fps),
    fps: project.fps,
    width: project.resolution.width,
    height: project.resolution.height,
  };
};

const calculateMediaDemoMetadata = ({ props }: { props: Record<string, unknown> }) => {
  const demo = props as unknown as MediaEngineDemoProps;
  return { durationInFrames: Math.ceil((demo.durationInSeconds ?? 6) * 30), fps: 30, width: 640, height: 360 };
};

export const RemotionRoot = () => <><Composition id="PolihumanosComposition" component={PolihumanosComposition} defaultProps={{ project: demoProject, showSubtitles: true }} durationInFrames={demoProject.duration * demoProject.fps} fps={demoProject.fps} width={demoProject.resolution.width} height={demoProject.resolution.height} calculateMetadata={calculateProjectMetadata} /><Composition id="PolihumanosClean" component={PolihumanosCleanComposition} defaultProps={{ project: demoProject }} durationInFrames={demoProject.duration * demoProject.fps} fps={demoProject.fps} width={demoProject.resolution.width} height={demoProject.resolution.height} calculateMetadata={calculateProjectMetadata} /><Composition id="Poli20Presentation" component={PolihumanosComposition} defaultProps={{ project: poli20PresentationProject, showSubtitles: false }} durationInFrames={poli20PresentationProject.duration * poli20PresentationProject.fps} fps={poli20PresentationProject.fps} width={poli20PresentationProject.resolution.width} height={poli20PresentationProject.resolution.height} /><Composition id="MediaEngineDemo" component={MediaEngineDemoComposition} defaultProps={{ source: '', title: 'POLIHUMANOS MEDIA ENGINE · D.2', durationInSeconds: 6 }} durationInFrames={180} fps={30} width={640} height={360} calculateMetadata={calculateMediaDemoMetadata} /></>;

registerRoot(RemotionRoot);
