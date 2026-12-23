// 调试诊断文本生成：把连接与设备状态整理为可读的多行信息。
// 纯函数模块，便于在 ?debug=1 时输出排查所需信息。

import { CHARACTERISTIC_UUID, formatHexByte } from "./protocol.js";
import { describeError } from "./ble-link.js";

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
  lastSentHex
}) {
  const props = properties || {};
  const lines = [
    `设备名称: ${deviceName || "(未知)"}`,
    `识别型号: ${deviceModel ? `${deviceModel}（${deviceRgbw ? "RGBW" : "RGB"}）` : "待状态确认"}`,
    `设备标识: ${deviceId || "-"}`,
    `服务/特征: ${serviceUuid || "-"} / ${CHARACTERISTIC_UUID}`,
    `写入方式: ${writeMode || "-"} (write=${Boolean(props.write)}, writeWithoutResponse=${Boolean(props.writeWithoutResponse)}, notify=${Boolean(props.notify)})`,
    `状态通知: ${notificationsEnabled ? "已开启" : "不可用/未开启"}`
  ];

  if (verification) {
    if (verification.status === "verified") {
      lines.push(`设备验证: 通过 (${verification.model || "SP648E / SP649E"}，灯型 0x${formatHexByte(deviceLightType)})`);
    } else if (verification.status === "mismatch") {
      lines.push(`设备验证: 型号不符 (灯型 0x${formatHexByte(deviceLightType)})`);
    } else if (verification.status === "unsupported") {
      lines.push("设备验证: 未进行（不支持状态通知）");
    } else {
      const suffix = verification.error ? `：${describeError(verification.error)}` : "";
      lines.push(`设备验证: 未确认（未收到状态响应${suffix}）`);
    }
  }

  if (status) {
    const effectText = status.effect == null ? "-" : `0x${formatHexByte(status.effect)}`;
    const speedText = status.speed == null ? "-" : String(status.speed);
    const lengthText = status.length == null ? "-" : String(status.length);
    const loopText = status.loop == null ? "-" : (status.loop ? "开" : "关");
    const playText = status.play == null ? "-" : (status.play ? "播放" : "暂停");
    const audioText = status.audioInput == null ? "-" : String(status.audioInput);
    const sensitivityText = status.sensitivity == null ? "-" : String(status.sensitivity);
    const onoffText = status.onoffEffect == null ? "-" : String(status.onoffEffect);
    const pixelsText = status.onoffPixels == null ? "-" : String(status.onoffPixels);
    const onPowerText = status.onPower == null ? "-" : String(status.onPower);
    const coexistenceText = status.coexistence == null ? "-" : (status.coexistence ? "开" : "关");
    lines.push(`最近状态: ${deviceModel ? `${deviceModel}，` : ""}灯型 0x${formatHexByte(status.lightType)}，模式 0x${formatHexByte(status.mode)}，效果 ${effectText}，速度 ${speedText}，长度 ${lengthText}，循环 ${loopText}，播放 ${playText}，电源 ${status.power ? "开" : "关"}，音频输入 ${audioText}，灵敏度 ${sensitivityText}，开关动画 ${onoffText}，动画灯珠 ${pixelsText}，上电状态 ${onPowerText}，共存 ${coexistenceText}`);
  }

  if (lastSentHex) {
    lines.push(`最近发送: ${lastSentHex}`);
  }

  return lines;
}
