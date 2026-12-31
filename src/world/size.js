// Two sizes of planet. Everything that depends on it (shaders, workers, tables) is built once while the page loads, so changing size means loading the page again
let b = ''; try { b = typeof document === 'undefined' ? self.name : sessionStorage.wbBig; } catch { }
export const BIG = b === 'big', K = BIG ? 1.4 : 1; // twice the surface, for sixteen fighters
export const setBig = on => { try { sessionStorage.wbBig = on ? 'big' : ''; } catch { } }, wants = mode => /X$/.test(mode); // modes that end in X are played on the big one
