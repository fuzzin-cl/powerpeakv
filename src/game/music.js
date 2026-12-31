// The songs, one after another, through menus and fights alike. Only the one that is playing gets loaded. A reload for a new planet carries on where the song was
const SONGS = [.79, .76, 1, .71, .75], AT = 'wbSong'; // public/music/1.mp3 and so on: how much each is turned down, so that all are equally loud
export class Music {
  constructor(ctx, out) {
    this.c = ctx; this.on = true; this.bad = 0; this.wait = 0; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.trim = ctx.createGain(); this.lp.connect(this.trim).connect(out);
    const e = this.el = new Audio(); e.preload = 'auto'; ctx.createMediaElementSource(e).connect(this.lp); let i = 0, t = 0; try { [i, t] = JSON.parse(sessionStorage[AT] || '[0,0]'); } catch { } this.song(SONGS[i] ? i : 0, t);
    e.addEventListener('ended', () => this.song(this.i + 1)); e.addEventListener('playing', () => this.bad = 0); e.addEventListener('error', () => { this.wait = ctx.currentTime + (++this.bad < SONGS.length ? .5 : 30); this.song(this.i + 1); }); // one that will not load is skipped
    addEventListener('pagehide', () => { try { sessionStorage[AT] = JSON.stringify([this.i, e.currentTime]); } catch { } });
  }
  song(i, t = 0) { this.i = i % SONGS.length; this.el.src = `./music/${this.i + 1}.mp3`; if (t > 0) this.el.currentTime = t; this.trim.gain.value = SONGS[this.i]; }
  run() { // a few times a second: keep it going, or stopped while the music is turned off
    const e = this.el; if (!this.on) { if (!e.paused) e.pause(); return; } if (e.paused && !this.asked && this.c.currentTime >= this.wait) { this.asked = true; e.play().catch(() => this.wait = Math.max(this.wait, this.c.currentTime + 1)).finally(() => this.asked = false); }
  }
  duck(on) { this.lp.frequency.setTargetAtTime(on ? 480 : 18000, this.c.currentTime, .12); }
}
