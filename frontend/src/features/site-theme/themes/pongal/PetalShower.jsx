import ThemeCanvas from "../../effects/ThemeCanvas";
import { createPetalScene } from "./petalScene";

const startWorker = () => new Worker(new URL("./petals.worker.js", import.meta.url), { type: "module" });

/** Marigold, rose and jasmine petals drifting and tumbling down the screen. Never takes clicks. */
export default function PetalShower() {
  return <ThemeCanvas className="site-theme-petals" createScene={createPetalScene} startWorker={startWorker} />;
}
