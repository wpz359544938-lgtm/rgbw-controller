// 应用级常量与默认值：模式分类、参数范围、存储键和时序配置。

export const STORAGE_KEY = "sp64xe-control-v1";
export const SEND_DELAY_MS = 60;
export const CONNECT_SETTLE_MS = 400;
export const FRAME_GAP_MS = 60;
export const VERIFY_TIMEOUT_MS = 3000;
export const DISCONNECT_FLUSH_TIMEOUT_MS = 1500;
export const EVENT_LOG_LIMIT = 80;

export const SPEED_MIN = 1;
export const SPEED_MAX = 10;
export const LENGTH_MIN = 1;
export const LENGTH_MAX = 150;
export const SENSITIVITY_MIN = 1;
export const SENSITIVITY_MAX = 16;
export const ONOFF_PIXELS_MIN = 1;
export const ONOFF_PIXELS_MAX = 600;

export const EFFECT_MODE_VALUES = ["dynamicColor", "dynamicWhite", "soundColor", "soundWhite", "customColor"];
export const WHITE_ONLY_MODES = ["dynamicWhite", "soundWhite"];
export const WHITE_TO_COLOR_MODE = {dynamicWhite: "dynamicColor", soundWhite: "soundColor"};
export const LOOP_MODES = ["dynamicColor", "dynamicWhite", "soundColor", "soundWhite"];
export const SOUND_MODES = ["soundColor", "soundWhite"];
export const MODE_VALUES = ["staticColor", ...EFFECT_MODE_VALUES];

export const AUDIO_INPUT_VALUES = ["0", "1", "2"];
export const ONOFF_EFFECT_VALUES = ["", "1", "2", "3", "4"];
export const ONOFF_SPEED_VALUES = ["1", "2", "3"];
export const ON_POWER_VALUES = ["", "0", "1", "2"];
export const COEXISTENCE_VALUES = ["", "0", "1"];

export const DEFAULT_EFFECT_SETTINGS = {
  effect: 1,
  speed: 5,
  length: 30,
  direction: false,
  loop: true,
  paused: false
};

export const DEFAULT_SETTINGS = {
  language: "",
  color: "#ffb46b",
  white: 0,
  brightness: 80,
  mode: "staticColor",
  dynamicColor: {...DEFAULT_EFFECT_SETTINGS},
  dynamicWhite: {...DEFAULT_EFFECT_SETTINGS},
  soundColor: {...DEFAULT_EFFECT_SETTINGS},
  soundWhite: {...DEFAULT_EFFECT_SETTINGS},
  customColor: {...DEFAULT_EFFECT_SETTINGS},
  audioInput: 0,
  sensitivity: 8,
  onoffEffect: "",
  onoffSpeed: 2,
  onoffPixels: 30,
  onPower: "",
  coexistence: ""
};
