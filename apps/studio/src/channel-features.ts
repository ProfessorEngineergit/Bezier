/**
 * What the beta channel adds, for Settings and the docs. Since 1.6.5 the community store, wiki
 * writing and own servers are on stable; what is left runs code other people wrote. Promote one to stable by removing it here and its gate where it is checked
 * (`reaches`).
 */

import type { Gate } from '@bezier/lessons';

export interface ChannelFeature {
  id: string;
  name: string;
  /** One-sentence description for someone choosing a channel. */
  summary: string;
  gate: Gate;
}

export const CHANNEL_FEATURES: readonly ChannelFeature[] = [
  {
    id: 'plugins',
    name: 'Plugins',
    summary: 'Code other people wrote, run in a sandbox beside your model.',
    gate: 'beta',
  },
];
