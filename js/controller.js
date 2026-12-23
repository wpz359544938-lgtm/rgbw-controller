// 控制器业务层：管理连接生命周期、设备状态缓存、下发同步与验证流程。
// 通过依赖注入与 UI、蓝牙传输和下发计划协作，不直接查询 DOM。

import {
  CONNECT_SETTLE_MS,
  FRAME_GAP_MS,
  SEND_DELAY_MS,
  VERIFY_TIMEOUT_MS
} from "./config.js";
import {
  DEVICE_NAMES,
  MODEL_BY_LIGHT_TYPE,
  buildStateQueryFrame,
  formatHexByte,
  parseStatusPacket,
  toHex
} from "./protocol.js";
import { buildDiagnosticLines } from "./diagnostics.js";
import { describeError } from "./ble-link.js";
import { buildPlan, createDeviceState } from "./plan.js";

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function modelFromName(name) {
  const text = String(name || "").toUpperCase();
  if (text.includes(DEVICE_NAMES[0])) return {model: DEVICE_NAMES[0], rgbw: false};
  if (text.includes(DEVICE_NAMES[1])) return {model: DEVICE_NAMES[1], rgbw: true};
  return null;
}

export class BleController {
  constructor({link, view, getDesiredState, debugMode = false}) {
    this.link = link;
    this.view = view;
    this.getDesiredState = getDesiredState;
    this.debugMode = Boolean(debugMode);

    this.connectionState = "disconnected";
    this.connectionEpoch = 0;
    this.deviceState = createDeviceState();
    this.deviceModel = null;
    this.deviceRgbw = true;
    this.hasStatusInfo = false;
    this.verification = null;
    this.lastSentHex = "";

    this.revision = 0;
    this.sentRevision = 0;
    this.sending = false;
    this.sendTimer = null;
    this.statusWaiter = null;

    this.link.onPacket = (packet) => this.handlePacket(packet);
    this.link.onDisconnected = () => this.closeConnection("lost");
  }

  get isSupported() {
    return this.link.isSupported;
  }

  async connect(showAll) {
    if (!this.isSupported || this.connectionState === "connecting" || this.connectionState === "connected") {
      return;
    }

    this.view.clearMessage();
    this.view.hideDiagnostics();
    this.connectionState = "connecting";
    this.view.setConnectionState("connecting");
    const scanAll = Boolean(showAll) || this.link.preferUnfilteredScan;
    this.view.setStatus("connecting", scanAll
      ? "正在查找蓝牙设备（将列出附近设备，请选择 SP648E 或 SP649E）…"
      : "正在查找 SP648E / SP649E…");

    let linkConnected = false;
    try {
      await this.link.connect(scanAll, {
        onDeviceSelected: () => this.view.setStatus("connecting", "正在连接灯…")
      });

      if (this.connectionState !== "connecting" || !this.link.isReady) return;
      linkConnected = true;
      this.connectionEpoch += 1;
      const epoch = this.connectionEpoch;
      this.resetLinkTracking();
      this.view.setDeviceName(this.link.deviceName || "控制器");

      this.view.setStatus("connecting", "正在验证设备…");
      const result = await this.verifyController(epoch);
      if (epoch !== this.connectionEpoch) return;

      this.verification = result;

      if (result.status === "mismatch") {
        const lightType = formatHexByte(result.lightType);
        this.closeConnection("error",
          `已连接到其他型号的设备（灯型 0x${lightType}，不是 SP648E / SP649E），请重新选择。`);
        return;
      }

      if (result.model) {
        this.applyDeviceModel(result.model, result.rgbw);
      } else {
        const inferred = modelFromName(this.link.deviceName);
        if (inferred) this.applyDeviceModel(inferred.model, inferred.rgbw);
      }
      if (this.deviceModel) {
        const name = this.link.deviceName || "";
        this.view.setDeviceName(name.toUpperCase().includes(this.deviceModel)
          ? name
          : `${this.deviceModel}${name ? ` · ${name}` : ""}`);
      }

      // 用设备状态通知同步页面开关状态，避免灯实际已开但页面仍显示“灯已关闭”。
      if (result.gotStatus) {
        this.view.setPower(this.deviceState.power === true);
      }

      this.connectionState = "connected";
      this.sending = false;
      clearTimeout(this.sendTimer);
      this.sendTimer = null;

      if (result.status === "verified") {
        this.view.setStatus("connected", "已连接");
        this.view.clearMessage();
      } else {
        this.view.setStatus("error", "已连接（未确认设备）");
        if (result.status === "unsupported") {
          this.view.showMessage("已连接，但该设备不支持状态通知，无法确认是否为 SP648E / SP649E；如果按钮无效，请断开后重新选择设备。");
        } else {
          this.view.showMessage("已连接，但设备没有返回 SP648E / SP649E 状态响应，可能连错了设备；如果按钮无效，请断开后重新选择。");
        }
      }

      this.view.setConnectionState("connected");
      this.updateDiagnostics({open: result.status !== "verified"});
    } catch (error) {
      if (linkConnected) {
        this.closeConnection("error");
        this.view.showMessage(describeError(error));
        return;
      }

      this.link.disconnect();
      this.connectionState = "disconnected";
      this.view.setDeviceName(null);
      this.view.hideDiagnostics();
      this.view.setConnectionState("disconnected");

      if (error?.name === "NotFoundError") {
        this.view.setStatus("neutral", "未连接");
        this.view.showMessage("未选择设备或没有找到设备。请确认灯已上电、手机蓝牙已开启并靠近控制器；仍找不到时点击“显示所有蓝牙设备”再选择 SP648E 或 SP649E。");
      } else {
        this.view.setStatus("error", "连接失败");
        this.view.showMessage(describeError(error));
      }
    }
  }

  disconnect() {
    this.closeConnection("manual");
  }

  applyDeviceModel(model, rgbw) {
    this.deviceModel = model || null;
    this.deviceRgbw = rgbw !== false;
    this.view.applyModel(this.deviceRgbw);
  }

  resetLinkTracking() {
    this.resolveStatusWaiter(false);
    this.deviceState = createDeviceState();
    this.hasStatusInfo = false;
    this.applyDeviceModel(null, true);
    this.view.setPower(false);
    this.lastSentHex = "";
    this.verification = null;
  }

  async verifyController(epoch) {
    const result = {
      status: "unverified",
      notify: this.link.notifyEnabled,
      gotStatus: false,
      lightType: null,
      model: null,
      rgbw: null,
      error: this.link.notificationError
    };

    // 连接稳定等待。
    await delay(CONNECT_SETTLE_MS);
    if (epoch !== this.connectionEpoch) {
      return result;
    }

    const statusPromise = this.link.notifyEnabled ? this.waitForStatus(VERIFY_TIMEOUT_MS) : null;

    try {
      await this.link.write(buildStateQueryFrame());
    } catch (error) {
      result.error = error;
      this.resolveStatusWaiter(false);
      if (epoch === this.connectionEpoch) {
        result.status = "unverified";
      }
      return result;
    }

    if (!statusPromise) {
      result.status = "unsupported";
      return result;
    }

    const received = await statusPromise;
    if (received) {
      const info = MODEL_BY_LIGHT_TYPE[this.deviceState.lightType] || null;
      result.gotStatus = true;
      result.lightType = this.deviceState.lightType;
      result.model = info ? info.model : null;
      result.rgbw = info ? info.rgbw : null;
      result.status = info ? "verified" : "mismatch";
    } else {
      result.status = "unverified";
    }
    return result;
  }

  waitForStatus(timeoutMs) {
    this.resolveStatusWaiter(false);
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this.statusWaiter && this.statusWaiter.timer === timer) {
          this.statusWaiter = null;
          resolve(false);
        }
      }, timeoutMs);
      this.statusWaiter = {
        timer,
        resolve: (received) => {
          clearTimeout(timer);
          this.statusWaiter = null;
          resolve(received);
        }
      };
    });
  }

  resolveStatusWaiter(received) {
    if (!this.statusWaiter) return;
    const waiter = this.statusWaiter;
    this.statusWaiter = null;
    clearTimeout(waiter.timer);
    waiter.resolve(received);
  }

  handlePacket(packet) {
    const patch = parseStatusPacket(packet);
    if (!patch) return;

    Object.assign(this.deviceState, patch);
    this.hasStatusInfo = true;
    const info = MODEL_BY_LIGHT_TYPE[this.deviceState.lightType] || null;
    if (info) this.applyDeviceModel(info.model, info.rgbw);

    this.updateDiagnostics();
    this.resolveStatusWaiter(true);
  }

  closeConnection(outcome, errorText = null) {
    this.resolveStatusWaiter(false);
    this.link.disconnect();
    this.connectionState = "disconnected";
    this.connectionEpoch += 1;
    this.sending = false;
    this.sentRevision = 0;
    this.revision = 0;
    clearTimeout(this.sendTimer);
    this.sendTimer = null;
    this.resetLinkTracking();

    this.view.setDeviceName(null);
    this.view.hideDiagnostics();
    this.view.setConnectionState("disconnected");

    if (outcome === "lost") {
      this.view.setStatus("error", "连接已断开");
      this.view.showMessage("与灯的连接已断开，请重新连接。");
    } else if (outcome === "error") {
      this.view.setStatus("error", "连接失败");
      if (errorText) this.view.showMessage(errorText);
    } else {
      this.view.setStatus("neutral", "未连接");
      this.view.clearMessage();
    }
  }

  buildDiagnostics() {
    return buildDiagnosticLines({
      deviceName: this.link.deviceName,
      deviceId: this.link.deviceId,
      serviceUuid: this.link.serviceUuid,
      writeMode: this.link.writeMode,
      properties: this.link.properties,
      notificationsEnabled: this.link.notifyEnabled,
      deviceModel: this.deviceModel,
      deviceRgbw: this.deviceRgbw,
      deviceLightType: this.deviceState.lightType,
      verification: this.verification,
      status: this.hasStatusInfo ? this.deviceState : null,
      lastSentHex: this.lastSentHex
    });
  }

  updateDiagnostics({open} = {}) {
    if (!this.link.isReady || !this.debugMode) {
      this.view.hideDiagnostics();
      return;
    }
    this.view.showDiagnostics(this.buildDiagnostics(), {open});
  }

  requestSync(immediate) {
    if (this.connectionState !== "connected" || !this.link.isReady) return;

    this.revision += 1;
    if (this.sending) return;

    clearTimeout(this.sendTimer);
    this.sendTimer = setTimeout(() => this.flush(), immediate ? 0 : SEND_DELAY_MS);
  }

  async flush() {
    this.sendTimer = null;

    if (this.sending || this.connectionState !== "connected" || !this.link.isReady) return;
    if (this.sentRevision === this.revision) return;

    const epoch = this.connectionEpoch;
    const targetRevision = this.revision;
    const state = this.getDesiredState();
    const plan = buildPlan(state, this.deviceState, this.deviceRgbw);

    if (plan.frames.length === 0) {
      this.sentRevision = targetRevision;
      return;
    }

    this.sending = true;
    try {
      await this.writeFrames(plan.frames, epoch);
      if (epoch !== this.connectionEpoch) return;

      Object.assign(this.deviceState, plan.changes);
      this.sentRevision = targetRevision;
    } catch (error) {
      if (epoch !== this.connectionEpoch) return;
      this.sending = false;
      this.view.showMessage(`发送命令失败：${describeError(error)}`);
      this.closeConnection("error");
      return;
    }

    if (epoch !== this.connectionEpoch) return;
    this.sending = false;
    this.updateDiagnostics();

    if (this.sentRevision !== this.revision) {
      clearTimeout(this.sendTimer);
      this.sendTimer = setTimeout(() => this.flush(), SEND_DELAY_MS);
    }
  }

  async writeFrames(frames, epoch) {
    for (let index = 0; index < frames.length; index += 1) {
      if (epoch !== this.connectionEpoch || !this.link.isReady) {
        throw new Error("连接已断开");
      }

      await this.writeFrame(frames[index]);

      if (index + 1 < frames.length) {
        await delay(FRAME_GAP_MS);
      }
    }
  }

  async writeFrame(data) {
    this.lastSentHex = toHex(data);
    await this.link.write(data);
  }
}
