// 调试诊断文本生成：把连接与设备状态整理为可读的多行信息。
// 纯函数模块，便于在 ?debug=1 时输出排查所需信息。

import { CHARACTERISTIC_UUID, MODE_CODES, STATIC, formatHexByte } from "./protocol.js";
import { describeError } from "./ble-link.js";
import { defaultT } from "./i18n.js";

function pad(value, size = 2) {
  return String(value).padStart(size, "0");
}

export function formatEventTime(at) {
  const date = new Date(at || 0);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

function formatChangeValue(value) {
  if (Array.isArray(value)) {
    return `(${value.map((item) => (item == null ? "-" : String(item))).join(",")})`;
  }
  if (value == null) return "-";
  return String(value);
}

function formatChanges(changes, t) {
  return changes
    .map((change) => `${change.field}: ${formatChangeValue(change.from)}→${formatChangeValue(change.to)}`)
    .join(t("diag.listSep"));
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

function formatEvent(event, t) {
  const time = formatEventTime(event.at);
  switch (event.type) {
    case "frame": {
      const result = event.ok
        ? t("diag.sendOk")
        : t("diag.sendFail", {error: event.error || ""});
      return t("diag.eventSend", {
        time,
        hex: event.hex,
        result,
        kind: event.reliable ? t("diag.sendReliable") : t("diag.sendNormal")
      });
    }
    case "status": {
      if (event.initial) return t("diag.eventStatusInitial", {time});
      const changes = event.changes && event.changes.length
        ? formatChanges(event.changes, t)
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
        error: event.verificationError || ""
      });
      return t("diag.eventConnect", {
        time,
        name: event.name || t("diag.unknown"),
        id: event.id || "-",
        model: event.model || t("diag.modelPendingShort"),
        writeMode: event.writeMode || "-",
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
  const lines = [
    t("diag.deviceName", {name: deviceName || t("diag.unknown")}),
    deviceModel
      ? t("diag.modelWithType", {model: deviceModel, rgbw: deviceRgbw ? "RGBW" : "RGB"})
      : t("diag.modelPending"),
    t("diag.deviceId", {id: deviceId || "-"}),
    t("diag.serviceChar", {service: serviceUuid || "-", char: CHARACTERISTIC_UUID}),
    t("diag.writeMode", {
      mode: writeMode || "-",
      write: Boolean(props.write),
      withoutResponse: Boolean(props.writeWithoutResponse),
      notify: Boolean(props.notify)
    }),
    t("diag.notify", {status: notificationsEnabled ? t("diag.notifyOn") : t("diag.notifyOff")})
  ];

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
  const staticSource = reportedStatus
    ? {r: reportedStatus.staticR, g: reportedStatus.staticG, b: reportedStatus.staticB}
    : null;
  const dynamicSource = reportedStatus
    ? {r: reportedStatus.colorR, g: reportedStatus.colorG, b: reportedStatus.colorB}
    : null;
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

  const evaluation = evaluateSelfTest(debugTest, reportedStatus, staticSource, dynamicSource, t);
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

  // 自动小结：把当前最关键的几条结论放在前面，方便快速判断。
  const summary = [];
  if (disconnectInfo) {
    summary.push(t("diag.summaryDisconnected", {
      time: formatEventTime(disconnectInfo.at),
      reason: disconnectReason(disconnectInfo, t)
    }));
  } else {
    summary.push(t("diag.summaryConnected"));
  }
  if (reportedStatus) {
    if (reportedStatus.mode === STATIC.mode) {
      summary.push(t("diag.summaryStaticMode"));
    } else {
      summary.push(t("diag.summaryEffectMode", {mode: formatHexByte(reportedStatus.mode)}));
    }
    if (evaluation) {
      if (evaluation.state === "match") summary.push(t("diag.summaryTestMatch"));
      else if (evaluation.state === "mismatch") summary.push(t("diag.summaryTestMismatch", {detail: evaluation.detail}));
    }
  } else {
    summary.push(t("diag.summaryNoReadback"));
  }
  if (!deviceRgbw) summary.push(t("diag.summaryRgbOnly"));
  lines.push(t("diag.summaryHeader"));
  for (const item of summary) lines.push(`- ${item}`);

  if (eventLog.length > 0) {
    lines.push(t("diag.eventHeader", {count: eventLog.length}));
    for (const event of eventLog) lines.push(formatEvent(event, t));
  }

  return lines;
}
