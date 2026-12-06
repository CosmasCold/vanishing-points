"use client";

import { useLayoutEffect, useState } from 'react';
import ArchiveRepositoryZone, { REPOSITORY_PROP_BATCHING_ENABLED, setRepositoryPropBatching } from '../room/ArchiveRepositoryZone';
import { RepositoryIndirectLighting } from '../room/ArchiveIndirectLighting';
import { CarrelIndirectLighting } from '../room/ArchiveIndirectLighting';
import ArchiveArchitecture from '../room/ArchiveArchitecture';
import ArchiveCarrelZone from '../room/ArchiveCarrelZone';
import ArchiveCorridorNetwork from '../corridor/ArchiveCorridorNetwork';
import { ArchiveRadiator } from '../room/ArchiveRadiator';

export default function RepositorySourceScene({ doors, exportMode, connected = false, doorStates }: { doors: boolean; exportMode: boolean; connected?: boolean; doorStates?: { carrel: boolean; east: boolean; west: boolean } }) {
  const [configured, setConfigured] = useState(false);
  useLayoutEffect(() => {
    const previous = REPOSITORY_PROP_BATCHING_ENABLED;
    if (exportMode) setRepositoryPropBatching(false);
    setConfigured(true);
    return () => { if (exportMode) setRepositoryPropBatching(previous); };
  }, [exportMode]);
  // Only the offline export needs individually identified receivers. The
  // current-renderer control keeps production batching, and export teardown
  // restores the shared setting before any subsequent gameplay mount.
  return configured ? <group name="prototype-repository-source" userData={{ repositoryPropBatching: REPOSITORY_PROP_BATCHING_ENABLED }}>
    {connected && <>
      <group name="archive-architecture-root"><ArchiveArchitecture doorOpen={doorStates?.carrel ?? doors} corridorDoorOpen={doorStates?.east ?? doors} /></group>
      <group name="archive-carrel-zone-root"><ArchiveCarrelZone deskLampOn /></group>
      <CarrelIndirectLighting deskLampOn />
      <group name="archive-corridor-network-root" position={[4.44,0,10.2]}><ArchiveCorridorNetwork connectionsOnly /></group>
      <group name="archive-west-corridor-network-root" position={[-4.44,0,9.8]} rotation={[0,Math.PI,0]}><ArchiveCorridorNetwork connectionsOnly wing="west" /></group>
      <group name="archive-radiator-carrel"><ArchiveRadiator position={[3.13,0,4.5]} rotationY={Math.PI/2} /></group>
      <group name="archive-radiator-repository"><ArchiveRadiator position={[2.92,0,13.76]} /></group>
      <group name="archive-radiator-corridor"><ArchiveRadiator position={[6.18,0,11.47]} /><ArchiveRadiator position={[11.24,0,11.47]} /><ArchiveRadiator position={[15.64,0,8.93]} rotationY={Math.PI} /></group>
      <group name="archive-radiator-west-corridor"><ArchiveRadiator position={[-6.18,0,8.53]} rotationY={Math.PI} /><ArchiveRadiator position={[-11.24,0,8.53]} rotationY={Math.PI} /><ArchiveRadiator position={[-15.64,0,11.07]} /></group>
    </>}
    <group name="archive-repository-zone-root"><ArchiveRepositoryZone corridorDoorOpen={doorStates?.east ?? doors} westCorridorDoorOpen={doorStates?.west ?? doors} /></group>
    <RepositoryIndirectLighting />
  </group> : null;
}
