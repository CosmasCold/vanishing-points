"use client";

/**
 * StreamingSection — renders one streamed section's content when (and only
 * when) the streaming manager has loaded it.
 *
 * The manager owns lifecycle; this component owns mounting. `render(data)`
 * receives exactly the `data` the section's `load` returned. On unload the
 * manager has already disposed that content and fires `onUnloaded`; the
 * driver component below re-renders `null` because `getContent` is empty.
 */

import { useEffect, useState, type ReactNode } from "react";
import type { WorldManager } from "@/lib/framework/WorldManager";
import type { SectionContent } from "@/lib/framework/WorldStreamingManager";

export function StreamingSection<T>({
  world,
  sectionId,
  render,
}: {
  world: WorldManager;
  sectionId: string;
  render: (data: T) => ReactNode;
}) {
  const [content, setContent] = useState<SectionContent<T> | null>(
    () => world.getSectionContent<T>(sectionId),
  );

  useEffect(() => {
    setContent(world.getSectionContent<T>(sectionId));
    const unsubscribe = world.streaming.subscribe((event) => {
      if (event.sectionId !== sectionId) return;
      if (event.type === "load-complete") {
        setContent(world.getSectionContent<T>(sectionId));
      } else if (event.type === "unload") {
        setContent(null);
      }
    });
    return unsubscribe;
  }, [world, sectionId]);

  if (!content) return null;
  return <>{render(content.data)}</>;
}

/**
 * Subscribes to one section's content. Returns the loaded content or null.
 * Used when a renderer needs content from two sections at once (for example a
 * tile plus the shared texture it is built with).
 */
export function useStreamingContent<T>(
  world: WorldManager,
  sectionId: string,
): SectionContent<T> | null {
  const [content, setContent] = useState<SectionContent<T> | null>(() =>
    world.getSectionContent<T>(sectionId),
  );
  useEffect(() => {
    setContent(world.getSectionContent<T>(sectionId));
    const unsubscribe = world.streaming.subscribe((event) => {
      if (event.sectionId !== sectionId) return;
      if (event.type === "load-complete") setContent(world.getSectionContent<T>(sectionId));
      else if (event.type === "unload") setContent(null);
    });
    return unsubscribe;
  }, [world, sectionId]);
  return content;
}

export default StreamingSection;
