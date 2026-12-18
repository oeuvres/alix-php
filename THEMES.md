# Alix themes

Themes use the [Material Design 3 color roles](https://m3.material.io/styles/color/the-color-system/)
and the CSS token names documented by [Material Web](https://material-web.dev/theming/color/).
Alix uses native HTML/CSS and its own components. There is no Material library.

The default palette is in `assets/css/alix-theme.css`. A corpus can override
it in `assets/css/{baseKey}-theme.css`, for example `rougemont-theme.css`.
The default is always loaded first. A corpus theme need only redefine the
roles it changes.

| Role (prefix `--md-sys-color-`) | Use in Alix |
| --- | --- |
| primary / on-primary | Actions, links, navigation in light mode |
| secondary | Less prominent statistical series |
| tertiary | Emphasised marks and data |
| error | Errors |
| surface | Search results, map, reading area, input fields |
| surface-container-low | Subtle grouped areas |
| surface-container | Header/search controls, sidebars |
| surface-container-high | Selected/hovered areas, dark navigation |
| on-surface | Text and icons on surfaces |
| on-surface-variant | Secondary text and neutral data details |
| outline / outline-variant | Functional outlines, axes and separators |
| shadow | Base shadow color |

Color roles are distinct from statistical series colors. Cluster/focus
hues in the map have their own data semantics; they are not theme tokens.
Low-strength cluster fills blend toward the plot surface in both schemes.
SVG exports include the palette and scheme of the displayed map.

## Light and dark themes

Every color role can contain a light and a dark value:

```css
:root {
  --md-sys-color-primary: light-dark(#913c2a, #ffb59f);
  --md-sys-color-on-primary: light-dark(#fff, #51210f);
}
```

The shared theme sets `color-scheme: light dark`. By default, the browser
follows the system preference. The header's sun/moon button explicitly
sets the light or dark class on the root element. Its choice is stored
under `alix-theme` in localStorage and restored before styles load, across
Alix pages and corpora on the same origin. Removing this storage entry
restores the system preference. Printing always uses the light scheme.

No additional palette stylesheet is needed, and automatic dark mode still
works without JavaScript. This requires a modern browser supporting CSS
`light-dark()` and `color-mix()`.

`--md-ref-typeface-plain` and `--md-ref-typeface-brand` control interface
and heading fonts. `--reader-font-family` is an Alix-specific typography
role, for reading text. The common type scale and small corner radius can
also be overridden. Teinte uses the same palette and no longer defines its
own root theme. This copy of Teinte expects the shared Alix theme and layout.

## Migrating an existing corpus theme

Replace the old color variables (`--color-*`, `--ui-*`, `--chrome-*`,
`--reader-bg`, etc.) with roles from the table. Remove old component
overrides for hover, active and disabled states; shared rules derive these
from the palette. Existing external themes using the old names must be
migrated; no legacy alias layer is provided.
