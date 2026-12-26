"use client";

import { useCallModalCall, type CallState } from "@callmodal/react";

const STATUS: Record<CallState, string> = {
  idle: "Your browser will ask for the microphone.",
  connecting: "Connecting…",
  active: "You are talking with the agent.",
  ending: "Ending the call…",
  ended: "Call ended.",
  error: "The call could not start.",
};

export function TalkPanel() {
  const call = useCallModalCall();
  const live = call.state === "connecting" || call.state === "active";

  return (
    <section aria-label="Voice call">
      <p role="status">{call.error?.message ?? STATUS[call.state]}</p>
      {live ? (
        <>
          <button type="button" onClick={call.end}>
            End call
          </button>
          <button
            type="button"
            aria-pressed={call.isMuted}
            disabled={!call.canMute}
            onClick={call.toggleMute}
          >
            Mute
          </button>
        </>
      ) : (
        <button type="button" disabled={call.state === "ending"} onClick={() => void call.start()}>
          Talk to us
        </button>
      )}
      <ol aria-label="Transcript">
        {call.transcript.map((line) => (
          <li key={line.id}>
            {line.role === "user" ? "You" : "Agent"}: {line.text}
          </li>
        ))}
      </ol>
    </section>
  );
}
