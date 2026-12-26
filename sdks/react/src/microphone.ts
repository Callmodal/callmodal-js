/**
 * What this package needs to know about the visitor's microphone.
 *
 * FALLBACK, for widget builds without `setMuted` only (`captureMicrophone`, `setTracksMuted`): such a widget opens the
 * microphone itself and has no mute call, so the stream it asks for is noted. `startVoice()` calls `getUserMedia`
 * synchronously, and only for the length of that one call the method is wrapped. Muting then disables the stream's
 * tracks, which makes the browser send silence.
 */

/** Fallback: runs `start` and returns the microphone stream it requested, or `null` when it requested none. */
export function captureMicrophone(start: () => void): Promise<MediaStream> | null {
  const devices = (navigator as { mediaDevices?: MediaDevices }).mediaDevices;
  if (devices === undefined) {
    start();
    return null;
  }
  const own = Object.getOwnPropertyDescriptor(devices, "getUserMedia");
  const original = devices.getUserMedia.bind(devices);
  let requested: Promise<MediaStream> | null = null;
  const wrapped = (constraints?: MediaStreamConstraints): Promise<MediaStream> => {
    requested = original(constraints);
    return requested;
  };
  if (!Reflect.defineProperty(devices, "getUserMedia", { configurable: true, value: wrapped })) {
    start();
    return null;
  }
  try {
    start();
  } finally {
    if (own === undefined) {
      Reflect.deleteProperty(devices, "getUserMedia");
    } else {
      Object.defineProperty(devices, "getUserMedia", own);
    }
  }
  return requested;
}

/** Fallback: silences the noted stream. */
export function setTracksMuted(stream: MediaStream, muted: boolean): void {
  for (const track of stream.getAudioTracks()) {
    track.enabled = !muted;
  }
}

/** Whether this browser has what a voice conversation needs. */
export function voiceSupported(): boolean {
  const view = globalThis as {
    AudioWorkletNode?: unknown;
    WebSocket?: unknown;
    navigator?: { mediaDevices?: { getUserMedia?: unknown } };
  };
  return (
    typeof view.navigator?.mediaDevices?.getUserMedia === "function" &&
    typeof view.AudioWorkletNode === "function" &&
    typeof view.WebSocket === "function"
  );
}
