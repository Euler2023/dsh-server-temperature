# 服务器温度

在 DSH Web 页面右侧实时显示服务器传感器温度，并绘制最近 5 分钟的滚动曲线。数据和图表都留在本机，不访问任何外部服务。

仓库：[Euler2023/dsh-server-temperature](https://github.com/Euler2023/dsh-server-temperature)

[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](https://github.com/the-shop/mitnc/blob/v1.1/LICENSE)

## 功能

- 每 2 秒读取一次 Linux 的 `/sys/class/hwmon` 与 `/sys/class/thermal`。
- 优先显示 CPU / ACPI 温度；当主传感器不是当前最热的传感器时，卡片底部会显示最热传感器及其读数。曲线区域显示主传感器的测点数量。
- 保留最近 150 个采样点（约 5 分钟），页面刷新后仍能看到 Host 已积累的历史。
- 点击卡片右上角箭头可收起为窄条温度块，再点击温度块即可展开；手动折叠状态保存在浏览器本地。窗口宽度小于 1500px 或高度小于 760px 时，首次打开默认收起，避免在不够宽的屏幕或矮窗口里盖住内容。
- 读取失败时保留上一次的曲线，并把“实时”标记改为“读取失败”；Host 恢复后会自动继续刷新。
- Host 端数据接口只接受已认证的同源请求，响应禁用缓存。

## 放置位置

卡片通过全局浮层固定在页面右侧偏上位置（顶部约 56–112px），宽度约 232px，不占用布局宽度，也不会横跨底部挡住输入框或对话框。收起后只有一个约 68px 宽的温度块。它位于页面下部 Inspector 面板的上方，默认展开时不会盖住 Inspector 的关闭按钮；在较矮的窗口中默认收起。

因为采用浮层，右侧栏展开时卡片可能覆盖右侧栏的一部分；它不会修改或接管右侧栏。如果不想让它覆盖内容，可以把它收起，或在 Plugins 页面停用本插件。

## 传感器选择

优先顺序为 CPU 封装/核心类传感器（`coretemp`、`k10temp`、`zenpower`、`x86_pkg_temp`、`cpu_thermal`、`soc_thermal` 等），其次是 ACPI 热区（`acpitz`），最后选择当前温度最高的传感器。同一芯片的多个测点会合并成一组，显示该组的最高值，测点数量也会显示在温度下方。

## 数据来源与限制

- 只支持 Linux 的 hwmon / thermal-zone；没有这些文件的系统会显示“未找到温度传感器”。
- 数值按内核约定的毫摄氏度换算，并过滤掉不在 -40°C 至 150°C 范围内的异常读数。
- 图表以主传感器为对象；当主传感器发生变化时历史会重新开始。
- 本插件不控制风扇，也不修改任何系统设置。

## 安装

在 DSH 的 **Plugins** 页面点击 **Add plugin**，填入 GitHub 地址：

```text
github:Euler2023/dsh-server-temperature#main
```

安装完成后，确认 **Plugins** 列表里的 `服务器温度` 已启用。

如果是从本地目录安装，把上一步换成该目录的绝对路径即可。打开 Web 页面后，右侧应出现温度卡片；在 **Plugins** 页面可以确认 `服务器温度` 这一行已启用。

## 配置

无需配置。采样周期、历史长度和路由路径都在 `index.js` / `client.js` 中定义。

## 许可证

本项目采用 [MIT + No Capture License (MITNC-1.1)](https://github.com/the-shop/mitnc)。

- SPDX：`LicenseRef-MITNC-1.1`
- 这是 source-available 许可，不是 OSI 认可的开源许可。
- 完整条款见 [LICENSE](LICENSE)。

许可证正文来自 [the-shop/mitnc](https://github.com/the-shop/mitnc) 的 `v1.1` 版本，仅将版权人替换为本项目作者。
