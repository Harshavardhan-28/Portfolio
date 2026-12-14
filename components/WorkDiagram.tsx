"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { useIsDark } from "@/lib/hooks";

/*
  A node-and-line picture of a role's work, drawn by the taste-skill diagram kit
  (public/assets/diagrams/diagram.js, styled by diagram.css and the .work-dg token
  map in app/globals.css). The kit is a plain ES module served from /public, so it
  is loaded at runtime rather than bundled.

  The wrapper is the kit's ".panel": the diagram fills it, the panel grows when
  the nodes need more room, and a running loop puts its pause disc in its corner.
  The kit owns the .dg element's children: React renders it empty and hands the
  spec straight to mount(). (Rendering the spec into it with
  dangerouslySetInnerHTML let a dev hot reload write that markup back over the
  drawing, leaving the panel blank.)
*/

type Diagram = { destroy(): void };
type Kit = { mount(el: HTMLElement, spec: object, opts?: object): Diagram };

const KIT_URL = "/assets/diagrams/diagram.js";
let kit: Promise<Kit> | null = null;
const loadKit = () =>
  (kit ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ KIT_URL).then(
    (m: { default: Kit }) => m.default
  ));

export default function WorkDiagram({
  spec,
  className = "",
  style,
  still = false,
}: {
  spec: { alt?: string; motion?: { pulse?: string } } & object;
  className?: string;
  /** Panel tokens, e.g. { "--p-h": "340px" } (the kit's minimum panel height). */
  style?: CSSProperties;
  /** Hold the loop on its still and play it only while the pointer is on the
   *  card (the kit's data-dg-still): keeps to one running loop per screen. */
  still?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // The kit reads the ground's lightness once per draw (halo, shadows), so a theme
  // change draws it again.
  const dark = useIsDark();
  const json = JSON.stringify(spec);
  // A diagram held with "pulse": "none" (work studied, not built) rests with no
  // route lit, rather than on the kit's frozen "busiest moment" (see globals.css).
  const quiet = spec.motion?.pulse === "none";

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let d: Diagram | undefined;
    let gone = false;
    loadKit()
      .then((api) => {
        if (!gone) d = api.mount(el, JSON.parse(json));
      })
      .catch((err) => console.error("WorkDiagram: could not load the diagram kit", err));
    return () => {
      gone = true;
      d?.destroy();
    };
  }, [json, dark]);

  return (
    <>
      {/* React 19 hoists a precedence stylesheet into <head> once and holds the
          render until it loads; the kit's CSS ships untouched from /public. */}
      {/* eslint-disable-next-line @next/next/no-css-tags */}
      <link rel="stylesheet" href="/assets/diagrams/diagram.css" precedence="default" />
      <div
        className={`panel work-dg ${className}`}
        style={style}
        data-quiet={quiet || undefined}
        data-dg-still={still ? "" : undefined}
      >
        <div
          ref={ref}
          className="dg"
          data-diagram=""
          data-icon-base="/assets/icons"
          role="img"
          aria-label={spec.alt}
        />
      </div>
    </>
  );
}
