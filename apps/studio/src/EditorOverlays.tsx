/**
 * Overlays drawn over the editor by other parts of the app: lessons being recorded or followed,
 * plugin UI, the rail's commands for ⌘K, and the assistant's view of the editor.
 */

import { LessonsOverlay } from '@bezier/lessons';
import type { RailGroup } from '@bezier/ui';
import { AutomationLayer } from './automation/AutomationLayer.js';
import { useRailActions } from './command-actions.js';
import { PluginLayer, type PluginLayerProps } from './plugins/PluginLayer.js';

export function EditorOverlays({
  commands,
  ...props
}: PluginLayerProps & {
  /** The rail, so ⌘K finds its commands. */
  commands: { rail: readonly RailGroup[]; run: (id: string) => void; active: boolean };
}) {
  useRailActions(commands.rail, commands.run, commands.active);
  return (
    <>
      <LessonsOverlay lessons={props.lessons} />
      <PluginLayer {...props} />
      <AutomationLayer say={props.say} selected={props.selected} />
    </>
  );
}
