// 设置持久化：负责 localStorage 的读取、校验、默认值补全与保存。
// 存储结构保持与旧版单文件页面一致，已有缓存可直接继续使用。

import {
  AUDIO_INPUT_VALUES,
  COEXISTENCE_VALUES,
  DEFAULT_EFFECT_SETTINGS,
  DEFAULT_SETTINGS,
  EFFECT_MODE_VALUES,
  LENGTH_MAX,
  LENGTH_MIN,
  MODE_VALUES,
  ON_POWER_VALUES,
  ONOFF_EFFECT_VALUES,
  ONOFF_PIXELS_MAX,
  ONOFF_PIXELS_MIN,
  ONOFF_SPEED_VALUES,
  SENSITIVITY_MAX,
  SENSITIVITY_MIN,
  SPEED_MAX,
  SPEED_MIN,
  STORAGE_KEY
} from "./config.js";
import { EFFECT_LIBRARY } from "./effects.js";
import { LANGUAGE_VALUES } from "./i18n.js";

export function clampPercent(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(100, Math.max(0, Math.round(number)));
}

export function clampInteger(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function pickOption(value, allowed, fallback) {
  const text = value == null ? "" : String(value);
  return allowed.includes(text) ? text : fallback;
}

function normalizeEffectSettings(saved, list) {
  const base = {...DEFAULT_EFFECT_SETTINGS};
  if (!saved || typeof saved !== "object") return base;
  return {
    effect: clampInteger(saved.effect, 1, list.length, base.effect),
    speed: clampInteger(saved.speed, SPEED_MIN, SPEED_MAX, base.speed),
    length: clampInteger(saved.length, LENGTH_MIN, LENGTH_MAX, base.length),
    direction: saved.direction === true,
    loop: saved.loop !== false,
    paused: saved.paused === true
  };
}

export function createDefaultSettings() {
  const settings = {...DEFAULT_SETTINGS};
  EFFECT_MODE_VALUES.forEach((mode) => {
    settings[mode] = {...DEFAULT_EFFECT_SETTINGS};
  });
  return settings;
}

export function normalizeSettings(saved) {
  const base = createDefaultSettings();
  if (!saved || typeof saved !== "object") return base;

  const color = typeof saved.color === "string" && /^#[0-9a-f]{6}$/i.test(saved.color)
    ? saved.color.toLowerCase()
    : base.color;

  const settings = {
    language: pickOption(saved.language, LANGUAGE_VALUES, base.language),
    color,
    white: clampPercent(saved.white, base.white),
    brightness: clampPercent(saved.brightness, base.brightness),
    mode: MODE_VALUES.includes(saved.mode) ? saved.mode : base.mode,
    audioInput: pickOption(saved.audioInput, AUDIO_INPUT_VALUES, String(base.audioInput)),
    sensitivity: clampInteger(saved.sensitivity, SENSITIVITY_MIN, SENSITIVITY_MAX, base.sensitivity),
    onoffEffect: pickOption(saved.onoffEffect, ONOFF_EFFECT_VALUES, base.onoffEffect),
    onoffSpeed: pickOption(saved.onoffSpeed, ONOFF_SPEED_VALUES, String(base.onoffSpeed)),
    onoffPixels: clampInteger(saved.onoffPixels, ONOFF_PIXELS_MIN, ONOFF_PIXELS_MAX, base.onoffPixels),
    onPower: pickOption(saved.onPower, ON_POWER_VALUES, base.onPower),
    coexistence: pickOption(saved.coexistence, COEXISTENCE_VALUES, base.coexistence)
  };
  settings.audioInput = Number(settings.audioInput);
  settings.onoffSpeed = Number(settings.onoffSpeed);

  EFFECT_MODE_VALUES.forEach((mode) => {
    settings[mode] = normalizeEffectSettings(saved[mode], EFFECT_LIBRARY[mode]);
  });
  return settings;
}

export function loadSettings(storage) {
  let saved = null;
  try {
    saved = JSON.parse(storage.getItem(STORAGE_KEY) || "null");
  } catch (_) {
    saved = null;
  }
  return normalizeSettings(saved);
}

export function saveSettings(storage, settings) {
  const data = {
    language: settings.language || "",
    color: settings.color,
    white: Number(settings.white),
    brightness: Number(settings.brightness),
    mode: settings.mode,
    audioInput: Number(settings.audioInput),
    sensitivity: Number(settings.sensitivity),
    onoffEffect: settings.onoffEffect,
    onoffSpeed: Number(settings.onoffSpeed),
    onoffPixels: Number(settings.onoffPixels),
    onPower: settings.onPower,
    coexistence: settings.coexistence
  };

  EFFECT_MODE_VALUES.forEach((mode) => {
    const effect = settings[mode];
    data[mode] = {
      effect: effect.effect,
      speed: effect.speed,
      length: effect.length,
      direction: Boolean(effect.direction),
      loop: effect.loop !== false,
      paused: effect.paused === true
    };
  });

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (_) {
    // 隐私模式下 localStorage 可能不可用，不影响控制。
  }
}
