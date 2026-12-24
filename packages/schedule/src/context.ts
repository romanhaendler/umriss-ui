/* The schedule's context and the registration hooks.

   `Lane`, `Subtasks` and `Dependencies` register their configuration on mount and
   deregister on unmount; a change of props only updates the entry. The order in
   the JSX is the registration order - the order of the lanes from top to
   bottom, and the drawing order of the layers. Every render also tells the
   scene where the part stands among the others, so that a lane added in the
   middle or a list sorted anew stays in that order - as far as its neighbours
   render with it: beside parts a memo kept from rendering, a new one goes to
   the end. Outside a `Schedule` they throw: a lane that silently draws nothing
   is a lane nobody finds. */

import { createContext, useContext, useEffect, useRef } from "react";
import type { GroupConfig, LaneConfig, LayerConfig, ScheduleScene } from "./scene";

export const ScheduleContext = /* @__PURE__ */ createContext<ScheduleScene | null>(null);

/** The **Lane group** a child is declared inside, or null at the top level.

    A lane never names its group: the group gives its id downwards, so that a
    group reads in JSX as it reads in the organisation and moving a lane between
    groups is moving a line of JSX (ADR-0025). */
export const LaneGroupContext = /* @__PURE__ */ createContext<string | null>(null);

export function useLaneGroup(): string | null {
  return useContext(LaneGroupContext);
}

function useScene(componentName: string): ScheduleScene {
  const scene = useContext(ScheduleContext);
  if (scene === null) {
    throw new Error(`@umriss-ui/schedule: <${componentName}> must be used inside a <Schedule>.`);
  }
  return scene;
}

/** Register on mount, deregister on unmount, update the entry on every
    render - for a lane and for a layer alike. */
function useRegistration<C>(
  componentName: string,
  config: C,
  register: (scene: ScheduleScene, config: C, id?: number) => number,
  update: (scene: ScheduleScene, id: number, config: C) => void,
  unregister: (scene: ScheduleScene, id: number) => void,
): void {
  const scene = useScene(componentName);
  const idRef = useRef<number | undefined>(undefined);

  /* The id outlives the cleanup: Strict Mode and a Fast Refresh mount the part
     a second time without rendering its neighbours. */
  useEffect(() => {
    const id = register(scene, config, idRef.current);
    idRef.current = id;
    return () => unregister(scene, id);
    // Registration only on mount or a change of scene; config updates below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  useEffect(() => {
    if (idRef.current === undefined) return;
    update(scene, idRef.current, config);
    scene.data.declare(idRef.current);
  });
}

export function useLane(config: LaneConfig): void {
  useRegistration("Lane", config, (s, c, id) => s.registerLane(c, id), (s, id, c) => s.updateLane(id, c), (s, id) => s.unregisterLane(id));
}

export function useLaneGroupRegistration(config: GroupConfig): void {
  useRegistration("LaneGroup", config, (s, c, id) => s.registerGroup(c, id), (s, id, c) => s.updateGroup(id, c), (s, id) => s.unregisterGroup(id));
}

/** Registration of the plan's table (exactly one per schedule), under the id
    its panel carries. Outside a `Schedule` there is no scene and it does
    nothing. */
export function useDataTable(id: string): ScheduleScene | null {
  const scene = useContext(ScheduleContext);
  useEffect(() => {
    if (scene === null) return;
    scene.registerDataTable(id);
    return () => scene.unregisterDataTable();
  }, [scene, id]);
  return scene;
}

export function useLayer(componentName: string, config: LayerConfig): void {
  useRegistration(componentName, config, (s, c, id) => s.registerLayer(c, id), (s, id, c) => s.updateLayer(id, c), (s, id) => s.unregisterLayer(id));
}
