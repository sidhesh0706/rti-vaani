---
version: alpha
name: RTI-Vaani
colors:
  primary: "#2945cf"
  ink: "#18234a"
  muted: "#485573"
  canvas: "#f3f6ff"
  paper: "#ffffff"
  navy: "#171f50"
  mint: "#b8f6d7"
typography:
  body:
    fontFamily: "system-ui, Nirmala UI, sans-serif"
  display:
    fontFamily: "Trebuchet MS, Nirmala UI, system-ui, sans-serif"
rounded:
  panel: "24px"
  control: "12px"
spacing:
  gutter: "24px"
---
# RTI‑Vaani

## Overview

A calm civic help desk for a resident working on a phone. The welcome panel uses a speech waveform and an example of the exact task. The working screens use white paper for the transcript and draft, with a short progress strip.

## Colors

Cobalt identifies the main action. Navy frames the example on the welcome screen. Mint marks completed progress and the waveform. Use text and icon labels for status, including uncertainty about the authority.

## Typography

Use system fonts with Indian script fallbacks. Give Kannada and Hindi enough line height and allow labels to wrap. Use the display face for short headings and the brand.

## Layout

One reading column on phones. The welcome screen places its sample beside the headline when space allows. Forms and draft screens retain a readable line length and use the same action order.

## Components

The runtime CSS custom properties in public/styles.css implement the colors, fonts, spacing and radii above. Action buttons have large tap areas and visible focus. Transcripts, field changes and response messages stay visible in the main work area.
