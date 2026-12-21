// Draws the petal shower off the main thread; started by PetalShower.jsx.
import { serveScene } from "../../effects/sceneWorker";
import { createPetalScene } from "./petalScene";

serveScene(createPetalScene);
