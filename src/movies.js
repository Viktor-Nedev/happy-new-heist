// Short films between the chapters. public/video/list.json says which ones exist.
let list = [];
export async function loadMovies() { try { list = await (await fetch('./video/list.json')).json(); } catch { /* none yet */ } }
export const hasMovie = (name) => list.includes(name);
export const movieUrl = (name) => `./video/${name}.mp4`;
