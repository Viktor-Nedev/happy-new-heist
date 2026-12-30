// Films the replay, sound included, straight from the canvas. Nothing leaves the device.
import { listen } from './audio/engine.js';

const TYPES = ['video/mp4;codecs=avc1.4D0028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const type = () => TYPES.find((t) => window.MediaRecorder?.isTypeSupported?.(t));
export const canFilm = () => !!(HTMLCanvasElement.prototype.captureStream && type());

export class Clip {
  constructor(app) {
    // a plain 720 px wide picture, whatever the screen is: phones can encode that in real time
    this.app = app;
    this.canvas = Object.assign(document.createElement('canvas'), { width: 720, height: 1280 });
    this.g = this.canvas.getContext('2d', { alpha: false });
    this.parts = [];
    const stream = this.canvas.captureStream(30);
    this.sound = listen();
    this.sound?.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    this.rec = new MediaRecorder(stream, { mimeType: type(), videoBitsPerSecond: 5e6 });
    this.rec.ondataavailable = (e) => { if (e.data.size) this.parts.push(e.data); };
    this.rec.start(1000);
  }

  frame() {
    const from = this.app.g.canvas, h = (from.width * 16) / 9;
    this.g.drawImage(from, 0, (from.height - h) / 2, from.width, h, 0, 0, 720, 1280);
  }

  stop() {
    return new Promise((ok, no) => {
      this.rec.onstop = () => { this.sound?.stop(); ok(new Blob(this.parts, { type: this.rec.mimeType.split(';')[0] })); };
      this.rec.onerror = no;
      this.rec.stop();
    });
  }

  cancel() { try { this.rec.onstop = null; this.rec.stop(); this.sound?.stop(); } catch { /* already over */ } }
}

// Must run inside a tap: browsers only open the share sheet or a download for a real touch.
export async function keep(blob, name) {
  const file = new File([blob], `${name}.${blob.type.includes('png') ? 'png' : blob.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Happy New Heist' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
