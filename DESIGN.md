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
  line: "#d6dff0"
  field: "#f9fbff"
  fieldLine: "#909fc1"
  error: "#9b371f"
  warningFill: "#fff0cb"
  warningInk: "#6e3f0d"
typography:
  body:
    fontFamily: "system-ui, Nirmala UI, sans-serif"
  display:
    fontFamily: "Trebuchet MS, Nirmala UI, system-ui, sans-serif"
rounded:
  panel: "16px"
  control: "12px"
  compact: "8px"
  glyph: "2px"
spacing:
  gutter: "24px"
---
# RTI‑Vaani

## Overview

A calm civic help desk for a resident working on a phone. The welcome example pairs a spoken road complaint with the two records it becomes. The waveform identifies speech and the document icon identifies a record. Working screens put the current step, transcript, and draft in a consistent reading order.

## Colors

Cobalt identifies the main action. Navy sets the fictional transcript apart from the list of records. Mint marks completed progress and the waveform. Text labels explain uncertainty and are visible near the action that produced them.

## Typography

Use system fonts with Indian script fallbacks. Give Kannada and Hindi enough line height and allow labels to wrap. Use the display face for short headings and the brand.

## Layout

One reading column on phones. On desktop the welcome example sits beside the headline, with a continuous layout from transcript to records. The narrower working screens use a consistent toolbar, a numbered progress strip, and feedback beside the current input.

## Components

The runtime CSS custom properties in public/styles.css implement the colors, fonts, spacing and radii above. Action buttons have large tap areas and visible focus. Transcripts, field changes and response messages stay visible in the main work area.
