import ThemeCanvas from "../../effects/ThemeCanvas";
import { createSnowScene } from "./snowScene";

const startWorker = () => new Worker(new URL("./snow.worker.js", import.meta.url), { type: "module" });

/** Full-screen falling snow. Never takes clicks; stops when motion is reduced. */
export default function Snowfall() {
  return <ThemeCanvas className="site-theme-snowfall" createScene={createSnowScene} startWorker={startWorker} />;
}
