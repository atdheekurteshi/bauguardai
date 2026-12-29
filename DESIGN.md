---
version: alpha
name: RiskBau
description: A construction document corrected in red pencil.
colors:
  primary: "#1b1d1a"
  secondary: "#575b54"
  tertiary: "#b3261e"
  neutral: "#eceee9"
  surface: "#ffffff"
  on-primary: "#ffffff"
  line: "#cfd2ca"
  edge: "#858a80"
  error-wash: "#fbeceb"
  on-error-wash: "#7d1812"
typography:
  h1:
    fontFamily: Archivo Variable
    fontSize: 2.25rem
    fontWeight: 700
    lineHeight: 1.15
  h2:
    fontFamily: Archivo Variable
    fontSize: 1.5rem
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: Source Sans 3 Variable
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.5
  mark:
    fontFamily: Source Sans 3 Variable
    fontSize: 15px
    fontWeight: 600
rounded:
  sm: 2px
  md: 4px
spacing:
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
components:
  page:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.primary}"
    typography: "{typography.body}"
  page-note:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.secondary}"
  rule:
    backgroundColor: "{colors.line}"
    height: 1px
  field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
    height: 48px
  field-border:
    backgroundColor: "{colors.edge}"
  button-main:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: 48px
  mark-high:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.mark}"
    rounded: "{rounded.sm}"
  notice-error:
    backgroundColor: "{colors.error-wash}"
    textColor: "{colors.on-error-wash}"
---

# RiskBau design rules

Read this before changing a screen. The values live in `src/index.css`; change both together.

## Overview

RiskBau reads a building contract the way an experienced site manager does: with a red pencil. The interface looks like the document being checked, on paper, in ink, with rules between the entries. Users are owners and estimators of small Viennese building firms, often on a phone on site.

## Colors

- **Primary (ink)** is for text and for the main action.
- **Tertiary (pencil red)** only marks a problem in a contract, an error, or a permanent deletion. Never use it for decoration, links or main buttons.
- **Neutral** is the page, **surface** is the paper on it.
- **Line** separates entries, **edge** outlines things you can press or fill in.
- No other hues. No gradients.

## Typography

Headings use Archivo, slightly condensed (`font-stretch: 86%`). Everything else uses Source Sans 3 at 17px. Text is never smaller than 15px, except the labels in the phone's bottom bar (13px). No capitals for emphasis and no letter-spacing. Lines of prose stay below 42rem.

## Layout

Lists are separated by rules, not placed in cards. Text is aligned left. One column on phones; no sideways scrolling from 320px up. Everything you can press is at least 44px high.

## Elevation & Depth

None. No shadows, blur or glass.

## Shapes

Corners are 2px on marks and 4px on buttons and fields. No pills and no circles behind icons.

## Components

- One main button (`.btn-main`) per view; the rest are `.btn` or `.btn-text`.
- Severity is shown by shape as well as colour: high is filled, medium is outlined in red, low is outlined in grey (`RiskMark`).
- An empty screen says why it is empty and offers one next step.
- An error appears next to the button that caused it and says what to do.
- Icons appear only in the phone's bottom bar, on "Zurück" and on the camera button.
- Motion: a button moves 1px when pressed. Pages, tabs and lists do not animate.

## Do's and Don'ts

- Do write short German sentences with "du" and name the concrete thing: "0,5 % je Kalendertag", not "ungünstige Konditionen".
- Do label a button with what it does and use the same words for the same thing everywhere.
- Do say that a KI writes the reports and that prices are estimates.
- Don't put "AI", "smart" or "Assistent" in names. Name the task: "Klausel umformulieren".
- Don't use slogans, emoji, sparkle icons, or a small label above a heading.
- Don't invent customers, quotes, numbers, certificates or guarantees. An invented example is labelled as one.
