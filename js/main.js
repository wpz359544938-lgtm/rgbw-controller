// 应用入口：组装设置、界面、蓝牙传输与控制器，并启动页面。

import { BleLink } from "./ble-link.js";
import { BleController } from "./controller.js";
import { loadSettings } from "./settings.js";
import { ControlPanel } from "./ui.js";

const storage = (() => {
  try {
    return window.localStorage;
  } catch (_) {
    return null;
  }
})();

const debugMode = typeof location !== "undefined"
  && /(?:[?&])debug=1(?:&|$)/.test(location.search || "");

const settings = loadSettings(storage);
let controller = null;

const ui = new ControlPanel(document, storage, settings, {
  onConnect: (showAll) => controller?.connect(showAll),
  onDisconnect: () => controller?.disconnect(),
  onPowerToggle: () => controller?.requestSync(true),
  onSettingsChange: (immediate) => controller?.requestSync(immediate)
});

const link = new BleLink();

if (!link.isSupported) {
  ui.renderUnsupported();
} else {
  controller = new BleController({
    link,
    view: ui,
    getDesiredState: () => ui.readDesiredState(),
    debugMode
  });
  ui.setStatus("neutral", "未连接");
  ui.setControlsEnabled(false);
}
