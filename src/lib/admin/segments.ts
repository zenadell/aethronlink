export const SEGMENTS = { all: "Everyone", trial: "On trial", pro: "Paying Pro", grace: "In grace period", expired: "Paused (lapsed)", new: "Signed up, no link yet" } as const;
export type Segment = keyof typeof SEGMENTS;
