// 应用入口：组装设置、语言、界面、蓝牙传输与控制器，并启动页面。

import { BleLink } from "./ble-link.js";
import { BleController } from "./controller.js";
import { createI18n } from "./i18n.js";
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
const i18n = createI18n(settings.language, typeof navigator !== "undefined" ? navigator.language : "");
let controller = null;

const ui = new ControlPanel(document, storage, settings, {
  onConnect: (showAll) => controller?.connect(showAll),
  onDisconnect: () => controller?.disconnect(),
  onPowerToggle: () => controller?.requestSync(true),
  onSettingsChange: (immediate) => controller?.requestSync(immediate),
  onChannelTest: (key) => controller?.runChannelTest(key),
  onForceStatic: () => controller?.forceStaticMode(),
  onRefreshStatus: () => controller?.refreshStatus(),
  onLanguageChange: (value) => {
    settings.language = value;
    i18n.setLanguage(value);
    ui.refreshLanguage();
    controller?.refreshLanguage();
    ui.persist();
  }
}, i18n);

const link = new BleLink({i18n});

if (!link.isSupported) {
  ui.renderUnsupported();
} else {
  controller = new BleController({
    link,
    view: ui,
    getDesiredState: () => ui.readDesiredState(),
    debugMode,
    i18n
  });
  ui.setStatus("neutral", "status.disconnected");
  ui.setControlsEnabled(false);
}
