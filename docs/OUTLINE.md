# 现代高性能计算的数学与底层实现
The Mathematics and Low-Level Implementation of Modern High-Performance Computing

怎样让语言模型用更少的内存、更短的时间算出下一个词，同时把误差控制在允许的范围内？从给一个词打分的点积出发，逐步把计算扩展到矩阵乘法和推理引擎。先用参考答案判断结果是否可接受，再在同一台机器上比较耗时和内存占用。

全书规划 12 篇、60 个主章、3 个汇编实战章和 6 份数学附录。第一、二篇正文、02A 至 02C 和前两个篇末工程已开放，第 11 章起为提纲。每篇从一个问题出发，★ 标出篇末工程。

## 01 数字的数学本质与计算机表示
问题　乘积都装得下，和却可能越界。输入和累加器各该用多少位？

01 从数学整数到机器整数｜位置计数法、进制转换、剩余类环、补码、整数提升、溢出与未定义行为、全加器、32 位逐位进位
02 浮点数与 IEEE 754｜实数离散化、规格化与次正规数、ULP、Machine Epsilon、NaN、Infinity、负零、舍入、FMA、浮点编解码器
02A 汇编入门：修正图像偏色｜x86-64、Intel 语法、寄存器、寻址、RGBA 与 BGRA、读写内存、PCM16、符号扩展
02B 汇编分支：扫描日志边界｜CMP、ZF、CF、条件跳转、循环不变式、LF 与 CRLF、UTF-8 字节偏移、memchr
02C 汇编调用：导出完整日志｜Windows x64 ABI、栈帧、影子空间、CALL 与 RET、保存寄存器、跨语言链接、logcut
03 数值误差与稳定性｜相对与绝对误差、条件数、前向与后向误差、灾难性消去、Kahan 与 Pairwise Summation、并行归约、一亿项求和实验、时间戳差分、Welford 在线方差
04 位运算与高性能整数算法｜布尔代数、Bit Twiddling、SWAR、Popcount、CLZ、CTZ、位域重排、常数除法、Bitmap 调度、RGB565 通道交换、日志差分与变长整数编码
05 低精度数值格式｜FP64、FP32、FP16、BF16、TF32、FP8 E4M3 与 E5M2、INT8、INT4、FP4、MXFP4、NVFP4、Microscaling、损失缩放、主权重与定点量化
★ 低精度数值模拟器，比较格式与分块缩放造成的量化误差。

## 02 CPU 是如何真正执行程序的
问题　前一次加法还没算完，CPU 能先算下一项乘积吗？

06 数字电路与算术逻辑单元｜组合逻辑与时序逻辑、全加器、超前进位、Wallace Tree、Booth 乘法、ALU 与寄存器文件
07 指令集体系结构 ISA｜x86-64、AArch64、RISC-V、指令编码、寄存器、寻址模式、调用约定 ABI 与栈帧
08 指令流水线｜五级流水线、结构冒险、数据冒险、控制冒险、Forwarding、Stall、CPI、IPC 和执行时间
09 乱序执行与指令级并行｜Tomasulo、保留站、寄存器重命名、ROB、RAW、WAR、WAW、执行端口、微操作、延迟与吞吐
10 分支预测与无分支编程｜静态与动态预测、饱和计数器、全局历史、TAGE、条件移动、Branchless Programming
★ 实现简化的乱序执行 CPU 模拟器，按时钟周期展示流水线。

## 03 内存系统与性能的物理极限
问题　算同样多次乘加，为什么换个读数据的顺序就可能快很多？

11 存储器层次结构｜SRAM、DRAM、Cache Line、L1/L2/L3、内存控制器、DDR、HBM、延迟和带宽
12 Cache 的数学模型｜直接映射、组相联、全相联、组索引、LRU、冲突未命中、重用距离
13 虚拟内存与 TLB｜地址翻译、多级页表、TLB、Page Walk、Huge Pages、内存映射文件
14 数据布局与缓存优化｜AoS、SoA、AoSoA、分块、循环交换、预取、Cache-oblivious 算法、数据对齐
15 Roofline 性能模型｜算术强度、计算受限、内存受限、多级 Roofline、可达到的性能上界
★ 实现 Cache 模拟器和 Roofline 分析工具，实验验证性能上界。

## 04 现代 C++ 与编译器原理
问题　从 C++ 循环到机器指令，编译器能自动完成哪些优化，哪些改写会改变答案？

16 C++ 对象的底层内存模型｜对象表示、对齐与填充、严格别名、生命周期、Placement New、std::bit_cast、未定义行为
17 模板元编程｜实例化、特化与偏特化、SFINAE、Type Traits、变参模板、Concepts、CRTP、Tag Dispatch
18 编译期计算｜constexpr、consteval、if constexpr、编译期递归、类型级计算、编译期查找表、C++26 进展
19 LLVM 编译器内部原理｜AST、LLVM IR、SSA、控制流图、支配树、数据流分析、指令选择、寄存器分配
20 编译器是如何优化代码的｜常量折叠、死代码消除、循环不变量外提、展开、Loop 与 SLP 向量化、LTO、PGO
★ 编写小型算术表达式编译器，实现常量折叠、优化与机器代码生成。

## 05 SIMD 向量化编程
问题　一条指令同时处理多个数时，如何合并部分和，又不漏掉末尾几项？

21 SIMD 的数学模型｜标量与向量、数据并行、向量空间、Hadamard 积、置换矩阵、掩码与选择、归约
22 x86 SSE、AVX、AVX2、AVX-512｜XMM/YMM/ZMM、Intrinsics、加载与存储、整数与浮点、FMA、饱和算术、掩码寄存器、AVX10
23 高级 SIMD 数据重排｜Shuffle、Permute、Unpack、Blend、Gather、Scatter、水平归约、类型扩展与压缩、跨通道操作
24 Arm 与 RISC-V 向量架构｜NEON、SVE、SVE2、VLA、谓词、RVV、VLEN、SEW、LMUL、VL、尾部与掩码策略、SME、SME2
25 Google Highway 源码深度解析｜空标签、Simd<Lane,N,kPow2>、ScalableTag、FixedTag、CappedTag、Rebind、Repartition、PromoteTo、DemoteTo、分数通道编码、重载与运行时分派、C++26 <simd>
★ 实现 Mini Highway，覆盖标量、AVX2 与可扩展的多架构后端。

## 06 高性能算法与数值计算
问题　求和、查找和排序怎样减少相互等待的步骤，同时保留所需精度？

26 高性能数学函数实现｜Taylor、Chebyshev、Minimax、Remez、Horner 与 Estrin、区间缩减、exp、log、sin、cos
27 向量归约与前缀和｜并行归约、Prefix Sum、Scan、Blelloch、Work 与 Span、数值稳定性
28 高性能排序与搜索｜排序网络、Bitonic Sort、SIMD 排序、基数排序、无分支二分、Eytzinger 布局
29 傅里叶变换与 FFT｜复数与单位根、DFT、Cooley-Tukey、蝶形运算、SIMD FFT、缓存优化
30 高性能数据处理｜SIMD 字符串搜索、UTF-8 验证、JSON 解析、Bitmap 索引、整数压缩、数据过滤
★ 实现简化的 SIMD JSON 解析器和向量数学函数库。

## 07 多核并行与并发编程
问题　把工作分给更多核心，为什么有时反而更慢？怎样分工和合并结果？

31 并行计算的数学基础｜Amdahl、Gustafson、Work-Span、并行效率、Brent 定理
32 CPU 内存一致性｜Cache Coherence、MESI、MOESI、Store Buffer、内存顺序、屏障、伪共享
33 C++ 原子操作与内存模型｜Happens-before、Acquire、Release、顺序一致、CAS、ABA、Lock-free 与 Wait-free
34 线程池与任务调度｜Thread Pool、Work Stealing、Task Graph、DAG 调度、OpenMP、oneTBB
35 NUMA 与多核性能优化｜NUMA 拓扑、CPU 亲和性、First Touch、内存带宽竞争、多核扩展性
★ 编写支持任务窃取的并行运行时。

## 08 高性能线性代数与矩阵计算
问题　把许多点积放在一起算，怎样让同一批输入和权重在缓存里多用几次？

36 线性代数的计算基础｜向量空间与线性映射、矩阵范数、特征值、奇异值分解、条件数、BLAS 分级
37 矩阵乘法的数学与计算复杂度｜六种循环顺序、访存复杂度、Hong-Kung I/O 模型、通信下界、分块尺寸推导
38 从零实现高速 GEMM｜朴素 GEMM、缓存与寄存器分块、矩阵打包、Microkernel、AVX2 FMA、AVX-512、GotoBLAS、BLIS
39 专用矩阵计算指令｜Intel VNNI、AMX、Arm Dot Product、I8MM、SME、SME2、外积、Tile 寄存器、混合精度累加
40 稀疏矩阵与结构化稀疏｜CSR、CSC、BSR、SpMV、SpMM、块稀疏、2:4 稀疏、稀疏计算上限
★ 编写 Mini BLAS，同 OpenBLAS、oneMKL 比较。

## 09 GPU 架构与 CUDA 高性能计算
问题　矩阵乘法交给上千个线程后，怎样分配数据，让线程少等内存？

41 GPU 微体系结构｜SIMT 与 SIMD、SM、Warp、Warp Scheduler、寄存器文件、占用率、Warp Divergence
42 GPU 内存系统｜全局与共享内存、访存合并、Bank Conflict、L1/L2、HBM、异步传输
43 CUDA Kernel 优化｜Thread Block、Grid Stride Loop、Warp Shuffle、并行归约、共享内存分块、双缓冲、软件流水
44 Tensor Core 深度解析｜MMA、WMMA、PTX、数据布局、Hopper WGMMA、TMA、Blackwell 矩阵指令、分块缩放矩阵乘法
45 现代 GPU Kernel 开发框架｜CUTLASS、CuTe Layout Algebra、Triton、Tile-based Programming、算子融合、自动调优
★ 分别用 CUDA 和 Triton 编写矩阵乘法与融合算子。

## 10 Transformer 的数学与底层实现
问题　模型逐词生成时，哪些计算能复用上一步的结果？缓存要付出多少内存？

46 Transformer 的完整数学推导｜Embedding、线性投影、Attention、LayerNorm、RMSNorm、GELU、SwiGLU、RoPE、稳定 Softmax
47 Attention 的计算复杂度｜MHA、MQA、GQA、MLA、KV Cache、Prefill 与 Decode、计算量与带宽
48 FlashAttention 的数学原理｜Online Softmax、分块归一化、I/O 感知算法、各代设计演进、并行划分、Warp Specialization、数值误差
49 MoE 混合专家模型｜Router、Top-K、专家并行、负载均衡、Token Dispatch、Grouped GEMM、稀疏激活
50 大语言模型推理引擎｜分词、权重加载、GGUF、KV Cache 管理、Continuous Batching、PagedAttention、推测解码
★ 从零编写支持小型 Transformer 的 C++ 推理引擎。

## 11 模型量化与低精度计算
问题　压缩权重省下的访存时间，够不够抵消解码开销？误差会改变选词吗？

51 量化的数学理论｜均匀、对称与非对称量化、舍入误差、均方误差、信噪比、异常值与参数优化
52 INT8 与 INT4 底层实现｜位打包、半字节提取、整数点积、零点校正、累加器溢出、AVX2、VNNI、AMX、SIMD 反量化
53 现代权重量化算法｜GPTQ、AWQ、SmoothQuant、Hessian 近似、二阶误差补偿、分组量化
54 超低精度与混合精度计算｜FP8、FP4、Microscaling、Block Floating Point、低比特权重、二值与三值网络、混合精度分配
55 真实推理框架源码分析｜llama.cpp、GGML、oneDNN、XNNPACK、vLLM、TensorRT-LLM
★ 编写 INT4 权重与 INT8 激活的量化矩阵内核，接入推理引擎。

## 12 前沿技术与研究方法
问题　怎样用可复现的对照实验判断推理引擎快了多少、节省了多少内存、损失了多少精度？

56 自动化性能优化｜Auto-tuning、搜索空间、贝叶斯优化、Cost Model、TVM、MLIR、编译器自动调度
57 分布式高性能计算｜MPI、Ring AllReduce、All-to-All、NCCL、张量并行、流水线并行、通信与计算重叠
58 新一代计算机体系结构｜Chiplet、CXL、HBM、Near-memory Computing、Processing-in-Memory、领域专用架构与 AI 加速器
59 如何阅读和复现顶级论文｜ISCA、MICRO、ASPLOS、HPCA、SC、MLSys、OSDI、SOSP、数学假设、实验环境、消融与可信度
60 研究级综合毕业项目｜MiniLLM、模型加载、张量引擎、计算图、算子库、标量与 SIMD、CUDA、量化、基准套件
★ 整合全书各模块，构建可复现的高性能 AI 推理系统 MiniLLM。

## 附录 数学工具箱
A 离散数学｜集合、逻辑、归纳法、模运算、组合数学
B 线性代数｜矩阵、张量、特征值、SVD、矩阵分解
C 微积分｜偏导数、梯度、Jacobian、Hessian、Taylor 展开
D 概率统计｜分布、期望、方差、置信区间、性能测量
E 数值分析｜浮点误差、逼近理论、稳定性、条件数
F 算法复杂度｜渐近分析、递推关系、通信复杂度、并行复杂度
