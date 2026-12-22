import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export const Intro: React.FC<{ title: string; subtitle: string }> = ({ title, subtitle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 12 } });
  const fade = interpolate(frame, [20, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#0f2a4a", justifyContent: "center", alignItems: "center", fontFamily: "system-ui" }}>
      <div style={{ fontSize: 150, fontWeight: 800, color: "#ffd54a", transform: `scale(${pop})` }}>{title}</div>
      <div style={{ fontSize: 60, color: "white", opacity: fade, marginTop: 30 }}>{subtitle}</div>
    </AbsoluteFill>
  );
};
