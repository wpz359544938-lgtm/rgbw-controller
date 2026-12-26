// 界面层：负责 DOM 读取、控件显隐、读数渲染、设置收集与界面状态提示。
// 不直接操作蓝牙，通过 handlers 把用户操作交给上层编排。

import {
  DEFAULT_SETTINGS,
  LENGTH_MAX,
  LENGTH_MIN,
  LOOP_MODES,
  ONOFF_PIXELS_MAX,
  ONOFF_PIXELS_MIN,
  SENSITIVITY_MAX,
  SENSITIVITY_MIN,
  SOUND_MODES,
  SPEED_MAX,
  SPEED_MIN,
  WHITE_TO_COLOR_MODE
} from "./config.js";
import { EFFECT_LIBRARY } from "./effects.js";
import { createI18n } from "./i18n.js";
import { clampInteger, clampPercent, saveSettings } from "./settings.js";

function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255
  };
}

export class ControlPanel {
  constructor(documentRef, storage, settings, handlers = {}, i18n = null) {
    this.document = documentRef;
    this.storage = storage;
    this.settings = settings;
    this.handlers = handlers;
    this.i18n = i18n || createI18n(settings?.language);
    this.deviceRgbw = true;
    this.powerOn = false;
    this.connectionState = "disconnected";
    this.statusState = "neutral";
    this.statusKey = null;
    this.statusVars = null;
    this.messageKey = null;
    this.messageVars = null;
    this.copyFeedbackTimer = null;
    this.debugMode = false;

    this.i18n.applyDocument(this.document);
    this.el = this.queryElements();
    this.el.language.value = this.i18n.language;
    this.populateFromSettings();
    this.renderReadouts();
    this.renderModeUi();
    this.renderPower();
    this.setDebugMode(false);
    this.bindEvents();
  }

  queryElements() {
    const byId = (id) => this.document.getElementById(id);
    return {
      language: byId("language"),
      debugToggle: byId("debug-toggle-btn"),
      statusDot: byId("status-dot"),
      statusText: byId("status-text"),
      deviceName: byId("device-name"),
      connectBtn: byId("connect-btn"),
      disconnectBtn: byId("disconnect-btn"),
      showAllBtn: byId("show-all-btn"),
      message: byId("message"),
      diagnostics: byId("diagnostics"),
      diagnosticsText: byId("diagnostics-text"),
      diagnosticsCopy: byId("diag-copy-btn"),
      powerBtn: byId("power-btn"),
      mode: byId("mode"),
      dynamicWhiteOption: byId("dynamic-white-option"),
      soundWhiteOption: byId("sound-white-option"),
      effectRow: byId("effect-row"),
      effect: byId("effect"),
      speedRow: byId("speed-row"),
      speed: byId("speed"),
      speedValue: byId("speed-value"),
      lengthRow: byId("length-row"),
      length: byId("length"),
      lengthValue: byId("length-value"),
      dynamicToggles: byId("dynamic-toggles"),
      directionRow: byId("direction-row"),
      direction: byId("direction"),
      loopRow: byId("loop-row"),
      loop: byId("loop"),
      playRow: byId("play-row"),
      playBtn: byId("play-btn"),
      colorRow: byId("color-row"),
      color: byId("color"),
      colorValue: byId("color-value"),
      whiteRow: byId("white-row"),
      white: byId("white"),
      whiteValue: byId("white-value"),
      brightnessRow: byId("brightness-row"),
      brightness: byId("brightness"),
      brightnessValue: byId("brightness-value"),
      audioInputRow: byId("audio-input-row"),
      audioInput: byId("audio-input"),
      sensitivityRow: byId("sensitivity-row"),
      sensitivity: byId("sensitivity"),
      sensitivityValue: byId("sensitivity-value"),
      onoffEffect: byId("onoff-effect"),
      onoffSpeedRow: byId("onoff-speed-row"),
      onoffSpeed: byId("onoff-speed"),
      onoffPixelsRow: byId("onoff-pixels-row"),
      onoffPixels: byId("onoff-pixels"),
      onoffPixelsValue: byId("onoff-pixels-value"),
      onPower: byId("on-power"),
      coexistenceRow: byId("coexistence-row"),
      coexistence: byId("coexistence"),
      debugTools: byId("debug-tools"),
      whiteTestBtn: byId("white-test-btn"),
      debugActionButtons: Array.from(this.document.querySelectorAll("[data-debug-action]"))
    };
  }

  populateFromSettings() {
    const s = this.settings;
    const el = this.el;
    el.color.value = s.color;
    el.white.value = String(s.white);
    el.brightness.value = String(s.brightness);
    el.mode.value = s.mode;
    el.audioInput.value = String(s.audioInput);
    el.sensitivity.value = String(s.sensitivity);
    el.onoffEffect.value = s.onoffEffect;
    el.onoffSpeed.value = String(s.onoffSpeed);
    el.onoffPixels.value = String(s.onoffPixels);
    el.onPower.value = s.onPower;
    el.coexistence.value = s.coexistence;
  }

  bindEvents() {
    const el = this.el;
    el.connectBtn.addEventListener("click", () => this.handlers.onConnect?.(false));
    el.showAllBtn.addEventListener("click", () => this.handlers.onConnect?.(true));
    el.disconnectBtn.addEventListener("click", () => this.handlers.onDisconnect?.());
    el.powerBtn.addEventListener("click", () => this.onPowerToggle());
    el.language.addEventListener("change", () => this.handlers.onLanguageChange?.(el.language.value));
    el.diagnosticsCopy?.addEventListener("click", () => this.copyDiagnostics());
    el.debugToggle?.addEventListener("click", () => this.handlers.onDebugToggle?.());

    el.color.addEventListener("input", () => this.onSettingInput());
    el.white.addEventListener("input", () => this.onSettingInput());
    el.brightness.addEventListener("input", () => this.onSettingInput());
    el.mode.addEventListener("change", () => this.onModeChange());
    el.effect.addEventListener("change", () => this.onDynamicControlInput(true));
    el.speed.addEventListener("input", () => this.onDynamicControlInput(false));
    el.length.addEventListener("input", () => this.onDynamicControlInput(false));
    el.direction.addEventListener("change", () => this.onDynamicControlInput(true));
    el.loop.addEventListener("change", () => this.onDynamicControlInput(true));
    el.playBtn.addEventListener("click", () => this.onPlayToggle());

    el.audioInput.addEventListener("change", () => this.onAdvancedChange(true));
    el.sensitivity.addEventListener("input", () => this.onSettingInput());
    el.onoffEffect.addEventListener("change", () => this.onAdvancedChange(true));
    el.onoffSpeed.addEventListener("change", () => this.onAdvancedChange(true));
    el.onoffPixels.addEventListener("input", () => this.onAdvancedChange(false));
    el.onPower.addEventListener("change", () => this.onAdvancedChange(true));
    el.coexistence.addEventListener("change", () => this.onAdvancedChange(true));

    el.debugActionButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const action = button.dataset.debugAction;
        if (action === "channel") {
          this.handlers.onChannelTest?.(button.dataset.channelTest);
        } else if (action === "force-static") {
          this.handlers.onForceStatic?.();
        } else if (action === "refresh") {
          this.handlers.onRefreshStatus?.();
        }
      });
    });
  }

  onPowerToggle() {
    if (this.connectionState !== "connected") return;
    this.powerOn = !this.powerOn;
    this.renderPower();
    this.handlers.onPowerToggle?.();
  }

  readGlobalsFromInputs() {
    const s = this.settings;
    const el = this.el;
    s.color = el.color.value;
    s.white = Number(el.white.value);
    s.brightness = Number(el.brightness.value);
    s.audioInput = Number(el.audioInput.value);
    s.sensitivity = Number(el.sensitivity.value);
    s.onoffEffect = el.onoffEffect.value;
    s.onoffSpeed = Number(el.onoffSpeed.value);
    s.onoffPixels = Number(el.onoffPixels.value);
    s.onPower = el.onPower.value;
    s.coexistence = el.coexistence.value;
  }

  persist() {
    saveSettings(this.storage, this.settings);
  }

  notifyChanged(immediate) {
    if (this.connectionState === "connected" && this.powerOn) {
      this.handlers.onSettingsChange?.(Boolean(immediate));
    }
  }

  onSettingInput() {
    this.readGlobalsFromInputs();
    this.renderReadouts();
    this.persist();
    this.notifyChanged(false);
  }

  onAdvancedChange(immediate) {
    this.readGlobalsFromInputs();
    this.renderReadouts();
    this.renderAdvancedUi();
    this.persist();
    this.notifyChanged(immediate);
  }

  onModeChange() {
    this.readGlobalsFromInputs();
    this.settings.mode = this.el.mode.value;
    this.renderModeUi();
    this.settings.mode = this.el.mode.value;
    this.persist();
    this.notifyChanged(true);
  }

  onPlayToggle() {
    const mode = this.currentDynamicMode();
    if (!mode) return;
    this.captureDynamicControls();
    this.settings[mode].paused = !this.settings[mode].paused;
    this.renderModeUi();
    this.persist();
    this.notifyChanged(true);
  }

  onDynamicControlInput(immediate) {
    if (!this.currentDynamicMode()) return;
    this.captureDynamicControls();
    this.renderModeUi();
    this.persist();
    this.notifyChanged(immediate);
  }

  currentDynamicMode() {
    const mode = this.el.mode.value;
    return Object.prototype.hasOwnProperty.call(EFFECT_LIBRARY, mode) ? mode : null;
  }

  effectListForMode(mode) {
    return mode && Object.prototype.hasOwnProperty.call(EFFECT_LIBRARY, mode)
      ? EFFECT_LIBRARY[mode]
      : null;
  }

  normalizeModeForDevice(mode) {
    if (this.deviceRgbw) return mode;
    return WHITE_TO_COLOR_MODE[mode] || mode;
  }

  captureDynamicControls() {
    const mode = this.currentDynamicMode();
    if (!mode) return;
    const list = this.effectListForMode(mode);
    const settings = this.settings[mode];
    const el = this.el;
    settings.effect = clampInteger(el.effect.value, 1, list.length, 1);
    settings.speed = clampInteger(el.speed.value, SPEED_MIN, SPEED_MAX, 5);
    settings.length = clampInteger(el.length.value, LENGTH_MIN, LENGTH_MAX, 30);
    settings.direction = el.direction.checked;
    settings.loop = el.loop.checked;
  }

  populateEffectOptions() {
    const mode = this.currentDynamicMode();
    const list = this.effectListForMode(mode);
    if (!list) return;
    const settings = this.settings[mode];
    const el = this.el;
    settings.effect = clampInteger(settings.effect, 1, list.length, 1);
    el.effect.textContent = "";
    list.forEach(([name], index) => {
      const option = this.document.createElement("option");
      option.value = String(index + 1);
      option.textContent = this.i18n.effectName(mode, index, name);
      el.effect.append(option);
    });
    el.effect.value = String(settings.effect);
    el.effect.dataset.mode = mode;
  }

  renderDynamicReadouts() {
    const mode = this.currentDynamicMode();
    if (!mode) return;
    const settings = this.settings[mode];
    this.el.speedValue.textContent = String(settings.speed);
    this.el.lengthValue.textContent = String(settings.length);
  }

  renderAdvancedUi() {
    const el = this.el;
    const hasOnoff = el.onoffEffect.value !== "";
    el.onoffSpeedRow.hidden = !hasOnoff;
    el.onoffPixelsRow.hidden = !hasOnoff;
    el.coexistenceRow.hidden = !this.deviceRgbw;
  }

  renderModeUi() {
    const el = this.el;
    const normalized = this.normalizeModeForDevice(el.mode.value);
    if (normalized !== el.mode.value) {
      el.mode.value = normalized;
    }
    el.dynamicWhiteOption.hidden = !this.deviceRgbw;
    el.dynamicWhiteOption.disabled = !this.deviceRgbw;
    el.soundWhiteOption.hidden = !this.deviceRgbw;
    el.soundWhiteOption.disabled = !this.deviceRgbw;
    this.renderAdvancedUi();

    const mode = this.currentDynamicMode();
    const list = this.effectListForMode(mode);
    const dynamic = Boolean(list);
    const sound = SOUND_MODES.includes(mode);

    if (dynamic && el.effect.dataset.mode !== mode) {
      this.populateEffectOptions();
    }

    const settings = dynamic ? this.settings[mode] : null;
    const effect = dynamic ? clampInteger(settings.effect, 1, list.length, 1) : 1;
    const flags = dynamic ? (list[effect - 1]?.[1] || "") : "";
    const colorable = dynamic && flags.includes("C") && mode !== "dynamicWhite" && mode !== "soundWhite";

    el.effectRow.hidden = !dynamic;
    el.speedRow.hidden = !dynamic || !flags.includes("S");
    el.lengthRow.hidden = !dynamic || !flags.includes("L");
    el.directionRow.hidden = !dynamic || !flags.includes("D");
    el.loopRow.hidden = !dynamic || !LOOP_MODES.includes(mode);
    el.dynamicToggles.hidden = el.directionRow.hidden && el.loopRow.hidden;
    el.playRow.hidden = !dynamic || !flags.includes("P");
    el.audioInputRow.hidden = !sound;
    el.sensitivityRow.hidden = !sound;
    el.colorRow.hidden = dynamic && !colorable;
    el.whiteRow.hidden = !this.deviceRgbw || dynamic;
    el.brightnessRow.hidden = sound;

    if (!dynamic) {
      return;
    }

    el.effect.value = String(effect);
    el.speed.value = String(settings.speed);
    el.length.value = String(settings.length);
    el.direction.checked = Boolean(settings.direction);
    el.loop.checked = settings.loop !== false;
    el.playBtn.textContent = this.i18n.t(settings.paused ? "ctrl.playResume" : "ctrl.playPause");
    el.playBtn.setAttribute("aria-pressed", String(Boolean(settings.paused)));
    this.renderDynamicReadouts();
  }

  renderReadouts() {
    const el = this.el;
    el.colorValue.textContent = el.color.value.toUpperCase();
    el.whiteValue.textContent = `${el.white.value}%`;
    el.brightnessValue.textContent = `${el.brightness.value}%`;
    el.sensitivityValue.textContent = el.sensitivity.value;
    el.onoffPixelsValue.textContent = el.onoffPixels.value;
  }

  renderPower() {
    const el = this.el;
    el.powerBtn.setAttribute("aria-pressed", String(this.powerOn));
    el.powerBtn.classList.toggle("is-on", this.powerOn);
    el.powerBtn.textContent = this.i18n.t(this.powerOn ? "ctrl.powerOn" : "ctrl.powerOff");
  }

  readDesiredState() {
    const s = this.settings;
    const rgb = hexToRgb(s.color);
    const brightness = clampPercent(s.brightness, DEFAULT_SETTINGS.brightness) / 100;
    const white = clampPercent(s.white, DEFAULT_SETTINGS.white) / 100;
    const mode = this.currentDynamicMode() || "staticColor";
    const list = this.effectListForMode(mode);
    const effectSettings = list ? s[mode] : null;
    const effect = list ? clampInteger(effectSettings.effect, 1, list.length, 1) : 1;
    const flags = list ? (list[effect - 1]?.[1] || "") : "";
    const level = Math.round(255 * brightness);

    return {
      on: this.powerOn,
      mode,
      r: Math.round(rgb.r * brightness),
      g: Math.round(rgb.g * brightness),
      b: Math.round(rgb.b * brightness),
      rawR: rgb.r,
      rawG: rgb.g,
      rawB: rgb.b,
      w: Math.round(255 * white * brightness),
      effect,
      flags,
      speed: effectSettings ? clampInteger(effectSettings.speed, SPEED_MIN, SPEED_MAX, 5) : 5,
      length: effectSettings ? clampInteger(effectSettings.length, LENGTH_MIN, LENGTH_MAX, 30) : 30,
      direction: effectSettings ? Boolean(effectSettings.direction) : false,
      loop: effectSettings ? effectSettings.loop !== false : true,
      play: effectSettings ? !effectSettings.paused : true,
      colorLevel: level,
      whiteLevel: level,
      audioInput: clampInteger(s.audioInput, 0, 2, DEFAULT_SETTINGS.audioInput),
      sensitivity: clampInteger(s.sensitivity, SENSITIVITY_MIN, SENSITIVITY_MAX, DEFAULT_SETTINGS.sensitivity),
      onoffEffect: s.onoffEffect === "" ? null : Number(s.onoffEffect),
      onoffSpeed: clampInteger(s.onoffSpeed, 1, 3, DEFAULT_SETTINGS.onoffSpeed),
      onoffPixels: clampInteger(s.onoffPixels, ONOFF_PIXELS_MIN, ONOFF_PIXELS_MAX, DEFAULT_SETTINGS.onoffPixels),
      onPower: s.onPower === "" ? null : Number(s.onPower),
      coexistence: !this.deviceRgbw || s.coexistence === "" ? null : Number(s.coexistence)
    };
  }

  applyModel(rgbw) {
    this.deviceRgbw = rgbw !== false;
    this.el.whiteTestBtn.hidden = !this.deviceRgbw;
    const previousMode = this.el.mode.value;
    this.renderModeUi();
    if (this.el.mode.value !== previousMode) {
      this.settings.mode = this.el.mode.value;
      this.persist();
    }
  }

  setPower(powerOn) {
    this.powerOn = Boolean(powerOn);
    this.renderPower();
  }

  setStatus(state, key, vars) {
    this.statusState = state;
    this.statusKey = key;
    this.statusVars = vars;
    this.el.statusDot.dataset.state = state;
    this.el.statusText.textContent = this.i18n.t(key, vars);
  }

  showMessage(key, vars) {
    this.messageKey = key;
    this.messageVars = vars;
    this.el.message.textContent = this.i18n.t(key, vars);
    this.el.message.hidden = false;
  }

  clearMessage() {
    this.messageKey = null;
    this.messageVars = null;
    this.el.message.textContent = "";
    this.el.message.hidden = true;
  }

  refreshLanguage() {
    this.i18n.applyDocument(this.document);
    this.el.language.value = this.i18n.language;
    if (this.statusKey) {
      this.setStatus(this.statusState, this.statusKey, this.statusVars);
    }
    if (this.messageKey) {
      this.showMessage(this.messageKey, this.messageVars);
    }
    this.setDebugMode(this.debugMode);
    this.renderPower();
    this.el.effect.dataset.mode = "";
    this.renderModeUi();
    this.renderReadouts();
  }

  setControlsEnabled(enabled) {
    this.el.powerBtn.disabled = !enabled;
    this.el.debugActionButtons.forEach((button) => {
      button.disabled = !enabled;
    });
  }

  setConnectionState(state) {
    this.connectionState = state;
    const connected = state === "connected";
    const connecting = state === "connecting";
    const el = this.el;

    el.connectBtn.hidden = connected;
    el.showAllBtn.hidden = connected;
    el.disconnectBtn.hidden = !connected;
    el.connectBtn.disabled = connecting;
    el.showAllBtn.disabled = connecting;
    el.disconnectBtn.disabled = connecting;
    this.setControlsEnabled(connected);
  }

  setDeviceName(name) {
    if (!name) {
      this.el.deviceName.hidden = true;
      this.el.deviceName.textContent = "";
      return;
    }
    this.el.deviceName.textContent = name;
    this.el.deviceName.hidden = false;
  }

  showDiagnostics(lines, {open} = {}) {
    this.el.diagnosticsText.textContent = lines.join("\n");
    this.el.diagnostics.hidden = false;
    if (typeof open === "boolean") {
      this.el.diagnostics.open = open;
    }
  }

  hideDiagnostics() {
    this.el.diagnostics.hidden = true;
    this.el.diagnostics.open = false;
    this.el.diagnosticsText.textContent = "";
  }

  async copyDiagnostics() {
    const text = this.el.diagnosticsText.textContent;
    if (!text) return;
    let ok = false;
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (_) {
      ok = false;
    }
    if (!ok) ok = this.legacyCopy(text);
    this.setCopyFeedback(ok ? "diag.copied" : "diag.copyFailed");
  }

  legacyCopy(text) {
    try {
      const area = this.document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      area.style.opacity = "0";
      this.document.body.append(area);
      area.select();
      const ok = this.document.execCommand("copy");
      area.remove();
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  setCopyFeedback(key) {
    const button = this.el.diagnosticsCopy;
    if (!button) return;
    button.textContent = this.i18n.t(key);
    clearTimeout(this.copyFeedbackTimer);
    this.copyFeedbackTimer = setTimeout(() => {
      button.textContent = this.i18n.t("diag.copy");
    }, 1500);
  }

  setDebugToolsVisible(visible) {
    this.el.debugTools.hidden = !visible;
  }

  setDebugMode(enabled) {
    this.debugMode = Boolean(enabled);
    const button = this.el.debugToggle;
    if (!button) return;
    button.setAttribute("aria-pressed", String(this.debugMode));
    button.textContent = this.i18n.t(this.debugMode ? "debug.toggleOff" : "debug.toggleOn");
  }

  renderUnsupported() {
    this.setStatus("error", "status.unavailable");
    this.el.connectBtn.hidden = true;
    this.el.showAllBtn.hidden = true;
    this.el.disconnectBtn.hidden = true;
    if (this.el.debugToggle) this.el.debugToggle.hidden = true;
    this.hideDiagnostics();
    this.setControlsEnabled(false);

    if (!globalThis.isSecureContext) {
      this.showMessage("msg.unsupportedContext");
    } else {
      this.showMessage("msg.unsupportedBrowser");
    }
  }
}
