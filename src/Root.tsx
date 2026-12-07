import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { FichaShort, FICHA_FRAMES } from "./videos/ficha/Ficha";
import { SantoShort, SANTO_FRAMES } from "./videos/santo/Santo";
import { FogosV2, FOGOS2_FRAMES } from "./videos/toy/FogosV2";
import { ToyTest, TOY_FRAMES } from "./videos/toy/ToyTest";
import { FogosShort, FOGOS_FRAMES } from "./videos/fogos/Fogos";

export const Root: React.FC = () => (
  <>
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="FichaShort" component={FichaShort} durationInFrames={FICHA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="FogosV2" component={FogosV2} durationInFrames={FOGOS2_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="ToyTest" component={ToyTest} durationInFrames={TOY_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="FogosShort" component={FogosShort} durationInFrames={FOGOS_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SantoShort" component={SantoShort} durationInFrames={SANTO_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
