// 控制器业务层：管理连接生命周期、设备状态缓存、下发同步与验证流程。
// 通过依赖注入与 UI、蓝牙传输和下发计划协作，不直接查询 DOM。

import {
  CONNECT_SETTLE_MS,
  DISCONNECT_FLUSH_TIMEOUT_MS,
  EVENT_LOG_LIMIT,
  FRAME_GAP_MS,
  SEND_DELAY_MS,
  VERIFY_TIMEOUT_MS
} from "./config.js";
import {
  CMD,
  DEVICE_NAMES,
  MODEL_BY_LIGHT_TYPE,
  buildStateQueryFrame,
  formatHexByte,
  parseStatusPacket,
  toHex
} from "./protocol.js";
import { buildDiagnosticLines } from "./diagnostics.js";
import { describeError } from "./ble-link.js";
import { createI18n, DEFAULT_LANGUAGE } from "./i18n.js";
import { buildChannelTestPlan, buildForceStaticPlan, buildPlan, createDeviceState } from "./plan.js";

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 事件日志里跟踪的关键状态字段，RGB 三个通道合并成一组显示。
const LOG_STATE_GROUPS = [
  {field: "power"},
  {field: "mode"},
  {field: "effect"},
  {field: "colorLevel"},
  {field: "whiteLevel"},
  {field: "staticRgb", fields: ["staticR", "staticG", "staticB"]},
  {field: "liveRgb", fields: ["colorR", "colorG", "colorB"]},
  {field: "coexistence"},
  {field: "onPower"},
  {field: "onoffEffect"}
];

function collectStateChanges(previous, patch) {
  const has = (key) => Object.prototype.hasOwnProperty.call(patch, key);
  const changes = [];
  for (const group of LOG_STATE_GROUPS) {
    if (group.fields) {
      if (!group.fields.some(has)) continue;
      const from = group.fields.map((field) => previous[field]);
      const to = group.fields.map((field) => (has(field) ? patch[field] : previous[field]));
      if (from.some((value, index) => value !== to[index])) {
        changes.push({field: group.field, from, to});
      }
      continue;
    }
    if (!has(group.field)) continue;
    if (patch[group.field] !== previous[group.field]) {
      changes.push({field: group.field, from: previous[group.field], to: patch[group.field]});
    }
  }
  return changes;
}

function modelFromName(name) {
  const text = String(name || "").toUpperCase();
  if (text.includes(DEVICE_NAMES[0])) return {model: DEVICE_NAMES[0], rgbw: false};
  if (text.includes(DEVICE_NAMES[1])) return {model: DEVICE_NAMES[1], rgbw: true};
  return null;
}

export class BleController {
  constructor({link, view, getDesiredState, debugMode = false, i18n = null}) {
    this.link = link;
    this.view = view;
    this.getDesiredState = getDesiredState;
    this.debugMode = Boolean(debugMode);
    this.i18n = i18n || createI18n(DEFAULT_LANGUAGE);

    this.connectionState = "disconnected";
    this.connectionEpoch = 0;
    this.deviceState = createDeviceState();
    this.reportedState = null;
    this.deviceModel = null;
    this.deviceRgbw = true;
    this.hasStatusInfo = false;
    this.verification = null;
    this.lastSentHex = "";
    this.debugTest = null;
    this.eventLog = [];
    this.disconnectInfo = null;
    this.connectionSnapshot = null;

    this.revision = 0;
    this.sentRevision = 0;
    this.sending = false;
    this.disconnecting = false;
    this.sendTimer = null;
    this.statusWaiter = null;

    this.link.onPacket = (packet) => this.handlePacket(packet);
    this.link.onDisconnected = () => this.closeConnection("lost");
  }

  get isSupported() {
    return this.link.isSupported;
  }

  get t() {
    return this.i18n.t;
  }

  errorText(error) {
    return describeError(error, this.t);
  }

  async connect(showAll) {
    if (!this.isSupported || this.connectionState === "connecting" || this.connectionState === "connected") {
      return;
    }

    this.view.clearMessage();
    this.view.hideDiagnostics();
    this.eventLog = [];
    this.disconnectInfo = null;
    this.connectionSnapshot = null;
    this.connectionState = "connecting";
    this.view.setConnectionState("connecting");
    const scanAll = Boolean(showAll) || this.link.preferUnfilteredScan;
    this.view.setStatus("connecting", scanAll ? "status.connectingScanAll" : "status.connecting");

    let linkConnected = false;
    try {
      await this.link.connect(scanAll, {
        onDeviceSelected: () => this.view.setStatus("connecting", "status.connectingDevice")
      });

      if (this.connectionState !== "connecting" || !this.link.isReady) return;
      linkConnected = true;
      this.connectionEpoch += 1;
      const epoch = this.connectionEpoch;
      this.resetLinkTracking();
      this.view.setDeviceName(this.link.deviceName || this.t("device.fallback"));

      this.view.setStatus("connecting", "status.connectingVerify");
      const result = await this.verifyController(epoch);
      if (epoch !== this.connectionEpoch) return;

      this.verification = result;

      if (result.status === "mismatch") {
        const lightType = formatHexByte(result.lightType);
        this.logEvent("connect", {
          name: this.link.deviceName || "",
          id: this.link.deviceId || "",
          model: "",
          writeMode: this.link.writeMode || "",
          verifyStatus: "mismatch",
          verificationError: ""
        });
        this.closeConnection("error", "msg.wrongDevice", {lightType});
        return;
      }

      if (result.model) {
        this.applyDeviceModel(result.model, result.rgbw);
      } else {
        const inferred = modelFromName(this.link.deviceName);
        if (inferred) this.applyDeviceModel(inferred.model, inferred.rgbw);
      }
      this.logEvent("connect", {
        name: this.link.deviceName || "",
        id: this.link.deviceId || "",
        model: this.deviceModel || "",
        writeMode: this.link.writeMode || "",
        verifyStatus: result.status,
        verificationError: result.error ? this.errorText(result.error) : ""
      });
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
        this.view.setStatus("connected", "status.connected");
        this.view.clearMessage();
      } else {
        this.view.setStatus("error", "status.connectedUnverified");
        if (result.status === "unsupported") {
          this.view.showMessage("msg.noNotify");
        } else {
          this.view.showMessage("msg.noStatus");
        }
      }

      this.view.setConnectionState("connected");
      if (this.debugMode) this.view.setDebugToolsVisible(true);
      this.updateDiagnostics({open: result.status !== "verified"});
    } catch (error) {
      if (linkConnected) {
        this.closeConnection("error");
        this.view.showMessage("msg.error", {error: () => this.errorText(error)});
        return;
      }

      const errorText = this.errorText(error);
      const snapshot = this.captureSnapshot();
      this.link.disconnect();
      this.connectionState = "disconnected";
      this.view.setDeviceName(null);
      this.view.setDebugToolsVisible(false);
      this.view.setConnectionState("disconnected");

      if (error?.name === "NotFoundError") {
        this.view.hideDiagnostics();
        this.view.setStatus("neutral", "status.disconnected");
        this.view.showMessage("msg.noDeviceSelected");
      } else {
        this.connectionSnapshot = snapshot;
        this.disconnectInfo = {at: Date.now(), outcome: "error", messageKey: null, messageVars: null, errorText};
        this.logEvent("connect", {
          name: snapshot.deviceName,
          id: snapshot.deviceId,
          model: "",
          writeMode: snapshot.writeMode,
          verifyStatus: "failed",
          verificationError: errorText
        });
        this.view.setStatus("error", "status.failed");
        this.view.showMessage("msg.error", {error: () => errorText});
        if (this.debugMode) {
          this.updateDiagnostics({open: true});
        } else {
          this.view.hideDiagnostics();
        }
      }
    }
  }

  async disconnect() {
    if (this.disconnecting) return;
    if (this.connectionState !== "connected" || !this.link.isReady) {
      if (this.connectionState === "disconnected") return;
      this.closeConnection("manual");
      return;
    }

    this.disconnecting = true;
    const epoch = this.connectionEpoch;
    try {
      // 手动断开前先把手头未发完的同步发完（例如刚点完关灯），避免最后一帧随断开被丢弃。
      const deadline = Date.now() + DISCONNECT_FLUSH_TIMEOUT_MS;
      while (this.connectionState === "connected" && this.connectionEpoch === epoch) {
        if (!this.sending && this.sentRevision === this.revision) break;
        if (Date.now() >= deadline) break;
        if (this.sending) {
          await delay(20);
          continue;
        }
        clearTimeout(this.sendTimer);
        this.sendTimer = null;
        await this.flush();
      }
    } finally {
      this.disconnecting = false;
    }

    if (this.connectionState === "connected" && this.connectionEpoch === epoch) {
      this.closeConnection("manual");
    }
  }

  refreshLanguage() {
    this.updateDiagnostics();
  }

  // 运行时切换排查模式：不重连也能显示/隐藏自检工具和诊断面板。
  setDebugMode(enabled) {
    this.debugMode = Boolean(enabled);
    if (!this.debugMode) {
      this.view.setDebugToolsVisible(false);
      this.view.hideDiagnostics();
      return;
    }
    const connected = this.connectionState === "connected" && this.link.isReady;
    this.view.setDebugToolsVisible(connected);
    if (connected || this.connectionSnapshot || this.disconnectInfo || this.eventLog.length > 0) {
      this.updateDiagnostics();
    }
  }

  applyDeviceModel(model, rgbw) {
    this.deviceModel = model || null;
    this.deviceRgbw = rgbw !== false;
    this.view.applyModel(this.deviceRgbw);
  }

  logEvent(type, data = {}) {
    this.eventLog.push({at: Date.now(), type, ...data});
    if (this.eventLog.length > EVENT_LOG_LIMIT) {
      this.eventLog.splice(0, this.eventLog.length - EVENT_LOG_LIMIT);
    }
  }

  // 断开前保存连接与设备快照，供诊断面板在断开后继续显示。
  captureSnapshot() {
    return {
      deviceName: this.link.deviceName || "",
      deviceId: this.link.deviceId || "",
      serviceUuid: this.link.serviceUuid || "",
      writeMode: this.link.writeMode || "",
      properties: {...this.link.properties},
      notificationsEnabled: Boolean(this.link.notifyEnabled),
      deviceModel: this.deviceModel,
      deviceRgbw: this.deviceRgbw,
      deviceLightType: this.deviceState.lightType,
      verification: this.verification,
      status: this.hasStatusInfo ? {...this.deviceState} : null,
      reportedStatus: this.reportedState ? {...this.reportedState} : null,
      lastSentHex: this.lastSentHex,
      debugTest: this.debugTest
    };
  }

  resetLinkTracking() {
    this.resolveStatusWaiter(false);
    this.deviceState = createDeviceState();
    this.reportedState = null;
    this.hasStatusInfo = false;
    this.applyDeviceModel(null, true);
    this.view.setPower(false);
    this.lastSentHex = "";
    this.verification = null;
    this.debugTest = null;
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
      await this.sendFrame(buildStateQueryFrame(), false);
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

    const initial = !this.hasStatusInfo;
    const changes = initial ? [] : collectStateChanges(this.deviceState, patch);
    Object.assign(this.deviceState, patch);
    this.reportedState = {...(this.reportedState || {}), ...patch};
    this.hasStatusInfo = true;
    const info = MODEL_BY_LIGHT_TYPE[this.deviceState.lightType] || null;
    if (info) this.applyDeviceModel(info.model, info.rgbw);

    this.logEvent("status", {initial, changes});
    this.updateDiagnostics();
    this.resolveStatusWaiter(true);
  }

  closeConnection(outcome, messageKey = null, messageVars = null) {
    const wasReady = this.link.isReady;
    if (wasReady) {
      this.connectionSnapshot = this.captureSnapshot();
    } else if (!this.connectionSnapshot) {
      this.connectionSnapshot = this.captureSnapshot();
    }
    this.disconnectInfo = {at: Date.now(), outcome, messageKey, messageVars};
    if (wasReady) this.logEvent("disconnect", {outcome, messageKey, messageVars});

    this.resolveStatusWaiter(false);
    this.link.disconnect();
    this.connectionState = "disconnected";
    this.connectionEpoch += 1;
    this.sending = false;
    this.disconnecting = false;
    this.sentRevision = 0;
    this.revision = 0;
    clearTimeout(this.sendTimer);
    this.sendTimer = null;
    this.resetLinkTracking();

    this.view.setDeviceName(null);
    if (this.debugMode) {
      this.updateDiagnostics();
    } else {
      this.view.hideDiagnostics();
    }
    this.view.setDebugToolsVisible(false);
    this.view.setConnectionState("disconnected");

    if (outcome === "lost") {
      this.view.setStatus("error", "status.lost");
      this.view.showMessage("msg.disconnected");
    } else if (outcome === "error") {
      this.view.setStatus("error", "status.failed");
      if (messageKey) this.view.showMessage(messageKey, messageVars);
    } else {
      this.view.setStatus("neutral", "status.disconnected");
      this.view.clearMessage();
    }
  }

  buildDiagnostics() {
    const live = this.link.isReady;
    const snapshot = live ? null : (this.connectionSnapshot || {});
    return buildDiagnosticLines({
      deviceName: live ? this.link.deviceName : snapshot.deviceName,
      deviceId: live ? this.link.deviceId : snapshot.deviceId,
      serviceUuid: live ? this.link.serviceUuid : snapshot.serviceUuid,
      writeMode: live ? this.link.writeMode : snapshot.writeMode,
      properties: live ? this.link.properties : snapshot.properties,
      notificationsEnabled: live ? this.link.notifyEnabled : snapshot.notificationsEnabled,
      deviceModel: live ? this.deviceModel : (snapshot.deviceModel ?? null),
      deviceRgbw: live ? this.deviceRgbw : (snapshot.deviceRgbw ?? true),
      deviceLightType: live ? this.deviceState.lightType : (snapshot.deviceLightType ?? null),
      verification: live ? this.verification : (snapshot.verification ?? null),
      status: live
        ? (this.hasStatusInfo ? this.deviceState : null)
        : (snapshot.status || null),
      reportedStatus: live ? this.reportedState : (snapshot.reportedStatus ?? null),
      lastSentHex: live ? this.lastSentHex : (snapshot.lastSentHex || ""),
      debugTest: live ? this.debugTest : (snapshot.debugTest ?? null),
      eventLog: this.eventLog,
      disconnectInfo: live ? null : this.disconnectInfo,
      t: this.t
    });
  }

  updateDiagnostics({open} = {}) {
    if (!this.debugMode) {
      this.view.hideDiagnostics();
      return;
    }
    if (!this.link.isReady && !this.connectionSnapshot && !this.disconnectInfo && this.eventLog.length === 0) {
      this.view.hideDiagnostics();
      return;
    }
    this.view.showDiagnostics(this.buildDiagnostics(), {open});
  }

  requestSync(immediate) {
    if (this.disconnecting || this.connectionState !== "connected" || !this.link.isReady) return;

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
      // 常规同步已按界面设置改写设备状态，之前的自检结果不再有效。
      this.debugTest = null;
    } catch (error) {
      if (epoch !== this.connectionEpoch) return;
      this.sending = false;
      this.view.showMessage("msg.sendFailed", {error: () => this.errorText(error)});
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

  // 调试序列：绕过常规下发计划直接发送原始帧，期间暂停自动同步，发送后刷新诊断。
  async runDebugSequence(frames, {changes = {}, test} = {}) {
    if (this.disconnecting || this.connectionState !== "connected" || !this.link.isReady || this.sending) return;

    clearTimeout(this.sendTimer);
    this.sendTimer = null;
    const epoch = this.connectionEpoch;
    this.sending = true;
    if (test !== undefined && test !== null) {
      this.logEvent("action", {kind: "test", key: test.key || ""});
    } else if (test === null) {
      this.logEvent("action", {kind: "forceStatic"});
    } else {
      this.logEvent("action", {kind: "refresh"});
    }

    try {
      await this.writeFrames(frames, epoch);
      if (epoch !== this.connectionEpoch) return;

      Object.assign(this.deviceState, changes);
      if (test !== undefined) this.debugTest = test;
      if (changes.power === true) this.view.setPower(true);
      this.sentRevision = this.revision;
    } catch (error) {
      if (epoch !== this.connectionEpoch) return;
      this.sending = false;
      this.view.showMessage("msg.sendFailed", {error: () => this.errorText(error)});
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

  async runChannelTest(testKey) {
    if (this.connectionState !== "connected" || !this.link.isReady) return;
    const plan = buildChannelTestPlan(testKey, this.deviceState, this.deviceRgbw);
    if (!plan) return;
    await this.runDebugSequence(plan.frames, {
      changes: plan.changes,
      test: {key: testKey, label: plan.label, expect: plan.expect}
    });
  }

  async forceStaticMode() {
    if (this.connectionState !== "connected" || !this.link.isReady) return;
    const plan = buildForceStaticPlan(this.deviceState);
    await this.runDebugSequence(plan.frames, {changes: plan.changes, test: null});
  }

  async refreshStatus() {
    if (this.connectionState !== "connected" || !this.link.isReady) return;
    await this.runDebugSequence([buildStateQueryFrame()]);
  }

  async writeFrames(frames, epoch) {
    for (let index = 0; index < frames.length; index += 1) {
      if (epoch !== this.connectionEpoch || !this.link.isReady) {
        throw new Error(this.t("err.disconnected"));
      }

      await this.writeFrame(frames[index]);

      if (index + 1 < frames.length) {
        await delay(FRAME_GAP_MS);
      }
    }
  }

  async sendFrame(data, reliable) {
    const hex = toHex(data);
    this.lastSentHex = hex;
    try {
      await this.link.write(data, {reliable});
      this.logEvent("frame", {hex, cmd: data[1], reliable, ok: true});
    } catch (error) {
      this.logEvent("frame", {hex, cmd: data[1], reliable, ok: false, error: this.errorText(error)});
      throw error;
    }
  }

  async writeFrame(data) {
    try {
      await this.sendFrame(data, data[1] === CMD.power);
    } finally {
      if (this.debugMode) this.updateDiagnostics();
    }
  }
}
