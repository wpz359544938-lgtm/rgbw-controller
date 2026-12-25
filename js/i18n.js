// 国际化：语言列表、中英文文案字典、效果名本地化与静态 DOM 翻译。
// 纯数据与工具模块，界面层负责在语言切换后重新渲染动态内容。

export const LANGUAGES = [
  {value: "zh-CN", label: "简体中文"},
  {value: "en", label: "English"}
];

export const LANGUAGE_VALUES = LANGUAGES.map((item) => item.value);
export const DEFAULT_LANGUAGE = "zh-CN";

const MESSAGES = {
  "zh-CN": {
    "meta.title": "SP648E / SP649E 灯光控制",
    "lang.label": "语言",
    "app.title": "SP648E / SP649E 灯光控制",
    "device.fallback": "控制器",

    "conn.title": "连接控制器",
    "conn.desc": "通过浏览器蓝牙直接连接 SP648E（RGB）或 SP649E（RGBW）控制器，调整开关、颜色、白光、亮度、动态效果和速度；SP649E 额外支持动态白光。支持电脑/安卓的 Chrome、Edge，以及 iPhone/iPad 上的 Bluefy 浏览器。",
    "conn.connect": "连接灯",
    "conn.disconnect": "断开",
    "conn.showAll": "显示所有蓝牙设备",
    "conn.diag": "连接诊断",

    "ctrl.title": "灯光控制",
    "ctrl.powerOn": "灯已打开 · 点击关灯",
    "ctrl.powerOff": "灯已关闭 · 点击开灯",
    "ctrl.mode": "模式",
    "mode.staticColor": "静态颜色",
    "mode.dynamicColor": "动态颜色",
    "mode.dynamicWhite": "动态白光（649E）",
    "mode.customColor": "自定义效果",
    "mode.soundColor": "声音彩色",
    "mode.soundWhite": "声音白光（649E）",
    "ctrl.effect": "效果",
    "ctrl.speed": "效果速度",
    "ctrl.length": "效果长度",
    "ctrl.audio": "音频输入",
    "audio.builtin": "内置麦克风",
    "audio.player": "播放器",
    "audio.external": "外接麦克风",
    "ctrl.sensitivity": "声音灵敏度",
    "ctrl.direction": "反向流动",
    "ctrl.loop": "循环播放",
    "ctrl.playPause": "暂停效果",
    "ctrl.playResume": "继续播放",
    "ctrl.color": "颜色",
    "ctrl.colorAria": "RGB 颜色",
    "ctrl.white": "白光（649E）",
    "ctrl.brightness": "亮度",

    "adv.title": "高级设置",
    "adv.onoffEffect": "开关动画",
    "adv.onoffNone": "不修改",
    "adv.onoff1": "正向流水",
    "adv.onoff2": "反向流水",
    "adv.onoff3": "渐变",
    "adv.onoff4": "星光",
    "adv.onoffSpeed": "动画速度",
    "adv.speed1": "慢",
    "adv.speed2": "中",
    "adv.speed3": "快",
    "adv.onoffPixels": "动画灯珠数",
    "adv.onPower": "上电状态",
    "adv.onPower0": "上电关闭",
    "adv.onPower1": "上电开灯",
    "adv.onPower2": "保持上次状态",
    "adv.coexistence": "彩色与白光共存（649E）",
    "adv.coexistOn": "开启共存",
    "adv.coexistOff": "关闭共存",

    "debug.title": "RGB 自检",
    "debug.descPrefix": "仅在网址后加",
    "debug.descSuffix": "并连接后显示。单通道按钮会强制切到静态模式并输出满亮单色，用于目视判断缺色、偏色或某段不亮；诊断面板会对比下发值与设备回读值。",
    "debug.red": "纯红",
    "debug.green": "纯绿",
    "debug.blue": "纯蓝",
    "debug.all": "RGB+W 全亮",
    "debug.whiteOnly": "仅白光通道",
    "debug.forceStatic": "强制静态模式",
    "debug.refresh": "刷新状态",

    "notes.title": "使用说明",
    "notes.1": "电脑/安卓请使用 Chrome 或 Edge；iPhone/iPad 请使用 Bluefy 浏览器打开本页，iOS 26.2 及以上也可在 Safari 中安装并启用 beacio 扩展。",
    "notes.2": "苹果设备请保持浏览器在前台、屏幕常亮，切到后台或锁屏可能导致蓝牙连接中断。",
    "notes.3": "iPhone/iPad 上点击“连接灯”会列出附近所有蓝牙设备，请从中选择 SP648E 或 SP649E；如列表为空，确认系统已允许 Bluefy 使用蓝牙。",
    "notes.4": "页面会根据设备状态通知自动识别型号：SP648E 为 RGB 三通道（自动隐藏白光及白光声音/动态模式），SP649E 为 RGBW 四通道。",
    "notes.5": "动态颜色、动态白光、声音彩色、声音白光和自定义效果都可以先选好再连接；速度、长度、方向、循环、暂停、音频输入和灵敏度会按当前效果支持情况显示，设置保存在本浏览器，下次开灯时按保存的方案下发。",
    "notes.6": "声音模式使用控制器自身麦克风/音频输入，选择“播放器”或“外接麦克风”需要对应硬件支持。自定义效果需要先在官方 App 中配置好 DIY 内容，本页仅支持选择效果。",
    "notes.7": "“高级设置”中的开关动画、上电状态和共存模式选择具体值后才会下发，选“不修改”不会改动设备。",
    "notes.8": "连接期间原 BanlanX App 无法同时连接；2.4G 遥控器仍可使用，但本页不会同步它的操作。",
    "notes.9a": "排查 RGB 缺色、偏色或某段不亮时，在网址后加",
    "notes.9b": "打开连接诊断和“RGB 自检”，用纯红/纯绿/纯蓝/白光逐个目视对比，并查看“自检回读”是否一致。",
    "notes.10": "关闭本页或离开蓝牙范围后控制停止；动态和声音效果在控制器内继续运行；本页不包含 DIY 内容编辑、Alexa 和定时控制。",

    "status.checking": "正在检查浏览器…",
    "status.unavailable": "不可用",
    "status.connectingScanAll": "正在查找蓝牙设备（将列出附近设备，请选择 SP648E 或 SP649E）…",
    "status.connecting": "正在查找 SP648E / SP649E…",
    "status.connectingDevice": "正在连接灯…",
    "status.connectingVerify": "正在验证设备…",
    "status.connected": "已连接",
    "status.connectedUnverified": "已连接（未确认设备）",
    "status.disconnected": "未连接",
    "status.lost": "连接已断开",
    "status.failed": "连接失败",

    "msg.noDeviceSelected": "未选择设备或没有找到设备。请确认灯已上电、手机蓝牙已开启并靠近控制器；仍找不到时点击“显示所有蓝牙设备”再选择 SP648E 或 SP649E。",
    "msg.wrongDevice": "已连接到其他型号的设备（灯型 0x{lightType}，不是 SP648E / SP649E），请重新选择。",
    "msg.noNotify": "已连接，但该设备不支持状态通知，无法确认是否为 SP648E / SP649E；如果按钮无效，请断开后重新选择设备。",
    "msg.noStatus": "已连接，但设备没有返回 SP648E / SP649E 状态响应，可能连错了设备；如果按钮无效，请断开后重新选择。",
    "msg.disconnected": "与灯的连接已断开，请重新连接。",
    "msg.sendFailed": "发送命令失败：{error}",
    "msg.error": "{error}",
    "msg.errorSuffix": "：{error}",
    "msg.unsupportedContext": "当前页面不是 HTTPS（或 localhost），浏览器未开放蓝牙。请改用 HTTPS 地址打开本页；iPhone/iPad 请使用 Bluefy 浏览器（iOS 26.2 及以上也可在 Safari 启用 beacio 扩展）。",
    "msg.unsupportedBrowser": "当前浏览器不支持 Web Bluetooth。电脑/安卓请使用 Chrome 或 Edge；iPhone/iPad 请改用 Bluefy 浏览器（iOS 26.2 及以上也可在 Safari 启用 beacio 扩展），并通过 HTTPS 或 localhost 打开本页。",

    "err.security": "浏览器拒绝了蓝牙访问，请确认已允许蓝牙权限（iPhone：设置 → 隐私与安全性 → 蓝牙 中允许 Bluefy），并尽量通过 HTTPS 打开本页。",
    "err.network": "无法连接到灯，请确认灯已上电并在蓝牙范围内。",
    "err.notSupported": "当前设备或浏览器不支持所需的蓝牙功能。",
    "err.default": "操作失败，请重试。",
    "err.webBluetoothUnsupported": "当前浏览器不支持 Web Bluetooth。",
    "err.charNotWritable": "该设备的控制特征不支持写入，可能不是 SP648E / SP649E。",
    "err.serviceNotFound": "未找到 SP648E / SP649E 控制服务，请确认选择的是正确的控制器。",
    "err.characteristicNotFound": "未找到 SP648E / SP649E 控制特征，请确认选择的是正确的控制器。",
    "err.disconnected": "连接已断开",

    "test.red": "纯红",
    "test.green": "纯绿",
    "test.blue": "纯蓝",
    "test.all": "RGB+W 全亮",
    "test.white": "仅白光通道",

    "diag.deviceName": "设备名称: {name}",
    "diag.unknown": "(未知)",
    "diag.model": "识别型号: {model}",
    "diag.modelWithType": "识别型号: {model}（{rgbw}）",
    "diag.modelPending": "识别型号: 待状态确认",
    "diag.deviceId": "设备标识: {id}",
    "diag.serviceChar": "服务/特征: {service} / {char}",
    "diag.writeMode": "写入方式: {mode} (write={write}, writeWithoutResponse={withoutResponse}, notify={notify})",
    "diag.notify": "状态通知: {status}",
    "diag.notifyOn": "已开启",
    "diag.notifyOff": "不可用/未开启",
    "diag.verifyPassed": "设备验证: 通过 ({model}，灯型 0x{lightType})",
    "diag.verifyMismatch": "设备验证: 型号不符 (灯型 0x{lightType})",
    "diag.verifySkipped": "设备验证: 未进行（不支持状态通知）",
    "diag.verifyUnconfirmed": "设备验证: 未确认（未收到状态响应{error}）",
    "diag.status": "最近状态: {model}灯型 0x{lightType}，模式 0x{mode}，效果 {effect}，速度 {speed}，长度 {length}，循环 {loop}，播放 {play}，电源 {power}，音频输入 {audio}，灵敏度 {sensitivity}，开关动画 {onoff}，动画灯珠 {pixels}，上电状态 {onPower}，共存 {coexistence}",
    "diag.modelPrefix": "{model}，",
    "diag.on": "开",
    "diag.off": "关",
    "diag.playing": "播放",
    "diag.paused": "暂停",
    "diag.readback": "回读颜色: R={r} G={g} B={b}，颜色通道={colorLevel}，白光通道={whiteLevel}",
    "diag.readbackPending": "回读颜色: 尚未收到设备状态回传",
    "diag.testItem": "自检项目: {label}（期望 R={r} G={g} B={b}{w}{mode}）",
    "diag.modeSuffix": "，模式 0x{mode}",
    "diag.listSep": "，",
    "diag.testConsistent": "自检回读: 一致（控制器回读与下发值相同）",
    "diag.testMismatch": "自检回读: 不一致（{detail}）",
    "diag.testNoFields": "自检回读: 设备状态包未返回颜色字段，无法对比",
    "diag.testNoReport": "自检回读: 尚未收到设备状态回传，请点击“刷新状态”后再查看",
    "diag.lastSent": "最近发送: {hex}",
    "diag.copy": "复制诊断",
    "diag.copied": "已复制",
    "diag.copyFailed": "复制失败",
    "diag.disconnectLine": "连接已断开: {time}（{reason}）；断开后本页不再发送任何命令",
    "diag.disconnectManual": "手动断开",
    "diag.disconnectLost": "蓝牙连接丢失",
    "diag.disconnectError": "出错断开",
    "diag.reasonSep": "：",
    "diag.modelPendingShort": "待确认",
    "diag.verifyResult.verified": "通过",
    "diag.verifyResult.mismatch": "型号不符",
    "diag.verifyResult.unsupported": "跳过（不支持状态通知）",
    "diag.verifyResult.unverified": "未确认（未收到状态响应）",
    "diag.verifyResult.failed": "失败（{error}）",
    "diag.sendOk": "成功",
    "diag.sendFail": "失败（{error}）",
    "diag.sendReliable": "带响应写入",
    "diag.sendNormal": "普通写入",
    "diag.eventHeader": "事件记录（最近 {count} 条）:",
    "diag.eventSend": "[{time}] 发送 {hex} → {result}（{kind}）",
    "diag.eventStatus": "[{time}] 收到状态回读 · {changes}",
    "diag.eventStatusInitial": "[{time}] 收到首次状态回读（连接握手）",
    "diag.eventNoChange": "关键字段无变化",
    "diag.eventAction": "[{time}] 操作: {action}",
    "diag.actionSelfTest": "自检 {label}",
    "diag.actionForceStatic": "强制静态模式",
    "diag.actionRefresh": "刷新状态",
    "diag.eventConnect": "[{time}] 连接: {name}（{id}），型号 {model}，写入方式 {writeMode}，验证 {status}",
    "diag.eventDisconnect": "[{time}] 断开: {reason}",
    "diag.summaryHeader": "自动小结:",
    "diag.summaryConnected": "已连接",
    "diag.summaryDisconnected": "已断开（{time}，{reason}）；如果之后灯自行变化，不是本页发送的命令",
    "diag.summaryStaticMode": "当前为静态颜色模式",
    "diag.summaryEffectMode": "当前为效果模式（模式 0x{mode}），回读颜色随效果变化，属于正常现象",
    "diag.summaryNoReadback": "尚未收到设备状态回读",
    "diag.summaryTestMatch": "最近一次自检回读与下发值一致",
    "diag.summaryTestMismatch": "最近一次自检回读与下发值不一致（{detail}）",
    "diag.summaryRgbOnly": "SP648E 为 RGB 三通道，W 通道值已忽略"
  },

  "en": {
    "meta.title": "SP648E / SP649E Light Control",
    "lang.label": "Language",
    "app.title": "SP648E / SP649E Light Control",
    "device.fallback": "Controller",

    "conn.title": "Connect Controller",
    "conn.desc": "Connect directly to an SP648E (RGB) or SP649E (RGBW) controller over Bluetooth to control power, color, white, brightness, dynamic effects and speed; SP649E also supports dynamic white. Works in Chrome/Edge on desktop and Android, and in Bluefy on iPhone/iPad.",
    "conn.connect": "Connect Light",
    "conn.disconnect": "Disconnect",
    "conn.showAll": "Show All Bluetooth Devices",
    "conn.diag": "Connection Diagnostics",

    "ctrl.title": "Light Control",
    "ctrl.powerOn": "Light On · Tap to Turn Off",
    "ctrl.powerOff": "Light Off · Tap to Turn On",
    "ctrl.mode": "Mode",
    "mode.staticColor": "Static Color",
    "mode.dynamicColor": "Dynamic Color",
    "mode.dynamicWhite": "Dynamic White (649E)",
    "mode.customColor": "Custom Effect",
    "mode.soundColor": "Sound Color",
    "mode.soundWhite": "Sound White (649E)",
    "ctrl.effect": "Effect",
    "ctrl.speed": "Effect Speed",
    "ctrl.length": "Effect Length",
    "ctrl.audio": "Audio Input",
    "audio.builtin": "Built-in Microphone",
    "audio.player": "Player",
    "audio.external": "External Microphone",
    "ctrl.sensitivity": "Sound Sensitivity",
    "ctrl.direction": "Reverse Direction",
    "ctrl.loop": "Loop",
    "ctrl.playPause": "Pause Effect",
    "ctrl.playResume": "Resume Effect",
    "ctrl.color": "Color",
    "ctrl.colorAria": "RGB Color",
    "ctrl.white": "White (649E)",
    "ctrl.brightness": "Brightness",

    "adv.title": "Advanced Settings",
    "adv.onoffEffect": "On/Off Animation",
    "adv.onoffNone": "No Change",
    "adv.onoff1": "Forward Flow",
    "adv.onoff2": "Reverse Flow",
    "adv.onoff3": "Fade",
    "adv.onoff4": "Stars",
    "adv.onoffSpeed": "Animation Speed",
    "adv.speed1": "Slow",
    "adv.speed2": "Medium",
    "adv.speed3": "Fast",
    "adv.onoffPixels": "Animation Pixels",
    "adv.onPower": "Power-On State",
    "adv.onPower0": "Off on Power-On",
    "adv.onPower1": "On on Power-On",
    "adv.onPower2": "Restore Last State",
    "adv.coexistence": "Color + White Coexistence (649E)",
    "adv.coexistOn": "Enable Coexistence",
    "adv.coexistOff": "Disable Coexistence",

    "debug.title": "RGB Self-Test",
    "debug.descPrefix": "Shown only with",
    "debug.descSuffix": "in the URL and after connecting. Single-channel buttons force static mode and output a full-brightness single color so you can visually check for missing or off-color channels or dark segments; the diagnostics panel compares sent values with device readback.",
    "debug.red": "Red",
    "debug.green": "Green",
    "debug.blue": "Blue",
    "debug.all": "RGB+W Full",
    "debug.whiteOnly": "White Channel Only",
    "debug.forceStatic": "Force Static Mode",
    "debug.refresh": "Refresh Status",

    "notes.title": "Instructions",
    "notes.1": "On desktop/Android use Chrome or Edge; on iPhone/iPad open this page in Bluefy, or install the beacio extension in Safari on iOS 26.2 and later.",
    "notes.2": "On Apple devices keep the browser in the foreground with the screen on; switching away or locking the screen may drop the Bluetooth connection.",
    "notes.3": "On iPhone/iPad, tapping \"Connect Light\" lists all nearby Bluetooth devices; select SP648E or SP649E. If the list is empty, make sure Bluefy is allowed to use Bluetooth.",
    "notes.4": "The page detects the model from device status notifications: SP648E is RGB (white and white-only sound/dynamic modes are hidden automatically), SP649E is RGBW.",
    "notes.5": "Dynamic color, dynamic white, sound color, sound white and custom effects can be chosen before connecting; speed, length, direction, loop, pause, audio input and sensitivity are shown according to the selected effect. Settings are saved in this browser and sent when the light is turned on next time.",
    "notes.6": "Sound modes use the controller's own microphone/audio input; selecting \"Player\" or \"External Microphone\" requires matching hardware. Custom effects must be configured in the official app first; this page only lets you select them.",
    "notes.7": "On/off animation, power-on state and coexistence in \"Advanced Settings\" are sent only after a concrete value is chosen; \"No Change\" leaves the device untouched.",
    "notes.8": "The original BanlanX app cannot stay connected at the same time; the 2.4G remote still works, but this page does not sync its actions.",
    "notes.9a": "To troubleshoot missing colors, off-color output or a dark segment, add",
    "notes.9b": "to the URL to open Connection Diagnostics and \"RGB Self-Test\", compare red/green/blue/white visually, and check whether Self-Test Readback matches.",
    "notes.10": "Control stops when this page is closed or leaves Bluetooth range; dynamic and sound effects keep running inside the controller. This page does not include DIY editing, Alexa or timers.",

    "status.checking": "Checking browser…",
    "status.unavailable": "Unavailable",
    "status.connectingScanAll": "Searching for Bluetooth devices (nearby devices will be listed; select SP648E or SP649E)…",
    "status.connecting": "Searching for SP648E / SP649E…",
    "status.connectingDevice": "Connecting to light…",
    "status.connectingVerify": "Verifying device…",
    "status.connected": "Connected",
    "status.connectedUnverified": "Connected (Device Unverified)",
    "status.disconnected": "Not Connected",
    "status.lost": "Connection Lost",
    "status.failed": "Connection Failed",

    "msg.noDeviceSelected": "No device selected or none found. Make sure the light is powered, phone Bluetooth is on and you are near the controller; if it still cannot be found, tap \"Show All Bluetooth Devices\" and select SP648E or SP649E.",
    "msg.wrongDevice": "Connected to a different model (light type 0x{lightType}, not SP648E / SP649E). Please select again.",
    "msg.noNotify": "Connected, but this device does not support status notifications, so it cannot be confirmed as SP648E / SP649E. If the buttons do not work, disconnect and select the device again.",
    "msg.noStatus": "Connected, but the device did not return an SP648E / SP649E status response; it may be the wrong device. If the buttons do not work, disconnect and select again.",
    "msg.disconnected": "The connection to the light was lost. Please reconnect.",
    "msg.sendFailed": "Failed to send command: {error}",
    "msg.error": "{error}",
    "msg.errorSuffix": ": {error}",
    "msg.unsupportedContext": "This page is not served over HTTPS (or localhost), so the browser has not enabled Bluetooth. Open this page via HTTPS; on iPhone/iPad use the Bluefy browser (or enable the beacio extension in Safari on iOS 26.2+).",
    "msg.unsupportedBrowser": "This browser does not support Web Bluetooth. Use Chrome or Edge on desktop/Android; on iPhone/iPad use Bluefy (or enable beacio in Safari on iOS 26.2+), and open this page via HTTPS or localhost.",

    "err.security": "The browser denied Bluetooth access. Make sure Bluetooth permission is granted (iPhone: Settings → Privacy & Security → Bluetooth → allow Bluefy), and open this page over HTTPS if possible.",
    "err.network": "Cannot connect to the light. Make sure it is powered on and within Bluetooth range.",
    "err.notSupported": "This device or browser does not support the required Bluetooth features.",
    "err.default": "Operation failed. Please try again.",
    "err.webBluetoothUnsupported": "This browser does not support Web Bluetooth.",
    "err.charNotWritable": "This device's control characteristic is not writable; it may not be an SP648E / SP649E.",
    "err.serviceNotFound": "SP648E / SP649E control service not found. Make sure the correct controller is selected.",
    "err.characteristicNotFound": "SP648E / SP649E control characteristic not found. Make sure the correct controller is selected.",
    "err.disconnected": "Connection closed",

    "test.red": "Red",
    "test.green": "Green",
    "test.blue": "Blue",
    "test.all": "RGB+W Full",
    "test.white": "White Channel Only",

    "diag.deviceName": "Device Name: {name}",
    "diag.unknown": "(Unknown)",
    "diag.model": "Model: {model}",
    "diag.modelWithType": "Model: {model} ({rgbw})",
    "diag.modelPending": "Model: Pending status",
    "diag.deviceId": "Device ID: {id}",
    "diag.serviceChar": "Service/Characteristic: {service} / {char}",
    "diag.writeMode": "Write Mode: {mode} (write={write}, writeWithoutResponse={withoutResponse}, notify={notify})",
    "diag.notify": "Status Notifications: {status}",
    "diag.notifyOn": "Enabled",
    "diag.notifyOff": "Unavailable/Off",
    "diag.verifyPassed": "Device Check: Passed ({model}, light type 0x{lightType})",
    "diag.verifyMismatch": "Device Check: Model Mismatch (light type 0x{lightType})",
    "diag.verifySkipped": "Device Check: Skipped (notifications unsupported)",
    "diag.verifyUnconfirmed": "Device Check: Unconfirmed (no status response{error})",
    "diag.status": "Latest Status: {model}light type 0x{lightType}, mode 0x{mode}, effect {effect}, speed {speed}, length {length}, loop {loop}, play {play}, power {power}, audio input {audio}, sensitivity {sensitivity}, on/off effect {onoff}, animation pixels {pixels}, power-on state {onPower}, coexistence {coexistence}",
    "diag.modelPrefix": "{model}, ",
    "diag.on": "On",
    "diag.off": "Off",
    "diag.playing": "Playing",
    "diag.paused": "Paused",
    "diag.readback": "Readback: R={r} G={g} B={b}, color channel={colorLevel}, white channel={whiteLevel}",
    "diag.readbackPending": "Readback: No status report received yet",
    "diag.testItem": "Self-Test: {label} (expected R={r} G={g} B={b}{w}{mode})",
    "diag.modeSuffix": ", mode 0x{mode}",
    "diag.listSep": ", ",
    "diag.testConsistent": "Self-Test Readback: Match (controller readback equals sent values)",
    "diag.testMismatch": "Self-Test Readback: Mismatch ({detail})",
    "diag.testNoFields": "Self-Test Readback: Status packet has no color fields; cannot compare",
    "diag.testNoReport": "Self-Test Readback: No status report received yet; tap \"Refresh Status\" and check again",
    "diag.lastSent": "Last Sent: {hex}",
    "diag.copy": "Copy Diagnostics",
    "diag.copied": "Copied",
    "diag.copyFailed": "Copy Failed",
    "diag.disconnectLine": "Disconnected: {time} ({reason}); this page sends no commands after disconnect",
    "diag.disconnectManual": "manual disconnect",
    "diag.disconnectLost": "Bluetooth connection lost",
    "diag.disconnectError": "closed due to error",
    "diag.reasonSep": ": ",
    "diag.modelPendingShort": "pending",
    "diag.verifyResult.verified": "passed",
    "diag.verifyResult.mismatch": "model mismatch",
    "diag.verifyResult.unsupported": "skipped (notifications unsupported)",
    "diag.verifyResult.unverified": "unconfirmed (no status response)",
    "diag.verifyResult.failed": "failed ({error})",
    "diag.sendOk": "OK",
    "diag.sendFail": "failed ({error})",
    "diag.sendReliable": "write with response",
    "diag.sendNormal": "normal write",
    "diag.eventHeader": "Event Log (latest {count}):",
    "diag.eventSend": "[{time}] Sent {hex} → {result} ({kind})",
    "diag.eventStatus": "[{time}] Status report · {changes}",
    "diag.eventStatusInitial": "[{time}] Initial status report (connection handshake)",
    "diag.eventNoChange": "no key field changes",
    "diag.eventAction": "[{time}] Action: {action}",
    "diag.actionSelfTest": "self-test {label}",
    "diag.actionForceStatic": "force static mode",
    "diag.actionRefresh": "refresh status",
    "diag.eventConnect": "[{time}] Connected: {name} ({id}), model {model}, write mode {writeMode}, check {status}",
    "diag.eventDisconnect": "[{time}] Disconnected: {reason}",
    "diag.summaryHeader": "Auto Summary:",
    "diag.summaryConnected": "Connected",
    "diag.summaryDisconnected": "Disconnected ({time}, {reason}); any later light change was not sent by this page",
    "diag.summaryStaticMode": "Static color mode",
    "diag.summaryEffectMode": "Effect mode (mode 0x{mode}); readback colors vary with the effect, which is expected",
    "diag.summaryNoReadback": "No status readback received yet",
    "diag.summaryTestMatch": "Latest self-test readback matches sent values",
    "diag.summaryTestMismatch": "Latest self-test readback differs from sent values ({detail})",
    "diag.summaryRgbOnly": "SP648E is RGB 3-channel; W channel value is ignored"
  }
};

// 效果下拉框的英文名称，顺序与 effects.js 中 EFFECT_LIBRARY 各模式数组一一对应。
const EFFECT_NAMES_EN = {
  dynamicColor: [
    "Rainbow", "Rainbow Meteor", "Rainbow Comet", "Rainbow Segment", "Rainbow Wave", "Rainbow Jump",
    "Rainbow Stars", "Rainbow Spin", "Red-Yellow Fire", "Red-Purple Fire", "Green-Yellow Fire",
    "Green-Cyan Fire", "Blue-Purple Fire", "Blue-Cyan Fire", "Red Comet", "Green Comet", "Blue Comet",
    "Yellow Comet", "Cyan Comet", "Purple Comet", "White Comet", "Red Meteor", "Green Meteor", "Blue Meteor",
    "Yellow Meteor", "Cyan Meteor", "Purple Meteor", "White Meteor", "Red-Green Gradient Snake",
    "Red-Blue Gradient Snake", "Red-Yellow Gradient Snake", "Red-Cyan Gradient Snake",
    "Red-Purple Gradient Snake", "Red-White Gradient Snake", "Green-Blue Gradient Snake",
    "Green-Yellow Gradient Snake", "Green-Cyan Gradient Snake", "Green-Purple Gradient Snake",
    "Green-White Gradient Snake", "Blue-Yellow Gradient Snake", "Blue-Cyan Gradient Snake",
    "Blue-Purple Gradient Snake", "Blue-White Gradient Snake", "Yellow-Cyan Gradient Snake",
    "Yellow-Purple Gradient Snake", "Yellow-White Gradient Snake", "Cyan-Purple Gradient Snake",
    "Cyan-White Gradient Snake", "Purple-White Gradient Snake", "Red Wave", "Green Wave", "Blue Wave",
    "Yellow Wave", "Cyan Wave", "Purple Wave", "White Wave", "Red-Green Wave", "Red-Blue Wave",
    "Red-Yellow Wave", "Red-Cyan Wave", "Red-Purple Wave", "Red-White Wave", "Green-Blue Wave",
    "Green-Yellow Wave", "Green-Cyan Wave", "Green-Purple Wave", "Green-White Wave", "Blue-Yellow Wave",
    "Blue-Cyan Wave", "Blue-Purple Wave", "Blue-White Wave", "Yellow-Cyan Wave", "Yellow-Purple Wave",
    "Yellow-White Wave", "Cyan-Purple Wave", "Cyan-White Wave", "Purple-White Wave", "Red Stars",
    "Green Stars", "Blue Stars", "Yellow Stars", "Cyan Stars", "Purple Stars", "White Stars",
    "Red Background Stars", "Green Background Stars", "Blue Background Stars", "Yellow Background Stars",
    "Cyan Background Stars", "Purple Background Stars", "Red-White Background Stars",
    "Green-White Background Stars", "Blue-White Background Stars", "Yellow-White Background Stars",
    "Cyan-White Background Stars", "Purple-White Background Stars", "White-White Background Stars",
    "Red Breath", "Green Breath", "Blue Breath", "Yellow Breath", "Cyan Breath", "Purple Breath",
    "White Breath", "Red Stacking", "Green Stacking", "Blue Stacking", "Yellow Stacking", "Cyan Stacking",
    "Purple Stacking", "White Stacking", "Multicolor Stacking", "Red to Green Stacking",
    "Green to Blue Stacking", "Blue to Yellow Stacking", "Yellow to Cyan Stacking", "Cyan to Purple Stacking",
    "Purple to White Stacking", "Red-Blue-White Snake", "Green-Yellow-White Snake", "Red-Green-White Snake",
    "Red-Yellow Snake", "Red-White Snake", "Green-White Snake", "Red Comet Spin", "Green Comet Spin",
    "Blue Comet Spin", "Yellow Comet Spin", "Cyan Comet Spin", "Purple Comet Spin", "White Comet Spin",
    "Red Dot Spin", "Green Dot Spin", "Blue Dot Spin", "Yellow Dot Spin", "Cyan Dot Spin", "Purple Dot Spin",
    "White Dot Spin", "Red Segment Spin", "Green Segment Spin", "Blue Segment Spin", "Yellow Segment Spin",
    "Cyan Segment Spin", "Purple Segment Spin", "White Segment Spin", "Gradient"
  ],
  dynamicWhite: [
    "White Breath", "White Stars", "White Meteor", "White Comet Spin", "White Dot Spin", "White Segment Spin",
    "White Chasing Dots", "White Comet", "White Wave", "White Stacking"
  ],
  soundColor: [
    "Multicolor Rhythm Spectrum", "Mono Rhythm Spectrum", "Multicolor Rhythm Stars", "Mono Rhythm Stars",
    "Gradient Energy", "Mono Energy", "Gradient Pulse", "Mono Pulse", "Multicolor Forward Eject",
    "Mono Forward Eject", "Multicolor Backward Eject", "Mono Backward Eject", "Multicolor VU Meter",
    "Mono VU Meter", "Heart & Peace", "Christmas", "Heartbeat", "Party"
  ],
  soundWhite: [
    "White Music Flash", "White Music Rhythm", "White Music Beat", "White Music Forward Eject",
    "White Music Backward Eject"
  ],
  customColor: [
    "Static", "Forward Chase", "Reverse Chase", "Chase Center to Ends", "Chase Ends to Center", "Blink",
    "Fade Out", "Forward Comet", "Reverse Comet", "Comet Center to Ends", "Comet Ends to Center",
    "Forward Wave", "Reverse Wave", "Wave Center to Ends", "Wave Ends to Center", "Strobe", "Solid Fade Out",
    "Multicolor Strobe"
  ]
};

export function resolveLanguage(saved, navigatorLanguage) {
  if (LANGUAGE_VALUES.includes(saved)) return saved;
  const nav = String(navigatorLanguage || "");
  return /^zh/i.test(nav) || !nav ? DEFAULT_LANGUAGE : "en";
}

function translate(lang, key, vars) {
  const table = MESSAGES[lang] || MESSAGES[DEFAULT_LANGUAGE];
  let text = table[key] ?? MESSAGES[DEFAULT_LANGUAGE][key] ?? key;
  if (vars) {
    text = text.replace(/\{(\w+)\}/g, (match, name) => {
      if (!Object.prototype.hasOwnProperty.call(vars, name)) return match;
      const value = vars[name];
      return String(typeof value === "function" ? value() : value);
    });
  }
  return text;
}

export function createI18n(initialLanguage, navigatorLanguage) {
  let current = resolveLanguage(initialLanguage, navigatorLanguage);

  const api = {
    get language() {
      return current;
    },
    setLanguage(value) {
      if (LANGUAGE_VALUES.includes(value)) current = value;
      return current;
    },
    t: (key, vars) => translate(current, key, vars),
    effectName(mode, index, fallback) {
      if (current !== "en") return fallback;
      return EFFECT_NAMES_EN[mode]?.[index] ?? fallback;
    },
    applyDocument(doc) {
      if (!doc) return;
      doc.documentElement.lang = current;
      doc.querySelectorAll("[data-i18n]").forEach((element) => {
        element.textContent = translate(current, element.dataset.i18n);
      });
      doc.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
        element.setAttribute("aria-label", translate(current, element.dataset.i18nAriaLabel));
      });
    }
  };

  return api;
}

// 无 i18n 实例时的默认翻译函数（简体中文），供纯函数模块兜底使用。
export const defaultT = createI18n(DEFAULT_LANGUAGE).t;
