# 现代高性能计算的数学与底层实现 · v0.1

双击 [index.html](index.html) 离线阅读。无需服务、网络或 Node。Ctrl+K 搜索。点击位串翻转单个位，滚动到 1.6 运行进位实验。从左侧目录进入 [全书大纲](docs/OUTLINE.md) 和 [编写指南](docs/GUIDE.md)。第二章起和数学附录目前提供提纲。字号、主题与阅读位置使用浏览器本地存储，禁用存储或更改路径可能无法续读。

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

## 实测记录

2026-12-23，Windows x86-64，Zig 0.12.0-dev.1286+cc394431a，Clang 17.0.3，x86_64-unknown-windows-gnu，-std=c++20 -Wall -Wextra -O2。[程序标准输出](results/adder.txt) 与 [汇编片段](results/native.s) 均为本机产生。导出指令用 zig c++ -std=c++20 -O2 -S -masm=intel examples/adder.cpp -o adder.s，截取 add_native 函数。编译器和目标不同，指令可能不同。未进行计时。

用同一工具链单独运行 [checked.cpp](examples/checked.cpp) 可对照 CF 与 OF。用 zig c++ -std=c++20 -O2 examples/checked.cpp -o checked.exe 编译后启动 checked.exe。该例要求 Clang 或 GCC 的检查算术扩展。对应实测文件为 results/checked.txt 和 results/checked.s。后者仅摘出函数标签和指令。

## 编辑与验证

修改 chapters/01.html、chapters/01-lab.html、docs、examples 与 results 后，用 Node.js 20+ 生成离线页面。不要手改生成的 index.html。修改示例需重新编译运行并更新结果。

    node tools/build.cjs
    node tools/test.cjs
    node tools/standalone.cjs
    node tools/test.cjs --browser

最后一条可选，生成本地 test-reader.html。在现代浏览器打开，标题应变为 TEST_PASS，追加 #lab 可查看测试后的进位图。临时测试页面不入库。测试覆盖位运算、控件、搜索、目录和导览。样式与交互脚本在 assets/。KaTeX 0.16.22 静态资源和构建脚本位于 assets/katex，详见 [MIT 许可](assets/katex/LICENSE)。构建工具会预渲染公式，阅读时只需 CSS 和字体。
