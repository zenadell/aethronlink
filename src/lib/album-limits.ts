/** Project album limits, shared by the browser (making the video) and the server (checking it). */
export const ALBUM_PHOTOS = 20;          // extra photos per album (the cover is the page photo itself)
export const ALBUM_VIDEO_SECONDS = 15;   // one short video per album, made small in the browser (about 540p)
export const ALBUM_VIDEO_BYTES = 3 * 1024 * 1024; // uploads must stay under the 4 MB server-action limit
