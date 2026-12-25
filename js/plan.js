// 下发计划：根据界面目标状态和设备当前缓存状态，计算需要发送的帧及发送成功后的缓存变化。
// 纯函数模块，不直接读写蓝牙或 DOM。

import { LOOP_MODES, SOUND_MODES, WHITE_ONLY_MODES, WHITE_TO_COLOR_MODE } from "./config.js";
import { CHANNEL, CMD, LEVEL, MODE_CODES, STATIC, frame } from "./protocol.js";

export const CHANNEL_TESTS = Object.freeze({
  red: {label: "纯红", r: 255, g: 0, b: 0, w: 0},
  green: {label: "纯绿", r: 0, g: 255, b: 0, w: 0},
  blue: {label: "纯蓝", r: 0, g: 0, b: 255, w: 0},
  all: {label: "RGB+W 全亮", r: 255, g: 255, b: 255, w: 255},
  white: {label: "仅白光通道", r: 0, g: 0, b: 0, w: 255, rgbwOnly: true}
});

// 单通道自检：强制切静态模式并输出满亮单色/白光，用于目视判断缺色、偏色或某段不亮。
export function buildChannelTestPlan(testKey, device, rgbw) {
  const test = CHANNEL_TESTS[testKey];
  if (!test || (test.rgbwOnly && !rgbw)) return null;

  const frames = [];
  const changes = {colorR: test.r, colorG: test.g, colorB: test.b};

  if (device.power !== true) {
    frames.push(frame(CMD.power, [LEVEL.on]));
    changes.power = true;
  }

  frames.push(frame(CMD.mode, [STATIC.mode, STATIC.effect]));
  changes.mode = STATIC.mode;
  changes.effect = STATIC.effect;
  frames.push(frame(CMD.staticRgb, [test.r, test.g, test.b, LEVEL.full]));

  const expect = {mode: STATIC.mode, effect: STATIC.effect, r: test.r, g: test.g, b: test.b, w: null};
  if (rgbw) {
    frames.push(frame(CMD.channelLevel, [CHANNEL.white, test.w]));
    changes.whiteLevel = test.w;
    expect.w = test.w;
  }

  return {frames, changes, label: test.label, expect};
}

// 强制重发静态模式，即使设备已上报静态模式也会再发一次。
export function buildForceStaticPlan(device) {
  const frames = [];
  const changes = {mode: STATIC.mode, effect: STATIC.effect};

  if (device.power !== true) {
    frames.push(frame(CMD.power, [LEVEL.on]));
    changes.power = true;
  }

  frames.push(frame(CMD.mode, [STATIC.mode, STATIC.effect]));
  return {frames, changes};
}

export function createDeviceState() {
  return {
    lightType: null,
    power: null,
    mode: null,
    effect: null,
    play: null,
    colorLevel: null,
    whiteLevel: null,
    speed: null,
    length: null,
    direction: null,
    loop: null,
    audioInput: null,
    sensitivity: null,
    onoffEffect: null,
    onoffSpeed: null,
    onoffPixels: null,
    onPower: null,
    coexistence: null,
    staticR: null,
    staticG: null,
    staticB: null,
    colorR: null,
    colorG: null,
    colorB: null
  };
}

export function buildPlan(state, device, rgbw) {
  const frames = [];
  const changes = {};
  const add = (bytes, change) => {
    frames.push(bytes);
    if (change) Object.assign(changes, change);
  };

  if (!state.on) {
    if (device.power !== false) {
      add(frame(CMD.power, [LEVEL.off]), {power: false});
    }
    return {frames, changes};
  }

  if (device.power !== true) {
    add(frame(CMD.power, [LEVEL.on]), {power: true});
  }

  if (state.mode === "staticColor") {
    if (device.mode !== STATIC.mode || device.effect !== STATIC.effect) {
      add(frame(CMD.mode, [STATIC.mode, STATIC.effect]), {
        mode: STATIC.mode,
        effect: STATIC.effect
      });
    }
    frames.push(frame(CMD.staticRgb, [state.r, state.g, state.b, LEVEL.full]));
    if (rgbw) {
      add(frame(CMD.channelLevel, [CHANNEL.white, state.w]), {whiteLevel: state.w});
    }
    return {frames, changes};
  }

  let mode = state.mode;
  if (!rgbw && WHITE_ONLY_MODES.includes(mode)) {
    mode = WHITE_TO_COLOR_MODE[mode];
  }
  const modeValue = MODE_CODES[mode];
  const whiteMode = mode === "dynamicWhite" || mode === "soundWhite";
  const soundMode = SOUND_MODES.includes(mode);
  const modeChanged = device.mode !== modeValue || device.effect !== state.effect;
  if (modeChanged) {
    add(frame(CMD.mode, [modeValue, state.effect]), {
      mode: modeValue,
      effect: state.effect
    });
  }

  const force = modeChanged || device.speed === null;

  if (soundMode) {
    if (modeChanged || device.audioInput === null || device.audioInput !== state.audioInput) {
      add(frame(CMD.audioInput, [state.audioInput]), {audioInput: state.audioInput});
    }
    if (modeChanged || device.sensitivity === null || device.sensitivity !== state.sensitivity) {
      add(frame(CMD.sensitivity, [state.sensitivity]), {sensitivity: state.sensitivity});
    }
  }

  if (state.flags.includes("S") && (force || device.speed !== state.speed)) {
    add(frame(CMD.speed, [state.speed]), {speed: state.speed});
  }
  if (state.flags.includes("L") && (force || device.length !== state.length)) {
    add(frame(CMD.length, [state.length]), {length: state.length});
  }
  if (state.flags.includes("D") && (force || device.direction !== state.direction)) {
    add(frame(CMD.direction, [state.direction ? LEVEL.on : LEVEL.off]), {
      direction: state.direction
    });
  }
  if (LOOP_MODES.includes(mode) && (force || device.loop !== state.loop)) {
    add(frame(CMD.loop, [state.loop ? LEVEL.on : LEVEL.off]), {loop: state.loop});
  }
  if (state.flags.includes("P") && (force || device.play !== state.play)) {
    add(frame(CMD.play, [state.play ? LEVEL.on : LEVEL.off]), {play: state.play});
  }

  const canLiveColor = mode !== "dynamicWhite" && mode !== "soundWhite";
  if (canLiveColor && state.flags.includes("C")) {
    const colorChanged = device.colorR !== state.rawR
      || device.colorG !== state.rawG
      || device.colorB !== state.rawB;
    if (force || device.colorR === null || colorChanged) {
      add(frame(CMD.liveRgb, [state.rawR, state.rawG, state.rawB]), {
        colorR: state.rawR,
        colorG: state.rawG,
        colorB: state.rawB
      });
    }
  }

  if (!soundMode) {
    const level = whiteMode ? state.whiteLevel : state.colorLevel;
    const currentLevel = whiteMode ? device.whiteLevel : device.colorLevel;
    if (force || currentLevel !== level) {
      const channel = whiteMode ? CHANNEL.white : CHANNEL.color;
      add(frame(CMD.channelLevel, [channel, level]), whiteMode
        ? {whiteLevel: level}
        : {colorLevel: level});
    }
  }

  if (state.onoffEffect !== null) {
    const onoffSame = device.onoffEffect === state.onoffEffect
      && device.onoffSpeed === state.onoffSpeed
      && device.onoffPixels === state.onoffPixels;
    if (!onoffSame) {
      add(frame(CMD.onoff, [
        LEVEL.on,
        state.onoffEffect,
        state.onoffSpeed,
        (state.onoffPixels >> 8) & 0xFF,
        state.onoffPixels & 0xFF
      ]), {
        onoffEffect: state.onoffEffect,
        onoffSpeed: state.onoffSpeed,
        onoffPixels: state.onoffPixels
      });
    }
  }

  if (state.onPower !== null && device.onPower !== state.onPower) {
    add(frame(CMD.onPower, [state.onPower]), {onPower: state.onPower});
  }

  if (rgbw && state.coexistence !== null && device.coexistence !== Boolean(state.coexistence)) {
    add(frame(CMD.coexistence, [state.coexistence ? LEVEL.on : LEVEL.off]), {
      coexistence: Boolean(state.coexistence)
    });
  }

  return {frames, changes};
}
