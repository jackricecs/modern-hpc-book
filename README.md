# 现代高性能计算的数学与底层实现

[在线阅读](https://jackricecs.github.io/modern-hpc-book/) · [单文件离线版](https://github.com/jackricecs/modern-hpc-book/releases/latest/download/modern-hpc-book.html) · [完整 ZIP](https://github.com/jackricecs/modern-hpc-book/releases/latest/download/modern-hpc-book.zip) · [所有版本](https://github.com/jackricecs/modern-hpc-book/releases)

从单条 CPU 指令到大语言模型推理引擎。每章从能动手验证的问题出发，结合数学推导、交互实验、C++ 源码和汇编观察。

| 已开放章节 | 动手实验 |
| --- | --- |
| [01 从数学整数到机器整数](https://jackricecs.github.io/modern-hpc-book/#ch01) | 翻转位串、单步追踪进位和溢出 |
| [02 浮点数与 IEEE 754](https://jackricecs.github.io/modern-hpc-book/#ch02) | 拖动舍入数轴、[编解码 binary32](https://jackricecs.github.io/modern-hpc-book/#codec)、对照 FMA |

只想阅读，下载 `modern-hpc-book.html` 后双击打开。需要编译实验，下载完整 ZIP 并解压，双击其中的 [index.html](index.html)。两种方式都无需服务、网络或 Node。用 Ctrl+K 搜索正文与代码。字号、主题与分章阅读位置使用浏览器本地存储，禁用存储或更改路径可能无法续读。

第三章起和数学附录目前提供提纲。参阅 [全书大纲](docs/OUTLINE.md) 和 [编写指南](docs/GUIDE.md)。

## 原生 C++20 实验

在仓库根目录运行。Windows PowerShell 需可用的 Zig C++，或参考书中 MSVC 标签。

    zig c++ -std=c++20 -O2 examples/adder.cpp -o adder.exe
    .\adder.exe
    .\adder.exe 4294967295 1

Linux 或 WSL 可用 g++ -std=c++20 -O2 examples/adder.cpp -o adder 和 ./adder。使用 CMake 可执行以下命令。

    cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
    cmake --build build --config Release
    ctest --test-dir build -C Release -V

源文件 [adder.cpp](examples/adder.cpp) 包含检查与命令行入口。无参数运行全部校验，两参数模式要求十进制 0 到 4294967295。返回 0 表示通过，1 表示校验不符，2 表示非法输入。浏览器演示是对应的 JavaScript 逻辑模型。仓库不携带编译器或可执行文件。

第二章 [float32.cpp](examples/float32.cpp) 使用 IEEE binary32、binary64 和默认最近偶数舍入。无参数执行边界测试和 100,000 次固定种子抽样。也可传入八位十六进制位串，不带 0x。

    zig c++ -std=c++20 -Wall -Wextra -O2 -ffp-contract=off examples/float32.cpp -o float32.exe
    .\float32.exe
    .\float32.exe c1540000

Linux 可将 zig c++ 换成 g++，运行 ./float32.exe。MSVC 使用 /std:c++20 /EHsc /O2 /fp:strict。避免 fast-math 和自动融合乘加。

## 实测记录

第二章在 Intel Core Ultra 9 285H 上使用下述 Windows Zig 工具链，额外启用 `-ffp-contract=off -mfma`。查看 [运行输出](results/float32.txt) 和 [乘加汇编](results/float32.s)。以默认目标重新构建也通过了检查。未进行计时。

2026-12-23，Windows x86-64，Zig 0.12.0-dev.1286+cc394431a，Clang 17.0.3，x86_64-unknown-windows-gnu，-std=c++20 -Wall -Wextra -O2。[程序标准输出](results/adder.txt) 与 [汇编片段](results/native.s) 均为本机产生。导出指令用 zig c++ -std=c++20 -O2 -S -masm=intel examples/adder.cpp -o adder.s，截取 add_native 函数。编译器和目标不同，指令可能不同。未进行计时。

用同一工具链单独运行 [checked.cpp](examples/checked.cpp) 可对照 CF 与 OF。用 zig c++ -std=c++20 -O2 examples/checked.cpp -o checked.exe 编译后启动 checked.exe。该例要求 Clang 或 GCC 的检查算术扩展。对应实测文件为 results/checked.txt 和 results/checked.s。后者仅摘出函数标签和指令。

## 编辑与验证

修改 chapters、docs、examples 与 results 后，用 Node.js 20+ 生成离线页面。不要手改生成的 index.html。修改示例需重新编译运行并更新结果。

    node tools/build.cjs
    node tools/test.cjs
    node tools/standalone.cjs
    node tools/test.cjs --browser

最后一条生成本地 test-reader.html。在现代浏览器打开，标题应变为 TEST_PASS。临时测试页面不入库。测试覆盖位运算、浮点边界、控件、搜索、目录和跨章导览。样式与交互脚本在 assets/。KaTeX 0.16.22 静态资源和构建脚本位于 assets/katex，详见 [MIT 许可](assets/katex/LICENSE)。构建工具会预渲染公式，阅读时只需 CSS 和字体。

## 自动构建和发布

[Book 工作流](.github/workflows/book.yml) 在向 main 提交或发起拉取请求时执行 CMake、CTest、页面重建一致性检查、Node 和无头 Chrome 测试。通过后生成 HTML 和包含完整项目的 ZIP。main 的通过版本部署到 GitHub Pages。推送 v 开头的版本标签时，工作流再次验证该提交，并将两份文件附到 GitHub Release。在线版跟随 main，下载链接指向最新正式版本。
