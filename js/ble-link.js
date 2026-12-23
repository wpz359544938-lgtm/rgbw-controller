// Web Bluetooth 连接层：负责设备选择、GATT 连接、特征发现、通知分包与原始数据写入。
// 只处理传输，不关心界面或控制方案。

import {
  CHARACTERISTIC_UUID,
  DEVICE_MANUFACTURER_ID,
  DEVICE_MANUFACTURER_PREFIXES,
  DEVICE_NAMES,
  SERVICE_UUIDS,
  consumePackets
} from "./protocol.js";

export function isWebBluetoothSupported(navigatorRef = globalThis.navigator) {
  return typeof navigatorRef?.bluetooth?.requestDevice === "function";
}

export function describeError(error) {
  switch (error?.name) {
    case "SecurityError":
      return "浏览器拒绝了蓝牙访问，请确认已允许蓝牙权限（iPhone：设置 → 隐私与安全性 → 蓝牙 中允许 Bluefy），并尽量通过 HTTPS 打开本页。";
    case "NetworkError":
      return "无法连接到灯，请确认灯已上电并在蓝牙范围内。";
    case "NotSupportedError":
      return "当前设备或浏览器不支持所需的蓝牙功能。";
    default:
      return error?.message || "操作失败，请重试。";
  }
}

export class BleLink {
  constructor({navigatorRef = globalThis.navigator} = {}) {
    this.navigatorRef = navigatorRef;
    this.device = null;
    this.characteristic = null;
    this.writeMode = null;
    this.serviceUuid = "";
    this.notifyEnabled = false;
    this.notificationError = null;
    this.notificationListenerAttached = false;
    this.notificationCharacteristic = null;
    this.rxBuffer = [];
    this.onPacket = null;
    this.onDisconnected = null;

    const userAgent = navigatorRef?.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(userAgent)
      || (navigatorRef?.platform === "MacIntel" && (navigatorRef?.maxTouchPoints || 0) > 1);
    const isBluefy = /Bluefy/i.test(userAgent);
    this.preferUnfilteredScan = isIOS || isBluefy;

    this.handleCharacteristicValueChanged = this.handleCharacteristicValueChanged.bind(this);
    this.handleGattDisconnected = this.handleGattDisconnected.bind(this);
  }

  get isSupported() {
    return isWebBluetoothSupported(this.navigatorRef);
  }

  get isReady() {
    return Boolean(this.device && this.characteristic);
  }

  get deviceName() {
    return this.device?.name || "";
  }

  get deviceId() {
    return this.device?.id || "";
  }

  get properties() {
    return this.characteristic?.properties || {};
  }

  buildFilters() {
    return [
      {namePrefix: DEVICE_NAMES[0]},
      {namePrefix: DEVICE_NAMES[1]},
      {
        manufacturerData: [{
          companyIdentifier: DEVICE_MANUFACTURER_ID,
          dataPrefix: DEVICE_MANUFACTURER_PREFIXES[0]
        }]
      },
      {
        manufacturerData: [{
          companyIdentifier: DEVICE_MANUFACTURER_ID,
          dataPrefix: DEVICE_MANUFACTURER_PREFIXES[1]
        }]
      },
      {
        manufacturerData: [{
          companyIdentifier: DEVICE_MANUFACTURER_ID
        }]
      }
    ];
  }

  async connect(showAll, {onDeviceSelected} = {}) {
    if (!this.isSupported) {
      throw new Error("当前浏览器不支持 Web Bluetooth。");
    }

    const scanAll = Boolean(showAll) || this.preferUnfilteredScan;
    const options = {optionalServices: SERVICE_UUIDS};
    if (scanAll) {
      options.acceptAllDevices = true;
    } else {
      options.filters = this.buildFilters();
    }

    let selected = null;
    this.notifyEnabled = false;
    this.notificationError = null;

    try {
      selected = await this.navigatorRef.bluetooth.requestDevice(options);
      if (typeof onDeviceSelected === "function") onDeviceSelected();

      const server = await selected.gatt.connect();
      const found = await this.findService(server);
      const controlCharacteristic = await this.findCharacteristic(found.service);
      const mode = this.detectWriteMode(controlCharacteristic);
      if (!mode) {
        throw new Error("该设备的控制特征不支持写入，可能不是 SP648E / SP649E。");
      }

      this.device = selected;
      this.characteristic = controlCharacteristic;
      this.writeMode = mode;
      this.serviceUuid = found.uuid;
      this.rxBuffer = [];
      selected.addEventListener("gattserverdisconnected", this.handleGattDisconnected);

      await this.enableNotifications();
    } catch (error) {
      if (this.device) {
        this.disconnect();
      } else if (selected?.gatt?.connected) {
        try {
          selected.gatt.disconnect();
        } catch (_) {
          // 清理失败不覆盖原始错误。
        }
      }
      throw error;
    }
  }

  async enableNotifications() {
    const properties = this.properties;
    const canNotify = Boolean(properties.notify || properties.indicate)
      && typeof this.characteristic.startNotifications === "function";
    if (!canNotify) return;

    const target = this.characteristic;
    try {
      this.notificationCharacteristic = target;
      this.notificationCharacteristic.addEventListener("characteristicvaluechanged", this.handleCharacteristicValueChanged);
      this.notificationListenerAttached = true;
      await target.startNotifications();
      if (this.notificationCharacteristic !== target) return;
      this.notifyEnabled = true;
    } catch (error) {
      this.removeNotificationListener();
      this.notificationError = error;
    }
  }

  removeNotificationListener() {
    if (this.notificationCharacteristic && this.notificationListenerAttached) {
      this.notificationCharacteristic.removeEventListener("characteristicvaluechanged", this.handleCharacteristicValueChanged);
    }
    this.notificationListenerAttached = false;
    this.notificationCharacteristic = null;
  }

  handleCharacteristicValueChanged(event) {
    const view = event.target?.value;
    if (!view || typeof view.byteLength !== "number") return;

    for (let index = 0; index < view.byteLength; index += 1) {
      this.rxBuffer.push(view.getUint8(index));
    }

    if (this.rxBuffer.length > 1024) {
      this.rxBuffer = this.rxBuffer.slice(-256);
    }

    const {packets, remaining} = consumePackets(this.rxBuffer);
    this.rxBuffer = remaining;
    for (const packet of packets) {
      if (typeof this.onPacket === "function") this.onPacket(packet);
    }
  }

  handleGattDisconnected() {
    if (typeof this.onDisconnected === "function") this.onDisconnected();
  }

  async findService(server) {
    for (const uuid of SERVICE_UUIDS) {
      try {
        return {service: await server.getPrimaryService(uuid), uuid};
      } catch (_) {
        // 尝试下一个服务 UUID。
      }
    }
    throw new Error("未找到 SP648E / SP649E 控制服务，请确认选择的是正确的控制器。");
  }

  async findCharacteristic(service) {
    try {
      return await service.getCharacteristic(CHARACTERISTIC_UUID);
    } catch (_) {
      throw new Error("未找到 SP648E / SP649E 控制特征，请确认选择的是正确的控制器。");
    }
  }

  detectWriteMode(target) {
    const properties = target.properties || {};

    if (properties.write && typeof target.writeValueWithResponse === "function") {
      return "withResponse";
    }
    if (properties.writeWithoutResponse && typeof target.writeValueWithoutResponse === "function") {
      return "withoutResponse";
    }
    if (properties.write && typeof target.writeValue === "function") {
      return "legacy";
    }
    if (typeof target.writeValueWithoutResponse === "function") {
      return "withoutResponse";
    }
    return null;
  }

  async write(data) {
    if (!this.characteristic) {
      throw new Error("连接已断开");
    }

    if (this.writeMode === "withResponse") {
      await this.characteristic.writeValueWithResponse(data);
    } else if (this.writeMode === "withoutResponse") {
      await this.characteristic.writeValueWithoutResponse(data);
    } else {
      await this.characteristic.writeValue(data);
    }
  }

  disconnect() {
    const previousDevice = this.device;
    this.removeNotificationListener();

    if (previousDevice) {
      previousDevice.removeEventListener("gattserverdisconnected", this.handleGattDisconnected);
      if (previousDevice.gatt?.connected) {
        try {
          previousDevice.gatt.disconnect();
        } catch (_) {
          // 连接可能已经从底层断开。
        }
      }
    }

    this.device = null;
    this.characteristic = null;
    this.writeMode = null;
    this.serviceUuid = "";
    this.notifyEnabled = false;
    this.notificationError = null;
    this.rxBuffer = [];
  }
}
