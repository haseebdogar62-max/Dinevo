import * as colors from '../colors';
import * as foundation from '../foundation';

/** Machine-readable snapshot, used by docs and visual tests. */
export function generateJson(): string {
  const snapshot = {
    palette: colors.palette,
    intents: colors.intents,
    gradients: colors.gradients,
    neutrals: colors.neutrals,
    statuses: colors.statuses,
    moduleAccents: colors.moduleAccents,
    fonts: foundation.fonts,
    typeScale: foundation.typeScale,
    spacing: foundation.spacing,
    radius: foundation.radius,
    breakpoints: foundation.breakpoints,
    durations: foundation.durations,
    easings: foundation.easings,
    animations: foundation.animations,
  };
  return `${JSON.stringify(snapshot, null, 2)}\n`;
}
