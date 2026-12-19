const { copyFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");

const buildPath = join(__dirname, "..", "build");
const landingPath = join(buildPath, "sideProjects", "sparkleberry");

// The S3/CloudFront site does not fall back to the React app on every deep link.
// Give this route its own exact HTML object, while keeping the standalone game separate.
mkdirSync(landingPath, { recursive: true });
copyFileSync(join(buildPath, "index.html"), join(landingPath, "index.html"));
