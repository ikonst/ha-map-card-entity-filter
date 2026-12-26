# ha-map-card Entity Filter Plugin

A lightweight browser-local plugin for [`nathan-gs/ha-map-card`](https://github.com/nathan-gs/ha-map-card) (`v2.2.0+`) that adds a collapsible grouped checkbox panel to the map to show or hide individual entities and groups (markers, accuracy circles, and history trails) without needing Home Assistant `input_boolean` helpers.

## Features

- **Grouped checklists** with tri-state group master checkboxes (checked / unchecked / indeterminate).
- **Color legend dots** matching each entity's configured trail/marker color.
- **Browser-local persistence** via `localStorage` (each user/device keeps its own view, with **All** and **Reset** shortcuts).
- **Live date-range sync** with `energy-date-selection` when toggling hidden entities back on.
- **Native light & dark theme** styling via Home Assistant CSS variables.

## Usage

Install via Home Assistant Marketplace / HACS (custom plugin repository), then add the plugin to any `custom:map-card`:

```yaml
type: custom:map-card
history_date_selection: true
spread_markers: true
plugins:
  - name: entity-filter
    url: /local/community/ha-map-card-entity-filter/ha-map-card-entity-filter.js
    options:
      title: Show on map
      position: topright
      collapsed: true
      storage_key: ha_map_filter_main
      groups:
        - name: People
          entities:
            - entity: person.alice
              label: Alice
            - entity: person.bob
              label: Bob
        - name: Pets
          entities:
            - entity: device_tracker.cat
              label: Mr Kitty
        - name: Devices
          default: false
          entities:
            - entity: device_tracker.tablet
              label: Tablet
              default: true
            - entity: device_tracker.laptop
              label: Laptop
```

### Options

| Option | Default | Description |
| --- | --- | --- |
| `title` | `"Show on map"` | Button label and panel header title. |
| `position` | `"topright"` | Leaflet control corner (`topleft`, `topright`, `bottomleft`, `bottomright`). |
| `collapsed` | `true` | Start collapsed as a compact button showing `visible/total`. |
| `storage_key` | `"ha-map-card-entity-filter:<name>"` | `localStorage` key used to persist toggles per browser. |
| `include_unlisted` | `false` | When `true`, map entities not listed in `groups` are added to an `"Other"` group. When `false`, unlisted entities (e.g. `zone.home`) stay always visible. |
| `groups` | `[]` | Array of `{ name, default?, entities }` group definitions. Each entity may be an entity ID string or `{ entity, label?, default?, color? }`. |
