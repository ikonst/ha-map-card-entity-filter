import test from "node:test";
import assert from "node:assert/strict";
import pluginFactory from "../ha-map-card-entity-filter.js";

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.className = "";
    this.textContent = "";
    this.innerHTML = "";
    this.title = "";
    this.type = "";
    this.checked = false;
    this.indeterminate = false;
    this.style = {};
    this.attributes = {};
    this.childNodes = [];
    this.listeners = {};
    this._classes = new Set();
    this.classList = {
      contains: (cls) => this._classes.has(cls) || this.className.split(/\s+/).includes(cls),
      add: (...cls) => {
        for (const c of cls) this._classes.add(c);
        this.className = Array.from(this._classes).join(" ");
      },
      toggle: (cls, force) => {
        const shouldHave = force !== undefined ? Boolean(force) : !this._classes.has(cls);
        if (shouldHave) this._classes.add(cls);
        else this._classes.delete(cls);
        this.className = Array.from(this._classes).join(" ");
        return shouldHave;
      },
    };
  }
  appendChild(child) {
    this.childNodes.push(child);
    return child;
  }
  removeChild(child) {
    const idx = this.childNodes.indexOf(child);
    if (idx !== -1) this.childNodes.splice(idx, 1);
    return child;
  }
  get lastChild() {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
  }
  addEventListener(evt, fn) {
    if (!this.listeners[evt]) this.listeners[evt] = [];
    this.listeners[evt].push(fn);
  }
  dispatch(evt, eventObj = {}) {
    for (const fn of this.listeners[evt] || []) {
      fn({ stopPropagation() {}, ...eventObj });
    }
  }
  findAll(predicate, out = []) {
    if (predicate(this)) out.push(this);
    for (const c of this.childNodes) {
      if (c && typeof c.findAll === "function") c.findAll(predicate, out);
    }
    return out;
  }
}

function installFakeDom() {
  const storage = new Map();
  globalThis.document = {
    createElement: (tag) => new FakeElement(tag),
  };
  globalThis.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
    clear: () => storage.clear(),
  };
  return storage;
}

class FakePluginBase {
  constructor(map, name, options = {}) {
    this.map = map;
    this.name = name;
    this.options = options;
  }
}

function createFakeEnvironment({ entityConfigs, hassStates, initialRange } = {}) {
  const dateListeners = [];
  const dateRangeManager = {
    listeners: dateListeners,
    onDateRangeChange(cb) {
      this.listeners.push(cb);
    },
    emit(range) {
      for (const cb of [...this.listeners]) cb(range);
    },
  };

  let spreadUpdates = 0;
  const spreadMarkersService = {
    update() {
      spreadUpdates += 1;
    },
    get updates() {
      return spreadUpdates;
    },
  };

  const createdHistory = [];
  const cleanedUpIds = [];

  const ers = {
    entityConfigs,
    conditions: [],
    markerClusterGroup: null,
    _staticEntities: [],
    entities: [],
    _hasAnyConditions() {
      return false;
    },
    _isEntityConditionMet() {
      return true;
    },
    _createEntity(cfg) {
      const entity = {
        id: cfg.id,
        config: cfg,
        historyDates: null,
        refreshCount: 0,
        historyManager: {
          setHistoryDates(s, e) {
            entity.historyDates = { start: s, end: e };
          },
          refreshHistory() {
            entity.refreshCount += 1;
          },
        },
        cleanup() {
          cleanedUpIds.push(cfg.id);
        },
      };
      dateRangeManager.onDateRangeChange((range) => {
        entity.historyManager.setHistoryDates(range.start, range.end);
        entity.historyManager.refreshHistory();
      });
      createdHistory.push(cfg.id);
      return entity;
    },
    _rebuildEntitiesList() {
      this.entities = [...this._staticEntities];
    },
    _syncConditionalEntities() {
      if (!this._hasAnyConditions()) return;
      const activeById = new Map(this._staticEntities.map((e) => [e.id, e]));
      const next = [];
      let changed = false;
      for (const cfg of this.entityConfigs) {
        const existing = activeById.get(cfg.id);
        const visible = this._isEntityConditionMet(cfg);
        if (visible) {
          if (existing) {
            next.push(existing);
            activeById.delete(cfg.id);
          } else {
            next.push(this._createEntity(cfg));
            changed = true;
          }
        } else if (existing) {
          existing.cleanup(this.markerClusterGroup);
          activeById.delete(cfg.id);
          changed = true;
        }
      }
      if (changed) {
        this._staticEntities = next;
        this._rebuildEntitiesList();
      }
    },
  };

  // Simulate MapCard.setup() creating all entities before async plugin loads
  ers._staticEntities = entityConfigs.map((cfg) => ers._createEntity(cfg));
  ers._rebuildEntitiesList();

  const card = {
    entitiesRenderService: ers,
    spreadMarkersService,
    dateRangeManager,
    _isDarkMode: () => false,
  };

  const mapContainer = new FakeElement("div");
  mapContainer.getRootNode = () => ({ host: card });

  const addedControls = [];
  const L = {
    Control: {
      extend(proto) {
        return class FakeControl {
          constructor(opts) {
            this.options = opts;
          }
          addTo(map) {
            this.el = proto.onAdd.call(this, map);
            this.el.classList.add("leaflet-control");
            addedControls.push(this);
            return this;
          }
          remove() {
            proto.onRemove?.call(this);
          }
        };
      },
    },
    DomEvent: {
      disableClickPropagation() {},
      disableScrollPropagation() {},
    },
  };

  const map = {
    getContainer: () => mapContainer,
  };

  const hass = {
    panelUrl: "dashboard-map",
    connection: initialRange
      ? { "_energy_dashboard-map": { state: initialRange } }
      : {},
    states: hassStates,
  };

  return {
    L,
    map,
    hass,
    card,
    ers,
    dateRangeManager,
    spreadMarkersService,
    addedControls,
    cleanedUpIds,
    createdHistory,
  };
}

test("applies default visibility, group tri-state toggle, localStorage, date replay, and clean destroy", async () => {
  const storage = installFakeDom();
  const initialRange = {
    start: new Date("2026-12-26T00:00:00Z"),
    end: new Date("2026-12-26T23:59:59Z"),
  };

  const env = createFakeEnvironment({
    initialRange,
    entityConfigs: [
      { id: "zone.home", color: "#4CAF50" },
      { id: "person.ilya", color: "#1E88E5" },
      { id: "person.natasha", color: "#E91E63" },
      { id: "device_tracker.findmy_mr_kitty", color: "#FF9800" },
      { id: "device_tracker.pixel_9_pro", color: "#42A5F5" },
      { id: "device_tracker.ipad_2", color: "#00ACC1" },
    ],
    hassStates: {
      "person.ilya": { attributes: { friendly_name: "Ilya", latitude: 51.5, longitude: -0.1 } },
      "person.natasha": { attributes: { friendly_name: "Natasha", latitude: 51.5, longitude: -0.1 } },
      "device_tracker.findmy_mr_kitty": { attributes: { friendly_name: "Mr Kitty" } },
      "device_tracker.pixel_9_pro": { attributes: { friendly_name: "Pixel 9 Pro", latitude: 51.5, longitude: -0.1 } },
      "device_tracker.ipad_2": { attributes: { friendly_name: "iPad", latitude: 51.5, longitude: -0.1 } },
    },
  });

  const PluginClass = pluginFactory(env.L, FakePluginBase, console);
  const plugin = new PluginClass(env.map, "entity-filter", {
    title: "Show on map",
    collapsed: false,
    storage_key: "test_filter",
    groups: [
      {
        name: "People",
        entities: [
          { entity: "person.ilya", label: "Ilya" },
          { entity: "person.natasha", label: "Natasha" },
        ],
      },
      {
        name: "Pets",
        entities: [{ entity: "device_tracker.findmy_mr_kitty", label: "Mr Kitty" }],
      },
      {
        name: "Devices",
        default: false,
        entities: [
          { entity: "device_tracker.pixel_9_pro", label: "Pixel 9 Pro" },
          { entity: "device_tracker.ipad_2", label: "Zoe's iPad", default: true },
        ],
      },
    ],
  });
  plugin.hass = env.hass;
  await plugin.init();
  await plugin.renderMap();

  // zone.home (unlisted) stays visible; pixel_9_pro (default: false) is hidden
  assert.deepEqual(
    env.ers.entities.map((e) => e.id),
    [
      "zone.home",
      "person.ilya",
      "person.natasha",
      "device_tracker.findmy_mr_kitty",
      "device_tracker.ipad_2",
    ]
  );
  assert.ok(env.cleanedUpIds.includes("device_tracker.pixel_9_pro"));
  assert.equal(env.spreadMarkersService.updates, 1);

  const root = env.addedControls[0].el;
  await plugin.update();
  assert.equal(root.classList.contains("leaflet-control"), true);
  assert.equal(root.classList.contains("hmef-root"), true);

  // Collapse and re-expand must keep leaflet-control intact
  const closeBtn = root.findAll((el) => el.className === "hmef-close-btn")[0];
  closeBtn.dispatch("click");
  assert.equal(root.classList.contains("leaflet-control"), true);
  const toggleBtn = root.findAll((el) => el.className === "hmef-toggle-btn")[0];
  toggleBtn.dispatch("click");
  assert.equal(root.classList.contains("leaflet-control"), true);

  const groupCheckboxes = root.findAll(
    (el) => el.tagName === "LABEL" && el.className.includes("hmef-group-row")
  ).map((row) => row.childNodes[0]);

  // People: 2/2 checked, Pets: 1/1 checked, Devices: 1/2 indeterminate
  assert.equal(groupCheckboxes[0].checked, true);
  assert.equal(groupCheckboxes[0].indeterminate, false);
  assert.equal(groupCheckboxes[2].checked, false);
  assert.equal(groupCheckboxes[2].indeterminate, true);

  // Clicking Devices group checkbox checks all devices (enables pixel_9_pro)
  groupCheckboxes[2].dispatch("change");
  assert.ok(env.ers.entities.some((e) => e.id === "device_tracker.pixel_9_pro"));
  assert.equal(groupCheckboxes[2].checked, true);
  assert.equal(groupCheckboxes[2].indeterminate, false);

  // Wait a microtask for cached date range replay onto newly created pixel_9_pro
  await Promise.resolve();
  const pixelEntity = env.ers.entities.find((e) => e.id === "device_tracker.pixel_9_pro");
  assert.deepEqual(pixelEntity.historyDates, initialRange);
  assert.equal(pixelEntity.refreshCount, 1);

  // Saved in localStorage as explicit override
  assert.deepEqual(JSON.parse(storage.get("test_filter")), {
    "device_tracker.pixel_9_pro": true,
  });

  // Uncheck Devices group -> hides both devices and removes tracked dateRange listener
  const listenersBeforeHide = env.dateRangeManager.listeners.length;
  groupCheckboxes[2].dispatch("change");
  assert.equal(env.ers.entities.some((e) => e.id === "device_tracker.pixel_9_pro"), false);
  assert.equal(env.ers.entities.some((e) => e.id === "device_tracker.ipad_2"), false);
  assert.ok(env.dateRangeManager.listeners.length < listenersBeforeHide);

  // Reset restores defaults and clears localStorage
  const resetBtn = root.findAll((el) => el.tagName === "BUTTON" && el.textContent === "Reset")[0];
  resetBtn.dispatch("click");
  assert.equal(storage.has("test_filter"), false);
  assert.equal(env.ers.entities.some((e) => e.id === "device_tracker.ipad_2"), true);
  assert.equal(env.ers.entities.some((e) => e.id === "device_tracker.pixel_9_pro"), false);

  // Clean destroy restores original methods
  plugin.destroy();
  assert.equal(env.ers._hasAnyConditions(), false);
});
