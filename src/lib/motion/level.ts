/**
 * Nível de movimento do dispositivo, decidido UMA vez, antes da primeira pintura,
 * pelo script inline do layout (MOTION_SCRIPT) e gravado em <html data-motion>.
 *
 *  off  = prefers-reduced-motion
 *  lite = toque, ≤4 núcleos, ≤4 GB, ou economia de dados → CSS e o crachá que inclina, sem canvas até o clique em "Ativar 3D" no cubo
 *  full = efeitos completos (os de lite, mais feixes de luz, abertura e cubo em 3D)
 *  Se o JS principal não carregar em 4 s, remove data-motion e todo o texto aparece (Reveal.tsx cancela isso).
 *
 *  O mesmo script abre a abertura da home (Intro.tsx) e conta o tempo dela, sem depender do React.
 *  Estados de <html data-intro>; sem o atributo, ela não toca ou já acabou:
 *  lite = marca animada em CSS por 1,2 s
 *  wait = full à espera do three.js por até 1,2 s → play (cena 3D) ou flat (marca parada, fade de 0,4 s)
 *  Para testar: ?motion=full | ?motion=lite | ?motion=off na URL.
 */
export type MotionLevel = "full" | "lite" | "off";

declare global {
  interface Window {
    __intro?: {
      /** A cena está pronta e assume a abertura; false se o prazo já venceu. */
      claim(): boolean;
      /** Único fim da abertura: grava `intro-seen`, tira `data-intro` e avisa pelo evento `intro-end`. */
      end(): void;
    };
  }
}

export const MOTION_SCRIPT = `(function(){try{
var m=window.matchMedia,n=navigator,l="full",d=document.documentElement.dataset;
if(m("(prefers-reduced-motion: reduce)").matches)l="off";
else if(m("(pointer: coarse)").matches||(n.hardwareConcurrency||8)<=4||(n.deviceMemory||8)<=4||(n.connection&&n.connection.saveData))l="lite";
var q=/[?&]motion=(full|lite|off)/.exec(location.search);if(q)l=q[1];
d.motion=l;
window.__revealFallback=setTimeout(function(){if(document.querySelector(".reveal"))delete d.motion},4000);
if(l==="off"||location.pathname!=="/"||location.hash)return;
try{if(sessionStorage.getItem("intro-seen"))return}catch(e){}
var due=performance.now()+1200,deadline,limit;
function end(){if(!d.intro)return;clearTimeout(deadline);clearTimeout(limit);delete d.intro;
try{sessionStorage.setItem("intro-seen","1")}catch(e){}
dispatchEvent(new Event("intro-end"))}
window.__intro={end:end,claim:function(){if(d.intro!=="wait"||performance.now()>due)return false;clearTimeout(deadline);d.intro="play";return true}};
d.intro=l==="lite"?l:"wait";
deadline=setTimeout(function(){if(l==="lite")return end();d.intro="flat";deadline=setTimeout(end,400)},1200);
limit=setTimeout(end,6000);}catch(e){}})();`;

export function getMotionLevel(): MotionLevel {
  if (typeof document === "undefined") return "off";
  return (document.documentElement.dataset.motion as MotionLevel) ?? "off";
}
