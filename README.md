# 现代高性能计算的数学与底层实现

[在线阅读](https://jackricecs.github.io/modern-hpc-book/) · [单文件离线版](https://github.com/jackricecs/modern-hpc-book/releases/latest/download/modern-hpc-book.html) · [完整 ZIP](https://github.com/jackricecs/modern-hpc-book/releases/latest/download/modern-hpc-book.zip) · [所有版本](https://github.com/jackricecs/modern-hpc-book/releases)

怎样让语言模型用更少的内存、更短的时间算出下一个词，同时把误差控制在允许范围内？从给一个词打分的点积出发，逐步走到矩阵乘法和推理引擎。每次改动都要和参考答案比较，再衡量内存与时间开销。

第一次读，先打开[打分实验](index.html#score-lab)。给“我喝了一杯___”选词，“水”得 100 分，“茶”得 10 × 12 + 7 × 1 + 1 × 1 = 128 分。把存分数的格子从 16 位缩到 8 位，为什么反而选了“水”？先在纸上算到 127，再加 1。第一章的手算和网页实验无需编译器，完整推导可以展开阅读。

[全书导读](index.html#book-path)串起前两篇的学习路线。到[第一篇工程](index.html#micro-lab)，把 64 个权重从 128 字节压到 34 字节，检查哪些输入会改变选词。这一篇验证数值与存储量，未测量推理速度。

[第二篇](index.html#ch06)把正确答案固定在 128 分，追问前一次加法没算完时，CPU 能否先算下一项乘积。可以直接打开[篇末的乱序 CPU 模拟器](index.html#cpu-lab)，从第 7 拍走到第 11 拍，检查输出寄存器里那份 100 分为什么会被撤回。再看第 15 拍，哪一次写入最终交给了程序？

| 已开放章节 | 动手实验 |
| --- | --- |
| [01 从数学整数到机器整数](https://jackricecs.github.io/modern-hpc-book/#ch01) | 切换累加器位宽给候选词打分、翻转位串、单步追踪进位与溢出 |
| [02 浮点数与 IEEE 754](https://jackricecs.github.io/modern-hpc-book/#ch02) | 拖动舍入数轴、[编解码 binary32](https://jackricecs.github.io/modern-hpc-book/#codec)、对照 FMA |
| [02A 汇编入门](index.html#ch02A) | 逐条交换 BGRA 通道，检查 PCM16 的符号扩展 |
| [02B 汇编分支](index.html#ch02B) | 输入一段日志，观察 CMP、条件跳转与 UTF-8 字节偏移 |
| [02C 汇编调用](index.html#ch02C) | 追踪调用栈，在本地导出截止到最后一个 LF 的日志副本 |
| [03 数值误差与稳定性](index.html#ch03) | 重排归约树、比较路程差、单步追踪 Kahan、分析方差、[一亿项求和](index.html#many-lab) |
| [04 位运算与高性能整数算法](index.html#ch04) | 位图调度、归约进位、SWAR 计数、RGB565、常数除法、[日志压缩](index.html#varint-lab) |
| [05 低精度数值格式](index.html#ch05) | 主权重、格式比较、损失缩放、点积、FP8 与 FP4 编码、整数零点、[篇末工程 · 低精度模拟器](index.html#micro-lab) |
| [06 数字电路与算术逻辑单元](index.html#ch06) | 调整时钟周期、[追踪并行进位](index.html#prefix-lab)、核对比较标志、压缩 Booth 部分积 |
| [07 指令集体系结构 ISA](index.html#ch07) | 对照三种指令编码、[拆解 RV32IM 指令](index.html#rv-lab)、计算有效地址、逐步跟踪四种调用约定 |
| [08 指令流水线](index.html#ch08) | [单步运行五级流水线](index.html#pipe-lab)、选择转发路径、冲刷误取指令、比较 CPI 与用时 |
| [09 乱序执行与指令级并行](index.html#ch09) | 寄存器重命名、端口争用、[顺序与乱序发射](index.html#issue-lab)、复查九对计时样本 |
| [10 分支预测与无分支编程](index.html#ch10) | 两位计数器、全局历史与别名、TAGE 查表、分支成本、[篇末工程 · 乱序 CPU 模拟器](index.html#cpu-lab) |

只想阅读，下载 `modern-hpc-book.html` 后双击打开。需要编译实验，下载完整 ZIP 并解压，双击其中的 [index.html](index.html)。两种方式都无需服务、网络或 Node。用 Ctrl+K 搜索正文与代码。字号、主题与分章阅读位置使用浏览器本地存储，禁用存储或更改路径可能无法续读。

已开放的十个主章和三个汇编实战章均有代码附录。点击代码块旁的「逐行解读」，或从章首进入。可按函数跳转、点击行号定位、切换「只看代码」，也可用「回到原文」对照完整程序。Ctrl+K 同时搜索解读。

第 11 章起和数学附录目前提供提纲。参阅 [全书大纲](docs/OUTLINE.md) 和 [编写指南](docs/GUIDE.md)。

## 第一篇的汇编实战

02A 至 02C 的浏览器实验以 JavaScript 模拟指令效果，支持前进、回退和按行跳转。手写汇编使用 Windows x64 调用约定、Intel 语法及 Windows 栈展开声明。在项目根目录的 Windows x64 PowerShell 中单独构建这三组示例。若没有 build 目录，先运行 `New-Item -ItemType Directory build`。

    zig c++ -std=c++20 -O2 examples/channels.cpp examples/channels.s -o build/channels.exe
    zig c++ -std=c++20 -O2 examples/find_lf.cpp examples/find_lf.s -o build/find_lf.exe
    zig c++ -std=c++20 -O2 examples/logcut.cpp examples/prefix.s examples/find_lf.s -o build/logcut.exe
    node tests/logcut.cjs

本地使用 Zig 0.12.0-dev.1286+cc394431a 验证了图像、音频、33,152 个搜索区间和 8 组日志快照，并测试超限与拒绝覆盖。运行 `.\build\logcut.exe source.log complete.log` 可从 16 MiB 以内的 UTF-8 或 ASCII 普通日志快照导出完整行。目标文件须尚不存在。最后一条缺 LF 的记录会被丢弃，即使内容可解析。网页的[本地文件练习](index.html#cutLab)也可完成同一任务。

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

第三章 [stability.cpp](examples/stability.cpp) 比较顺序、配对、Kahan 和双精度累加。默认运行小规模反例和前缀检查，`--full` 额外计算一亿个 1 和一亿个 0.1f。[telemetry.cpp](examples/telemetry.cpp) 复现时间戳差分、微小路径增量与传感器方差。参阅[配套逐行解读](index.html#code03)。

    zig c++ -std=c++20 -Wall -Wextra -O2 -fno-fast-math -ffp-contract=off examples/stability.cpp -o stability.exe
    .\stability.exe --full
    zig c++ -std=c++20 -Wall -Wextra -O2 -fno-fast-math -ffp-contract=off examples/telemetry.cpp -o telemetry.exe
    .\telemetry.exe

## 实测记录

第三章在 Intel Core Ultra 9 285H 上使用下面的 Windows Zig 工具链，启用 `-fno-fast-math -ffp-contract=off`。参阅[一亿项求和结果](results/stability.txt)、[工程案例结果](results/telemetry.txt)和 [Kahan 单步汇编](results/kahan.s)。汇编由本章的 `-S -masm=intel` 命令生成，仅保留函数入口和实际指令。浏览器实验用 Math.fround 模拟单精度舍入，分批更新状态。未进行性能计时。

第二章在 Intel Core Ultra 9 285H 上使用下述 Windows Zig 工具链，额外启用 `-ffp-contract=off -mfma`。查看 [运行输出](results/float32.txt) 和 [乘加汇编](results/float32.s)。以默认目标重新构建也通过了检查。未进行计时。

2026-12-23，Windows x86-64，Zig 0.12.0-dev.1286+cc394431a，Clang 17.0.3，x86_64-unknown-windows-gnu，-std=c++20 -Wall -Wextra -O2。[程序标准输出](results/adder.txt) 与 [汇编片段](results/native.s) 均为本机产生。导出指令用 zig c++ -std=c++20 -O2 -S -masm=intel examples/adder.cpp -o adder.s，截取 add_native 函数。编译器和目标不同，指令可能不同。未进行计时。

用同一工具链单独运行 [checked.cpp](examples/checked.cpp) 可对照 CF 与 OF。用 zig c++ -std=c++20 -O2 examples/checked.cpp -o checked.exe 编译后启动 checked.exe。该例要求 Clang 或 GCC 的检查算术扩展。对应实测文件为 results/checked.txt 和 results/checked.s。后者仅摘出函数标签和指令。

## 第四章的工程实验

[bitmap.cpp](examples/bitmap.cpp) 筛选 70 个节点，对照标准库检查 SWAR。[logids.cpp](examples/logids.cpp) 压缩并还原日志编号，检查异常输入。参阅[逐行解读](index.html#code04)、[调度输出](results/bitmap.txt)、[日志输出](results/logids.txt)与[分桶汇编](results/bucket.s)。硬件与工具链同第三章。仅验证正确性。

    zig c++ -std=c++20 -O2 -Wall -Wextra examples/bitmap.cpp -o bitmap.exe
    .\bitmap.exe
    zig c++ -std=c++20 -O2 -Wall -Wextra examples/logids.cpp -o logids.exe
    .\logids.exe

## 第五章与第一篇工程

[bfloat.cpp](examples/bfloat.cpp) 验证 BF16 中点舍入和主权重更新。[mxblock.cpp](examples/mxblock.cpp) 将两个 32 元素块打包为 34 字节。与第三章同一台 Windows x64 主机和 Zig 工具链。见 [BF16 记录](results/bfloat.txt)、[舍入汇编](results/roundhigh.s)、[MXFP4 记录](results/mxblock.txt)及[逐行解读](index.html#code05)。

    zig c++ -std=c++20 -O2 -Wall -Wextra -fno-fast-math -ffp-contract=off examples/bfloat.cpp -o bfloat.exe
    .\bfloat.exe
    zig c++ -std=c++20 -O2 -Wall -Wextra -fno-fast-math -ffp-contract=off examples/mxblock.cpp -o mxblock.exe
    .\mxblock.exe

[低精度模拟器](index.html#micro-lab) 以 64 个输入对照缩放、误差与数据大小，支持导出 CSV。格式与运算采用章内说明的软件模型，未测量 GPU 性能。

## 第二篇的六个原生实验

下面的命令在项目根目录的 Windows x64 PowerShell 中运行。第七章的解码器还会调用实际编译的 `step`，需一起链接两个源文件。使用 Linux 和 GCC 时，参阅各章相应的命令。六个可执行程序也已加入 CMake 与 CTest。

    zig c++ -std=c++20 -O2 -Wall -Wextra examples/circuits.cpp -o circuits.exe
    .\circuits.exe
    zig c++ -std=c++20 -O2 -Wall -Wextra examples/decode.cpp examples/step.cpp -o decode.exe
    .\decode.exe
    zig c++ -std=c++20 -O2 -Wall -Wextra examples/pipeline.cpp -o pipeline.exe
    .\pipeline.exe
    zig c++ -std=c++20 -O2 -Wall -Wextra -fno-unroll-loops -fno-vectorize -fno-slp-vectorize examples/chains.cpp -o chains.exe
    .\chains.exe
    zig c++ -std=c++20 -O2 -Wall -Wextra examples/predict.cpp -o predict.exe
    .\predict.exe
    zig c++ -std=c++20 -O2 -Wall -Wextra examples/ooo.cpp -o ooo.exe
    .\ooo.exe

| 程序 | 阅读和核对 |
| --- | --- |
| [circuits.cpp](examples/circuits.cpp) | [穷举记录](results/circuits.txt)覆盖八位加法和带符号乘法，逐项核对[前缀合并与部分积](index.html#code06) |
| [decode.cpp](examples/decode.cpp) 与 [step.cpp](examples/step.cpp) | 比较[解码结果](results/decode.txt)和 [x86-64](results/stepx.s)、[AArch64](results/stepa.s)、[RV64](results/stepr.s) 三段汇编。后两个目标只作交叉编译 |
| [pipeline.cpp](examples/pipeline.cpp) | 把[四组时序](results/pipeline.txt)与[流水线实验](index.html#pipe-lab)中的顺序、旁路和端口设置对应起来 |
| [chains.cpp](examples/chains.cpp) | 对照[标量循环](results/chains.s)与[九对计时](results/chains.txt)，在[原始样本图](index.html#chains-measure)切换单对样本和中位数 |
| [predict.cpp](examples/predict.cpp) | [四组方向串](results/predict.txt)比较按地址和按历史异或查表的错判次数，另读[条件移动](results/best.s) |
| [ooo.cpp](examples/ooo.cpp) | [默认轨迹](results/ooo.txt)记录两次 I9，在[逐行解读](index.html#ooo-dispatch)检查它们分别绑定哪个源。程序还会核验 576 组配置 |

本篇沿用第一篇的 Windows x64 主机和 Zig 工具链。第九章的标量实验实际计时，每种写法各预热两次，每次更新 4,194,304 项，按交替顺序采集九对样本。两列中位数分别为 3,437,900 ns 和 892,900 ns。没有绑核或锁定频率。这个比值只描述这组程序在本次测量中的表现。第八至十章时序图里的拍数都由各自的教学模型算出。

在完整项目中，编译好 `ooo` 后可按[第十章的复现步骤](index.html#core-compare)，用 Node.js 20+ 把 C++ 的 576 组轨迹与阅读器的 JavaScript 模型逐行对照。在 Windows 上运行第一行，在 Linux 或 WSL 中运行第二行。若使用 CMake，请改为构建目录中实际生成的可执行文件路径。

    node tests/cpu.cjs --native ooo.exe
    node tests/cpu.cjs --native ./ooo

默认运行 `ooo` 只打印一份轨迹。加 `--all` 以后每组配置都会打印。对照脚本检查 5,340 个动态实例的编号、分配、发射、完成、提交和撤销拍号，并比较每组的总周期和最终得分。

## 编辑与验证

修改 chapters、docs、examples 与 results 后，用 Node.js 20+ 生成离线页面。不要手改生成的 index.html。修改示例需重新编译运行并更新结果。

    node tools/build.cjs
    node tools/test.cjs
    node tools/standalone.cjs
    node tools/test.cjs --browser

最后一条生成本地 test-reader.html。在现代浏览器打开，标题应变为 TEST_PASS。临时测试页面不入库。测试覆盖位运算、浮点边界、控件、搜索、目录、跨章导览、附录行号和正文回跳。[第二篇的模型测试](tests/cpu.cjs)还会核对指令字段、流水线停顿、预测器状态和 576 组配置的发射与提交约束。样式与交互脚本在 assets/。KaTeX 0.16.22 静态资源和构建脚本位于 assets/katex，详见 [MIT 许可](assets/katex/LICENSE)。构建工具会预渲染公式，阅读时只需 CSS 和字体。

逐行说明保存在 `chapters/*-code.md`。一级标题依次写正文代码块的 id 和分组名，二级标题写全书唯一的跳转锚点和小节名。用 `> ` 引出例子，再按「原行号 空格 解释」逐行编写。构建时从正文代码块和 `tools/commands.cjs` 取原文，并校验每个非空行是否按顺序恰好出现一次。修改源码后请同步核对解释与单步实验的行号。

## 自动构建和发布

[Book 工作流](.github/workflows/book.yml) 在向 main 提交或发起拉取请求时执行 CMake、CTest、页面重建一致性检查、Node 和无头 Chrome 测试。通过后生成 HTML 和包含完整项目的 ZIP。main 的通过版本部署到 GitHub Pages。推送 v 开头的版本标签时，工作流再次验证该提交，并将两份文件附到 GitHub Release。在线版跟随 main，下载链接指向最新正式版本。
