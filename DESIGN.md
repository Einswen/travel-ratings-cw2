# Travel Ratings Design

## Scene and theme

A traveller sits beside a bright window, comparing a few places on a laptop before saving a route to their phone. The interface is light, readable and lively, with generous white space and a restrained blue-violet action colour. Travel energy comes from clear place names, category colours and responsive selection feedback.

## Colour strategy

Restrained product palette. The impeccable seed is hue 280; the primary uses hue 274 with a lower lightness for legibility. Background is pure white. A pale yellow accent highlights the coursework-data notice, and blue-violet identifies active actions. All authored colour tokens use OKLCH.

## Typography

System sans-serif; 16px body, 14px compact metadata, 20/26/40px heading hierarchy. Tabular numerals for rating and count comparisons. Prose width capped at 70ch.

## Layout and components

Top navigation, compact task introduction, filter workspace and responsive place grid. Detail pages have a wide review column and a rating sidebar. Comparison uses a semantic table in a labelled horizontally scrollable region. Native forms, details disclosures and inline deletion confirmation preserve familiar keyboard behaviour.

## State and motion

Visible content by default. Skeleton loading, useful empty states, recoverable errors, inline success feedback and disabled pending actions. Short colour and opacity transitions only, with reduced-motion support.
