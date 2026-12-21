// Draws the falling snow off the main thread; started by Snowfall.jsx.
import { serveScene } from "../../effects/sceneWorker";
import { createSnowScene } from "./snowScene";

serveScene(createSnowScene);
