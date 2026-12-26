import { useCallModal, useCallModalChat } from "@callmodal/react";
import { useState, type FormEvent } from "react";

const NAMES = { user: "You", assistant: "Agent", human: "Team" };

export function App() {
  const { status, toggle } = useCallModal();
  const { messages, error, sendMessage } = useCallModalChat();
  const [draft, setDraft] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await sendMessage(draft)) {
      setDraft("");
    }
  }

  return (
    <main>
      <h1>Chat with our agent</h1>
      <ol aria-live="polite">
        {messages.map((message) => (
          <li key={message.id}>
            {message.agent_name ?? NAMES[message.role]}: {message.text}
            {message.state === "failed" && " (not sent)"}
          </li>
        ))}
      </ol>
      <form onSubmit={(event) => void submit(event)}>
        <label>
          Message{" "}
          <input
            value={draft}
            maxLength={2000}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
          />
        </label>
        <button type="submit" disabled={status !== "ready"}>
          Send
        </button>
      </form>
      {error !== null && <p role="alert">{error.message}</p>}
      <button type="button" onClick={toggle}>
        Show the widget panel
      </button>
    </main>
  );
}
