---
version: alpha
name: RiskBau
description: A calm, light workspace with blue actions and colour-coded risks.
colors:
  primary: "#155dfc"
  secondary: "#52525c"
  tertiary: "#c10007"
  neutral: "#fafafa"
  surface: "#ffffff"
  ink: "#18181b"
  on-primary: "#ffffff"
  line: "#e4e4e7"
  risk-high: "#fef2f2"
  risk-medium: "#fffbeb"
  on-risk-medium: "#973c00"
typography:
  h1:
    fontFamily: Inter Variable
    fontSize: 30px
    fontWeight: 700
  h2:
    fontFamily: Inter Variable
    fontSize: 20px
    fontWeight: 600
  body:
    fontFamily: Inter Variable
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
rounded:
  md: 12px
  lg: 16px
  xl: 24px
spacing:
  sm: 8px
  md: 16px
  lg: 24px
components:
  page:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    rounded: "{rounded.xl}"
    padding: 24px
  card-border:
    backgroundColor: "{colors.line}"
  button-main:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.lg}"
    height: 48px
  risk-high:
    backgroundColor: "{colors.risk-high}"
    textColor: "{colors.tertiary}"
    rounded: "{rounded.md}"
  risk-medium:
    backgroundColor: "{colors.risk-medium}"
    textColor: "{colors.on-risk-medium}"
    rounded: "{rounded.md}"
---

# RiskBau design rules

Read this before changing a screen or its text.

## Overview

RiskBau checks building contracts for small Viennese firms, often on a phone on site. The look is light and calm: white cards on a pale grey page, blue for actions, and colour where a risk needs attention. The text is what keeps it from sounding generic, so the wording rules below matter most.

## Colors

- **Primary** blue is for actions and the active tab.
- Red, orange, amber and purple mark the four kinds of finding in a report (risks, low prices, missing positions, hidden costs). Always pair the colour with a word.

## Typography

Inter throughout. Headings go from h1 to h3 without skipping a level.

## Layout

One column on phones, no sideways scrolling from 320px up. Everything you can press is at least 44px high on touch devices.

## Shapes

Cards have 24px corners, buttons and fields 12 to 16px.

## Components

- An empty screen says why it is empty and offers one next step.
- An error appears next to the button that caused it and says what to do.

## Do's and Don'ts

- Do write short German sentences with "du" and name the concrete thing: "0,5 % je Kalendertag", not "ungünstige Konditionen".
- Do label a button with what it does and use the same words for the same thing everywhere.
- Do say that a KI writes the reports and that prices are estimates.
- Don't put "AI", "smart" or "Assistent" in names. Name the task: "Klausel umformulieren".
- Don't use slogans, emoji or sparkle icons.
- Don't use em dashes in interface text.
- Don't invent customers, quotes, numbers, certificates or guarantees. An invented example is labelled as one.
