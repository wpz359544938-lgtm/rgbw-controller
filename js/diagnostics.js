// 调试诊断文本生成：把连接与设备状态整理为可读的多行信息。
// 纯函数模块，便于在 ?debug=1 时输出排查所需信息。

import { CHARACTERISTIC_UUID, formatHexByte } from "./protocol.js";
import { describeError } from "./ble-link.js";
import { defaultT } from "./i18n.js";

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
  if (reportedStatus) {
    lines.push(t("diag.readback", {
      r: readback(reportedStatus.colorR),
      g: readback(reportedStatus.colorG),
      b: readback(reportedStatus.colorB),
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

    if (reportedStatus) {
      const pairs = [
        ["R", reportedStatus.colorR, expect.r],
        ["G", reportedStatus.colorG, expect.g],
        ["B", reportedStatus.colorB, expect.b]
      ];
      if (expect.w != null) pairs.push(["W", reportedStatus.whiteLevel, expect.w]);

      const available = pairs.filter(([, actual]) => actual != null);
      if (available.length === 0) {
        lines.push(t("diag.testNoFields"));
      } else {
        const mismatches = available.filter(([, actual, expected]) => actual !== expected);
        if (mismatches.length === 0) {
          lines.push(t("diag.testConsistent"));
        } else {
          const text = mismatches
            .map(([name, actual, expected]) => `${name}=${actual}≠${expected}`)
            .join(t("diag.listSep"));
          lines.push(t("diag.testMismatch", {detail: text}));
        }
      }
    } else {
      lines.push(t("diag.testNoReport"));
    }
  }

  if (lastSentHex) {
    lines.push(t("diag.lastSent", {hex: lastSentHex}));
  }

  return lines;
}
