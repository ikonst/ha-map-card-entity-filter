/**
 * Grouped browser-local entity visibility filter plugin for nathan-gs/ha-map-card.
 *
 * Adds a collapsible Leaflet control with grouped checkboxes (including tri-state
 * group master toggles, color legend dots, and localStorage persistence) that
 * dynamically shows/hides markers, accuracy circles, and history trails per browser
 * without requiring Home Assistant input_boolean helpers.
 */

const FILTER_ICON_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">' +
  '<path d="M14,12V19.88C14.04,20.18 13.94,20.5 13.71,20.71C13.32,21.1 12.69,21.1 12.3,20.71L10.29,18.7C10.06,18.47 9.96,18.16 10,17.87V12H9.97L4.21,4.62C3.87,4.19 3.95,3.56 4.38,3.22C4.57,3.08 4.78,3 5,3V3H19V3C19.22,3 19.43,3.08 19.62,3.22C20.05,3.56 20.13,4.19 19.79,4.62L14.03,12H14Z"/>' +
  "</svg>";

const CLOSE_ICON_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">' +
  '<path d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"/>' +
  "</svg>";

const SCOPED_CSS = `
.hmef-root {
  font-family: var(--paper-font-body1_-_font-family, Roboto, system-ui, -apple-system, sans-serif);
  font-size: 13px;
  line-height: 1.35;
  color: var(--primary-text-color, #212121);
  user-select: none;
  -webkit-user-select: none;
}
.hmef-root.hmef-dark {
  color: var(--primary-text-color, #e1e1e1);
}
.hmef-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.14));
  border-radius: 8px;
  background: var(--ha-card-background, var(--card-background-color, #ffffff));
  color: var(--primary-text-color, #212121);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
  cursor: pointer;
  font: inherit;
  font-weight: 500;
}
.hmef-dark .hmef-toggle-btn {
  background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
  color: var(--primary-text-color, #e1e1e1);
  border-color: var(--divider-color, rgba(255, 255, 255, 0.16));
}
.hmef-toggle-btn:hover {
  filter: brightness(0.96);
}
.hmef-dark .hmef-toggle-btn:hover {
  filter: brightness(1.12);
}
.hmef-count-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--secondary-background-color, rgba(0, 0, 0, 0.08));
  color: var(--secondary-text-color, #616161);
}
.hmef-dark .hmef-count-pill {
  background: var(--secondary-background-color, rgba(255, 255, 255, 0.12));
  color: var(--secondary-text-color, #b0b0b0);
}
.hmef-panel {
  width: 248px;
  max-width: calc(100vw - 40px);
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.14));
  border-radius: 10px;
  background: var(--ha-card-background, var(--card-background-color, #ffffff));
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
  overflow: hidden;
}
.hmef-dark .hmef-panel {
  background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
  border-color: var(--divider-color, rgba(255, 255, 255, 0.16));
}
.hmef-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.1));
}
.hmef-dark .hmef-header {
  border-bottom-color: var(--divider-color, rgba(255, 255, 255, 0.1));
}
.hmef-title {
  font-weight: 600;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hmef-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.hmef-link-btn {
  border: none;
  background: transparent;
  color: var(--primary-color, #03a9f4);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  padding: 2px 5px;
  border-radius: 4px;
  cursor: pointer;
}
.hmef-link-btn:hover {
  background: rgba(3, 169, 244, 0.12);
}
.hmef-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--secondary-text-color, #757575);
  width: 24px;
  height: 24px;
  border-radius: 6px;
  cursor: pointer;
  padding: 0;
}
.hmef-close-btn:hover {
  background: var(--secondary-background-color, rgba(0, 0, 0, 0.08));
  color: var(--primary-text-color, #212121);
}
.hmef-dark .hmef-close-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--primary-text-color, #e1e1e1);
}
.hmef-body {
  max-height: 340px;
  overflow-y: auto;
  padding: 6px 8px 8px;
}
.hmef-group {
  margin-bottom: 6px;
}
.hmef-group:last-child {
  margin-bottom: 0;
}
.hmef-row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 4px;
  border-radius: 6px;
  cursor: pointer;
}
.hmef-row:hover {
  background: var(--secondary-background-color, rgba(0, 0, 0, 0.05));
}
.hmef-dark .hmef-row:hover {
  background: rgba(255, 255, 255, 0.06);
}
.hmef-group-row {
  font-weight: 600;
}
.hmef-item-row {
  padding-left: 22px;
  font-weight: 400;
}
.hmef-checkbox {
  margin: 0;
  width: 15px;
  height: 15px;
  accent-color: var(--primary-color, #03a9f4);
  cursor: pointer;
  flex-shrink: 0;
}
.hmef-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
  border: 1px solid rgba(0, 0, 0, 0.15);
}
.hmef-dark .hmef-dot {
  border-color: rgba(255, 255, 255, 0.2);
}
.hmef-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hmef-status {
  font-size: 11px;
  color: var(--secondary-text-color, #757575);
  flex-shrink: 0;
}
.hmef-status-muted {
  opacity: 0.72;
}
`;

function normalizeGroups(rawGroups) {
  if (!Array.isArray(rawGroups)) {
    return [];
  }
  return rawGroups
    .filter((group) => group && typeof group === "object")
    .map((group, index) => {
      const items = (Array.isArray(group.entities) ? group.entities : [])
        .map((entry) => {
          if (typeof entry === "string") {
            return {
              entity: entry,
              label: null,
              defaultVisible: group.default !== false,
              color: null,
            };
          }
          if (entry && typeof entry === "object" && entry.entity) {
            return {
              entity: String(entry.entity),
              label: entry.label ?? null,
              defaultVisible:
                entry.default !== undefined
                  ? Boolean(entry.default)
                  : group.default !== false,
              color: entry.color ?? null,
            };
          }
          return null;
        })
        .filter(Boolean);

      return {
        name: String(group.name || `Group ${index + 1}`),
        items,
      };
    })
    .filter((group) => group.items.length > 0);
}

export default function (L, pluginBase, Logger) {
  return class EntityFilterPlugin extends pluginBase {
    constructor(map, name, options = {}) {
      super(map, name, options);
      this._title = options.title || "Show on map";
      this._position = options.position || "topright";
      this._collapsed = options.collapsed !== false;
      this._storageKey = options.storage_key || `ha-map-card-entity-filter:${name}`;
      this._includeUnlisted = Boolean(options.include_unlisted);
      this._groups = normalizeGroups(options.groups);

      this._defaults = new Map();
      this._overrides = new Map();
      this._card = null;
      this._control = null;
      this._rootEl = null;
      this._destroyed = false;

      // Saved original methods on MapCard services so destroy() restores cleanly
      this._origHasAnyConditions = null;
      this._origIsEntityConditionMet = null;
      this._origCreateEntity = null;
      this._origOnDateRangeChange = null;
      this._onDateRange = null;
      this._lastDateRange = null;
      this._activeCreateEntityId = null;
      this._entityDateListeners = new Map();

      // DOM references for lightweight live updates
      this._itemEls = new Map();
      this._groupEls = new Map();
      this._countPillEl = null;

      this._indexDefaults();
      this._loadOverrides();
    }

    _indexDefaults() {
      this._defaults.clear();
      for (const group of this._groups) {
        for (const item of group.items) {
          if (!this._defaults.has(item.entity)) {
            this._defaults.set(item.entity, item.defaultVisible);
          }
        }
      }
    }

    _loadOverrides() {
      this._overrides.clear();
      try {
        const raw = globalThis.localStorage?.getItem(this._storageKey);
        if (!raw) {
          return;
        }
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          for (const [entityId, visible] of Object.entries(parsed)) {
            if (typeof visible === "boolean") {
              this._overrides.set(entityId, visible);
            }
          }
        }
      } catch (err) {
        Logger?.warn?.(`[EntityFilterPlugin] Could not read localStorage: ${err}`);
      }
    }

    _saveOverrides() {
      try {
        if (this._overrides.size === 0) {
          globalThis.localStorage?.removeItem(this._storageKey);
          return;
        }
        const obj = Object.fromEntries(this._overrides.entries());
        globalThis.localStorage?.setItem(this._storageKey, JSON.stringify(obj));
      } catch (err) {
        Logger?.warn?.(`[EntityFilterPlugin] Could not save localStorage: ${err}`);
      }
    }

    _isEntityVisible(entityId) {
      if (!this._defaults.has(entityId)) {
        return true;
      }
      if (this._overrides.has(entityId)) {
        return this._overrides.get(entityId);
      }
      return this._defaults.get(entityId);
    }

    _setEntityVisible(entityId, visible) {
      const def = this._defaults.get(entityId);
      if (visible === def) {
        this._overrides.delete(entityId);
      } else {
        this._overrides.set(entityId, Boolean(visible));
      }
    }

    _findHostCard() {
      const container = this.map?.getContainer?.();
      const rootNode = container?.getRootNode?.();
      if (rootNode && rootNode.host && rootNode.host.entitiesRenderService) {
        return rootNode.host;
      }
      return null;
    }

    _seedInitialDateRange() {
      const conn = this.hass?.connection;
      if (!conn) {
        return;
      }
      const panelUrl = this.hass?.panelUrl;
      const collection =
        (panelUrl && conn[`_energy_${panelUrl}`]) || conn._energy || null;
      if (collection?.state?.start) {
        this._lastDateRange = collection.state;
      }
    }

    _attachToCard() {
      this._card = this._findHostCard();
      if (!this._card) {
        Logger?.warn?.(
          "[EntityFilterPlugin] Could not locate host map-card element; filter will not be applied."
        );
        return false;
      }

      const ers = this._card.entitiesRenderService;
      if (!ers) {
        return false;
      }

      if (this._includeUnlisted && Array.isArray(ers.entityConfigs)) {
        const unlisted = ers.entityConfigs
          .filter((cfg) => cfg?.id && !this._defaults.has(cfg.id))
          .map((cfg) => ({
            entity: cfg.id,
            label: null,
            defaultVisible: true,
            color: cfg.color ?? null,
          }));
        if (unlisted.length > 0) {
          this._groups.push({ name: "Other", items: unlisted });
          this._indexDefaults();
        }
      }

      // Hook dateRangeManager so newly shown entities receive the active date range
      // immediately and hidden entities do not leak date-range listeners.
      const drm = this._card.dateRangeManager;
      if (drm && typeof drm.onDateRangeChange === "function") {
        this._seedInitialDateRange();
        this._origOnDateRangeChange = drm.onDateRangeChange.bind(drm);
        this._onDateRange = (range) => {
          this._lastDateRange = range;
        };
        this._origOnDateRangeChange(this._onDateRange);

        drm.onDateRangeChange = (cb) => {
          this._origOnDateRangeChange(cb);
          const eid = this._activeCreateEntityId;
          if (!eid) {
            return;
          }
          if (!this._entityDateListeners.has(eid)) {
            this._entityDateListeners.set(eid, []);
          }
          this._entityDateListeners.get(eid).push(cb);

          if (this._lastDateRange) {
            const range = this._lastDateRange;
            queueMicrotask(() => {
              if (
                !this._destroyed &&
                Array.isArray(drm.listeners) &&
                drm.listeners.includes(cb) &&
                this._isEntityVisible(eid)
              ) {
                cb(range);
              }
            });
          }
        };
      }

      if (typeof ers._createEntity === "function") {
        this._origCreateEntity = ers._createEntity.bind(ers);
        ers._createEntity = (configEntity) => {
          this._activeCreateEntityId = configEntity?.id ?? null;
          try {
            return this._origCreateEntity(configEntity);
          } finally {
            this._activeCreateEntityId = null;
          }
        };
      }

      if (typeof ers._hasAnyConditions === "function") {
        this._origHasAnyConditions = ers._hasAnyConditions.bind(ers);
        ers._hasAnyConditions = () => true;
      }

      if (typeof ers._isEntityConditionMet === "function") {
        this._origIsEntityConditionMet = ers._isEntityConditionMet.bind(ers);
        ers._isEntityConditionMet = (configEntity) => {
          if (configEntity?.id && !this._isEntityVisible(configEntity.id)) {
            return false;
          }
          return this._origIsEntityConditionMet(configEntity);
        };
      }

      return true;
    }

    _detachListenersForHiddenEntities() {
      const ers = this._card?.entitiesRenderService;
      const drm = this._card?.dateRangeManager;
      if (!ers) {
        return;
      }

      const activeEntities = ers._staticEntities ?? ers.entities ?? [];
      for (const entity of activeEntities) {
        if (!entity?.id || this._isEntityVisible(entity.id)) {
          continue;
        }
        // Prevent any date-range listener registered before plugin load from
        // re-subscribing a hidden entity's history when the date picker changes.
        if (entity.historyManager) {
          entity.historyManager.refreshHistory = () => {};
        }
        const tracked = this._entityDateListeners.get(entity.id);
        if (tracked && Array.isArray(drm?.listeners)) {
          for (const cb of tracked) {
            const idx = drm.listeners.indexOf(cb);
            if (idx !== -1) {
              drm.listeners.splice(idx, 1);
            }
          }
          this._entityDateListeners.delete(entity.id);
        }
      }
    }

    _applyFilter() {
      const ers = this._card?.entitiesRenderService;
      if (!ers) {
        return;
      }
      this._detachListenersForHiddenEntities();
      if (typeof ers._syncConditionalEntities === "function") {
        ers._syncConditionalEntities();
      }
      this._card.spreadMarkersService?.update?.();
    }

    _isDarkMode() {
      if (typeof this._card?._isDarkMode === "function") {
        return Boolean(this._card._isDarkMode());
      }
      return Boolean(this.map?.getContainer?.()?.classList?.contains("dark"));
    }

    _getEntityColor(item) {
      if (item.color) {
        return item.color;
      }
      const cfg = this._card?.entitiesRenderService?.entityConfigs?.find(
        (c) => c?.id === item.entity
      );
      return cfg?.color || "#9e9e9e";
    }

    _getEntityLabel(item) {
      if (item.label) {
        return item.label;
      }
      const stateObj = this.hass?.states?.[item.entity];
      return stateObj?.attributes?.friendly_name || item.entity;
    }

    _getEntityStatusText(entityId) {
      const stateObj = this.hass?.states?.[entityId];
      if (!stateObj) {
        return "missing";
      }
      const attrs = stateObj.attributes || {};
      const hasCoords = attrs.latitude != null && attrs.longitude != null;
      if (!hasCoords) {
        return "no fix";
      }
      return "";
    }

    _getCounts() {
      let visible = 0;
      let total = 0;
      for (const entityId of this._defaults.keys()) {
        total += 1;
        if (this._isEntityVisible(entityId)) {
          visible += 1;
        }
      }
      return { visible, total };
    }

    _buildControlDom() {
      const root = document.createElement("div");
      root.className = this._isDarkMode() ? "hmef-root hmef-dark" : "hmef-root";

      const styleEl = document.createElement("style");
      styleEl.textContent = SCOPED_CSS;
      root.appendChild(styleEl);

      this._rootEl = root;
      this._renderContent();

      L.DomEvent.disableClickPropagation(root);
      L.DomEvent.disableScrollPropagation(root);
      for (const evt of ["touchstart", "pointerdown"]) {
        root.addEventListener(evt, (e) => e.stopPropagation(), { passive: true });
      }
      return root;
    }

    _renderContent() {
      if (!this._rootEl) {
        return;
      }
      this._rootEl.className = this._isDarkMode()
        ? "hmef-root hmef-dark"
        : "hmef-root";

      // Preserve the first child (<style>) and rebuild UI nodes
      while (this._rootEl.childNodes.length > 1) {
        this._rootEl.removeChild(this._rootEl.lastChild);
      }
      this._itemEls.clear();
      this._groupEls.clear();
      this._countPillEl = null;

      const { visible, total } = this._getCounts();

      if (this._collapsed) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hmef-toggle-btn";
        btn.title = this._title;
        btn.setAttribute("aria-expanded", "false");
        btn.innerHTML = FILTER_ICON_SVG;

        const labelSpan = document.createElement("span");
        labelSpan.textContent = this._title;
        btn.appendChild(labelSpan);

        const pill = document.createElement("span");
        pill.className = "hmef-count-pill";
        pill.textContent = `${visible}/${total}`;
        btn.appendChild(pill);
        this._countPillEl = pill;

        btn.addEventListener("click", () => {
          this._collapsed = false;
          this._renderContent();
        });

        this._rootEl.appendChild(btn);
        return;
      }

      const panel = document.createElement("div");
      panel.className = "hmef-panel";

      // Header
      const header = document.createElement("div");
      header.className = "hmef-header";

      const title = document.createElement("span");
      title.className = "hmef-title";
      title.textContent = this._title;
      header.appendChild(title);

      const actions = document.createElement("div");
      actions.className = "hmef-actions";

      const allBtn = document.createElement("button");
      allBtn.type = "button";
      allBtn.className = "hmef-link-btn";
      allBtn.textContent = "All";
      allBtn.title = "Show all entities";
      allBtn.addEventListener("click", () => {
        for (const entityId of this._defaults.keys()) {
          this._setEntityVisible(entityId, true);
        }
        this._saveOverrides();
        this._applyFilter();
        this._syncDomStates();
      });
      actions.appendChild(allBtn);

      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "hmef-link-btn";
      resetBtn.textContent = "Reset";
      resetBtn.title = "Restore defaults";
      resetBtn.addEventListener("click", () => {
        this._overrides.clear();
        this._saveOverrides();
        this._applyFilter();
        this._syncDomStates();
      });
      actions.appendChild(resetBtn);

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "hmef-close-btn";
      closeBtn.title = "Collapse";
      closeBtn.setAttribute("aria-label", "Collapse filter");
      closeBtn.innerHTML = CLOSE_ICON_SVG;
      closeBtn.addEventListener("click", () => {
        this._collapsed = true;
        this._renderContent();
      });
      actions.appendChild(closeBtn);

      header.appendChild(actions);
      panel.appendChild(header);

      // Body with groups
      const body = document.createElement("div");
      body.className = "hmef-body";

      for (const group of this._groups) {
        const groupWrap = document.createElement("div");
        groupWrap.className = "hmef-group";

        const groupRow = document.createElement("label");
        groupRow.className = "hmef-row hmef-group-row";

        const groupCb = document.createElement("input");
        groupCb.type = "checkbox";
        groupCb.className = "hmef-checkbox";
        groupCb.addEventListener("change", () => {
          const allChecked = group.items.every((item) =>
            this._isEntityVisible(item.entity)
          );
          const nextState = !allChecked;
          for (const item of group.items) {
            this._setEntityVisible(item.entity, nextState);
          }
          this._saveOverrides();
          this._applyFilter();
          this._syncDomStates();
        });
        groupRow.appendChild(groupCb);

        const groupName = document.createElement("span");
        groupName.className = "hmef-label";
        groupName.textContent = group.name;
        groupRow.appendChild(groupName);

        const groupCount = document.createElement("span");
        groupCount.className = "hmef-status";
        groupRow.appendChild(groupCount);

        this._groupEls.set(group, { checkbox: groupCb, countEl: groupCount });
        groupWrap.appendChild(groupRow);

        for (const item of group.items) {
          const itemRow = document.createElement("label");
          itemRow.className = "hmef-row hmef-item-row";

          const itemCb = document.createElement("input");
          itemCb.type = "checkbox";
          itemCb.className = "hmef-checkbox";
          itemCb.addEventListener("change", () => {
            this._setEntityVisible(item.entity, itemCb.checked);
            this._saveOverrides();
            this._applyFilter();
            this._syncDomStates();
          });
          itemRow.appendChild(itemCb);

          const dot = document.createElement("span");
          dot.className = "hmef-dot";
          dot.style.backgroundColor = this._getEntityColor(item);
          itemRow.appendChild(dot);

          const label = document.createElement("span");
          label.className = "hmef-label";
          label.textContent = this._getEntityLabel(item);
          itemRow.appendChild(label);

          const status = document.createElement("span");
          status.className = "hmef-status hmef-status-muted";
          itemRow.appendChild(status);

          this._itemEls.set(item, {
            checkbox: itemCb,
            labelEl: label,
            statusEl: status,
            dotEl: dot,
          });
          groupWrap.appendChild(itemRow);
        }

        body.appendChild(groupWrap);
      }

      panel.appendChild(body);
      this._rootEl.appendChild(panel);
      this._syncDomStates();
    }

    _syncDomStates() {
      if (this._rootEl) {
        this._rootEl.className = this._isDarkMode()
          ? "hmef-root hmef-dark"
          : "hmef-root";
      }

      if (this._countPillEl) {
        const { visible, total } = this._getCounts();
        this._countPillEl.textContent = `${visible}/${total}`;
      }

      for (const [group, refs] of this._groupEls.entries()) {
        let checkedCount = 0;
        for (const item of group.items) {
          if (this._isEntityVisible(item.entity)) {
            checkedCount += 1;
          }
        }
        const total = group.items.length;
        refs.checkbox.checked = checkedCount === total && total > 0;
        refs.checkbox.indeterminate = checkedCount > 0 && checkedCount < total;
        refs.countEl.textContent = `${checkedCount}/${total}`;
      }

      for (const [item, refs] of this._itemEls.entries()) {
        refs.checkbox.checked = this._isEntityVisible(item.entity);
        refs.labelEl.textContent = this._getEntityLabel(item);
        const statusText = this._getEntityStatusText(item.entity);
        refs.statusEl.textContent = statusText;
        refs.dotEl.style.opacity = statusText ? "0.4" : "1";
      }
    }

    async init() {
      // No async initialization needed
    }

    async renderMap() {
      if (this._destroyed) {
        return;
      }

      const attached = this._attachToCard();
      if (attached) {
        this._applyFilter();
      }

      const plugin = this;
      const FilterControl = L.Control.extend({
        onAdd() {
          return plugin._buildControlDom();
        },
        onRemove() {
          plugin._rootEl = null;
          plugin._itemEls.clear();
          plugin._groupEls.clear();
          plugin._countPillEl = null;
        },
      });

      this._control = new FilterControl({ position: this._position });
      this._control.addTo(this.map);
    }

    async update() {
      if (this._destroyed) {
        return;
      }
      this._syncDomStates();
    }

    destroy() {
      this._destroyed = true;

      if (this._control) {
        this._control.remove();
        this._control = null;
      }

      const ers = this._card?.entitiesRenderService;
      if (ers) {
        if (this._origHasAnyConditions) {
          ers._hasAnyConditions = this._origHasAnyConditions;
          this._origHasAnyConditions = null;
        }
        if (this._origIsEntityConditionMet) {
          ers._isEntityConditionMet = this._origIsEntityConditionMet;
          this._origIsEntityConditionMet = null;
        }
        if (this._origCreateEntity) {
          ers._createEntity = this._origCreateEntity;
          this._origCreateEntity = null;
        }
      }

      const drm = this._card?.dateRangeManager;
      if (drm) {
        if (this._origOnDateRangeChange) {
          drm.onDateRangeChange = this._origOnDateRangeChange;
          this._origOnDateRangeChange = null;
        }
        if (this._onDateRange && Array.isArray(drm.listeners)) {
          const idx = drm.listeners.indexOf(this._onDateRange);
          if (idx !== -1) {
            drm.listeners.splice(idx, 1);
          }
          this._onDateRange = null;
        }
      }

      this._entityDateListeners.clear();
      this._card = null;
    }
  };
}
