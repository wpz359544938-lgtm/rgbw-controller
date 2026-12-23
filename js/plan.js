// 下发计划：根据界面目标状态和设备当前缓存状态，计算需要发送的帧及发送成功后的缓存变化。
// 纯函数模块，不直接读写蓝牙或 DOM。

import { LOOP_MODES, SOUND_MODES, WHITE_ONLY_MODES, WHITE_TO_COLOR_MODE } from "./config.js";
import { CHANNEL, CMD, LEVEL, MODE_CODES, STATIC, frame } from "./protocol.js";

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
