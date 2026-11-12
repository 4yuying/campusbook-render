import layout from './stair-layout.json' with { type: 'json' };
// Paired IDs identify the same stair connection in the two independently traced plans.
export const staircases = layout[1];
export function floorStaircases(floor) { return layout[floor]; }
