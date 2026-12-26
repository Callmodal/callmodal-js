import { createContext, useContext, useSyncExternalStore } from "react";

import { INITIAL_SNAPSHOT, type Snapshot, type WidgetController } from "./controller.js";

export const CallModalContext = createContext<WidgetController | null>(null);

const serverSnapshot = (): Snapshot => INITIAL_SNAPSHOT;

export function useController(caller: string): WidgetController {
  const controller = useContext(CallModalContext);
  if (controller === null) {
    throw new Error(`${caller} must be used inside <CallModalProvider>.`);
  }
  return controller;
}

export function useSnapshot(controller: WidgetController): Snapshot {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot, serverSnapshot);
}
