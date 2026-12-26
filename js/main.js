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

let debugMode = typeof location !== "undefined"
  && /(?:[?&])debug=1(?:&|$)/.test(location.search || "");

// 切换排查模式时同步地址栏的 ?debug=1，刷新页面后保持当前模式。
function syncDebugUrl() {
  if (typeof location === "undefined" || typeof history === "undefined" || typeof URL === "undefined") return;
  try {
    const url = new URL(location.href);
    if (debugMode) {
      url.searchParams.set("debug", "1");
    } else {
      url.searchParams.delete("debug");
    }
    history.replaceState(null, "", url.toString());
  } catch (_) {
    // 地址栏更新失败不影响模式切换。
  }
}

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
  onDebugToggle: () => {
    debugMode = !debugMode;
    ui.setDebugMode(debugMode);
    controller?.setDebugMode(debugMode);
    syncDebugUrl();
  },
  onLanguageChange: (value) => {
    settings.language = value;
    i18n.setLanguage(value);
    ui.refreshLanguage();
    controller?.refreshLanguage();
    ui.persist();
  }
}, i18n);

ui.setDebugMode(debugMode);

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
