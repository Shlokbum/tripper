import React from "react";
import { Composition } from "remotion";
import { DURATION, Desktop, FPS, Mobile } from "./Video";

// Two shapes of one video: 16:9 for wide screens, 4:5 for phones.
export const Root: React.FC = () => (
  <>
    <Composition id="Desktop" component={Desktop} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
    <Composition id="Mobile" component={Mobile} durationInFrames={DURATION} fps={FPS} width={1080} height={1350} />
  </>
);
