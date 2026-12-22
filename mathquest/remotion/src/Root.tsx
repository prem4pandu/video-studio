import React from "react";
import { Composition } from "remotion";
import { Intro } from "./Intro";

// 1080x1920 portrait for reels/shorts; duplicate for 1920x1080 lesson videos.
export const Root: React.FC = () => (
  <Composition id="Intro" component={Intro} durationInFrames={150} fps={30} width={1080} height={1920}
    defaultProps={{ title: "MathQuest", subtitle: "Fractions in 60 seconds" }} />
);
