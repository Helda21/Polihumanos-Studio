import { beforeEach, describe, expect, it } from 'vitest';
import { demoProject } from '../data/demoProject';
import { useStudioStore } from './useStudioStore';

const resetStore = () => {
  useStudioStore.setState({
    projects: [demoProject],
    currentProjectId: demoProject.id,
    currentView: 'editor',
    selectedSceneId: demoProject.scenes[0].id,
    selectedElementId: null,
    selectedElementIds: [],
    currentTime: 0,
    isPlaying: false,
    historyPast: [],
    historyFuture: [],
    historyTransaction: null,
    notice: null,
  });
};

describe('studio editing history', () => {
  beforeEach(resetStore);

  it('reorders independent audio lanes and records the change in history', () => {
    const store = useStudioStore.getState();
    const audio = (id: string) => ({ id, name: id, type: 'voice' as const, volume: 1, start: 0, end: 3 });
    store.addAudioTrack(audio('audio-a'));
    store.addAudioTrack(audio('audio-b'));
    store.addAudioTrack(audio('audio-c'));
    useStudioStore.getState().clearHistory();

    useStudioStore.getState().reorderAudioTrack('audio-a', 2);
    expect(useStudioStore.getState().projects[0].audioTracks.map((track) => track.id)).toEqual(['audio-b', 'audio-c', 'audio-a']);
    expect(useStudioStore.getState().historyPast).toHaveLength(1);

    useStudioStore.getState().undo();
    expect(useStudioStore.getState().projects[0].audioTracks.map((track) => track.id)).toEqual(['audio-a', 'audio-b', 'audio-c']);
  });

  it('duplicates a layer with an independent stable instance id', () => {
    const scene = demoProject.scenes[0];
    const source = scene.elements[0];
    const first = useStudioStore.getState().duplicateElement(scene.id, source.id);
    const second = useStudioStore.getState().duplicateElement(scene.id, source.id);
    const elements = useStudioStore.getState().projects[0].scenes[0].elements;
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    expect(first).not.toBe(second);
    expect(new Set(elements.map((element) => element.id)).size).toBe(elements.length);
    expect(elements.find((element) => element.id === first)?.assetId).toBe(source.assetId);
  });

  it('groups multiple transform updates into one undoable transaction', () => {
    const scene = demoProject.scenes[0];
    const source = scene.elements[0];
    const original = { x: source.x, y: source.y };
    const store = useStudioStore.getState();
    store.beginHistoryAction('Mover capa');
    store.updateElement(scene.id, source.id, { x: original.x + 8 });
    store.updateElement(scene.id, source.id, { y: original.y + 5 });
    store.endHistoryAction();
    expect(useStudioStore.getState().historyPast).toHaveLength(1);
    expect(useStudioStore.getState().projects[0].scenes[0].elements[0]).toMatchObject({ x: original.x + 8, y: original.y + 5 });
    useStudioStore.getState().undo();
    expect(useStudioStore.getState().projects[0].scenes[0].elements[0]).toMatchObject(original);
    useStudioStore.getState().redo();
    expect(useStudioStore.getState().projects[0].scenes[0].elements[0]).toMatchObject({ x: original.x + 8, y: original.y + 5 });
  });

  it('groups and ungroups layers without changing their instance ids', () => {
    const scene = demoProject.scenes[0];
    const ids = scene.elements.slice(0, 2).map((element) => element.id);
    useStudioStore.getState().groupElements(scene.id, ids, 'group-test');
    expect(useStudioStore.getState().projects[0].scenes[0].elements.filter((element) => ids.includes(element.id)).every((element) => element.groupId === 'group-test')).toBe(true);
    useStudioStore.getState().ungroupElements(scene.id, ids);
    expect(useStudioStore.getState().projects[0].scenes[0].elements.filter((element) => ids.includes(element.id)).every((element) => !element.groupId)).toBe(true);
    expect(useStudioStore.getState().projects[0].scenes[0].elements.filter((element) => ids.includes(element.id)).map((element) => element.id)).toEqual(ids);
  });

  it('adds media at the selected scene-local playhead and keeps source time on split', () => {
    const scene = demoProject.scenes[1];
    const media = { id: 'store-video', name: 'video local', kind: 'video' as const, mimeType: 'video/mp4', storageKey: 'project/demo/store-video', originalFileName: 'video.mp4', sizeBytes: 256, duration: 6, width: 1080, height: 1920, importedAt: new Date().toISOString(), status: 'ready' as const };
    useStudioStore.getState().addMediaAsset(media);
    const sceneOffset = demoProject.scenes[0].duration;
    useStudioStore.getState().setCurrentTime(sceneOffset + 2);
    const id = useStudioStore.getState().addMediaLayer(scene.id, media.id, 'main');
    const inserted = useStudioStore.getState().projects[0].scenes[1].elements.find((element) => element.id === id);
    expect(inserted).toMatchObject({ kind: 'media', start: 2, sourceStart: 0, sourceEnd: 6, mediaRole: 'main' });
    useStudioStore.getState().updateElement(scene.id, id!, { speed: 2, end: 4, sourceStart: 1, sourceEnd: 5 });
    useStudioStore.getState().splitElement(scene.id, id!, 3);
    const clips = useStudioStore.getState().projects[0].scenes[1].elements.filter((element) => element.kind === 'media');
    expect(clips).toHaveLength(2);
    expect(clips[0]).toMatchObject({ start: 2, end: 3, sourceStart: 1, sourceEnd: 3 });
    expect(clips[1]).toMatchObject({ start: 3, sourceStart: 3, sourceEnd: 5, speed: 2 });
  });

  it('edits subtitle cues in global timeline time and persists scene-local ranges', () => {
    const cue = { id: 'f3-cue', start: 6.2, end: 7.4, text: 'Frase editable' };
    useStudioStore.getState().addSubtitle(cue);
    let project = useStudioStore.getState().projects[0];
    expect(project.scenes[1].subtitles.find((item) => item.id === cue.id)).toMatchObject({ id: cue.id, start: .2, end: 1.4, text: cue.text });
    expect(project.subtitles.find((item) => item.id === cue.id)).toMatchObject(cue);

    useStudioStore.getState().updateSubtitle(cue.id, { start: 6.4, end: 7.8, text: 'Frase ajustada' });
    project = useStudioStore.getState().projects[0];
    expect(project.scenes[1].subtitles.find((item) => item.id === cue.id)).toMatchObject({ start: .4, end: 1.8, text: 'Frase ajustada' });
    expect(project.subtitles.find((item) => item.id === cue.id)).toMatchObject({ start: 6.4, end: 7.8 });

    useStudioStore.getState().removeSubtitle(cue.id);
    expect(useStudioStore.getState().projects[0].subtitles.some((item) => item.id === cue.id)).toBe(false);
  });
});
