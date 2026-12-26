// 调试诊断文本生成：把连接与设备状态整理为可读的多行信息。
// 纯函数模块，便于在 ?debug=1 或点击“排查模式”时输出排查所需信息。
// 输出分为三段：白话结论、白话操作记录、技术详情。

import {
  CHARACTERISTIC_UUID,
  CHANNEL,
  CMD,
  LEVEL,
  MODE_CODES,
  STATIC,
  buildStateQueryFrame,
  formatHexByte
} from "./protocol.js";
import { describeError } from "./ble-link.js";
import { defaultT } from "./i18n.js";

const STATE_QUERY_BYTE = buildStateQueryFrame()[1];

const FIELD_LABEL_KEYS = {
  power: "diag.field.power",
  mode: "diag.field.mode",
  effect: "diag.field.effect",
  colorLevel: "diag.field.colorLevel",
  whiteLevel: "diag.field.whiteLevel",
  staticRgb: "diag.field.staticRgb",
  liveRgb: "diag.field.liveRgb",
  coexistence: "diag.field.coexistence",
  onPower: "diag.field.onPower",
  onoffEffect: "diag.field.onoffEffect"
};

function pad(value, size = 2) {
  return String(value).padStart(size, "0");
}

function show(value) {
  return value == null ? "-" : String(value);
}

export function formatEventTime(at) {
  const date = new Date(at || 0);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

function hexToBytes(hex) {
  return String(hex || "")
    .trim()
    .split(/\s+/)
    .map((part) => parseInt(part, 16))
    .filter((value) => Number.isFinite(value));
}

function modeName(mode, t) {
  if (mode === STATIC.mode) return t("mode.staticColor");
  if (mode === MODE_CODES.dynamicColor) return t("mode.dynamicColor");
  if (mode === MODE_CODES.dynamicWhite) return t("mode.dynamicWhite");
  if (mode === MODE_CODES.soundColor) return t("mode.soundColor");
  if (mode === MODE_CODES.soundWhite) return t("mode.soundWhite");
  if (mode === MODE_CODES.customColor) return t("mode.customColor");
  return `0x${formatHexByte(mode ?? 0)}`;
}

function audioName(value, t) {
  if (value === 0) return t("audio.builtin");
  if (value === 1) return t("audio.player");
  if (value === 2) return t("audio.external");
  return show(value);
}

function onoffName(value, t) {
  if (value >= 1 && value <= 4) return t(`adv.onoff${value}`);
  return t("diag.valueNone");
}

function onoffSpeedName(value, t) {
  if (value >= 1 && value <= 3) return t(`adv.speed${value}`);
  return show(value);
}

function onPowerName(value, t) {
  if (value === 0 || value === 1 || value === 2) return t(`adv.onPower${value}`);
  return show(value);
}

function formatPlainColor(color, white, t) {
  const source = color || {};
  const vars = {r: show(source.r), g: show(source.g), b: show(source.b)};
  if (white != null) return t("diag.plainColorW", {...vars, w: show(white)});
  return t("diag.plainColor", vars);
}

// 把下发帧翻译成白话动作说明；未识别的命令保留十六进制编号。
function describeFrame(bytes, t) {
  const cmd = bytes[1];
  const at = (index) => bytes[6 + index];
  const isOn = (index) => at(index) === LEVEL.on;
  if (cmd === undefined) return t("diag.cmdUnknown", {cmd: "??"});
  if (cmd === STATE_QUERY_BYTE) return t("diag.cmdQuery");

  switch (cmd) {
    case CMD.power:
      return at(0) === LEVEL.on ? t("diag.cmdPowerOn") : t("diag.cmdPowerOff");
    case CMD.mode: {
      const mode = at(0);
      const effect = at(1);
      if (mode === STATIC.mode && effect === STATIC.effect) return t("diag.cmdStaticMode");
      return t("diag.cmdMode", {mode: modeName(mode, t), effect: show(effect)});
    }
    case CMD.staticRgb:
      return t("diag.cmdStaticRgb", {r: show(at(0)), g: show(at(1)), b: show(at(2))});
    case CMD.channelLevel: {
      const channel = at(0);
      const value = at(1);
      if (channel === CHANNEL.white || channel === CHANNEL.color) {
        const percent = value == null ? "-" : Math.round((value * 100) / 255);
        return t(channel === CHANNEL.white ? "diag.cmdWhiteLevel" : "diag.cmdColorLevel", {
          value: show(value),
          percent
        });
      }
      return t("diag.cmdChannelLevel", {channel: formatHexByte(channel ?? 0), value: show(value)});
    }
    case CMD.liveRgb:
      return t("diag.cmdLiveRgb", {r: show(at(0)), g: show(at(1)), b: show(at(2))});
    case CMD.speed:
      return t("diag.cmdSpeed", {value: show(at(0))});
    case CMD.length:
      return t("diag.cmdLength", {value: show(at(0))});
    case CMD.direction:
      return isOn(0) ? t("diag.cmdDirectionOn") : t("diag.cmdDirectionOff");
    case CMD.loop:
      return isOn(0) ? t("diag.cmdLoopOn") : t("diag.cmdLoopOff");
    case CMD.play:
      return isOn(0) ? t("diag.cmdPlayOn") : t("diag.cmdPlayOff");
    case CMD.audioInput:
      return t("diag.cmdAudioInput", {source: audioName(at(0), t)});
    case CMD.sensitivity:
      return t("diag.cmdSensitivity", {value: show(at(0))});
    case CMD.onoff: {
      const pixels = at(3) != null && at(4) != null ? ((at(3) << 8) | at(4)) : null;
      return t("diag.cmdOnoff", {
        effect: onoffName(at(1), t),
        speed: onoffSpeedName(at(2), t),
        pixels: show(pixels)
      });
    }
    case CMD.onPower:
      return t("diag.cmdOnPower", {state: onPowerName(at(0), t)});
    case CMD.coexistence:
      return isOn(0) ? t("diag.cmdCoexistOn") : t("diag.cmdCoexistOff");
    default:
      return t("diag.cmdUnknown", {cmd: formatHexByte(cmd)});
  }
}

function disconnectReason(info, t) {
  if (!info) return "";
  let reason;
  if (info.outcome === "lost") {
    reason = t("diag.disconnectLost");
  } else if (info.outcome === "error") {
    reason = t("diag.disconnectError");
  } else {
    reason = t("diag.disconnectManual");
  }
  if (info.outcome === "error") {
    if (info.errorText) return `${reason}${t("diag.reasonSep")}${info.errorText}`;
    if (info.messageKey) return `${reason}${t("diag.reasonSep")}${t(info.messageKey, info.messageVars)}`;
  }
  return reason;
}

// 自检回读比对：自检序列固定切到静态模式，用静态 RGB 字节（37-39）比对。
function evaluateSelfTest(debugTest, reportedStatus, staticSource, dynamicSource, t) {
  if (!debugTest) return null;
  if (!reportedStatus) return {state: "noReport"};
  const expect = debugTest.expect || {};
  const testColor = staticSource || dynamicSource;
  const pairs = [
    ["R", testColor.r, expect.r],
    ["G", testColor.g, expect.g],
    ["B", testColor.b, expect.b]
  ];
  if (expect.w != null) pairs.push(["W", reportedStatus.whiteLevel, expect.w]);

  const available = pairs.filter(([, actual]) => actual != null);
  if (available.length === 0) return {state: "noFields"};
  const mismatches = available.filter(([, actual, expected]) => actual !== expected);
  if (mismatches.length === 0) return {state: "match"};
  return {
    state: "mismatch",
    detail: mismatches
      .map(([name, actual, expected]) => `${name}=${actual}≠${expected}`)
      .join(t("diag.listSep"))
  };
}

function formatFieldValue(field, value, t) {
  if (value == null) return "-";
  if (field === "mode") return modeName(value, t);
  if (field === "power" || field === "coexistence") return value ? t("diag.on") : t("diag.off");
  if (field === "onPower") return onPowerName(value, t);
  if (field === "onoffEffect") return onoffName(value, t);
  if (field === "staticRgb" || field === "liveRgb") {
    if (!Array.isArray(value)) return "-";
    return formatPlainColor({r: value[0], g: value[1], b: value[2]}, null, t);
  }
  return String(value);
}

function formatChangesPlain(changes, t) {
  return changes
    .map((change) => {
      const labelKey = FIELD_LABEL_KEYS[change.field];
      return t("diag.changeLine", {
        field: labelKey ? t(labelKey) : change.field,
        from: formatFieldValue(change.field, change.from, t),
        to: formatFieldValue(change.field, change.to, t)
      });
    })
    .join(t("diag.listSep"));
}

function formatEvent(event, t) {
  const time = formatEventTime(event.at);
  switch (event.type) {
    case "frame": {
      const action = describeFrame(hexToBytes(event.hex), t);
      const result = event.ok
        ? t("diag.sendOk")
        : t("diag.sendFail", {error: event.error || ""});
      return t("diag.eventSend", {time, action, result});
    }
    case "status": {
      if (event.initial) return t("diag.eventStatusInitial", {time});
      const changes = event.changes && event.changes.length
        ? formatChangesPlain(event.changes, t)
        : t("diag.eventNoChange");
      return t("diag.eventStatus", {time, changes});
    }
    case "action": {
      let action;
      if (event.kind === "test") {
        action = t("diag.actionSelfTest", {label: event.key ? t(`test.${event.key}`) : ""});
      } else if (event.kind === "forceStatic") {
        action = t("diag.actionForceStatic");
      } else {
        action = t("diag.actionRefresh");
      }
      return t("diag.eventAction", {time, action});
    }
    case "connect": {
      const status = t(`diag.verifyResult.${event.verifyStatus || "unverified"}`, {
        model: event.model || "SP648E / SP649E",
        error: event.verificationError || ""
      });
      return t("diag.eventConnect", {
        time,
        name: event.name || t("diag.unknown"),
        status
      });
    }
    case "disconnect":
      return t("diag.eventDisconnect", {
        time,
        reason: disconnectReason({outcome: event.outcome, messageKey: event.messageKey, messageVars: event.messageVars}, t)
      });
    default:
      return `[${time}] ${event.type}`;
  }
}

function buildConclusion({
  disconnectInfo,
  verification,
  reportedStatus,
  debugTest,
  deviceModel,
  deviceRgbw,
  deviceName,
  deviceLightType,
  evaluation,
  staticSource,
  eventLog,
  t
}) {
  const lines = [];
  if (disconnectInfo) {
    const time = formatEventTime(disconnectInfo.at);
    const reason = disconnectReason(disconnectInfo, t);
    lines.push(t(disconnectInfo.errorText ? "diag.plainDisconnectedError" : "diag.plainDisconnected", {time, reason}));
  } else if (deviceModel) {
    const status = verification?.status;
    if (status && status !== "verified" && status !== "mismatch") {
      const key = status === "unsupported" ? "diag.plainConnectedUnsupported" : "diag.plainConnectedUnverified";
      lines.push(t(key, {name: deviceName || t("diag.unknown")}));
    } else {
      lines.push(t("diag.plainConnected", {model: deviceModel, name: deviceName || t("diag.unknown")}));
    }
  } else {
    lines.push(t("diag.plainConnectedUnverified", {name: deviceName || t("diag.unknown")}));
  }

  if (verification && verification.status === "mismatch") {
    lines.push(t("diag.plainWrongDevice", {lightType: formatHexByte(deviceLightType)}));
  }
  if (!deviceRgbw) lines.push(t("diag.plainRgbOnly"));

  if (reportedStatus) {
    if (reportedStatus.mode === STATIC.mode) {
      lines.push(t("diag.plainStaticMode"));
    } else {
      lines.push(t("diag.plainEffectMode", {mode: modeName(reportedStatus.mode, t)}));
    }
    if (reportedStatus.power === false) lines.push(t("diag.plainPowerOff"));
  } else {
    lines.push(t("diag.plainNoStatus"));
  }

  if (debugTest) {
    const expect = debugTest.expect || {};
    const expected = formatPlainColor({r: expect.r, g: expect.g, b: expect.b}, expect.w, t);
    const actualWhite = expect.w != null ? reportedStatus?.whiteLevel : null;
    const actual = formatPlainColor(
      {r: staticSource?.r, g: staticSource?.g, b: staticSource?.b},
      actualWhite,
      t
    );
    if (evaluation.state === "match") {
      lines.push(t("diag.plainTestMatch", {expected, actual}));
    } else if (evaluation.state === "mismatch") {
      lines.push(t("diag.plainTestMismatch", {expected, actual, detail: evaluation.detail}));
    } else if (evaluation.state === "noFields") {
      lines.push(t("diag.plainTestNoFields"));
    } else {
      lines.push(t("diag.plainTestNoReport"));
    }
  }

  if (eventLog.some((event) => event.type === "frame" && !event.ok)) {
    lines.push(t("diag.plainSendFailed"));
  }
  return lines;
}

export function buildDiagnosticLines({
  deviceName,
  deviceId,
  serviceUuid,
  writeMode,
  properties,
  notificationsEnabled,
  deviceModel,
  deviceRgbw,
  deviceLightType,
  verification,
  status,
  reportedStatus,
  lastSentHex,
  debugTest,
  eventLog = [],
  disconnectInfo = null,
  t = defaultT
}) {
  const props = properties || {};
  const staticSource = reportedStatus
    ? {r: reportedStatus.staticR, g: reportedStatus.staticG, b: reportedStatus.staticB}
    : null;
  const dynamicSource = reportedStatus
    ? {r: reportedStatus.colorR, g: reportedStatus.colorG, b: reportedStatus.colorB}
    : null;
  const evaluation = evaluateSelfTest(debugTest, reportedStatus, staticSource, dynamicSource, t);

  // 第一段：白话结论，先回答“有没有问题、下一步做什么”。
  const lines = [t("diag.reportHeader")];
  const conclusion = buildConclusion({
    disconnectInfo,
    verification,
    reportedStatus,
    debugTest,
    deviceModel,
    deviceRgbw,
    deviceName,
    deviceLightType,
    evaluation,
    staticSource,
    eventLog,
    t
  });
  for (const item of conclusion) lines.push(`- ${item}`);

  // 第二段：白话操作记录，按时间从旧到新。
  if (eventLog.length > 0) {
    lines.push("");
    lines.push(t("diag.activityHeader", {count: eventLog.length}));
    for (const event of eventLog) lines.push(formatEvent(event, t));
  }

  // 第三段：技术详情，保留给开发者或反馈问题时对照。
  lines.push("");
  lines.push(t("diag.techHeader"));
  lines.push(t("diag.deviceName", {name: deviceName || t("diag.unknown")}));
  lines.push(deviceModel
    ? t("diag.modelWithType", {model: deviceModel, rgbw: deviceRgbw ? "RGBW" : "RGB"})
    : t("diag.modelPending"));
  lines.push(t("diag.deviceId", {id: deviceId || "-"}));
  lines.push(t("diag.serviceChar", {service: serviceUuid || "-", char: CHARACTERISTIC_UUID}));
  lines.push(t("diag.writeMode", {
    mode: writeMode || "-",
    write: Boolean(props.write),
    withoutResponse: Boolean(props.writeWithoutResponse),
    notify: Boolean(props.notify)
  }));
  lines.push(t("diag.notify", {status: notificationsEnabled ? t("diag.notifyOn") : t("diag.notifyOff")}));

  if (disconnectInfo) {
    lines.push(t("diag.disconnectLine", {
      time: formatEventTime(disconnectInfo.at),
      reason: disconnectReason(disconnectInfo, t)
    }));
  }

  if (verification) {
    if (verification.status === "verified") {
      lines.push(t("diag.verifyPassed", {
        model: verification.model || "SP648E / SP649E",
        lightType: formatHexByte(deviceLightType)
      }));
    } else if (verification.status === "mismatch") {
      lines.push(t("diag.verifyMismatch", {lightType: formatHexByte(deviceLightType)}));
    } else if (verification.status === "unsupported") {
      lines.push(t("diag.verifySkipped"));
    } else {
      const suffix = verification.error
        ? t("msg.errorSuffix", {error: describeError(verification.error, t)})
        : "";
      lines.push(t("diag.verifyUnconfirmed", {error: suffix}));
    }
  }

  if (status) {
    const effectText = status.effect == null ? "-" : `0x${formatHexByte(status.effect)}`;
    const speedText = status.speed == null ? "-" : String(status.speed);
    const lengthText = status.length == null ? "-" : String(status.length);
    const loopText = status.loop == null ? "-" : (status.loop ? t("diag.on") : t("diag.off"));
    const playText = status.play == null ? "-" : (status.play ? t("diag.playing") : t("diag.paused"));
    const audioText = status.audioInput == null ? "-" : String(status.audioInput);
    const sensitivityText = status.sensitivity == null ? "-" : String(status.sensitivity);
    const onoffText = status.onoffEffect == null ? "-" : String(status.onoffEffect);
    const pixelsText = status.onoffPixels == null ? "-" : String(status.onoffPixels);
    const onPowerText = status.onPower == null ? "-" : String(status.onPower);
    const coexistenceText = status.coexistence == null
      ? "-"
      : (status.coexistence ? t("diag.on") : t("diag.off"));
    lines.push(t("diag.status", {
      model: deviceModel ? t("diag.modelPrefix", {model: deviceModel}) : "",
      lightType: formatHexByte(status.lightType),
      mode: formatHexByte(status.mode),
      effect: effectText,
      speed: speedText,
      length: lengthText,
      loop: loopText,
      play: playText,
      power: status.power ? t("diag.on") : t("diag.off"),
      audio: audioText,
      sensitivity: sensitivityText,
      onoff: onoffText,
      pixels: pixelsText,
      onPower: onPowerText,
      coexistence: coexistenceText
    }));
  }

  const readback = (value) => (value == null ? "-" : String(value));
  // 动态/声音/自定义模式回读 47-49 的动态 RGB，其余模式（含静态 0x01）回读 37-39 的静态 RGB。
  const liveColorModes = [MODE_CODES.dynamicColor, MODE_CODES.soundColor, MODE_CODES.customColor];
  const statusColor = reportedStatus
    ? (liveColorModes.includes(reportedStatus.mode)
      ? (dynamicSource || staticSource)
      : (staticSource || dynamicSource))
    : null;
  if (reportedStatus) {
    lines.push(t("diag.readback", {
      r: readback(statusColor.r),
      g: readback(statusColor.g),
      b: readback(statusColor.b),
      colorLevel: readback(reportedStatus.colorLevel),
      whiteLevel: readback(reportedStatus.whiteLevel)
    }));
  } else {
    lines.push(t("diag.readbackPending"));
  }

  if (debugTest) {
    const expect = debugTest.expect || {};
    const label = debugTest.key ? t(`test.${debugTest.key}`) : debugTest.label;
    const wText = expect.w == null ? "" : ` W=${expect.w}`;
    const modeText = expect.mode == null ? "" : t("diag.modeSuffix", {mode: formatHexByte(expect.mode)});
    lines.push(t("diag.testItem", {
      label,
      r: expect.r,
      g: expect.g,
      b: expect.b,
      w: wText,
      mode: modeText
    }));

    if (evaluation.state === "noReport") {
      lines.push(t("diag.testNoReport"));
    } else if (evaluation.state === "noFields") {
      lines.push(t("diag.testNoFields"));
    } else if (evaluation.state === "match") {
      lines.push(t("diag.testConsistent"));
    } else {
      lines.push(t("diag.testMismatch", {detail: evaluation.detail}));
    }
  }

  if (lastSentHex) {
    lines.push(t("diag.lastSent", {hex: lastSentHex}));
  }

  return lines;
}
