import { randomBytes } from "node:crypto";
/** Collision-safe ids for images the engine produces. */
export const createId = () => "pai" + Date.now().toString(36) + randomBytes(8).toString("hex");
