# SP649E 灯光控制

独立静态网页，通过 Web Bluetooth 直接控制 BanlanX SP649E（SPI RGBW）蓝牙控制器，不需要 ESP32。

## 功能

- 开灯 / 关灯
- RGB 颜色、白光、亮度
- 连接后读取状态通知并校验设备灯型
- 连接诊断信息

## 使用

1. 使用 Android 或 Windows 上的 Chrome / Edge。
2. 通过 HTTPS 地址或 `localhost` 打开 `sp649e.html`。本地测试可执行：

   ```bash
   python -m http.server 8000
   ```

   然后访问 `http://localhost:8000/sp649e.html`。

3. 点击“连接灯”并选择 SP649E。

## 注意

- 同一时间只能有一个蓝牙连接，使用本页时 BanlanX App 无法连接。
- 页面保持打开时才能持续控制；2.4G 遥控器仍可使用，但页面不会同步其操作。
- 不包含动态效果、Alexa 和定时控制。
- 协议参考 `monty68/uniled` 的 BanlanX 6xx 实现，本仓库只包含独立网页实现。

## 许可

MIT，见 [LICENSE](LICENSE)。
