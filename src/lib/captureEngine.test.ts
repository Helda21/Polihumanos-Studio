import { describe, expect, it, vi } from 'vitest';
import { audioLevelIsSilent, chooseRecorderMimeType, captureStreamTrackCount, linearToDecibels, requestCaptureStreams, transitionCaptureState, type CaptureMachineState } from './captureEngine';

describe('captureEngine', () => {
  it('enforces the recording state machine', () => {
    let current: CaptureMachineState = { state: 'idle' };
    current = transitionCaptureState(current, { type: 'RECORD' });
    expect(current.state).toBe('idle');
    current = transitionCaptureState(current, { type: 'REQUEST' });
    current = transitionCaptureState(current, { type: 'PREVIEW' });
    current = transitionCaptureState(current, { type: 'RECORD' });
    current = transitionCaptureState(current, { type: 'PAUSE' });
    current = transitionCaptureState(current, { type: 'RESUME' });
    current = transitionCaptureState(current, { type: 'FINALIZE' });
    current = transitionCaptureState(current, { type: 'PROCESS' });
    current = transitionCaptureState(current, { type: 'SAVED' });
    expect(current.state).toBe('saved');
  });

  it('keeps errors explicit and recoverable', () => {
    const error = transitionCaptureState({ state: 'requesting' }, { type: 'ERROR', message: 'permiso denegado' });
    expect(error).toEqual({ state: 'error', error: 'permiso denegado' });
    expect(transitionCaptureState(error, { type: 'REQUEST' }).state).toBe('requesting');
  });

  it('does not claim a recorder MIME type when MediaRecorder is unavailable', () => {
    expect(chooseRecorderMimeType(['video/x-not-supported'])).toBeUndefined();
  });

  it('counts unique media tracks across shared camera and microphone streams', () => {
    const tracks = [
      { kind: 'video', stop: () => undefined },
      { kind: 'audio', stop: () => undefined },
    ] as unknown as MediaStreamTrack[];
    const stream = { getTracks: () => tracks, getAudioTracks: () => tracks.filter((track) => track.kind === 'audio') } as unknown as MediaStream;
    expect(captureStreamTrackCount({ cameraStream: stream, microphoneStream: stream })).toEqual({ video: 1, audio: 1 });
  });

  it('reports a denied display permission without falling back to hidden capture', async () => {
    const getDisplayMedia = vi.fn().mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia, getUserMedia: vi.fn(), enumerateDevices: vi.fn().mockResolvedValue([]) } });
    await expect(requestCaptureStreams({ camera: false, microphone: false, screen: true, systemAudio: true })).rejects.toThrow(/rechazó el permiso/);
    expect(getDisplayMedia).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('distinguishes an existing track from an audible signal', () => {
    expect(audioLevelIsSilent(0)).toBe(true);
    expect(audioLevelIsSilent(0.001)).toBe(true);
    expect(audioLevelIsSilent(0.02)).toBe(false);
    expect(linearToDecibels(0)).toBe(Number.NEGATIVE_INFINITY);
    expect(linearToDecibels(0.1)).toBeCloseTo(-20, 4);
  });
});
