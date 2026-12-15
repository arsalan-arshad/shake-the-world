import {
  generateStars,
  heistSucceeded,
  replayStarCatcher,
} from "./heist.js";
import { CONFIG } from "./config.js";

const seed = "test-seed-phase7-heist-001";

const stars = generateStars(seed);
if (stars.length !== CONFIG.heist.starCount) {
  console.error("FAIL star count", stars.length);
  process.exit(1);
}

const again = generateStars(seed);
if (JSON.stringify(stars) !== JSON.stringify(again)) {
  console.error("FAIL stars not deterministic");
  process.exit(1);
}

const perfect = stars.map((s) => ({ t: s.t, x: s.x, y: s.y }));
const replay = replayStarCatcher(seed, perfect);
if (replay.score !== CONFIG.heist.starCount) {
  console.error("FAIL perfect score", replay.score);
  process.exit(1);
}
if (!heistSucceeded(replay.score)) {
  console.error("FAIL threshold");
  process.exit(1);
}

const miss = replayStarCatcher(seed, [{ t: 0, x: 0, y: 0 }]);
if (miss.score !== 0) {
  console.error("FAIL miss should be 0", miss.score);
  process.exit(1);
}

console.log("all heist replay tests passed");
